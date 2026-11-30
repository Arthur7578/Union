"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useWedding } from "@/lib/wedding";
import { fetchCollaborators, guestStats, type CollaboratorWithProfile } from "@/lib/data";
import { useGuestAttention, useGuests, useRsvpNudge } from "../guests/useGuests";
import { GuestTasks } from "./GuestTasks";
import { ActivityFeed } from "./ActivityFeed";
import { daysUntil, firstName, formatLongDate, initial, money } from "@/lib/format";
import { teamFaces, todayGlance } from "@/lib/today";
import { DsSample } from "@/components/DsSample";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { planSections } from "@/components/SectionTabs";
import { PlusIcon, Spark, VendorsIcon } from "@/components/icons";
import { getSample } from "@/lib/sample";
import { useLocale } from "@/lib/i18n/client";

/**
 * Plan › Today (docs/product/organiser-ia.md): the header, what needs a
 * decision now (the app's one to-do list), what Union is working on, the one
 * activity feed, and a line at a glance. Design system v2 (apps/web/DESIGN.md);
 * from 864px of content width, Needs you and Activity sit side by side.
 */
export default function TodayPage() {
  const { wedding } = useWedding();
  const { locale, t } = useLocale();
  const { guests, reload } = useGuests(wedding?.id);
  const nudge = useRsvpNudge(wedding, guests, reload, t);
  const attention = useGuestAttention(wedding?.id, guests);
  const [team, setTeam] = useState<CollaboratorWithProfile[] | null>(null);

  useEffect(() => {
    if (!wedding?.id) return;
    let ok = true;
    fetchCollaborators(wedding.id)
      .then((c) => ok && setTeam(c))
      .catch(() => ok && setTeam([]));
    return () => {
      ok = false;
    };
  }, [wedding?.id]);

  if (!wedding) return null;
  const stats = guests ? guestStats(guests) : null;
  const sample = getSample(t);
  const days = daysUntil(wedding.event_date);
  const glance = todayGlance({ guests, budget: sample.budget, days });
  const name = firstName(wedding.partner_one, locale);
  const countdown = glance.days !== null ? t.today.countdown(glance.days) : t.today.dateTBD;
  const venueLine = [countdown, wedding.venue_name, formatLongDate(wedding.event_date, locale)]
    .filter(Boolean)
    .join(" · ");
  const faces = team ? teamFaces(team) : [];
  // The page's one filled button: the first guest item when there is one,
  // otherwise the sample vendor decision.
  const guestItemsFirst = (attention.items?.length ?? 0) > 0;

  return (
    <main className="u-main ds ds-wide">
      <DsSectionTabs sections={planSections(t)} />

      <header className="ds-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1">{t.today.goodMorning(name)}</h1>
          <p className="ds-sub" style={{ marginBottom: 0 }}>
            {venueLine}
          </p>
          <p className="ds-sub" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 0 }}>
            <span className="ds-dot" style={{ background: "var(--ds-coming)" }} aria-hidden />
            <span className="ds-status is-attending">{t.today.onTrack}</span>
            <DsSample />
          </p>
        </div>
        {team && (
          <Link href="/plan/team" className="ds-faces" aria-label={t.today.team(faces.map((f) => f.name))}>
            <span className="ds-face" aria-hidden>
              {initial(wedding.partner_one)}
            </span>
            {faces.slice(0, 3).map((f) => (
              <span key={f.id} className="ds-face" aria-hidden>
                {f.initial}
              </span>
            ))}
            {faces.length === 0 && (
              <span className="ds-face is-add" aria-hidden>
                <PlusIcon size={13} stroke="currentColor" />
              </span>
            )}
          </Link>
        )}
      </header>

      <div className="ds-split">
        <div>
          {/* Needs you: decisions only, the app's one to-do list. The real
              guest items first, then the sample vendor decision. */}
          <section aria-labelledby="today-needs-you">
            <h2 id="today-needs-you" className="ds-h2" style={{ marginTop: 0 }}>
              {t.today.needsYou}
            </h2>
            <div style={{ display: "grid", gap: 10 }}>
              {attention.items && stats && (
                <GuestTasks
                  items={attention.items}
                  nudge={nudge}
                  headcount={{ firm: stats.headcount, ceiling: stats.headcountMax }}
                  t={t}
                />
              )}
              <ul role="list" aria-label={t.today.vendorTasks} className="ds-tasks">
                <li>
                  <article className="ds-task">
                    <span className="ds-task-icon" aria-hidden>
                      <VendorsIcon size={19} stroke="currentColor" />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                        <h3 className="ds-task-title">{t.today.approveFlorist}</h3>
                        <DsSample />
                      </div>
                      <p className="ds-task-body">
                        {t.today.floristBody.before} <b style={{ color: "var(--ds-ink)" }}>{t.today.floristBody.priceHighlight}</b>
                        {t.today.floristBody.middle}
                        <span className="ds-status is-attending">{t.today.floristBody.savings}</span>
                        {t.today.floristBody.end}
                      </p>
                      <div className="ds-task-actions">
                        <Link
                          href="/vendors/the-wild-stem"
                          className={guestItemsFirst ? "ds-btn is-ghost is-small" : "ds-btn is-small"}
                        >
                          {t.today.approve}
                        </Link>
                        <Link href="/vendors/the-wild-stem" className="ds-link">
                          {t.today.review}
                        </Link>
                      </div>
                    </div>
                  </article>
                </li>
              </ul>
            </div>
          </section>

          {/* Union is working on (sample until requests are saved). */}
          <section aria-labelledby="today-union">
            <h2 id="today-union" className="ds-h2 is-split">
              <span>{t.today.unionWorking}</span>
              <DsSample />
            </h2>
            <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>
              {t.today.handlingLead.before}{" "}
              <b style={{ color: "var(--ds-ink)", fontWeight: 600 }}>{t.today.handlingLead.strong(sample.handling.length)}</b>{" "}
              {t.today.handlingLead.after.trim()}
            </p>
            <ul role="list" className="ds-group">
              {sample.handling.map((item) => (
                <li key={item.title} className="ds-row is-static">
                  <span className="ds-task-icon" aria-hidden>
                    <Spark size={15} color="currentColor" />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="ds-row-title">{item.title}</span>
                    <span className="ds-row-sub">{item.sub}</span>
                  </span>
                  <span className="ds-status is-pending" style={{ fontSize: 13 }}>
                    {item.tag}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <ActivityFeed
          weddingId={wedding.id}
          sample={{
            title: t.today.venueDepositPaid,
            meta: t.today.venueDepositMeta(wedding.venue_name ?? "Wildflower Barn", name),
          }}
        />
      </div>

      {/* At a glance: one line, each figure opens its tab. Budget is sample data. */}
      <section aria-labelledby="today-glance">
        <h2 id="today-glance" className="ds-h2">
          {t.today.glance}
        </h2>
        <ul role="list" className="ds-glance">
          <li>
            <Link href="/guests">
              <span className="ds-num">{glance.confirmed !== null ? t.today.glanceConfirmed(glance.confirmed) : t.common.loading}</span>
            </Link>
          </li>
          <li>
            <Link href="/plan/budget">
              <span className="ds-num">{t.today.glanceCommitted(money(glance.committed, locale))}</span>
              <DsSample />
            </Link>
          </li>
          <li>
            <Link href="/plan">
              <span className="ds-num">{countdown}</span>
            </Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
