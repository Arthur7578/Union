"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { GuestGroup } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import {
  addGuestGroup,
  addGuestRelationship,
  createGuestWithLinks,
  fetchGuestGroups,
  fetchGuests,
  type GuestWithRsvp,
  type NewRelatedGuest,
} from "@/lib/data";
import { ChevronLeft } from "@/components/icons";
import { GroupPicker, type GroupChip } from "@/components/GroupPicker";
import { RelationshipCombobox } from "@/components/RelationshipCombobox";
import { PhoneField } from "@/components/PhoneField";
import { useT } from "@/lib/i18n/client";
import { groupLinkNameClash } from "@/lib/guestNames";
import { parseAge } from "@/lib/guestRecord";
import { LinkedRelatives, relativeFromName, type LinkedEntry } from "./LinkedRelatives";

const isLink = (e: LinkedEntry): e is Extract<LinkedEntry, { kind: "link" }> => e.kind === "link";
const isNew = (e: LinkedEntry): e is Extract<LinkedEntry, { kind: "new" }> => e.kind === "new";

/**
 * Add one guest, with their partner, parents and children: picked from the
 * list or typed in as new guests, all created together. Many guests at once
 * go through the import instead.
 */
export default function NewGuestPage() {
  const t = useT();
  const n = t.guests.newGuest;
  const { wedding } = useWedding();
  const router = useRouter();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "", age: "", role: "", notes: "" });
  const set = <K extends keyof typeof form>(key: K, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const [partner, setPartner] = useState<LinkedEntry | null>(null);
  const [parents, setParents] = useState<LinkedEntry[]>([]);
  const [children, setChildren] = useState<LinkedEntry[]>([]);

  const [allGroups, setAllGroups] = useState<GuestGroup[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<GroupChip[]>([]);
  const [existingGuests, setExistingGuests] = useState<GuestWithRsvp[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    Promise.all([fetchGuestGroups(wedding.id), fetchGuests(wedding.id)]).then(
      ([gs, guests]) => {
        if (!ok) return;
        setAllGroups(gs);
        setExistingGuests(guests);
      },
      () => {},
    );
    return () => {
      ok = false;
    };
  }, [wedding]);

  if (!wedding) return null;

  // Two guests the group link can't tell apart get stuck at "contact the
  // couple": say so while there's still a last name to add.
  const nameClash = groupLinkNameClash(existingGuests, form.first_name, form.last_name);

  // Nobody twice: a guest already in one slot isn't offered in another.
  const excludedFor = (self: LinkedEntry[]): string[] => {
    const ids = new Set<string>();
    for (const e of [...(partner ? [partner] : []), ...parents, ...children, ...self]) if (isLink(e)) ids.add(e.guest.id);
    return [...ids];
  };

  const updateAt = (setter: React.Dispatch<React.SetStateAction<LinkedEntry[]>>) => (idx: number, patch: Partial<NewRelatedGuest>) =>
    setter((prev) => prev.map((e, i) => (i === idx && isNew(e) ? { ...e, data: { ...e.data, ...patch } } : e)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      // create_guest_with_links takes the guest's partner and new children,
      // not new parents (the guest is the child there): each new parent is
      // created first and joins parent_ids.
      const newParentIds: string[] = [];
      for (const np of parents.filter(isNew)) {
        const chips = np.data.group_chips ?? [];
        const created = await createGuestWithLinks({
          wedding_id: wedding.id,
          first_name: np.data.first_name.trim(),
          last_name: np.data.last_name ?? null,
          email: np.data.email ?? null,
          phone: np.data.phone ?? null,
          age_years: np.data.age_years ?? null,
          role: np.data.role ?? null,
          notes: np.data.notes ?? null,
          primary_group: chips[0]?.name ?? null,
          group_ids: chips.map((c) => c.id),
        });
        newParentIds.push(created.id);
      }

      const created = await createGuestWithLinks({
        wedding_id: wedding.id,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        age_years: parseAge(form.age),
        role: form.role.trim() || null,
        notes: form.notes.trim() || null,
        primary_group: selectedGroups[0]?.name ?? null,
        group_ids: selectedGroups.slice(1).map((g) => g.id),
        parent_ids: [...parents.filter(isLink).map((p) => p.guest.id), ...newParentIds],
        partner_id: partner && isLink(partner) ? partner.guest.id : null,
        new_partner: partner && isNew(partner) ? partner.data : null,
        new_children: children.filter(isNew).map((c) => c.data),
      });
      // Children already on the list are linked once the guest exists.
      for (const c of children.filter(isLink)) {
        await addGuestRelationship({ wedding_id: wedding.id, from_guest: created.id, to_guest: c.guest.id, kind: "parent_of" });
      }
      router.replace("/guests");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.guests.errAdd);
      setBusy(false);
    }
  };

  const createGroup = async (name: string): Promise<GroupChip> => {
    const created = await addGuestGroup({ wedding_id: wedding.id, name });
    setAllGroups((prev) => [...prev, created]);
    return { id: created.id, name: created.name, color: created.color };
  };

  const blankNew = (e: LinkedEntry) => isNew(e) && !e.data.first_name.trim();
  const disableSubmit = busy || !form.first_name.trim() || (partner !== null && blankNew(partner)) || parents.some(blankNew) || children.some(blankNew);

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start", marginBottom: 6 }}>
          <Link href="/guests" className="ds-back" aria-label={n.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <h1 className="ds-h1" style={{ fontSize: 30 }}>
            {t.guests.addTitle}
          </h1>
        </header>
        <p className="ds-quiet" style={{ margin: "0 2px 4px" }}>
          {t.guests.addSubtitle}
        </p>
        <p style={{ margin: "0 2px 18px" }}>
          <Link href="/guests/import" className="ds-link">
            {t.guests.importList.fromNew}
          </Link>
        </p>

        <form onSubmit={submit} className="ds-card">
          <div className="ds-pair">
            <div className="ds-form-field">
              <label htmlFor="fn" className="ds-label">
                {t.guests.fields.firstName}
              </label>
              <input
                id="fn"
                type="text"
                required
                value={form.first_name}
                onChange={(e) => set("first_name", e.target.value)}
                placeholder={t.guests.placeholders.firstName}
              />
            </div>
            <div className="ds-form-field">
              <label htmlFor="ln" className="ds-label">
                {t.guests.fields.lastName}
              </label>
              <input
                id="ln"
                type="text"
                value={form.last_name}
                onChange={(e) => set("last_name", e.target.value)}
                placeholder={t.guests.placeholders.lastName}
              />
            </div>
          </div>
          {nameClash && (
            <p role="status" className="ds-banner" style={{ marginTop: -6 }}>
              {t.guestNames.duplicateFirstName(nameClash.first_name)}
            </p>
          )}
          <div className="ds-form-field">
            <label htmlFor="em" className="ds-label">
              {t.guests.fields.email}
            </label>
            <input id="em" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder={t.guests.placeholders.email} />
          </div>
          <div className="ds-form-field">
            <label htmlFor="ph" className="ds-label">
              {t.guests.fields.phone}
            </label>
            <PhoneField id="ph" value={form.phone} onChange={(v) => set("phone", v)} placeholder={t.guests.placeholders.phone} />
          </div>
          <div className="ds-form-field">
            <label htmlFor="ag" className="ds-label">
              {n.age}
            </label>
            <input
              id="ag"
              type="number"
              min={0}
              max={130}
              value={form.age}
              onChange={(e) => set("age", e.target.value)}
              placeholder={n.agePlaceholder}
              aria-describedby="ag-hint"
            />
            <p id="ag-hint" className="ds-hint">
              {n.ageHint}
            </p>
          </div>
          <div className="ds-form-field">
            <span className="ds-label">{t.guests.fields.group}</span>
            <GroupPicker
              allGroups={allGroups}
              selected={selectedGroups}
              onSelect={(g) => setSelectedGroups((prev) => (prev.some((p) => p.id === g.id) ? prev : [...prev, g]))}
              onDeselect={(g) => setSelectedGroups((prev) => prev.filter((p) => p.id !== g.id))}
              onCreate={createGroup}
            />
          </div>
          <div className="ds-form-field">
            <label htmlFor="rl" className="ds-label">
              {t.guests.fields.role}
            </label>
            <input id="rl" type="text" list="rl-list" value={form.role} onChange={(e) => set("role", e.target.value)} placeholder={t.guests.placeholders.role} />
            <datalist id="rl-list">
              {t.guests.suggestedRoles.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>
          <div className="ds-form-field">
            <label htmlFor="nt" className="ds-label">
              {t.guests.fields.notes}
            </label>
            <textarea id="nt" value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t.guests.placeholders.notes} rows={3} />
          </div>

          <LinkedRelatives
            id="new-partner"
            label={n.partner}
            hint={n.partnerHint}
            entries={partner ? [partner] : []}
            onRemove={() => setPartner(null)}
            onUpdate={(_, patch) => setPartner((prev) => (prev && isNew(prev) ? { ...prev, data: { ...prev.data, ...patch } } : prev))}
            allGroups={allGroups}
            onCreateGroup={createGroup}
          >
            {!partner && (
              <RelationshipCombobox
                label=""
                placeholder={n.partnerSearch}
                guests={existingGuests}
                excludeIds={excludedFor([])}
                onPickExisting={(g) => setPartner({ kind: "link", guest: g })}
                onStartCreate={(name) => setPartner({ kind: "new", data: relativeFromName(name) })}
              />
            )}
          </LinkedRelatives>

          <LinkedRelatives
            id="new-parents"
            label={n.parents}
            hint={n.parentsHint}
            entries={parents}
            onRemove={(idx) => setParents((prev) => prev.filter((_, i) => i !== idx))}
            onUpdate={updateAt(setParents)}
            allGroups={allGroups}
            onCreateGroup={createGroup}
          >
            <RelationshipCombobox
              label=""
              placeholder={n.parentsSearch}
              guests={existingGuests}
              excludeIds={excludedFor(parents)}
              onPickExisting={(g) => setParents((prev) => [...prev, { kind: "link", guest: g }])}
              onStartCreate={(name) => setParents((prev) => [...prev, { kind: "new", data: relativeFromName(name) }])}
            />
          </LinkedRelatives>

          <LinkedRelatives
            id="new-children"
            label={n.children}
            hint={n.childrenHint}
            entries={children}
            onRemove={(idx) => setChildren((prev) => prev.filter((_, i) => i !== idx))}
            onUpdate={updateAt(setChildren)}
            ageLabel={n.childAge}
            allGroups={allGroups}
            onCreateGroup={createGroup}
          >
            <RelationshipCombobox
              label=""
              placeholder={n.childrenSearch}
              guests={existingGuests}
              excludeIds={excludedFor(children)}
              onPickExisting={(g) => setChildren((prev) => [...prev, { kind: "link", guest: g }])}
              onStartCreate={(name) => setChildren((prev) => [...prev, { kind: "new", data: relativeFromName(name) }])}
            />
          </LinkedRelatives>

          {error && (
            <p role="alert" className="ds-error" style={{ marginTop: 0, marginBottom: 12 }}>
              {error}
            </p>
          )}
          <button type="submit" className="ds-btn" disabled={disableSubmit} style={{ width: "100%" }}>
            {busy ? t.common.adding : t.guests.submitAdd}
          </button>
        </form>
      </div>
    </main>
  );
}
