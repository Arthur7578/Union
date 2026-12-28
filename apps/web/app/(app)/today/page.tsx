"use client";

import React from "react";
import Link from "next/link";
import { isLatePayment, isLateTask, ownerFirstName } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { guestStats } from "@/lib/data";
import { useGuestAttention, useGuests, useRsvpNudge } from "../guests/useGuests";
import { GuestTasks } from "./GuestTasks";
import { TodayTasks } from "./TodayTasks";
import { ActivityFeed } from "./ActivityFeed";
import { daysUntil, firstName, formatWeddingDays, price } from "@/lib/format";
import { localDay } from "@/lib/dateLabels";
import { useTasks } from "@/lib/useTasks";
import { useBudget } from "@/lib/useBudget";
import { todayGlance } from "@/lib/today";
import { DsSample } from "@/components/DsSample";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { planSections } from "@/components/SectionTabs";
import { Spark } from "@/components/icons";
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
  const budgetHook = useBudget(wedding?.id);
  const { budget } = budgetHook;
  const tasks = useTasks(wedding?.id);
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
  const late = (tasks.tasks ?? []).filter((task) => isLateTask(task, localDay())).length;
  const latePayments = (budget?.payments ?? []).filter((p) => isLatePayment(p, localDay())).length;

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
          {/* Said only when there is something to catch up on. */}
          {late + latePayments > 0 && (
            <p className="ds-sub" style={{ marginBottom: 0 }}>
              <span className="ds-status ds-step is-pending">
                <span className="ds-dot" aria-hidden />
                {[late && t.tasks.lateTasks(late), latePayments && t.payments.todayLate(latePayments)].filter(Boolean).join(", ")}
              </span>
            </p>
          )}
        </div>
      </header>

      <div className="ds-split">
        <div>
          {/* Needs you: the app's one to-do list. The couple's own next tasks,
              then what Union works out from their guests. */}
          <section aria-labelledby="today-needs-you">
            <h2 id="today-needs-you" className="ds-h2" style={{ marginTop: 0 }}>
              {t.today.needsYou}
            </h2>
            <div style={{ display: "grid", gap: 10 }}>
              <TodayTasks hook={tasks} budgetHook={budgetHook} guests={guests} lead={attention.items?.length === 0}>
                {attention.items && stats && (
                  <GuestTasks
                    items={attention.items}
                    nudge={nudge}
                    headcount={{ firm: stats.headcount, ceiling: stats.headcountMax }}
                    t={t}
                  />
                )}
              </TodayTasks>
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
            <Link href="/vendors/the-wild-stem" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 2px" }}>
              {t.today.sampleChat}
            </Link>
          </section>
        </div>

        <ActivityFeed
          weddingId={wedding.id}
          onUndone={() => {
            void reload();
            void tasks.reload?.();
            void budgetHook.reload?.();
          }}
          sample={{
            title: t.today.venueDepositPaid,
            meta: t.today.venueDepositMeta(wedding.venue_name ?? t.onboarding.venuePlaceholder, firstName(ownerFirstName(wedding), locale)),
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
