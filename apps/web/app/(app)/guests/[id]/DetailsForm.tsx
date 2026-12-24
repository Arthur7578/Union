"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  choiceToOverride,
  overrideToChoice,
  type GuestGroup,
  type PermissionChoice,
  type RoomBlock,
  type SeatingTable,
  type Wedding,
} from "@union/shared";
import { addGuestToGroup, deleteGuest, removeGuestFromGroup, updateGuest, type GuestWithRsvp } from "@/lib/data";
import { getDictionary, isLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import { CoupleTieField, tieColumns, tieValue } from "@/components/CoupleTieField";
import { GroupPicker, type GroupChip } from "@/components/GroupPicker";
import { GuestEmailStatus } from "@/components/GuestEmailStatus";
import { PhoneField } from "@/components/PhoneField";

/** "English" / "Français": each language named in itself, as guests see it. */
const languageName = (locale: Locale) => getDictionary(locale).lang[locale];

/**
 * The guest's details: who they are, how to reach them, what they may add
 * from their RSVP, their groups (saved as they change), family tie to the couple, role, language,
 * room and table, private notes; and removing them from the list.
 */
export function DetailsForm({
  guest,
  wedding,
  allGroups,
  rooms,
  tables,
  onCreateGroup,
  onSaved,
  onReload,
}: {
  guest: GuestWithRsvp;
  wedding: Wedding;
  allGroups: GuestGroup[];
  rooms: RoomBlock[];
  tables: SeatingTable[];
  onCreateGroup: (name: string) => Promise<GroupChip>;
  onSaved: (patch: Partial<GuestWithRsvp>) => void;
  /** Reloads the guest and hands back the fresh record. */
  onReload: () => Promise<GuestWithRsvp | null>;
}) {
  const t = useT();
  const d = t.guests.record.details;
  const router = useRouter();
  const [form, setForm] = useState(() => ({
    first_name: guest.first_name,
    last_name: guest.last_name ?? "",
    email: guest.email ?? "",
    phone: guest.phone ?? "",
    can_add_partner: overrideToChoice(guest.can_add_partner),
    can_add_kids: overrideToChoice(guest.can_add_kids),
    role: guest.role ?? "",
    tie: tieValue(guest),
    locale: (guest.locale === "en" || guest.locale === "fr" ? guest.locale : "") as "" | Locale,
    notes: guest.notes ?? "",
    // A place, or "own": they find their own bed.
    lodging: guest.own_lodging ? "own" : (guest.room_block_id ?? ""),
    seating_table_id: guest.seating_table_id ?? "",
  }));
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  // What leaving the language blank means: the guest's browser, then the
  // wedding's language; and what the guest picked for themselves, if they did.
  const weddingLocale: Locale = isLocale(wedding.default_locale) ? wedding.default_locale : DEFAULT_LOCALE;
  const guestChoice: Locale | null = isLocale(guest.chosen_locale) ? guest.chosen_locale : null;
  const groups: GroupChip[] = (guest.groups ?? []).map((g) => ({ id: g.id, name: g.name, color: g.color }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      // Groups save as they change; guest_group (the primary label) follows them.
      const updated = await updateGuest(guest.id, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        age_years: guest.age_years ?? null,
        can_add_partner: choiceToOverride(form.can_add_partner),
        can_add_kids: choiceToOverride(form.can_add_kids),
        role: form.role.trim() || null,
        ...(form.tie === tieValue(guest) ? {} : tieColumns(form.tie)),
        locale: form.locale || null,
        notes: form.notes.trim() || null,
        room_block_id: form.lodging === "own" ? null : form.lodging || null,
        ...((form.lodging === "own") === !!guest.own_lodging ? {} : { own_lodging: form.lodging === "own" }),
        seating_table_id: form.seating_table_id || null,
      });
      onSaved(updated);
      setNote({ ok: true, text: d.saved });
      setTimeout(() => setNote(null), 1800);
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : d.saveError });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(d.removeConfirm(guest.first_name))) return;
    setBusy(true);
    try {
      await deleteGuest(guest.id);
      router.replace("/guests");
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : d.removeError });
      setBusy(false);
    }
  };

  const permission = (key: "can_add_partner" | "can_add_kids", id: string, label: string) => (
    <div className="ds-form-field">
      <label htmlFor={id} className="ds-label">
        {label}
      </label>
      <select id={id} value={form[key]} onChange={(e) => set(key, e.target.value as PermissionChoice)}>
        <option value="inherit">{d.inherit}</option>
        <option value="yes">{d.yes}</option>
        <option value="no">{d.no}</option>
      </select>
    </div>
  );

  return (
    <section aria-labelledby="rec-details">
      <h2 id="rec-details" className="ds-h2">
        {d.title}
      </h2>
      <form onSubmit={save} className="ds-card">
        <div className="ds-pair">
          <div className="ds-form-field">
            <label htmlFor="fn" className="ds-label">
              {d.firstName}
            </label>
            <input id="fn" type="text" required value={form.first_name} onChange={(e) => set("first_name", e.target.value)} />
          </div>
          <div className="ds-form-field">
            <label htmlFor="ln" className="ds-label">
              {d.lastName}
            </label>
            <input id="ln" type="text" value={form.last_name} onChange={(e) => set("last_name", e.target.value)} />
          </div>
        </div>
        <div className="ds-form-field">
          <label htmlFor="em" className="ds-label">
            {d.email}
          </label>
          <input id="em" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
          <GuestEmailStatus
            guest={guest}
            onReset={async () => {
              const fresh = await onReload();
              if (fresh) set("email", fresh.email ?? "");
            }}
          />
        </div>
        <div className="ds-form-field">
          <label htmlFor="ph" className="ds-label">
            {d.phone}
          </label>
          <PhoneField id="ph" value={form.phone} onChange={(v) => set("phone", v)} />
        </div>
        {permission("can_add_partner", "perm-partner", d.canAddPartner)}
        {permission("can_add_kids", "perm-kids", d.canAddKids)}
        <div className="ds-form-field">
          <span className="ds-label">{d.groups}</span>
          <GroupPicker
            allGroups={allGroups}
            selected={groups}
            onSelect={async (g) => {
              await addGuestToGroup(guest.id, { id: g.id, name: g.name });
              await onReload();
            }}
            onDeselect={async (g) => {
              await removeGuestFromGroup(guest.id, { id: g.id, name: g.name });
              await onReload();
            }}
            onCreate={onCreateGroup}
          />
        </div>
        <CoupleTieField id="tie" couple={wedding} value={form.tie} onChange={(v) => set("tie", v)} />
        <div className="ds-form-field">
          <label htmlFor="rl" className="ds-label">
            {d.role}
          </label>
          <input
            id="rl"
            type="text"
            list="rl-list"
            value={form.role}
            onChange={(e) => set("role", e.target.value)}
            placeholder={d.rolePlaceholder}
          />
          <datalist id="rl-list">
            {t.guests.suggestedRoles.map((role) => (
              <option key={role} value={role} />
            ))}
          </datalist>
        </div>
        <div className="ds-form-field">
          <label htmlFor="lg" className="ds-label">
            {d.language}
          </label>
          <select id="lg" value={form.locale} onChange={(e) => set("locale", e.target.value as "" | Locale)} aria-describedby="lg-hint">
            <option value="">{d.languageNone(d.languageInSentence[weddingLocale])}</option>
            <option value="en">{languageName("en")}</option>
            <option value="fr">{languageName("fr")}</option>
          </select>
          <p id="lg-hint" className="ds-hint">
            {d.languageHint(d.languageInSentence[weddingLocale])}
          </p>
          {guestChoice && <p className="ds-hint" style={{ color: "var(--ds-ink-2)" }}>{d.guestChose(guest.first_name, d.languageInSentence[guestChoice])}</p>}
        </div>
        {(rooms.length > 0 || guest.own_lodging) && (
          <div className="ds-form-field">
            <label htmlFor="rb" className="ds-label">
              {d.room}
            </label>
            <select id="rb" value={form.lodging} onChange={(e) => set("lodging", e.target.value)}>
              <option value="">{d.none}</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
              <option value="own">{t.stays.ownOption}</option>
            </select>
          </div>
        )}
        {tables.length > 0 && (
          <div className="ds-form-field">
            <label htmlFor="st" className="ds-label">
              {d.table}
            </label>
            <select id="st" value={form.seating_table_id} onChange={(e) => set("seating_table_id", e.target.value)}>
              <option value="">{d.unassigned}</option>
              {tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="ds-form-field">
          <label htmlFor="nt" className="ds-label">
            {d.notes}
          </label>
          <textarea id="nt" value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder={d.notesPlaceholder} rows={3} />
        </div>
        {note && (
          <p role="status" className={note.ok ? "ds-ok" : "ds-error"} style={{ marginTop: 0, marginBottom: 12 }}>
            {note.text}
          </p>
        )}
        <button type="submit" className="ds-btn" disabled={busy || !form.first_name.trim()} style={{ width: "100%" }}>
          {busy ? d.saving : d.save}
        </button>
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <button type="button" className="ds-link is-danger" onClick={() => void remove()} disabled={busy}>
            {d.remove}
          </button>
        </div>
      </form>
    </section>
  );
}
