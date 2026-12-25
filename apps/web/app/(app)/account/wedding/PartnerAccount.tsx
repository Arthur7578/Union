"use client";

import React, { useState } from "react";
import type { Wedding } from "@union/shared";
import { Button } from "@/components/ui";
import { inviteCollaborator, updateWedding, type CollaboratorWithProfile } from "@/lib/data";
import { looksLikeEmail } from "@/lib/emailSuggest";
import { useT } from "@/lib/i18n/client";
import { inviteErrorText, inviteNotice } from "@/lib/inviteText";
import { T } from "@/lib/theme";
import { useTurnstile } from "@/lib/turnstile";

const small: React.CSSProperties = { fontSize: 13, color: T.muted, overflowWrap: "anywhere" };
const link: React.CSSProperties = {
  minHeight: 44, padding: 0, border: "none", background: "none", textAlign: "left",
  fontWeight: 600, fontSize: 14, color: T.accentInk, overflowWrap: "anywhere",
};

/**
 * On the partner's card: which account is theirs. Always optional, and Union
 * never guesses. Anyone on the team picks them among the co-organisers already
 * there, or says a linked account is not theirs; only the owner can invite.
 */
export function PartnerAccount({
  wedding, name, collaborators, canInvite, onChange,
}: {
  wedding: Wedding;
  name: string;
  collaborators: CollaboratorWithProfile[];
  /** The owner: only they can add someone to the team. */
  canInvite: boolean;
  /** The wedding as stored, and the co-organiser just invited, if any. */
  onChange: (wedding: Wedding, invited?: CollaboratorWithProfile) => void;
}) {
  const t = useT();
  const a = t.account;
  const { captcha, getCaptchaToken } = useTurnstile();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const linked = wedding.partner_collaborator_id != null;

  const setLink = async (id: string | null, invited?: CollaboratorWithProfile) => {
    onChange(await updateWedding(wedding.id, { partner_collaborator_id: id }), invited);
    setOpen(false);
    setEmail("");
  };
  const act = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      setNote(await fn());
    } catch {
      setError(a.partnerLinkFailed);
    } finally {
      setBusy(false);
    }
  };

  const invite = (e: React.FormEvent) => {
    e.preventDefault();
    const typed = email.trim().toLowerCase();
    if (!looksLikeEmail(typed)) return setError(t.plan.inviteInvalid);
    void act(async () => {
      // Already on the team: nothing to send, only to link.
      const there = collaborators.find((c) => c.email.toLowerCase() === typed);
      if (there) {
        await setLink(there.id);
        return null;
      }
      const captchaToken = await getCaptchaToken().catch(() => undefined);
      let result;
      try {
        result = await inviteCollaborator(wedding.id, typed, captchaToken);
      } catch (err) {
        setError(inviteErrorText(err, t.plan));
        return null;
      }
      try {
        await setLink(result.collaborator.id, result.collaborator);
      } catch {
        // The invite is saved: show them among the team, ready to be linked.
        onChange(wedding, result.collaborator);
        setError(t.plan.invitePartnerFailed(name));
        return null;
      }
      return inviteNotice(result, typed, t.plan).text;
    });
  };

  return (
    <div style={{ marginTop: 6 }}>
      {linked ? (
        <button type="button" style={link} disabled={busy} onClick={() => act(async () => {
          await setLink(null);
          return a.partnerUnlinked(name);
        })}>
          {a.partnerUnlink(name)}
        </button>
      ) : !open ? (
        <button type="button" style={link} onClick={() => { setOpen(true); setNote(null); setError(null); }}>
          {collaborators.length > 0 ? a.partnerLink(name) : a.partnerInvite(name)}
        </button>
      ) : (
        <div style={{ borderTop: `1px solid ${T.line}`, paddingTop: 12, marginTop: 6 }}>
          <div style={small}>{canInvite ? a.partnerLinkHint(name) : a.partnerLinkHintTeam(name)}</div>
          {collaborators.length > 0 ? (
            <>
              <div style={{ fontSize: 13, fontWeight: 600, color: T.ink2, marginTop: 12 }}>{a.partnerOnTeam(name)}</div>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {collaborators.map((c) => (
                  <li key={c.id}>
                    <button type="button" style={link} disabled={busy} onClick={() => act(async () => {
                      await setLink(c.id);
                      return null;
                    })}>
                      {a.partnerChoose(c.email)}
                    </button>
                  </li>
                ))}
              </ul>
              {canInvite ? (
                <div style={{ fontSize: 13, fontWeight: 600, color: T.ink2, margin: "8px 0" }}>{a.partnerInviteByEmail}</div>
              ) : null}
            </>
          ) : null}
          {canInvite ? (
            <form onSubmit={invite} noValidate>
              <div className="field" style={{ margin: "10px 0" }}>
                <label htmlFor="partner-email">{a.partnerEmail(name)}</label>
                <input
                  id="partner-email" type="email" autoComplete="off" value={email} disabled={busy}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }}
                />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <Button variant="secondary" onClick={() => { setOpen(false); setError(null); }} disabled={busy} style={{ flex: 1 }}>
                  {t.common.cancel}
                </Button>
                <Button type="submit" disabled={busy} style={{ flex: 1 }}>
                  {busy ? t.plan.inviteSending : t.common.invite}
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" onClick={() => { setOpen(false); setError(null); }} disabled={busy} style={{ width: "100%", marginTop: 8 }}>
              {t.common.cancel}
            </Button>
          )}
        </div>
      )}
      {captcha}
      <div role="status" style={{ ...small, color: T.ink2 }}>{note}</div>
      {error ? <div className="error" role="alert">{error}</div> : null}
    </div>
  );
}
