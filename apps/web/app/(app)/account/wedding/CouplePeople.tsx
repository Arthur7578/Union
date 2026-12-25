"use client";

import React, { useEffect, useState } from "react";
import { couplePeople, isOtherName, type CouplePerson, type Wedding } from "@union/shared";
import { Avatar, Button, Card, SectionLabel } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchCollaborators, fetchCoupleTies, fetchWeddingOwner, swapPartners, updatePartnerName, type CollaboratorWithProfile,
} from "@/lib/data";
import { initial } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { T } from "@/lib/theme";
import { PartnerAccount } from "./PartnerAccount";

const small: React.CSSProperties = { fontSize: 13, color: T.muted, overflowWrap: "anywhere" };

/**
 * The couple as two people, not two text fields: guests' family ties and a
 * chair belong to each of them, so typing one name over the other would hand
 * these to the wrong person. The order has its own button, and a name is only
 * opened to be corrected. Each change is stored at once, apart from the form.
 */
export function CouplePeople({ wedding, onChange }: { wedding: Wedding; onChange: (wedding: Wedding) => void }) {
  const t = useT();
  const { session } = useAuth();
  const isMe = session?.user.id === wedding.owner_id;
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [ties, setTies] = useState<(string | null)[]>([]);
  const [team, setTeam] = useState<CollaboratorWithProfile[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Details on the cards: without them the names still show and can change.
  useEffect(() => {
    if (isMe) return;
    let ok = true;
    fetchWeddingOwner(wedding.id).then((o) => ok && setOwnerEmail(o?.email ?? null), () => {});
    return () => {
      ok = false;
    };
  }, [wedding.id, isMe]);
  useEffect(() => {
    let ok = true;
    fetchCoupleTies(wedding.id).then((x) => ok && setTies(x), () => {});
    return () => {
      ok = false;
    };
  }, [wedding.id]);

  useEffect(() => {
    let ok = true;
    fetchCollaborators(wedding.id).then((x) => ok && setTeam(x), () => {});
    return () => {
      ok = false;
    };
  }, [wedding.id]);
  const partner = team?.find((c) => c.id === wedding.partner_collaborator_id) ?? null;
  const partnerIsMe = partner !== null && partner.user_id === session?.user.id;
  const roleOf = (person: CouplePerson) => {
    if (person.isOwner) return isMe ? t.account.ownerYou : t.account.ownerRole;
    if (!partner) return t.account.partnerRole;
    if (partnerIsMe) return t.account.partnerYou;
    if (partner.status !== "active") return t.account.partnerInvited;
    return isMe ? t.account.partnerJoined : t.account.partnerRole;
  };

  const people = couplePeople(wedding, ties);

  const swap = async () => {
    setNote(null);
    setError(null);
    setBusy(true);
    try {
      const swapped = await swapPartners(wedding.id);
      // The server's order may differ from this screen's if someone else swapped.
      if (swapped.owner_partner !== wedding.owner_partner)
        setTies((all) => all.map((to) => (to === "one" ? "two" : to === "two" ? "one" : to)));
      onChange({ ...wedding, ...swapped });
      setNote(t.account.orderSaved(`${swapped.partner_one} & ${swapped.partner_two}`));
    } catch {
      setError(t.account.orderFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="couple-heading">
      <SectionLabel>
        <span id="couple-heading">{t.account.coupleHeading}</span>
      </SectionLabel>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
        {people.map((person, i) => (
          <PersonCard
            // The person, not the place: a card moves with its owner.
            key={person.isOwner ? "owner" : "partner"}
            person={person}
            other={people[1 - i].name}
            place={i === 0 ? t.account.shownFirst : t.account.shownSecond}
            email={person.isOwner ? (isMe ? session?.user.email : ownerEmail) ?? null : partner?.email ?? null}
            role={roleOf(person)}
            busy={busy}
            onSave={async (name) => {
              setNote(null);
              onChange(await updatePartnerName(wedding, person.slot, name));
            }}
          >
            {!person.isOwner && person.name && team ? (
              <PartnerAccount
                wedding={wedding}
                name={person.name}
                collaborators={team}
                canInvite={isMe}
                onChange={(next, invited) => {
                  if (invited) setTeam((all) => [...(all ?? []).filter((c) => c.id !== invited.id), invited]);
                  if (next !== wedding) onChange(next);
                }}
              />
            ) : null}
          </PersonCard>
        ))}
      </ul>
      {people[0].name && people[1].name ? (
        <div style={{ marginTop: 12 }}>
          <Button variant="secondary" onClick={swap} disabled={busy} style={{ width: "100%" }}>
            {t.account.swapOrder}
          </Button>
          <div style={{ ...small, marginTop: 6 }}>{t.account.swapOrderHint}</div>
        </div>
      ) : null}
      <div role="status" style={{ fontSize: 13, fontWeight: 600, color: T.ink2, marginTop: note ? 6 : 0 }}>
        {note}
      </div>
      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}
    </section>
  );
}

function PersonCard({
  person, other, place, email, role, busy, onSave, children,
}: {
  person: CouplePerson;
  other: string | null;
  place: string;
  email: string | null;
  role: string;
  busy: boolean;
  onSave: (name: string) => Promise<void>;
  children?: React.ReactNode;
}) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { name, isOwner, ties } = person;
  const id = `name-${isOwner ? "owner" : "partner"}`;

  const close = () => {
    setDraft(null);
    setError(null);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const typed = (draft ?? "").trim();
    if (!typed) return setError(t.account.nameMissing);
    if (isOtherName(typed, other)) return setError(t.account.nameIsOther(typed));
    setSaving(true);
    setError(null);
    try {
      await onSave(typed);
      close();
    } catch {
      setError(t.account.nameFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li>
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Avatar letter={name ? initial(name) : "+"} tint={isOwner ? "accent" : "green"} size={44} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: T.accentInk }}>{place}</div>
            <div style={{ fontSize: 17, fontWeight: 600, color: T.ink, overflowWrap: "anywhere" }}>
              {name ?? t.account.partnerNotSet}
            </div>
            {email ? <div style={small}>{email}</div> : null}
            <div style={small}>{role}</div>
            {name && ties > 0 ? <div style={small}>{t.account.tiedGuests(ties, name)}</div> : null}
          </div>
          {draft === null ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setDraft(name ?? "")}
              aria-label={name ? t.account.correctNameOf(name) : undefined}
              style={{ minHeight: 44, padding: "0 6px", border: "none", background: "none", fontWeight: 600, fontSize: 14, color: T.accentInk }}
            >
              {name ? t.account.correctName : t.account.addName}
            </button>
          ) : null}
        </div>
        {draft !== null ? (
          <form onSubmit={save} noValidate style={{ marginTop: 12 }}>
            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor={id}>{name ? t.account.nameOf(name) : t.account.partnerNameLabel}</label>
              <input
                id={id}
                type="text"
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={`${id}-help`}
              />
              <div id={`${id}-help`}>
                {name ? <div style={{ ...small, marginTop: 6 }}>{t.account.correctNameHint(name)}</div> : null}
                {error ? (
                  <div className="error" role="alert">
                    {error}
                  </div>
                ) : null}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <Button variant="secondary" onClick={close} disabled={saving} style={{ flex: 1 }}>
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={saving || busy} style={{ flex: 1 }}>
                {saving ? t.common.saving : t.account.saveName}
              </Button>
            </div>
          </form>
        ) : (
          children
        )}
      </Card>
    </li>
  );
}
