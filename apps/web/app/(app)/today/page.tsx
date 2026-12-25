"use client";

import React from "react";
import Link from "next/link";
import { ownerFirstName } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { guestStats } from "@/lib/data";
import { useGuestAttention, useGuests, useRsvpNudge } from "../guests/useGuests";
import { GuestTasks } from "./GuestTasks";
import { ActivityFeed } from "./ActivityFeed";
import { daysUntil, firstName, formatWeddingDays, price } from "@/lib/format";
import { useBudget } from "@/lib/useBudget";
import { todayGlance } from "@/lib/today";
import { DsSample } from "@/components/DsSample";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { planSections } from "@/components/SectionTabs";
import { Spark, VendorsIcon } from "@/components/icons";
import { getSample } from "@/lib/sample";
import { useLocale } from "@/lib/i18n/client";
import { useMe } from "@/lib/useMyName";

/**
 * Plan › Today (docs/product/organiser-ia.md): the header, what needs a
 * decision now (the app's one to-do list), what Union is working on, the one
 * activity feed, and a line at a glance. Design system v2 (apps/web/DESIGN.md);
 * from 864px of content width, Needs you and Activity sit side by side.
 */
export default function TodayPage() {
  const { wedding } = useWedding();
  const { locale, t } = useLocale();
  const { name: myName, askName } = useMe();
  const { guests, reload } = useGuests(wedding?.id);
  const { budget } = useBudget(wedding?.id);
  const nudge = useRsvpNudge(wedding, guests, reload, t);
  const attention = useGuestAttention(wedding?.id, guests);
  if (!wedding) return null;
  const stats = guests ? guestStats(guests) : null;
  const sample = getSample(t);
  const days = daysUntil(wedding.first_day);
  const glance = todayGlance({ guests, budget, days });
  const name = myName && firstName(myName, locale);
  const countdown = glance.days !== null ? t.today.countdown(glance.days) : t.today.dateTBD;
  const venueLine = [countdown, wedding.venue_name, formatWeddingDays(wedding, locale)]
    .filter(Boolean)
    .join(" · ");
  // The page's one filled button: the first guest item when there is one,
  // otherwise the sample vendor decision.
  const guestItemsFirst = (attention.items?.length ?? 0) > 0;

  return (
    <main className="u-main ds ds-wide">
      <DsSectionTabs sections={planSections(t)} />

      <header className="ds-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1">{t.today.goodMorning(name)}</h1>
          {askName ? (
            <Link href="/account/profile" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>
              {t.account.addYourName}
            </Link>
          ) : null}
          <p className="ds-sub" style={{ marginBottom: 0 }}>
            {venueLine}
          </p>
          <p className="ds-sub" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 0 }}>
            <span className="ds-dot" style={{ background: "var(--ds-coming)" }} aria-hidden />
            <span className="ds-status is-attending">{t.today.onTrack}</span>
            <DsSample />
          </p>
        </div>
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
            meta: t.today.venueDepositMeta(wedding.venue_name ?? "Wildflower Barn", firstName(ownerFirstName(wedding), locale)),
          }}
        />
      </div>

      {/* At a glance: one line, each figure opens its tab. */}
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
              <span className="ds-num">
                {glance.committedCents !== null ? t.today.glanceCommitted(price(glance.committedCents, locale)) : t.nav.budget}
              </span>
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
