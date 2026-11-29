"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { T, alpha } from "@/lib/theme";
import { useProfile } from "@/lib/profile";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { initial } from "@/lib/format";
import { activeNavKey, type NavKey } from "@/lib/nav";
import { Avatar } from "./ui";
import {
  TodayIcon,
  VendorsIcon,
  GuestsIcon,
  PlanIcon,
  Spark,
} from "./icons";

const ON = T.ink;
const OFF = T.taupe;

type Tab = {
  key: NavKey;
  href: string;
  match: string[];
  Icon?: (p: { size?: number; stroke?: string }) => React.ReactElement;
  center?: boolean;
};

const TABS: Tab[] = [
  { key: "today", href: "/today", match: ["/today"], Icon: TodayIcon },
  { key: "vendors", href: "/vendors", match: ["/vendors"], Icon: VendorsIcon },
  { key: "union", href: "/vendors/search", match: ["/vendors/search"], center: true },
  { key: "guests", href: "/guests", match: ["/guests"], Icon: GuestsIcon },
  { key: "plan", href: "/plan", match: ["/plan"], Icon: PlanIcon },
];

function useActive(): NavKey | null {
  return activeNavKey(usePathname() ?? "");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const active = useActive();
  const path = usePathname() ?? "";
  const { profile } = useProfile();
  const { wedding } = useWedding();
  const dict = useT();

  const displayName = profile?.full_name || wedding?.partner_one || dict.account.title;
  const accountActive = path.startsWith("/account");

  return (
    <div className="u-app">
      {/* Desktop rail: the five tabs of the phone bar, turned sideways, with
          the account at the bottom. Language, feedback and sign-out live in
          the account area, on desktop as on a phone. */}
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
                aria-current={isActive ? "page" : undefined}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 5,
                  padding: "9px 2px 8px",
                  borderRadius: 14,
                  background: isActive && !tab.center ? T.accentSoft : "transparent",
                  color: isActive ? T.ink : T.muted2,
                  fontWeight: 600,
                  fontSize: 11,
                  textDecoration: "none",
                }}
              >
                {tab.center ? (
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      background: T.accent,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: isActive ? `0 0 0 3px ${T.accentSoft}` : `0 5px 12px ${alpha(T.ink, 0.18)}`,
                    }}
                  >
                    <Spark size={19} color={T.white} />
                  </span>
                ) : tab.Icon ? (
                  <tab.Icon size={22} stroke={isActive ? ON : OFF} />
                ) : null}
                {dict.nav[tab.key]}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/account"
          aria-label={dict.account.title}
          aria-current={accountActive ? "page" : undefined}
          title={displayName}
          style={{
            marginTop: "auto",
            padding: 4,
            borderRadius: "50%",
            background: accountActive ? T.accentSoft : "transparent",
            display: "flex",
          }}
        >
          <Avatar letter={initial(displayName)} size={36} />
        </Link>
      </aside>

      {/* Content */}
      <div className="u-shell">{children}</div>

      {/* Mobile bottom tab bar */}
      <nav className="u-tabbar" aria-label={dict.nav.label}>
        {TABS.map((tab) => {
          const isActive = active === tab.key;
          if (tab.center) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 5,
                  flex: 1,
                  textDecoration: "none",
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: "50%",
                    background: T.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: `0 7px 16px ${alpha(T.ink, 0.24)}`,
                    marginTop: -9,
                  }}
                >
                  <Spark size={22} color={T.white} />
                </span>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: 10,
                    color: isActive ? ON : T.label,
                  }}
                >
                  {dict.nav[tab.key]}
                </span>
              </Link>
            );
          }
          const Icon = tab.Icon!;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 5,
                flex: 1,
                textDecoration: "none",
              }}
            >
              <Icon size={24} stroke={isActive ? ON : OFF} />
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 10,
                  color: isActive ? ON : OFF,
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
