"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { GuestGroup } from "@union/shared";
import { Avatar, Card, StatusPill } from "@/components/ui";
import type { GuestWithRsvp } from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import { T } from "@/lib/theme";
import { PALETTE, paletteFor } from "./palette";

/**
 * A member row. Shows all the guest's groups as coloured chips and opens
 * a picker where you can toggle any group on or off.
 */
export function MemberRow({
  m,
  currentGroupId,
  groups,
  onToggle,
}: {
  m: GuestWithRsvp;
  currentGroupId: string;
  groups: GuestGroup[];
  onToggle: (guest: GuestWithRsvp, group: GuestGroup) => Promise<void>;
}) {
  const t = useT().groups;
  const [menuOpen, setMenuOpen] = useState(false);
  const status = m.rsvps?.status ?? "pending";
  const statusTone: "green" | "amber" | "sand" | "blue" =
    status === "attending"
      ? "green"
      : status === "maybe"
        ? "blue"
        : status === "declined"
          ? "sand"
          : "amber";
  const memberOfIds = new Set(m.groups?.map((r) => r.id) ?? []);
  const memberOfNames = new Set(m.groups?.map((r) => r.name) ?? []);
  const otherGroups = m.groups?.filter((r) => r.id !== currentGroupId) ?? [];

  return (
    <Card
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 15px",
        position: "relative",
      }}
    >
      <Link
        href={`/guests/${m.id}`}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flex: 1,
          minWidth: 0,
          textDecoration: "none",
          color: T.ink,
        }}
      >
        <Avatar
          letter={(m.first_name || "?").charAt(0).toUpperCase()}
          tint="accent"
          size={30}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              fontSize: 13.5,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {m.first_name} {m.last_name ?? ""}
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: T.faint,
              marginTop: 1,
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            {m.role ? <span>{m.role}</span> : null}
            {otherGroups.length > 0 && (
              <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                <span style={{ color: T.faint }}>·</span>
                {otherGroups.map((r) => {
                  const p = PALETTE.find((c) => c.bg === r.color) ?? PALETTE[0];
                  return (
                    <span
                      key={r.id}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        fontSize: 11,
                        color: T.muted,
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: p.bg,
                          border: `1px solid ${p.ring}`,
                        }}
                      />
                      {r.name}
                    </span>
                  );
                })}
              </span>
            )}
          </div>
        </div>
      </Link>
      <StatusPill tone={statusTone}>{t.status[status]}</StatusPill>
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label={t.editGroupsOf(m.first_name)}
        aria-expanded={menuOpen}
        title={t.editGroups}
        style={{
          background: "none",
          border: "none",
          color: T.muted,
          fontSize: 18,
          cursor: "pointer",
          padding: "0 4px",
          lineHeight: 1,
        }}
      >
        ⋯
      </button>
      {menuOpen && (
        <>
          {/* click-outside overlay */}
          <div
            onClick={() => setMenuOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 3,
            }}
          />
          <div
            role="menu"
            style={{
              position: "absolute",
              top: "100%",
              right: 12,
              marginTop: 4,
              background: T.white,
              border: `1px solid ${T.line3}`,
              borderRadius: 12,
              boxShadow: `0 12px 24px ${T.line3}`,
              zIndex: 4,
              minWidth: 200,
              padding: 6,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: T.faint,
                padding: "6px 10px 4px",
                letterSpacing: ".08em",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              {t.groups}
            </div>
            {groups.map((g) => {
              const isMember =
                memberOfIds.has(g.id) || memberOfNames.has(g.name);
              const p = paletteFor(g.color);
              return (
                <button
                  key={g.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={isMember}
                  onClick={() => onToggle(m, g)}
                  style={menuItemStyle()}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 3,
                      border: `1.5px solid ${isMember ? T.ink : T.line3}`,
                      background: isMember ? T.ink : T.white,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: T.white,
                      fontSize: 10,
                      lineHeight: 1,
                    }}
                  >
                    {isMember ? "✓" : ""}
                  </span>
                  <span
                    aria-hidden
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: p.bg,
                      border: `1.5px solid ${p.ring}`,
                    }}
                  />
                  <span style={{ flex: 1 }}>{g.name}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}

function menuItemStyle(): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    textAlign: "left",
    padding: "8px 10px",
    borderRadius: 8,
    background: "none",
    border: "none",
    fontSize: 13,
    color: T.ink,
    cursor: "pointer",
  };
}
