"use client";

import React from "react";
import { useMyName } from "@/lib/useMyName";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { T, alpha } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useT } from "@/lib/i18n/client";
import { initial } from "@/lib/format";
import { activeNavKey, type NavKey } from "@/lib/nav";
import { BudgetIcon, GuestsIcon, PlanIcon, Spark } from "./icons";

const ON = T.ink;
const OFF = T.taupe;

type IconComponent = (p: { size?: number; stroke?: string }) => React.ReactElement;

/** Plan · Budget · Union · Guests · You — the same five on a phone (bottom
 *  bar) and on desktop (rail). Union is the raised centre; You is the
 *  person's initial (docs/product/organiser-ia.md). */
const TABS: { key: NavKey; href: string; Icon?: IconComponent }[] = [
  { key: "plan", href: "/today", Icon: PlanIcon },
  { key: "budget", href: "/plan/budget", Icon: BudgetIcon },
  { key: "union", href: "/union" },
  { key: "guests", href: "/guests", Icon: GuestsIcon },
  { key: "you", href: "/account" },
];

function TabMark({
  tabKey,
  Icon,
  active,
  letter,
  size,
}: {
  tabKey: NavKey;
  Icon?: IconComponent;
  active: boolean;
  letter: string;
  size: number;
}) {
  if (tabKey === "union") {
    const circle = size + 18;
    return (
      <span
        style={{
          width: circle,
          height: circle,
          borderRadius: "50%",
          background: T.accent,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: active ? `0 0 0 3px ${T.accentSoft}` : `0 6px 14px ${alpha(T.ink, 0.2)}`,
        }}
      >
        <Spark size={size - 2} color={T.white} />
      </span>
    );
  }
  if (tabKey === "you") {
    return (
      <span
        className="u-serif"
        aria-hidden
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          background: T.accentPink,
          boxShadow: active ? `0 0 0 2px ${T.ink}` : `0 0 0 1.5px ${OFF}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 600,
          fontSize: size * 0.55,
          color: T.accentInk,
          lineHeight: 1,
        }}
      >
        {letter}
      </span>
    );
  }
  return Icon ? <Icon size={size} stroke={active ? ON : OFF} /> : null;
}

/** "page" on the tab's own page, "true" on a page inside it (a section or a
 *  detail), so a screen reader does not call a sub-page the tab itself. */
function currentAttr(active: boolean, href: string, path: string) {
  if (!active) return undefined;
  return path === href ? "page" : "true";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const active = activeNavKey(path);
  const { profile } = useProfile();
  const { session } = useAuth();
  const myName = useMyName();
  const dict = useT();
  const letter = initial(profile?.full_name || myName || session?.user.email || dict.nav.you);

  return (
    <div className="u-app">
      {/* Desktop rail: the phone's tab bar turned sideways. Language,
          feedback and sign-out live under You, on desktop as on a phone. */}
      <aside className="u-rail">
        <Link href="/today" aria-label="Union" style={{ display: "flex", marginBottom: 22 }}>
          <Spark size={24} color={T.accent} />
        </Link>
        <nav
          aria-label={dict.nav.label}
          style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}
        >
          {TABS.map((tab) => {
            const isActive = active === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={currentAttr(isActive, tab.href, path)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 5,
                  padding: "9px 2px 8px",
                  borderRadius: 14,
                  background: isActive && tab.key !== "union" ? T.accentSoft : "transparent",
                  color: isActive ? T.ink : T.muted2,
                  fontWeight: 600,
                  fontSize: 11,
                  textDecoration: "none",
                }}
              >
                <TabMark tabKey={tab.key} Icon={tab.Icon} active={isActive} letter={letter} size={22} />
                {dict.nav[tab.key]}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="u-shell">{children}</div>

      {/* Mobile bottom tab bar */}
      <nav className="u-tabbar" aria-label={dict.nav.label}>
        {TABS.map((tab) => {
          const isActive = active === tab.key;
          const centre = tab.key === "union";
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={currentAttr(isActive, tab.href, path)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 5,
                flex: 1,
                minWidth: 0,
                textDecoration: "none",
                marginTop: centre ? -9 : 0,
              }}
            >
              <TabMark tabKey={tab.key} Icon={tab.Icon} active={isActive} letter={letter} size={24} />
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 10,
                  color: isActive ? ON : centre ? T.label : OFF,
                  whiteSpace: "nowrap",
                }}
              >
                {dict.nav[tab.key]}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
