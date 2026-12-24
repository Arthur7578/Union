"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ownerFirstName, partnerFirstName, teamEmailLine, teamMembers, type TeamMember } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { useAuth } from "@/lib/auth";
import { inviteErrorText, inviteNotice, type InviteNotice } from "@/lib/inviteText";
import { useProfile } from "@/lib/profile";
import { useLocale } from "@/lib/i18n/client";
import { useTurnstile } from "@/lib/turnstile";
import { initial, timeAgo } from "@/lib/format";
import { ChevronLeft } from "@/components/icons";
import {
  fetchCollaborators,
  fetchWeddingOwner,
  inviteCollaborator,
  removeCollaborator,
  updateWedding,
  type CollaboratorWithProfile,
} from "@/lib/data";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * You › Team (Plan together): the people planning this wedding, and inviting
 * one more. Your own row comes first and carries a "You" tag, so with several
 * co-organisers it is clear which one you are (`teamMembers`,
 * packages/shared/src/team.ts). Design system v2 (apps/web/DESIGN.md).
 */
export default function TeamPage() {
  const { t, locale } = useLocale();
  const { session } = useAuth();
  const { wedding, setWedding } = useWedding();
  const { profile } = useProfile();
  const { captcha, getCaptchaToken } = useTurnstile();

  const [collaborators, setCollaborators] = useState<CollaboratorWithProfile[] | null>(null);
  const [owner, setOwner] = useState<{ name: string | null; email: string | null } | null>(null);

  const [email, setEmail] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [notice, setInviteNotice] = useState<InviteNotice | null>(null);
  const [asPartner, setAsPartner] = useState(false);
  const [removeBusyId, setRemoveBusyId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const userId = session?.user.id ?? null;
  const isOwner = !!wedding && userId === wedding.owner_id;

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    fetchCollaborators(wedding.id)
      .then((c) => ok && setCollaborators(c))
      .catch(() => ok && setCollaborators([]));
    return () => {
      ok = false;
    };
  }, [wedding]);

  // The owner's own name and email come from their profile and session; a
  // co-organiser asks the database (RLS hides other people's profiles).
  useEffect(() => {
    if (!wedding || isOwner) return;
    let ok = true;
    fetchWeddingOwner(wedding.id)
      .then((o) => ok && setOwner(o))
      .catch(() => ok && setOwner(null));
    return () => {
      ok = false;
    };
  }, [wedding, isOwner]);

  if (!wedding) return null;

  const partnerName = partnerFirstName(wedding);
  const teamCount = 1 + (collaborators?.length ?? 0);
  const members =
    collaborators === null
      ? null
      : teamMembers({
          ownerId: wedding.owner_id,
          ownerName: owner?.name ?? null,
          ownerEmail: owner?.email ?? null,
          ownerFallback: ownerFirstName(wedding) || t.account.title,
          collaborators,
          partner: { collaboratorId: wedding.partner_collaborator_id, name: partnerName },
          me: {
            id: userId,
            email: session?.user.email ?? null,
            name: profile?.full_name ?? null,
          },
        });

  const submitInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) {
      setInviteError(t.plan.inviteInvalid);
      return;
    }
    setInviteBusy(true);
    setInviteError(null);
    setInviteNotice(null);
    try {
      // Only needed to email someone who already has an account. If the
      // challenge fails, still save the invite: the route then reports the mail
      // as not sent, which this page already words as "saved, not sent".
      const captchaToken = await getCaptchaToken().catch(() => undefined);
      const result = await inviteCollaborator(wedding.id, clean, captchaToken);
      setCollaborators((prev) => [...(prev ?? []), result.collaborator]);
      setEmail("");
      setInviteNotice(inviteNotice(result, clean, t.plan));
      if (asPartner && partnerName) {
        setAsPartner(false);
        try {
          setWedding(await updateWedding(wedding.id, { partner_collaborator_id: result.collaborator.id }));
        } catch {
          setInviteNotice({ tone: "warn", text: t.plan.invitePartnerFailed(partnerName) });
        }
      }
    } catch (err) {
      setInviteError(inviteErrorText(err, t.plan));
    } finally {
      setInviteBusy(false);
    }
  };

  const removeTeamMember = async (member: TeamMember) => {
    const collaborator = member.collaborator;
    if (!collaborator) return;
    if (collaborator.status === "active" && !window.confirm(t.plan.removeConfirm(member.name))) {
      return;
    }
    const prev = collaborators;
    setRemoveBusyId(collaborator.id);
    setRemoveError(null);
    setCollaborators((cur) => (cur ?? []).filter((c) => c.id !== collaborator.id));
    try {
      await removeCollaborator(collaborator.id);
      // The database drops the link with the row.
      if (member.isPartner) setWedding({ ...wedding, partner_collaborator_id: null });
    } catch {
      setCollaborators(prev ?? null);
      setRemoveError(t.plan.removeError);
    } finally {
      setRemoveBusyId(null);
    }
  };

  const subLine = (m: TeamMember): string => {
    if (m.role === "owner") return t.plan.ownerSub;
    const c = m.collaborator!;
    if (m.role === "pending")
      return `${m.isPartner ? `${t.account.partnerRole} · ` : ""}${t.plan.pendingSub(timeAgo(c.invited_at, locale))}`;
    return `${m.isPartner ? t.account.partnerRole : t.plan.roles.coOrganiser} · ${t.plan.activeSub(timeAgo(c.joined_at, locale))}`;
  };

  const faceTone = (m: TeamMember): string =>
    m.role === "co-organiser" ? " is-attending" : m.role === "pending" ? " is-pending" : "";

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start" }}>
          <Link href="/account" className="ds-back" aria-label={t.common.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <div style={{ minWidth: 0 }}>
            <h1 className="ds-h1" style={{ fontSize: 30 }}>
              {t.plan.teamTitle}
            </h1>
            <p className="ds-sub" style={{ marginBottom: 0 }}>
              {t.plan.teamSubtitle(teamCount)}
            </p>
          </div>
        </header>

        {members === null ? (
          <ul className="ds-group" aria-busy="true" aria-label={t.common.loading}>
            {[0, 1].map((i) => (
              <li key={i} className="ds-row is-static">
                <span className="ds-skeleton" style={{ width: 38, height: 38, borderRadius: "50%" }} />
                <span style={{ flex: 1, display: "grid", gap: 6 }}>
                  <span className="ds-skeleton" style={{ height: 13, width: "55%" }} />
                  <span className="ds-skeleton" style={{ height: 11, width: "35%" }} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="ds-group" aria-label={t.plan.teamTitle}>
            {members.map((m) => (
              <li key={m.key} className="ds-row is-static" aria-current={m.isYou ? "true" : undefined}>
                <span className={`ds-face${faceTone(m)}`} aria-hidden>
                  {initial(m.name)}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span className="ds-row-title">{m.name}</span>
                    {m.isYou && <span className="ds-you">{t.plan.you}</span>}
                  </span>
                  {teamEmailLine(m) && (
                    <span className="ds-row-sub ds-row-email">{teamEmailLine(m)}</span>
                  )}
                  <span className="ds-row-sub">{subLine(m)}</span>
                </span>
                {isOwner && m.collaborator && (
                  <button
                    type="button"
                    className={m.role === "co-organiser" ? "ds-link is-danger" : "ds-link"}
                    onClick={() => removeTeamMember(m)}
                    disabled={removeBusyId === m.collaborator.id}
                    aria-label={`${
                      m.role === "co-organiser" ? t.plan.removeCoOrganiser : t.plan.cancelInvite
                    }: ${m.name}`}
                    style={{ flexShrink: 0, minHeight: 44 }}
                  >
                    {m.role === "co-organiser" ? t.plan.removeCoOrganiser : t.plan.cancelInvite}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {removeError && <p className="ds-error">{removeError}</p>}

        {isOwner && (
          <section className="ds-card" style={{ marginTop: 18 }} aria-labelledby="team-invite">
            <h2 id="team-invite" className="ds-h2" style={{ margin: 0 }}>
              {t.plan.inviteHelper}
            </h2>
            <p className="ds-quiet" style={{ marginTop: 4 }}>
              {t.plan.inviteBody}
            </p>
            <form onSubmit={submitInvite} style={{ display: "flex", gap: 9, marginTop: 14 }}>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setInviteError(null);
                  setInviteNotice(null);
                }}
                placeholder={t.plan.invitePlaceholder}
                aria-label={t.plan.invitePlaceholder}
                disabled={inviteBusy}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button type="submit" className="ds-btn" disabled={inviteBusy} style={{ flexShrink: 0 }}>
                {inviteBusy ? t.plan.inviteSending : t.common.invite}
              </button>
            </form>
            {partnerName && !wedding.partner_collaborator_id ? (
              <label className="ds-quiet" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, marginTop: 6 }}>
                <input
                  type="checkbox"
                  checked={asPartner}
                  onChange={(e) => setAsPartner(e.target.checked)}
                  disabled={inviteBusy}
                />
                {t.plan.inviteIsPartner(partnerName)}
              </label>
            ) : null}
            {captcha}
            {inviteError && <p className="ds-error">{inviteError}</p>}
            {notice && (
              <p className={notice.tone === "ok" ? "ds-ok" : "ds-warn"}>{notice.text}</p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
