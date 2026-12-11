"use client";

import React from "react";
import type { GuestGroup } from "@union/shared";
import type { GuestWithRsvp, NewRelatedGuest } from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import type { GroupChip } from "@/components/GroupPicker";
import { NewRelativeForm } from "@/components/NewRelativeForm";

/**
 * One relative on the add-guest form: a guest already on the list (`link`)
 * or someone typed in to be created with them (`new`). All are submitted
 * together with the guest.
 */
export type LinkedEntry = { kind: "link"; guest: GuestWithRsvp } | { kind: "new"; data: NewRelatedGuest };

/** A typed name split as a new guest's first and last name. */
export function relativeFromName(name: string): NewRelatedGuest {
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
 * A relationship on the add-guest form (partner, parents or children): the
 * relatives chosen so far, as tags or as forms for new ones, then whatever
 * the caller passes to add another (the search box).
 */
export function LinkedRelatives({
  id,
  label,
  hint,
  entries,
  onRemove,
  onUpdate,
  ageLabel,
  allGroups,
  onCreateGroup,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  entries: LinkedEntry[];
  onRemove: (idx: number) => void;
  onUpdate: (idx: number, patch: Partial<NewRelatedGuest>) => void;
  ageLabel?: string;
  allGroups: GuestGroup[];
  onCreateGroup: (name: string) => Promise<GroupChip>;
  children: React.ReactNode;
}) {
  const t = useT();
  const n = t.guests.newGuest;
  const links = entries.flatMap((e, idx) => (e.kind === "link" ? [{ e, idx }] : []));
  return (
    <div role="group" aria-labelledby={id} className="ds-form-field">
      <span id={id} className="ds-label">
        {label}
      </span>
      {links.length > 0 && (
        <ul className="ds-tags" style={{ marginBottom: 8 }}>
          {links.map(({ e, idx }) => {
            const name = `${e.guest.first_name} ${e.guest.last_name ?? ""}`.trim();
            return (
              <li key={`link-${e.guest.id}`} className="ds-tag">
                <span style={{ fontWeight: 600 }}>{name}</span>
                <button type="button" aria-label={n.remove(name)} onClick={() => onRemove(idx)}>
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {entries.map((e, idx) =>
        e.kind === "new" ? (
          <div key={`new-${idx}`} style={{ marginBottom: 8 }}>
            <p className="ds-hint" style={{ margin: "0 2px 6px" }}>
              {n.newDraft}
            </p>
            <NewRelativeForm
              value={e.data}
              onChange={(patch) => onUpdate(idx, patch)}
              onRemove={() => onRemove(idx)}
              ageLabel={ageLabel}
              allGroups={allGroups}
              onCreateGroup={onCreateGroup}
              suggestedRoles={t.guests.suggestedRoles}
              autoFocus
            />
          </div>
        ) : null,
      )}
      {children}
      <p className="ds-hint">{hint}</p>
    </div>
  );
}
