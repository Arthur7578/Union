"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Avatar, Button, Card, Chip, SectionLabel } from "@/components/ui";
import type { GuestWithRsvp } from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import { T } from "@/lib/theme";

/** Who plays which part in the wedding: change, clear or give a role. */
export function RolesSection({
  guests,
  onAssign,
}: {
  guests: GuestWithRsvp[];
  onAssign: (guestId: string, role: string | null) => Promise<void>;
}) {
  const { groups: t, guests: words, common } = useT();
  const suggested = words.suggestedRoles;
  const [editingRoleFor, setEditingRoleFor] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState("");
  const [assignRoleOpen, setAssignRoleOpen] = useState(false);
  const [assignRoleGuestId, setAssignRoleGuestId] = useState<string>("");
  const [assignRoleValue, setAssignRoleValue] = useState<string>("");

  const roles = useMemo(() => guests.filter((g) => !!g.role?.trim()), [guests]);

  const submitAssignRole = async () => {
    const role = assignRoleValue.trim();
    if (!assignRoleGuestId || !role) return;
    await onAssign(assignRoleGuestId, role);
    setAssignRoleGuestId("");
    setAssignRoleValue("");
    setAssignRoleOpen(false);
  };

  return (
    <>
      <SectionLabel>{t.roles}</SectionLabel>
      {guests.length === 0 ? (
        <Card soft style={{ padding: 16 }}>
          <div style={{ fontSize: 13.5, color: T.muted }}>
            {t.rolesNoGuests}
          </div>
        </Card>
      ) : (
        <>
          {roles.length === 0 ? (
            <Card style={{ padding: 16, marginBottom: 10 }}>
              <div
                style={{ fontSize: 13.5, color: T.muted, marginBottom: 10 }}
              >
                {t.noRoles}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {suggested.slice(0, 6).map((r) => (
                  <Chip key={r} style={{ fontWeight: 500, opacity: 0.7 }}>
                    {r}
                  </Chip>
                ))}
              </div>
            </Card>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginBottom: 10,
              }}
            >
              {roles.map((r) => {
                const isEditing = editingRoleFor === r.id;
                return (
                  <Card
                    key={r.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "13px 15px",
                    }}
                  >
                    <Avatar
                      letter={(r.first_name || "?").charAt(0).toUpperCase()}
                      tint="green"
                      size={36}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link
                        href={`/guests/${r.id}`}
                        style={{ textDecoration: "none", color: T.ink }}
                      >
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 14,
                          }}
                        >
                          {r.first_name} {r.last_name ?? ""}
                        </div>
                      </Link>
                      <div
                        style={{
                          fontSize: 12,
                          color: T.faint,
                          marginTop: 1,
                        }}
                      >
                        {r.groups && r.groups.length > 0
                          ? r.groups.map((x) => x.name).join(" · ")
                          : t.ungrouped}
                      </div>
                    </div>

                    {isEditing ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <input
                          autoFocus
                          list="role-suggestions"
                          value={roleDraft}
                          onChange={(e) => setRoleDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void onAssign(r.id, roleDraft);
                              setEditingRoleFor(null);
                            } else if (e.key === "Escape") {
                              setEditingRoleFor(null);
                            }
                          }}
                          aria-label={t.editRole(r.first_name)}
                          style={{
                            minHeight: 32,
                            padding: "4px 8px",
                            fontSize: 12.5,
                            borderRadius: 8,
                            border: `1px solid ${T.line3}`,
                            width: 140,
                          }}
                        />
                        <button
                          type="button"
                          className="u-link"
                          style={{ fontSize: 12 }}
                          onClick={() => {
                            void onAssign(r.id, roleDraft);
                            setEditingRoleFor(null);
                          }}
                        >
                          {common.save}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoleFor(r.id);
                          setRoleDraft(r.role ?? "");
                        }}
                        aria-label={t.changeRole(r.first_name)}
                        style={{
                          background: T.blueBg,
                          color: T.blueInk,
                          fontWeight: 600,
                          fontSize: 11,
                          padding: "5px 11px",
                          borderRadius: 20,
                          border: "none",
                          cursor: "pointer",
                        }}
                      >
                        {r.role}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAssign(r.id, null)}
                      aria-label={t.clearRoleOf(r.first_name)}
                      title={t.clearRole}
                      style={{
                        background: "none",
                        border: "none",
                        color: T.faint,
                        fontSize: 16,
                        cursor: "pointer",
                        padding: "0 4px",
                      }}
                    >
                      ×
                    </button>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Assign-role admin panel */}
          <Card soft style={{ padding: 12 }}>
            {assignRoleOpen ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 13,
                    color: T.ink,
                  }}
                >
                  {t.assignRole}
                </div>
                <select
                  value={assignRoleGuestId}
                  onChange={(e) => setAssignRoleGuestId(e.target.value)}
                  aria-label={t.chooseGuest}
                  style={{
                    minHeight: 36,
                    borderRadius: 10,
                    border: `1px solid ${T.line3}`,
                    background: T.white,
                    color: T.ink,
                    fontSize: 13,
                    padding: "0 8px",
                  }}
                >
                  <option value="" disabled>
                    {t.chooseGuest}…
                  </option>
                  {guests
                    .slice()
                    .sort((a, b) =>
                      (a.first_name ?? "").localeCompare(b.first_name ?? ""),
                    )
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.first_name} {g.last_name ?? ""}
                        {g.role ? ` — ${g.role}` : ""}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  list="role-suggestions"
                  value={assignRoleValue}
                  onChange={(e) => setAssignRoleValue(e.target.value)}
                  placeholder={t.rolePlaceholder}
                  aria-label={t.role}
                  style={{
                    minHeight: 36,
                    padding: "6px 10px",
                    fontSize: 13,
                    borderRadius: 10,
                    border: `1px solid ${T.line3}`,
                  }}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {suggested.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setAssignRoleValue(s)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 20,
                        border: `1px solid ${T.line3}`,
                        background:
                          assignRoleValue === s ? T.accentSoft : T.white,
                        color: T.muted,
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                  <Button
                    type="button"
                    onClick={submitAssignRole}
                    disabled={!assignRoleGuestId || !assignRoleValue.trim()}
                    style={{ minHeight: 38, fontSize: 13, flex: 1 }}
                  >
                    {t.submitRole}
                  </Button>
                  <button
                    type="button"
                    className="u-link"
                    style={{ color: T.muted, fontSize: 12 }}
                    onClick={() => {
                      setAssignRoleOpen(false);
                      setAssignRoleGuestId("");
                      setAssignRoleValue("");
                    }}
                  >
                    {common.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAssignRoleOpen(true)}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  textAlign: "left",
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5, color: T.muted }}>
                  + {t.assignRole}
                </div>
                <div style={{ fontSize: 12, color: T.faint, marginTop: 4 }}>
                  {t.assignRoleHint}
                </div>
              </button>
            )}
          </Card>

          {/* Shared datalist for role autocompletion */}
          <datalist id="role-suggestions">
            {suggested.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </>
      )}
    </>
  );
}
