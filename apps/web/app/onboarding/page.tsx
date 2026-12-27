"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { T } from "@/lib/theme";
import { Spark } from "@/components/icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button, Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useWedding } from "@/lib/wedding";
import { createWedding } from "@/lib/data";
import { addFirstMoment } from "@/lib/guestPageData";
import { useLocale } from "@/lib/i18n/client";

export default function OnboardingPage() {
  const { t, locale } = useLocale();
  const { session, loading: authLoading } = useAuth();
  const { wedding, loading: wLoading, setWedding } = useWedding();
  const router = useRouter();

  const [partnerOne, setPartnerOne] = useState("");
  const [partnerTwo, setPartnerTwo] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [venueName, setVenueName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!session) router.replace("/sign-in");
    else if (!wLoading && wedding) router.replace("/today");
  }, [authLoading, session, wLoading, wedding, router]);

  if (authLoading || (session && wLoading) || (session && wedding)) {
    return (
      <main className="page">
        <Loading label={t.common.oneMoment} />
      </main>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setError(null);
    setBusy(true);
    try {
      const w = await createWedding({
        owner_id: session.user.id,
        partner_one: partnerOne.trim() || null,
        partner_two: partnerTwo.trim() || null,
        venue_name: venueName.trim() || null,
        venue_address: null,
        // The language they're planning in is the best first guess at the
        // language they'll write to their guests in. Changed any time from
        // Your wedding, and never the last word — a guest's browser and any
        // per-guest override both outrank it.
        default_locale: locale,
      });
      // The date opens the programme, where the wedding's dates live: one
      // moment on that day, which the couple renames and adds to.
      if (eventDate) {
        await addFirstMoment(w.id, eventDate, { [locale]: t.onboarding.firstMomentTitle });
        setWedding({ ...w, first_day: eventDate, last_day: eventDate });
      } else {
        setWedding(w);
      }
      router.replace("/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.onboarding.errSave);
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <div className="card">
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <Spark size={26} color={T.accent} />
          <h1
            className="u-serif"
            style={{ fontSize: 32, fontWeight: 600, color: T.ink, margin: "8px 0 4px" }}
          >
            {t.onboarding.title}
          </h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            {t.onboarding.sub}
          </p>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="p1">{t.onboarding.yourName}</label>
            <input
              id="p1"
              type="text"
              value={partnerOne}
              onChange={(e) => setPartnerOne(e.target.value)}
              placeholder={t.onboarding.yourNamePlaceholder}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="p2">{t.onboarding.partnerName}</label>
            <input
              id="p2"
              type="text"
              value={partnerTwo}
              onChange={(e) => setPartnerTwo(e.target.value)}
              placeholder={t.onboarding.partnerNamePlaceholder}
            />
          </div>
          <div className="field">
            <label htmlFor="date">{t.onboarding.weddingDate}</label>
            <input
              id="date"
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              aria-describedby="date-hint"
            />
            <div id="date-hint" style={{ fontSize: 12, color: T.faint, marginTop: 6 }}>
              {t.onboarding.weddingDateHint}
            </div>
          </div>
          <div className="field">
            <label htmlFor="venue">{t.onboarding.venue}</label>
            <input
              id="venue"
              type="text"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder={t.onboarding.venuePlaceholder}
            />
          </div>
          {error && <div className="error">{error}</div>}
          <Button
            type="submit"
            disabled={busy || !partnerOne.trim()}
            style={{ width: "100%" }}
          >
            {busy ? t.onboarding.saving : t.onboarding.submit}
          </Button>
        </form>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 22 }}>
          <LanguageSwitcher compact />
        </div>
      </div>
    </main>
  );
}
