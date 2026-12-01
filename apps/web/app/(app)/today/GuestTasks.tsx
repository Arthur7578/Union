"use client";

import React from "react";
import Link from "next/link";
import type { AttentionItem } from "@union/shared";
import { T, alpha } from "@/lib/theme";
import { Card, Button } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { useRsvpNudge } from "../guests/useGuests";

type Nudge = ReturnType<typeof useRsvpNudge>;

/**
 * The guest items of Today's "Needs you": what needs the couple on their
 * guests, most pressing first, one action each (see guestAttention). In
 * Today's current look (T components); Today moves to design system v2 as a
 * whole, never piece by piece (CLAUDE.md, "Design system v2").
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
    <ul role="list" aria-label={t.today.guestTasks} style={{ listStyle: "none", margin: "0 0 11px", padding: 0, display: "grid", gap: 11 }}>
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
  const variant = primary ? "primary" : "secondary";
  switch (item.kind) {
    case "nudge": {
      const calm = item.recentDays !== null;
      return (
        <TaskCard title={h.nudgeTitle(item.waiting)} body={calm ? h.nudgeRecent(item.recentDays!) : h.nudgeBody(item.withEmail)}>
          {nudge.batches.length > 1 && <p style={bodyStyle}>{h.nudgeSplit(nudge.batches.length)}</p>}
          {nudge.batches.length > 0 && (
            <div style={actionsStyle}>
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
                  <a key={b.mailto} href={b.mailto} onClick={() => nudge.onOpen(i)} style={linkButton(calm || i > 0 ? "secondary" : variant)}>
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
              <p style={bodyStyle}>{h.nudgeConfirm}</p>
              <div style={actionsStyle}>
                <Button onClick={nudge.confirm} disabled={nudge.busy} style={buttonStyle}>
                  {h.nudgeConfirmYes}
                </Button>
                <button type="button" className="u-link" onClick={nudge.dismiss}>
                  {h.nudgeConfirmNo}
                </button>
              </div>
            </div>
          )}
          {nudge.note && (
            <p role="status" style={{ ...bodyStyle, color: T.greenDeep }}>
              {nudge.note}
            </p>
          )}
        </TaskCard>
      );
    }
    case "noEmail":
      return (
        <TaskCard title={h.noEmailTitle(item.count)} body={h.noEmailBody(item.count)}>
          <div style={actionsStyle}>
            <Link href="/guests?status=waiting&email=missing" style={linkButton(variant)}>
              {h.seeThem}
            </Link>
          </div>
        </TaskCard>
      );
    case "duplicates":
      return (
        <TaskCard title={h.duplicatesTitle(item.count)} body={h.duplicatesBody}>
          <div style={actionsStyle}>
            <Link href="/guests/duplicates" style={linkButton(variant)}>
              {h.review}
            </Link>
          </div>
        </TaskCard>
      );
    case "unseated":
      return (
        <TaskCard title={h.unseatedTitle(item.count)} body={h.unseatedBody}>
          <div style={actionsStyle}>
            <Link href="/guests/seating" style={linkButton(variant)}>
              {h.openSeating}
            </Link>
          </div>
        </TaskCard>
      );
    case "maybe":
      return (
        <TaskCard title={h.maybeTitle(item.count)} body={t.guests.headcountRange(headcount.firm, headcount.ceiling)}>
          <div style={actionsStyle}>
            <Link href="/guests?status=maybe" className="u-link">
              {h.seeThem}
            </Link>
          </div>
        </TaskCard>
      );
  }
}

function TaskCard({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <Card style={{ padding: 16 }}>
      <article>
        <h3 style={{ margin: 0, fontWeight: 600, fontSize: 16, lineHeight: 1.3, color: T.ink }}>{title}</h3>
        <p style={bodyStyle}>{body}</p>
        {children}
      </article>
    </Card>
  );
}

const bodyStyle: React.CSSProperties = { margin: "6px 0 0", fontSize: 14, lineHeight: 1.5, color: T.muted };
const actionsStyle: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", marginTop: 12 };
const buttonStyle: React.CSSProperties = { minHeight: 40, fontSize: 14, background: T.accentInk };

/** A link that looks like the app's Button (a link, since it navigates or opens mail). */
function linkButton(variant: "primary" | "secondary"): React.CSSProperties {
  const primary = variant === "primary";
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
    padding: "0 16px",
    borderRadius: 14,
    fontWeight: 600,
    fontSize: 14,
    // accentInk, not accent: white text on it passes WCAG AA.
    background: primary ? T.accentInk : "transparent",
    color: primary ? T.white : T.ink,
    border: primary ? "none" : `1px solid ${T.line3}`,
    boxShadow: primary ? `0 6px 16px ${alpha(T.ink, 0.16)}` : "none",
  };
}
