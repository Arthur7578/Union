"use client";

import React from "react";
import Link from "next/link";
import type { AttentionItem } from "@union/shared";
import { GuestsIcon } from "@/components/icons";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { useRsvpNudge } from "../guests/useGuests";

type Nudge = ReturnType<typeof useRsvpNudge>;

/**
 * The guest items of Today's "Needs you": what needs the couple on their
 * guests, most pressing first, one action each (see guestAttention). Design
 * system v2 task cards (`ds-task`, apps/web/DESIGN.md). The first item carries
 * the page's one filled button; the rest are ghost buttons or links.
 */
export function GuestTasks({
  items,
  nudge,
  headcount,
  t,
}: {
  items: AttentionItem[];
  nudge: Nudge;
  headcount: { firm: number; ceiling: number };
  t: Dictionary;
}) {
  if (items.length === 0) return null;
  return (
    <ul role="list" aria-label={t.today.guestTasks} className="ds-tasks">
      {items.map((item, index) => (
        <li key={item.kind}>
          <Task item={item} primary={index === 0} nudge={nudge} headcount={headcount} t={t} />
        </li>
      ))}
    </ul>
  );
}

function Task({
  item,
  primary,
  nudge,
  headcount,
  t,
}: {
  item: AttentionItem;
  primary: boolean;
  nudge: Nudge;
  headcount: { firm: number; ceiling: number };
  t: Dictionary;
}) {
  const h = t.guests.hub;
  const button = primary ? "ds-btn is-small" : "ds-btn is-ghost is-small";
  switch (item.kind) {
    case "nudge": {
      const calm = item.recentDays !== null;
      return (
        <TaskCard calm={calm} title={h.nudgeTitle(item.waiting)} body={calm ? h.nudgeRecent(item.recentDays!) : h.nudgeBody(item.withEmail)}>
          {nudge.batches.length > 1 && <p className="ds-task-body">{h.nudgeSplit(nudge.batches.length)}</p>}
          {nudge.batches.length > 0 && (
            <div className="ds-task-actions">
              {nudge.batches.map((b, i) => {
                // Numbered by guest across the emails: 1–45, 46–90…
                const from = nudge.batches.slice(0, i).reduce((n, x) => n + x.ids.length, 0) + 1;
                const label =
                  nudge.batches.length > 1
                    ? h.nudgeBatch(from, from + b.ids.length - 1)
                    : calm
                      ? h.nudgeAgain
                      : h.nudgeButton(item.withEmail);
                return (
                  <a
                    key={b.mailto}
                    href={b.mailto}
                    onClick={() => nudge.onOpen(i)}
                    className={calm || i > 0 ? "ds-btn is-ghost is-small" : button}
                  >
                    {label}
                  </a>
                );
              })}
            </div>
          )}
          {nudge.opened && (
            // Manual mode (lib/reminders.ts): the mail app opened, Union can't
            // know whether it was sent. Noting it is the couple's choice.
            <div role="group" aria-label={h.nudgeConfirm}>
              <p className="ds-task-body">{h.nudgeConfirm}</p>
              <div className="ds-task-actions">
                <button type="button" className="ds-btn is-small" onClick={nudge.confirm} disabled={nudge.busy}>
                  {h.nudgeConfirmYes}
                </button>
                <button type="button" className="ds-link" onClick={nudge.dismiss}>
                  {h.nudgeConfirmNo}
                </button>
              </div>
            </div>
          )}
          {nudge.note && (
            <p role="status" className="ds-task-body ds-status is-attending">
              {nudge.note}
            </p>
          )}
        </TaskCard>
      );
    }
    case "noEmail":
      return (
        <TaskCard title={h.noEmailTitle(item.count)} body={h.noEmailBody(item.count)}>
          <div className="ds-task-actions">
            <Link href="/guests?status=waiting&email=missing" className={button}>
              {h.seeThem}
            </Link>
          </div>
        </TaskCard>
      );
    case "duplicates":
      return (
        <TaskCard title={h.duplicatesTitle(item.count)} body={h.duplicatesBody}>
          <div className="ds-task-actions">
            <Link href="/guests/duplicates" className={button}>
              {h.review}
            </Link>
          </div>
        </TaskCard>
      );
    case "unseated":
      return (
        <TaskCard title={h.unseatedTitle(item.count)} body={h.unseatedBody}>
          <div className="ds-task-actions">
            <Link href="/guests/seating" className={button}>
              {h.openSeating}
            </Link>
          </div>
        </TaskCard>
      );
    case "maybe":
      return (
        <TaskCard calm title={h.maybeTitle(item.count)} body={t.guests.headcountRange(headcount.firm, headcount.ceiling)}>
          <div className="ds-task-actions">
            <Link href="/guests?status=maybe" className="ds-link">
              {h.seeThem}
            </Link>
          </div>
        </TaskCard>
      );
  }
}

function TaskCard({
  title,
  body,
  calm = false,
  children,
}: {
  title: string;
  body: string;
  calm?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className="ds-task">
      <span className={calm ? "ds-task-icon is-calm" : "ds-task-icon"} aria-hidden>
        <GuestsIcon size={19} stroke="currentColor" />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3 className="ds-task-title">{title}</h3>
        <p className="ds-task-body">{body}</p>
        {children}
      </div>
    </article>
  );
}
