"use client";

import React, { useState } from "react";
import { contactName, emailUrl, isEmail, phoneUrl, type VendorContact } from "@union/shared";
import { useT } from "@/lib/i18n/client";
import type { ContactDraft } from "@/lib/useBudget";
import { Field, FormSheet } from "./forms";

/** The people to call at a vendor: a tap calls or writes. `onEdit` is absent
 *  where they are only shown. */
export function ContactList({ contacts, label, onEdit }: { contacts: VendorContact[]; label: string; onEdit?: (contact: VendorContact) => void }) {
  const t = useT();
  const v = t.vendorPage;
  return (
    <ul role="list" className="ds-group" aria-label={label}>
      {contacts.map((contact) => {
        const name = contactName(contact);
        const call = phoneUrl(contact.phone);
        const write = emailUrl(contact.email);
        const about = [contact.role, contact.phone, contact.email].filter((fact) => fact && fact !== name);
        return (
          <li key={contact.id} className="ds-offer">
            <div className="ds-offer-line">
              <div>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{name}</span>
                {about.map((fact) => <span key={fact} className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{fact}</span>)}
              </div>
              {onEdit && <button type="button" className="ds-link" style={{ minHeight: 40 }} aria-label={v.editContact(name)} onClick={() => onEdit(contact)}>{t.budget.edit}</button>}
            </div>
            {(call || write) && (
              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                {call && <a href={call} className="ds-btn is-ghost is-small" aria-label={v.callWho(name)}>{v.call}</a>}
                {write && <a href={write} className="ds-btn is-ghost is-small" aria-label={v.writeWho(name)}>{v.write}</a>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ContactForm({ contact, onSave, onRemove, onClose }: {
  contact?: VendorContact; onSave: (draft: ContactDraft) => void; onRemove: () => void; onClose: () => void;
}) {
  const t = useT();
  const v = t.vendorPage;
  const [name, setName] = useState(contact?.name ?? "");
  const [role, setRole] = useState(contact?.role ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const draft = { name: name.trim() || null, role: role.trim() || null, phone: phone.trim() || null, email: email.trim() || null };
    if (!draft.name && !draft.phone && !draft.email) return setError(v.needContact);
    if (draft.phone && !phoneUrl(draft.phone)) return setError(v.badPhone);
    if (draft.email && !isEmail(draft.email)) return setError(v.badEmail);
    onSave(draft);
  };
  return (
    <FormSheet title={contact ? v.contactEdit : v.contactNew} submit={contact ? t.budget.form.save : t.budget.form.quoteAdd} error={error} onSubmit={submit} onClose={onClose}>
      <Field id="contact-name" label={v.contactName} value={name} onChange={setName} maxLength={80} placeholder={v.contactNamePlaceholder} />
      <Field id="contact-role" label={v.role} value={role} onChange={setRole} maxLength={80} placeholder={v.rolePlaceholder} />
      <Field id="contact-phone" label={v.phone} value={phone} onChange={setPhone} maxLength={40} inputMode="tel" />
      <Field id="contact-email" label={v.email} value={email} onChange={setEmail} maxLength={254} inputMode="email" />
      {contact && <button type="button" className="ds-link is-danger" style={{ minHeight: 40 }} onClick={onRemove}>{v.removeContact}</button>}
    </FormSheet>
  );
}
