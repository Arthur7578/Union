"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { GuestGroup } from "@union/shared";
import {
  addGuestRelationship,
  createGuestWithLinks,
  removeGuestRelationship,
  type GuestLink,
  type GuestWithRsvp,
  type NewRelatedGuest,
} from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import type { GroupChip } from "@/components/GroupPicker";
import { NewRelativeForm } from "@/components/NewRelativeForm";
import { RelationshipCombobox } from "@/components/RelationshipCombobox";

type Relation = "partner" | "child" | "parent";

/** A typed name split as a new guest's first and last name. */
function draftFrom(name: string): NewRelatedGuest {
  const parts = name.trim().split(/\s+/);
  return {
    first_name: parts[0] ?? "",
    last_name: parts.length > 1 ? parts.slice(1).join(" ") : null,
    email: null,
    phone: null,
    age_years: null,
    role: null,
    notes: null,
    group_chips: [],
  };
}

/**
 * Who the guest comes with: their partner, children and parents, linked to
 * guests already on the list or created here in one go.
 */
export function RelationshipsSection({
  guest,
  weddingId,
  links,
  linksFailed,
  otherGuests,
  allGroups,
  onCreateGroup,
  onChanged,
}: {
  guest: GuestWithRsvp;
  weddingId: string;
  links: GuestLink[];
  linksFailed: boolean;
  otherGuests: GuestWithRsvp[];
  allGroups: GuestGroup[];
  onCreateGroup: (name: string) => Promise<GroupChip>;
  /** After a link or a new guest: reload the links (and the list, when `others`). */
  onChanged: (others: boolean) => Promise<void>;
}) {
  const t = useT();
  const l = t.guests.record.links;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasPartner = links.some((x) => x.kind === "partner_of");

  const run = async (write: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await write();
      await onChanged(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const link = (relation: Relation, otherId: string) =>
    run(
      () =>
        addGuestRelationship({
          wedding_id: weddingId,
          // A parent link points from the parent to the child.
          from_guest: relation === "parent" ? otherId : guest.id,
          to_guest: relation === "parent" ? guest.id : otherId,
          kind: relation === "partner" ? "partner_of" : "parent_of",
        }),
      l.linkError,
    );

  const unlink = (x: GuestLink) =>
    run(
      () =>
        removeGuestRelationship({
          from_guest: x.direction === "outgoing" ? guest.id : x.guest.id,
          to_guest: x.direction === "outgoing" ? x.guest.id : guest.id,
          kind: x.kind,
        }),
      l.removeError,
    );

  const relationOf = (x: GuestLink) => (x.kind === "partner_of" ? l.partner : x.direction === "outgoing" ? l.child : l.parent);
  const nameOf = (x: GuestLink) => `${x.guest.first_name} ${x.guest.last_name ?? ""}`.trim();

  return (
    <section aria-labelledby="rec-links">
      <h2 id="rec-links" className="ds-h2">
        {l.title}
      </h2>
      <div className="ds-card">
        {(linksFailed || error) && (
          <p role="alert" className="ds-error" style={{ marginTop: 0, marginBottom: 10 }}>
            {error ?? l.loadError}
          </p>
        )}
        {links.length === 0 && !linksFailed ? (
          <p className="ds-quiet" style={{ marginBottom: 14 }}>
            {l.none}
          </p>
        ) : (
          <ul className="ds-tags">
            {links.map((x) => (
              <li key={`${x.direction}-${x.kind}-${x.guest.id}`} className="ds-tag">
                <b>{relationOf(x)}</b>
                <Link href={`/guests/${x.guest.id}`}>{nameOf(x)}</Link>
                <button type="button" onClick={() => void unlink(x)} disabled={busy} aria-label={l.removeLink(nameOf(x))}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <div style={{ display: "grid", gap: 14 }}>
          {hasPartner ? (
            <p className="ds-hint" style={{ margin: 0 }}>
              {l.hasPartner}
            </p>
          ) : (
            <AddRelative
              relation="partner"
              guest={guest}
              weddingId={weddingId}
              candidates={otherGuests}
              excludeIds={[]}
              allGroups={allGroups}
              onCreateGroup={onCreateGroup}
              onPick={(id) => void link("partner", id)}
              onCreated={() => onChanged(true)}
            />
          )}
          <AddRelative
            relation="child"
            guest={guest}
            weddingId={weddingId}
            candidates={otherGuests}
            excludeIds={links.filter((x) => x.kind === "parent_of" && x.direction === "outgoing").map((x) => x.guest.id)}
            allGroups={allGroups}
            onCreateGroup={onCreateGroup}
            onPick={(id) => void link("child", id)}
            onCreated={() => onChanged(true)}
          />
          <AddRelative
            relation="parent"
            guest={guest}
            weddingId={weddingId}
            candidates={otherGuests}
            excludeIds={links.filter((x) => x.kind === "parent_of" && x.direction === "incoming").map((x) => x.guest.id)}
            allGroups={allGroups}
            onCreateGroup={onCreateGroup}
            onPick={(id) => void link("parent", id)}
            onCreated={() => onChanged(true)}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * One relationship to add: type a name to pick a guest already on the list,
 * or open the full form for someone new, created and linked on save.
 */
function AddRelative({
  relation,
  guest,
  weddingId,
  candidates,
  excludeIds,
  allGroups,
  onCreateGroup,
  onPick,
  onCreated,
}: {
  relation: Relation;
  guest: GuestWithRsvp;
  weddingId: string;
  candidates: GuestWithRsvp[];
  excludeIds: string[];
  allGroups: GuestGroup[];
  onCreateGroup: (name: string) => Promise<GroupChip>;
  onPick: (guestId: string) => void;
  onCreated: () => Promise<void>;
}) {
  const t = useT();
  const l = t.guests.record.links;
  const [draft, setDraft] = useState<NewRelatedGuest | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = {
    partner: { title: l.addPartner, search: l.searchPartner, save: l.savePartner },
    child: { title: l.addChild, search: l.searchChild, save: l.saveChild },
    parent: { title: l.addParent, search: l.searchParent, save: l.saveParent },
  }[relation];
  const titleId = `rec-add-${relation}`;

  const save = async () => {
    if (!draft || !draft.first_name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const chips = draft.group_chips ?? [];
      const created = await createGuestWithLinks({
        wedding_id: weddingId,
        first_name: draft.first_name.trim(),
        last_name: draft.last_name ?? null,
        email: draft.email ?? null,
        phone: draft.phone ?? null,
        age_years: draft.age_years ?? null,
        role: draft.role ?? null,
        notes: draft.notes ?? null,
        primary_group: chips[0]?.name ?? null,
        group_ids: chips.map((c) => c.id),
        // A partner and a child are linked in the same transaction.
        ...(relation === "partner" ? { partner_id: guest.id } : {}),
        ...(relation === "child" ? { parent_ids: [guest.id] } : {}),
      });
      // create_guest_with_links has no slot for "parent of an existing
      // guest": the edge is a second write.
      if (relation === "parent") {
        await addGuestRelationship({ wedding_id: weddingId, from_guest: created.id, to_guest: guest.id, kind: "parent_of" });
      }
      await onCreated();
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : l.addError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="group" aria-labelledby={titleId} style={{ display: "grid", gap: 6 }}>
      <span id={titleId} className="ds-label" style={{ margin: "0 2px" }}>
        {copy.title}
      </span>
      {draft ? (
        <div style={{ display: "grid", gap: 10 }}>
          <NewRelativeForm
            value={draft}
            onChange={(patch) => setDraft((prev) => (prev ? { ...prev, ...patch } : prev))}
            autoFocus
            ageLabel={relation === "child" ? l.childAge : undefined}
            allGroups={allGroups}
            onCreateGroup={onCreateGroup}
            suggestedRoles={t.guests.suggestedRoles}
          />
          {error && (
            <p role="alert" className="ds-error">
              {error}
            </p>
          )}
          <div className="ds-actions">
            <button
              type="button"
              className="ds-btn is-small"
              onClick={() => void save()}
              disabled={busy || !draft.first_name.trim()}
              style={{ flex: 1 }}
            >
              {busy ? l.adding : copy.save}
            </button>
            <button
              type="button"
              className="ds-btn is-ghost is-small"
              onClick={() => {
                setDraft(null);
                setError(null);
              }}
              disabled={busy}
            >
              {l.cancel}
            </button>
          </div>
        </div>
      ) : (
        <RelationshipCombobox
          label=""
          placeholder={copy.search}
          guests={candidates}
          excludeIds={excludeIds}
          onPickExisting={(g) => onPick(g.id)}
          onStartCreate={(name) => setDraft(draftFrom(name))}
        />
      )}
    </div>
  );
}
