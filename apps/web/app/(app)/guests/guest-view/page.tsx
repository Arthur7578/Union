"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ADDRESS_VISIBILITIES, addressVisibilityGap, type AddressVisibility, type Wedding } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { updateWedding } from "@/lib/data";
import { useLocale } from "@/lib/i18n/client";
import { LOCALES, getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { ChevronLeft } from "@/components/icons";

/**
 * Guests › Invitation › Venue & language (docs/product/organiser-ia.md): what
 * guests see of the venue and the language they read, moved here from You ›
 * Your wedding. The address itself stays in Your wedding; this page checks it
 * can support the chosen tier and links there when it can't.
 */
export default function GuestViewPage() {
  const { wedding, setWedding } = useWedding();
  if (!wedding) return null;
  return <GuestViewForm key={wedding.id} wedding={wedding} setWedding={setWedding} />;
}

function GuestViewForm({
  wedding,
  setWedding,
}: {
  wedding: Wedding;
  setWedding: (wedding: Wedding | null) => void;
}) {
  const { t } = useLocale();
  const g = t.guests.guestView;
  const a = t.account;
  const [visibility, setVisibility] = useState<AddressVisibility>(wedding.address_visibility);
  const [language, setLanguage] = useState<Locale>(isLocale(wedding.default_locale) ? wedding.default_locale : "en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; fix: boolean } | null>(null);
  const [saved, setSaved] = useState(false);

  const labels: Record<AddressVisibility, string> = {
    hidden: a.addressVisibilityHidden,
    area: a.addressVisibilityArea,
    partial: a.addressVisibilityPartial,
    venue: a.addressVisibilityVenue,
    full: a.addressVisibilityFull,
  };
  const gapErrors = {
    area: a.addressVisibilityAreaError,
    partial: a.addressVisibilityPartialError,
    venue: a.addressVisibilityVenueError,
    full: a.addressVisibilityFullError,
  };
  const addressLine = [
    wedding.venue_name,
    wedding.address_line,
    [wedding.address_postal_code, wedding.address_city].filter(Boolean).join(" "),
    wedding.address_area,
    wedding.address_country,
  ]
    .filter((part) => part && part.trim())
    .join(", ");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const gap = addressVisibilityGap(visibility, wedding);
    if (gap) {
      setError({ text: gapErrors[gap], fix: true });
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const updated = await updateWedding(wedding.id, { address_visibility: visibility, default_locale: language });
      setWedding(updated);
      setSaved(true);
    } catch (err) {
      setError({ text: err instanceof Error ? err.message : t.common.error, fix: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="u-main ds">
      <header className="ds-header" style={{ justifyContent: "flex-start" }}>
        <Link href="/guests/invitation" className="ds-back" aria-label={g.back}>
          <ChevronLeft size={18} stroke="currentColor" />
        </Link>
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1" style={{ fontSize: 26 }}>
            {g.title}
          </h1>
          <p className="ds-sub" style={{ marginBottom: 0 }}>
            {g.sub}
          </p>
        </div>
      </header>

      <form onSubmit={save} noValidate>
        <fieldset className="ds-fieldset">
          <legend className="ds-h2" style={{ marginTop: 0 }}>
            {g.venueHeading}
          </legend>
          <ul role="list" className="ds-group">
            {ADDRESS_VISIBILITIES.map((tier) => (
              <li key={tier}>
                <label className="ds-choice">
                  <input
                    type="radio"
                    name="visibility"
                    value={tier}
                    checked={visibility === tier}
                    onChange={() => {
                      setVisibility(tier);
                      setSaved(false);
                    }}
                  />
                  <span className="ds-row-title">{labels[tier]}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="ds-quiet" style={{ margin: "10px 2px 0", fontSize: 13.5 }}>
            {a.addressVisibilityHint}
          </p>
          <div className="ds-list-meta" style={{ marginTop: 12 }}>
            <span>
              {g.addressFrom}: {addressLine || g.noAddress}
            </span>
            <Link href="/account/wedding" className="ds-link">
              {g.editAddress}
            </Link>
          </div>
        </fieldset>

        <fieldset className="ds-fieldset">
          <legend className="ds-h2">{g.languageHeading}</legend>
          <ul role="list" className="ds-group">
            {LOCALES.map((code) => (
              <li key={code}>
                <label className="ds-choice">
                  <input
                    type="radio"
                    name="language"
                    value={code}
                    checked={language === code}
                    onChange={() => {
                      setLanguage(code);
                      setSaved(false);
                    }}
                  />
                  <span className="ds-row-title">{getDictionary(code).lang[code]}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="ds-quiet" style={{ margin: "10px 2px 0", fontSize: 13.5 }}>
            {a.defaultLocaleHint}
          </p>
        </fieldset>

        {error && (
          <div role="alert" className="ds-banner" style={{ marginTop: 20 }}>
            <span>{error.text}</span>
            {error.fix && (
              <Link href="/account/wedding" className="ds-link">
                {g.fixAddress}
              </Link>
            )}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 20 }}>
          <button type="submit" className="ds-btn" disabled={busy}>
            {busy ? t.common.saving : g.save}
          </button>
          {saved && (
            <span role="status" className="ds-status is-attending">
              {g.saved}
            </span>
          )}
        </div>
      </form>
    </main>
  );
}
