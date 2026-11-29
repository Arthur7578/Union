"use client";

import React, { useEffect, useState } from "react";
import { T, alpha } from "@/lib/theme";
import { BackHeader } from "@/components/BackHeader";
import { Card, SectionLabel, Button, Avatar, StatusPill, Loading } from "@/components/ui";
import { Spark } from "@/components/icons";
import { useWedding } from "@/lib/wedding";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useLocale } from "@/lib/i18n/client";
import { useTurnstile } from "@/lib/turnstile";
import { initial, timeAgo } from "@/lib/format";
import {
  fetchCollaborators,
  inviteCollaborator,
  removeCollaborator,
  fetchActivity,
  type CollaboratorWithProfile,
} from "@/lib/data";
import type { ActivityActionKey, ActivityLogEntry, Autonomy } from "@union/shared";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function TeamPage() {
  const { t, locale } = useLocale();
  const { session } = useAuth();
  const { wedding } = useWedding();
  const { profile } = useProfile();
  const { captcha, getCaptchaToken } = useTurnstile();

  const [collaborators, setCollaborators] = useState<CollaboratorWithProfile[] | null>(null);
  const [activity, setActivity] = useState<ActivityLogEntry[] | null>(null);

  const [email, setEmail] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<
    { tone: "ok" | "warn"; text: string } | null
  >(null);
  const [removeBusyId, setRemoveBusyId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    fetchCollaborators(wedding.id)
      .then((c) => ok && setCollaborators(c))
      .catch(() => ok && setCollaborators([]));
    fetchActivity(wedding.id)
      .then((a) => ok && setActivity(a))
      .catch(() => ok && setActivity([]));
    return () => {
      ok = false;
    };
  }, [wedding]);

  if (!wedding) return null;

  const isOwner = session?.user.id === wedding.owner_id;
  const ownerName =
    (isOwner ? profile?.full_name : null) || wedding.partner_one || t.account.title;
  const teamCount = 1 + (collaborators?.length ?? 0);

  const refreshActivity = () => {
    fetchActivity(wedding.id)
      .then(setActivity)
      .catch(() => {});
  };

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
      // The row always saves; the mail is the part that can fail on its own,
      // so say which of the two actually happened rather than a bare "done".
      setInviteNotice(
        result.delivered
          ? { tone: "ok", text: t.plan.inviteSent(clean) }
          : {
              tone: "warn",
              text:
                result.failure === "rate_limited"
                  ? t.plan.inviteSavedRateLimited
                  : t.plan.inviteSavedNotSent,
            },
      );
      refreshActivity();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setInviteError(
        message === "Already invited."
          ? t.plan.inviteDuplicate
          : message === "Can't invite yourself."
            ? t.plan.inviteSelf
            : t.plan.inviteError,
      );
    } finally {
      setInviteBusy(false);
    }
  };

  const removeTeamMember = async (collaborator: CollaboratorWithProfile) => {
    const name = collaborator.profile_full_name || collaborator.email;
    if (
      collaborator.status === "active" &&
      !window.confirm(t.plan.removeConfirm(name))
    ) {
      return;
    }
    const prev = collaborators;
    setRemoveBusyId(collaborator.id);
    setRemoveError(null);
    setCollaborators((cur) => (cur ?? []).filter((c) => c.id !== collaborator.id));
    try {
      await removeCollaborator(collaborator.id);
    } catch {
      setCollaborators(prev ?? null);
      setRemoveError(t.plan.removeError);
    } finally {
      setRemoveBusyId(null);
    }
  };

  // How much Union does on its own is set from Account › Union; the labels
  // are still needed here to word that change in the activity feed.
  const AUTONOMY_LABEL: Record<Autonomy, string> = {
    ask: t.plan.autonomyAsk,
    suggest: t.plan.autonomySuggest,
    auto: t.plan.autonomyAuto,
  };

  const activityAction = (entry: ActivityLogEntry): string => {
    const payload =
      entry.action_data &&
      typeof entry.action_data === "object" &&
      !Array.isArray(entry.action_data)
        ? entry.action_data
        : {};
    const textValue = (key: string) => {
      const value = payload[key];
      return typeof value === "string" ? value : "";
    };

    switch (entry.action_key as ActivityActionKey) {
      case "guest_added": {
        const guestName = textValue("guest_name");
        return guestName ? t.plan.activityGuestAdded(guestName) : entry.action_text;
      }
      case "rsvp_attending":
        return t.plan.activityRsvpAttending;
      case "rsvp_maybe":
        return t.plan.activityRsvpMaybe;
      case "rsvp_declined":
        return t.plan.activityRsvpDeclined;
      case "collaborator_invited": {
        const invitedEmail = textValue("email");
        return invitedEmail
          ? t.plan.activityCollaboratorInvited(invitedEmail)
          : entry.action_text;
      }
      case "collaborator_joined":
        return t.plan.activityCollaboratorJoined;
      case "autonomy_changed": {
        const level = textValue("level") as Autonomy;
        const label = AUTONOMY_LABEL[level];
        return label ? t.plan.activityAutonomyChanged(label) : entry.action_text;
      }
      default:
        return entry.action_text;
    }
  };

  return (
    <main className="u-main">
      <BackHeader
        title={t.plan.teamTitle}
        subtitle={t.plan.teamSubtitle(teamCount)}
        fallback="/account"
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Card style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 15px" }}>
          <Avatar letter={initial(ownerName)} tint="accent" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>
              {ownerName}{" "}
              {isOwner && (
                <span style={{ fontWeight: 400, color: T.faint }}>· {t.plan.you}</span>
              )}
            </div>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{t.plan.ownerSub}</div>
          </div>
          <StatusPill tone="accent">{t.plan.roles.owner}</StatusPill>
        </Card>

        {collaborators === null ? (
          <Loading />
        ) : (
          collaborators.map((c) => {
            const active = c.status === "active";
            const name = c.profile_full_name || c.email;
            const when = timeAgo(active ? c.joined_at : c.invited_at, locale);
            return (
              <Card
                key={c.id}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 15px" }}
              >
                <Avatar letter={initial(name)} tint={active ? "green" : "amber"} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 14.5,
                      color: T.ink,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {name}{" "}
                    {c.user_id === session?.user.id && (
                      <span style={{ fontWeight: 400, color: T.faint }}>· {t.plan.you}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>
                    {active ? t.plan.activeSub(when) : t.plan.pendingSub(when)}
                  </div>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => removeTeamMember(c)}
                    disabled={removeBusyId === c.id}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: T.muted,
                      cursor: "pointer",
                      fontSize: 12.5,
                      fontWeight: 600,
                      padding: "4px 2px",
                      flexShrink: 0,
                    }}
                  >
                    {active ? t.plan.removeCoOrganiser : t.plan.cancelInvite}
                  </button>
                )}
                <StatusPill tone={active ? "green" : "amber"}>
                  {active ? t.plan.roles.coOrganiser : t.plan.roles.pending}
                </StatusPill>
              </Card>
            );
          })
        )}
      </div>
      {removeError && (
        <div className="error" style={{ marginTop: 10 }}>
          {removeError}
        </div>
      )}

      {/* Invite */}
      {isOwner && (
        <div
          style={{
            marginTop: 14,
            borderRadius: 20,
            background: T.heroGradient,
            padding: "16px 16px 15px",
            boxShadow: `inset 0 1px 0 ${alpha(T.white, 0.7)}`,
          }}
        >
          <div className="u-serif" style={{ fontWeight: 600, fontSize: 19, color: T.ink }}>
            {t.plan.inviteHelper}
          </div>
          <div style={{ fontSize: 13, color: T.ink2, marginTop: 4, lineHeight: 1.45 }}>
            {t.plan.inviteBody}
          </div>
          <form onSubmit={submitInvite} style={{ display: "flex", gap: 9, marginTop: 13 }}>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setInviteError(null);
                setInviteNotice(null);
              }}
              placeholder={t.plan.invitePlaceholder}
              disabled={inviteBusy}
              style={{ flex: 1, minHeight: 44 }}
            />
            <Button type="submit" disabled={inviteBusy} style={{ flexShrink: 0 }}>
              {inviteBusy ? t.plan.inviteSending : t.common.invite}
            </Button>
          </form>
          {captcha}
          {inviteError && (
            <div style={{ fontSize: 12.5, color: T.accentInk, marginTop: 8 }}>{inviteError}</div>
          )}
          {inviteNotice && (
            <div
              style={{
                fontSize: 12.5,
                color: inviteNotice.tone === "ok" ? T.ink2 : T.accentInk,
                marginTop: 8,
                lineHeight: 1.45,
              }}
            >
              {inviteNotice.text}
            </div>
          )}
        </div>
      )}

      {/* Activity */}
      <SectionLabel>{t.plan.whoDidWhat}</SectionLabel>
      {activity === null ? (
        <Loading />
      ) : activity.length === 0 ? (
        <div style={{ fontSize: 13.5, color: T.faint, padding: "0 4px" }}>
          {t.plan.activityEmpty}
        </div>
      ) : (
        <div style={{ position: "relative", paddingLeft: 26 }}>
          <div
            style={{
              position: "absolute",
              left: 8,
              top: 6,
              bottom: 12,
              width: 2,
              background: alpha(T.ink, 0.08),
            }}
          />
          {activity.map((a) => (
            <div key={a.id} style={{ position: "relative", paddingBottom: 17 }}>
              <span
                style={{
                  position: "absolute",
                  left: a.actor_kind === "union" ? -25 : -24,
                  top: a.actor_kind === "union" ? 0 : 1,
                  width: a.actor_kind === "union" ? 19 : 17,
                  height: a.actor_kind === "union" ? 19 : 17,
                  borderRadius: "50%",
                  background: a.actor_kind === "union" ? T.accentSoft : T.accentPink,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: T.serif,
                  fontWeight: 600,
                  fontSize: 10,
                  color: T.accentInk,
                }}
              >
                {a.actor_kind === "union" ? (
                  <Spark size={11} color={T.accent} />
                ) : (
                  a.actor_label.charAt(0)
                )}
              </span>
              <div style={{ fontWeight: 500, fontSize: 14, color: T.ink, lineHeight: 1.4 }}>
                <b style={{ fontWeight: 600 }}>{a.actor_label}</b> {activityAction(a)}
              </div>
              <div style={{ fontSize: 12, color: T.faint, marginTop: 2 }}>
                {timeAgo(a.created_at, locale)}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
