"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import { useWedding } from "@/lib/wedding";
import type { GuestGroup } from "@union/shared";
import {
  addGuestGroup,
  addGuestToGroup,
  deleteGuestGroup,
  fetchGuestGroups,
  fetchGuests,
  removeGuestFromGroup,
  renameGuestGroup,
  updateGuest,
  updateGuestGroup,
  type GuestWithRsvp,
} from "@/lib/data";
import { breakdownFor } from "@/lib/rsvpBreakdown";
import { useT } from "@/lib/i18n/client";
import { BackHeader } from "@/components/BackHeader";
import {
  Card,
  SectionLabel,
  Avatar,
  Button,
  Loading,
} from "@/components/ui";
import { MemberRow } from "./MemberRow";
import { PALETTE, paletteFor } from "./palette";
import { RolesSection } from "./RolesSection";

export default function GroupsPage() {
  const { wedding } = useWedding();
  const { groups: t, common } = useT();
  const [groups, setGroups] = useState<GuestGroup[] | null>(null);
  const [guests, setGuests] = useState<GuestWithRsvp[] | null>(null);

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(PALETTE[0].bg);
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [query, setQuery] = useState("");

  const reload = async () => {
    if (!wedding) return;
    const [gs, gg] = await Promise.all([
      fetchGuestGroups(wedding.id),
      fetchGuests(wedding.id),
    ]);
    setGroups(gs);
    setGuests(gg);
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void reload().catch((err) => {
        setError(err instanceof Error ? err.message : t.errors.load);
      });
    }, 0);
    return () => window.clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wedding?.id]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(t);
  }, [flash]);

  // -------- membership derivations --------

  /** Members of a group: any guest whose .groups includes this group id or name. */
  const membersOf = (g: GuestGroup): GuestWithRsvp[] => {
    return (guests ?? []).filter((x) =>
      x.groups?.some((r) => r.id === g.id || r.name === g.name),
    );
  };

  const perGroup = useMemo(() => {
    const map = new Map<string, GuestWithRsvp[]>();
    for (const g of groups ?? []) map.set(g.id, membersOf(g));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, guests]);

  const ungrouped = useMemo(
    () => (guests ?? []).filter((g) => (g.groups?.length ?? 0) === 0),
    [guests],
  );

  const filteredMembers = (list: GuestWithRsvp[]) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((g) =>
      `${g.first_name ?? ""} ${g.last_name ?? ""} ${g.email ?? ""} ${g.role ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  };

  if (!wedding) return null;

  // -------- actions --------

  const nameExists = (name: string, ignoreId?: string) => {
    const n = name.trim().toLowerCase();
    return (groups ?? []).some(
      (g) => g.name.toLowerCase() === n && g.id !== ignoreId,
    );
  };

  const addGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (nameExists(name)) {
      setError(t.errors.exists(name));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addGuestGroup({
        wedding_id: wedding.id,
        name,
        color: newColor,
        sort_order: (groups?.length ?? 0) + 1,
      });
      setNewName("");
      setShowAdd(false);
      setFlash(t.done.added(name));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.add);
    } finally {
      setBusy(false);
    }
  };

  const addStarter = async (name: string) => {
    if (nameExists(name)) return;
    setBusy(true);
    setError(null);
    try {
      const color = PALETTE[(groups?.length ?? 0) % PALETTE.length].bg;
      await addGuestGroup({
        wedding_id: wedding.id,
        name,
        color,
        sort_order: (groups?.length ?? 0) + 1,
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.add);
    } finally {
      setBusy(false);
    }
  };

  const changeColor = async (g: GuestGroup, color: string) => {
    setGroups(
      (prev) => prev?.map((x) => (x.id === g.id ? { ...x, color } : x)) ?? prev,
    );
    try {
      await updateGuestGroup(g.id, { color });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.recolor);
      await reload();
    }
  };

  const commitRename = async (g: GuestGroup) => {
    const to = editingName.trim();
    if (!to || to === g.name) {
      setEditingId(null);
      return;
    }
    if (nameExists(to, g.id)) {
      setError(t.errors.exists(to));
      return;
    }
    try {
      await renameGuestGroup(g.id, wedding.id, g.name, to);
      setEditingId(null);
      setFlash(t.done.renamed(to));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.rename);
    }
  };

  const removeGroup = async (g: GuestGroup) => {
    const n = (perGroup.get(g.id) ?? []).length;
    try {
      await deleteGuestGroup(g.id, wedding.id, g.name);
      setConfirmDeleteId(null);
      setFlash(t.done.deleted(g.name, n));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.remove);
    }
  };

  const reorder = async (g: GuestGroup, direction: -1 | 1) => {
    const list = groups ?? [];
    const idx = list.findIndex((x) => x.id === g.id);
    if (idx < 0) return;
    const swap = idx + direction;
    if (swap < 0 || swap >= list.length) return;
    const a = list[idx];
    const b = list[swap];
    const nextList = [...list];
    nextList[idx] = b;
    nextList[swap] = a;
    setGroups(nextList);
    try {
      await Promise.all([
        updateGuestGroup(a.id, { sort_order: swap + 1 }),
        updateGuestGroup(b.id, { sort_order: idx + 1 }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.reorder);
      await reload();
    }
  };

  /**
   * Toggle membership: add if not a member, remove if already a member.
   * Optimistic UI patch, then persist.
   */
  const toggleMembership = async (
    guest: GuestWithRsvp,
    group: GuestGroup,
  ) => {
    const isMember = guest.groups?.some(
      (r) => r.id === group.id || r.name === group.name,
    );
    setGuests((prev) =>
      prev
        ? prev.map((x) => {
            if (x.id !== guest.id) return x;
            const nextGroups = isMember
              ? (x.groups ?? []).filter(
                  (r) => r.id !== group.id && r.name !== group.name,
                )
              : [
                  ...(x.groups ?? []),
                  { id: group.id, name: group.name, color: group.color },
                ];
            return { ...x, groups: nextGroups };
          })
        : prev,
    );
    try {
      if (isMember) {
        await removeGuestFromGroup(guest.id, { id: group.id, name: group.name });
        setFlash(t.done.left(guest.first_name, group.name));
      } else {
        await addGuestToGroup(guest.id, { id: group.id, name: group.name });
        setFlash(t.done.joined(guest.first_name, group.name));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.update);
      await reload();
    }
  };

  const assignRole = async (guestId: string, nextRole: string | null) => {
    const trimmed = nextRole?.trim() || null;
    // Optimistic — the roles list re-derives from guests.
    setGuests((prev) =>
      prev
        ? prev.map((x) => (x.id === guestId ? { ...x, role: trimmed } : x))
        : prev,
    );
    try {
      await updateGuest(guestId, { role: trimmed });
      setFlash(trimmed ? t.done.roleSet(trimmed) : t.done.roleCleared);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.role);
      await reload();
    }
  };

  const loading = groups === null || guests === null;
  const totalGuests = guests?.length ?? 0;
  const totalGroups = (groups ?? []).length;

  return (
    <main className="u-main">
      <BackHeader
        title={t.title}
        subtitle={
          guests ? t.summary(totalGuests, totalGroups) : common.loading
        }
        fallback="/guests"
      />

      {flash && (
        <div
          role="status"
          aria-live="polite"
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            background: T.greenBg,
            color: T.greenInk,
            fontWeight: 600,
            fontSize: 13,
            borderRadius: 12,
            border: `1px solid ${alpha(T.green, 0.3)}`,
          }}
        >
          {flash}
        </div>
      )}

      <SectionLabel style={{ marginTop: 8 }}>{t.groups}</SectionLabel>
      <div
        style={{
          fontSize: 12,
          color: T.faint,
          padding: "0 4px 8px",
          lineHeight: 1.4,
        }}
      >
        {t.intro}
      </div>

      {loading ? (
        <Loading label={t.loading} />
      ) : totalGroups === 0 ? (
        <Card soft style={{ padding: 20 }}>
          <div
            className="u-serif"
            style={{ fontSize: 22, color: T.ink, fontWeight: 600, lineHeight: 1.1 }}
          >
            {t.empty}
          </div>
          <div
            style={{
              fontSize: 13.5,
              color: T.muted,
              marginTop: 8,
              lineHeight: 1.45,
            }}
          >
            {t.emptyBody}
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="u-kicker" style={{ marginBottom: 8 }} aria-hidden>
              {t.quickStart}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {t.starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addStarter(s)}
                  disabled={busy || nameExists(s)}
                  style={{
                    minHeight: 34,
                    padding: "6px 12px",
                    borderRadius: 20,
                    border: `1px solid ${T.line3}`,
                    background: T.white,
                    color: T.ink,
                    fontWeight: 600,
                    fontSize: 12.5,
                    cursor: nameExists(s) ? "default" : "pointer",
                    opacity: nameExists(s) ? 0.4 : 1,
                  }}
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <Button
              onClick={() => setShowAdd(true)}
              style={{ minHeight: 40, fontSize: 13.5 }}
            >
              {t.create}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}
          >
            {(groups ?? []).map((g, idx) => {
              const p = paletteFor(g.color);
              const members = perGroup.get(g.id) ?? [];
              const count = members.length;
              const bd = breakdownFor(members);
              const isEditing = editingId === g.id;
              const isConfirming = confirmDeleteId === g.id;
              const isExpanded = expandedId === g.id;
              const isFirst = idx === 0;
              const isLast = idx === (groups ?? []).length - 1;

              return (
                <Card key={g.id} style={{ padding: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span
                      aria-hidden
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: p.bg,
                        border: `1.5px solid ${p.ring}`,
                      }}
                    />
                    <span
                      className="u-serif"
                      style={{
                        fontWeight: 600,
                        fontSize: 24,
                        color: T.ink,
                        lineHeight: 1,
                      }}
                    >
                      {count}
                    </span>
                    <span
                      style={{
                        marginLeft: "auto",
                        display: "flex",
                        gap: 4,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => reorder(g, -1)}
                        disabled={isFirst}
                        aria-label={t.upLabel(g.name)}
                        title={t.up}
                        style={ghostBtn(isFirst)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => reorder(g, 1)}
                        disabled={isLast}
                        aria-label={t.downLabel(g.name)}
                        title={t.down}
                        style={ghostBtn(isLast)}
                      >
                        ↓
                      </button>
                    </span>
                  </div>

                  {isEditing ? (
                    <div style={{ marginTop: 9 }}>
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(g);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        aria-label={t.rename(g.name)}
                        style={{
                          width: "100%",
                          minHeight: 32,
                          padding: "6px 10px",
                          fontSize: 13.5,
                          borderRadius: 8,
                        }}
                      />
                      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <button
                          type="button"
                          onClick={() => commitRename(g)}
                          className="u-link"
                          style={{ fontSize: 12 }}
                        >
                          {common.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="u-link"
                          style={{ fontSize: 12, color: T.muted }}
                        >
                          {common.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(g.id);
                        setEditingName(g.name);
                      }}
                      aria-label={t.rename(g.name)}
                      style={{
                        display: "block",
                        width: "100%",
                        textAlign: "left",
                        fontWeight: 600,
                        fontSize: 13.5,
                        color: T.ink,
                        marginTop: 9,
                        cursor: "text",
                        background: "none",
                        border: "none",
                        padding: 0,
                      }}
                    >
                      {g.name}
                    </button>
                  )}

                  {count > 0 && (
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        marginTop: 8,
                        fontSize: 11,
                        color: T.muted,
                      }}
                      aria-label={t.replies(bd)}
                    >
                      <BreakdownDot color={T.green} label={String(bd.attending)} />
                      {bd.maybe > 0 && (
                        <BreakdownDot color={T.blueInk} label={String(bd.maybe)} />
                      )}
                      <BreakdownDot color={T.amber} label={String(bd.pending)} />
                      <BreakdownDot color={T.sand} label={String(bd.declined)} />
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      marginTop: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    {PALETTE.map((p2) => (
                      <button
                        key={p2.bg}
                        aria-label={t.color(t.colors[p2.name])}
                        title={t.colors[p2.name]}
                        onClick={() => changeColor(g, p2.bg)}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: p2.bg,
                          border: `1.5px solid ${p2.ring}`,
                          outline:
                            g.color === p2.bg ? `2px solid ${T.ink}` : "none",
                          outlineOffset: 1,
                          padding: 0,
                          cursor: "pointer",
                        }}
                      />
                    ))}
                  </div>

                  {isConfirming ? (
                    <div
                      style={{
                        marginTop: 10,
                        padding: 10,
                        borderRadius: 10,
                        background: T.dangerBg,
                        color: T.danger,
                        fontSize: 12,
                        lineHeight: 1.4,
                      }}
                    >
                      {t.deleteAsk.before}
                      <b>{g.name}</b>
                      {t.deleteAsk.after}
                      {count > 0 ? ` ${t.deleteLoses(count)}` : ""}
                      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          onClick={() => removeGroup(g)}
                          style={{
                            background: T.danger,
                            color: T.white,
                            fontWeight: 600,
                            fontSize: 12,
                            padding: "6px 12px",
                            borderRadius: 20,
                            border: "none",
                            cursor: "pointer",
                          }}
                        >
                        {common.delete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="u-link"
                          style={{ color: T.muted, fontSize: 12 }}
                        >
                          {common.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: 10,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : g.id)
                        }
                        className="u-link"
                        style={{ fontSize: 12, color: T.muted }}
                      >
                        {isExpanded ? t.hide : t.show}
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(g.id)}
                        className="u-link"
                        style={{ color: T.danger, fontSize: 12 }}
                        type="button"
                      >
                        {common.delete}
                      </button>
                    </div>
                  )}

                  {isExpanded && count > 0 && (
                    <div
                      style={{
                        marginTop: 10,
                        borderTop: `1px solid ${T.line}`,
                        paddingTop: 10,
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      {members.map((m) => (
                        <Link
                          key={m.id}
                          href={`/guests/${m.id}`}
                          style={{
                            fontSize: 12.5,
                            color: T.ink,
                            fontWeight: 500,
                            padding: "4px 0",
                            textDecoration: "none",
                          }}
                        >
                          {m.first_name} {m.last_name ?? ""}
                        </Link>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}

            {/* Add-group tile */}
            <Card
              soft
              style={{
                padding: 14,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              {showAdd ? (
                <form
                  onSubmit={addGroup}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 13.5,
                      color: T.muted,
                    }}
                  >
                    {t.newGroup}
                  </div>
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    aria-label={t.name}
                    style={{
                      minHeight: 36,
                      padding: "6px 10px",
                      fontSize: 13,
                    }}
                  />
                  <div
                    style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                    role="radiogroup"
                    aria-label={t.groupColor}
                  >
                    {PALETTE.map((p) => (
                      <button
                        key={p.bg}
                        type="button"
                        onClick={() => setNewColor(p.bg)}
                        aria-label={t.color(t.colors[p.name])}
                        aria-checked={newColor === p.bg}
                        role="radio"
                        title={t.colors[p.name]}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: p.bg,
                          border: `1.5px solid ${p.ring}`,
                          outline:
                            newColor === p.bg ? `2px solid ${T.ink}` : "none",
                          outlineOffset: 1,
                          padding: 0,
                          cursor: "pointer",
                        }}
                      />
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Button
                      type="submit"
                      disabled={busy || !newName.trim()}
                      style={{ minHeight: 38, fontSize: 13, flex: 1 }}
                    >
                      {busy ? common.adding : common.add}
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdd(false);
                        setNewName("");
                        setError(null);
                      }}
                      className="u-link"
                      style={{ fontSize: 12, color: T.muted }}
                    >
                          {common.cancel}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 13.5,
                      color: T.muted,
                    }}
                  >
                    + {t.newGroup}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: T.faint,
                      marginTop: 4,
                    }}
                  >
                    {t.newHint}
                  </div>
                </button>
              )}
            </Card>
          </div>
        </>
      )}

      {error && (
        <div className="error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}

      {/* ---------------- Ungrouped ---------------- */}
      {!loading && ungrouped.length > 0 && (
        <>
          <SectionLabel>
            {t.ungrouped} ({ungrouped.length})
          </SectionLabel>
          <Card style={{ padding: 12 }}>
            <div
              style={{
                fontSize: 12.5,
                color: T.muted,
                marginBottom: 8,
                lineHeight: 1.4,
              }}
            >
              {t.ungroupedHint}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {ungrouped.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 6px",
                    borderTop: `1px solid ${T.line}`,
                  }}
                >
                  <Avatar
                    letter={(m.first_name || "?").charAt(0).toUpperCase()}
                    tint="sand"
                    size={30}
                  />
                  <Link
                    href={`/guests/${m.id}`}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      textDecoration: "none",
                      color: T.ink,
                    }}
                  >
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
                  </Link>
                  {(groups ?? []).length > 0 ? (
                    <select
                      value=""
                      onChange={(e) => {
                        const targetId = e.target.value;
                        if (!targetId) return;
                        const target = (groups ?? []).find(
                          (g) => g.id === targetId,
                        );
                        if (target) void toggleMembership(m, target);
                      }}
                      aria-label={t.assignLabel(m.first_name)}
                      style={{
                        minHeight: 32,
                        borderRadius: 8,
                        border: `1px solid ${T.line3}`,
                        background: T.white,
                        color: T.ink,
                        fontSize: 12.5,
                        padding: "0 8px",
                        // Left at full width, the guest's name had no room on a phone.
                        width: "auto",
                        maxWidth: "50%",
                      }}
                    >
                      <option value="" disabled>
                        {t.assign}
                      </option>
                      {(groups ?? []).map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span style={{ fontSize: 11.5, color: T.faint }}>
                      {t.createFirst}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* ---------------- Members section ---------------- */}
      {!loading && totalGroups > 0 && totalGuests > 0 && (
        <>
          <SectionLabel>{t.who}</SectionLabel>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.search}
            style={{
              width: "100%",
              minHeight: 40,
              padding: "8px 12px",
              fontSize: 13.5,
              borderRadius: 12,
              border: `1px solid ${T.line3}`,
              background: T.white,
              marginBottom: 12,
            }}
          />

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {(groups ?? []).map((g) => {
              const p = paletteFor(g.color);
              const raw = perGroup.get(g.id) ?? [];
              const members = filteredMembers(raw);
              const bd = breakdownFor(raw);

              if (query && members.length === 0) return null;

              return (
                <div key={g.id}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "0 4px 8px",
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: p.bg,
                        border: `1.5px solid ${p.ring}`,
                      }}
                    />
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                        color: T.ink,
                      }}
                    >
                      {g.name}
                    </span>
                    <span style={{ fontSize: 12, color: T.faint }}>
                      {members.length}
                      {query && members.length !== raw.length
                        ? ` ${t.of(raw.length)}`
                        : ""}
                    </span>
                    {raw.length > 0 && (
                      <span
                        style={{
                          marginLeft: "auto",
                          display: "flex",
                          gap: 8,
                          fontSize: 11,
                          color: T.muted,
                        }}
                      >
                        <BreakdownDot color={T.green} label={String(bd.attending)} />
                        {bd.maybe > 0 && (
                          <BreakdownDot color={T.blueInk} label={String(bd.maybe)} />
                        )}
                        <BreakdownDot color={T.amber} label={String(bd.pending)} />
                        <BreakdownDot color={T.sand} label={String(bd.declined)} />
                      </span>
                    )}
                  </div>

                  {members.length === 0 ? (
                    <Card soft style={{ padding: 14 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: T.muted,
                          textAlign: "center",
                        }}
                      >
                        {t.noOne}{" "}
                        <Link href="/guests/new" style={{ color: T.accentInk }}>
                          {t.addGuest}
                        </Link>
                        .
                      </div>
                    </Card>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {members.map((m) => (
                        <MemberRow
                          key={m.id}
                          m={m}
                          currentGroupId={g.id}
                          groups={groups ?? []}
                          onToggle={toggleMembership}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {!loading && <RolesSection guests={guests} onAssign={assignRole} />}
    </main>
  );
}

function ghostBtn(disabled: boolean): React.CSSProperties {
  return {
    width: 24,
    height: 24,
    borderRadius: 6,
    border: `1px solid ${T.line3}`,
    background: T.white,
    color: disabled ? T.faint : T.ink,
    fontSize: 12,
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.4 : 1,
    padding: 0,
    lineHeight: 1,
  };
}

function BreakdownDot({ color, label }: { color: string; label: string }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}
