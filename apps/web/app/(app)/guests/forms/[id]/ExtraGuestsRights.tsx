"use client";

import React, { useState } from "react";
import {
  MAX_CHILDREN_CAP,
  childrenCapFormState,
  resolveChildrenCap,
  type ChildrenCapMode,
  type Wedding,
} from "@union/shared";
import { T } from "@/lib/theme";
import { updateWedding } from "@/lib/data";
import { Card, Switch } from "@/components/ui";

type Patch = Partial<Pick<Wedding, "allow_guests_add_partner" | "allow_guests_add_children" | "max_children_per_guest">>;

/** The "extra guests" rights (add a partner / add children from the RSVP),
 *  and how many children a guest may add. They only take effect when they're
 *  turned on for the whole wedding here AND not overridden per guest; this
 *  block makes that dependency explicit instead of letting the couple assume
 *  a form-level toggle is enough. It replaces the old /guests/permissions
 *  page, which now redirects to the RSVP form (docs/product/organiser-ia.md).
 *
 *  Saves on the spot, like the "maybe" switch: these are wedding settings,
 *  not form content. */
export function ExtraGuestsRights({
  wedding,
  refresh,
}: {
  wedding: Wedding;
  refresh: () => Promise<void> | void;
}) {
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const initialCap = childrenCapFormState(wedding.max_children_per_guest);
  const [capMode, setCapMode] = useState<ChildrenCapMode>(initialCap.mode);
  const [capInput, setCapInput] = useState(initialCap.input);

  const patch = async (p: Patch) => {
    setSaving(true);
    setErr(null);
    try {
      await updateWedding(wedding.id, p);
      await refresh();
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toggleChildren = () => {
    if (saving) return;
    const next = !wedding.allow_guests_add_children;
    // Turning children off drops any cap: a cap on something that can't
    // happen would only resurface, stale, when they're allowed again.
    if (!next) {
      setCapMode("unlimited");
      setCapInput("");
    }
    void patch(next ? { allow_guests_add_children: true } : { allow_guests_add_children: false, max_children_per_guest: null });
  };

  const chooseNoCap = () => {
    setCapMode("unlimited");
    if (wedding.max_children_per_guest !== null) void patch({ max_children_per_guest: null });
  };

  const saveCap = async () => {
    const cap = resolveChildrenCap({ allowChildren: true, mode: capMode, input: capInput });
    if (!cap.ok) {
      setErr("Enter a whole number of children (0 or more), or pick “No cap”.");
      return;
    }
    if (await patch({ max_children_per_guest: cap.cap })) {
      if (cap.cap !== null) setCapInput(String(cap.cap));
    }
  };

  return (
    <Card style={{ padding: "13px 15px" }}>
      <div style={{ fontWeight: 600, fontSize: 13.5, color: T.ink }}>Extra guests</div>
      <div style={{ fontSize: 12, color: T.faint, marginTop: 3, lineHeight: 1.45 }}>
        Letting a guest add a partner or children from their RSVP depends on{" "}
        <b style={{ color: T.ink2 }}>both</b> of these — the wedding-wide default below, and that guest&apos;s own
        rights not overriding it.
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, opacity: saving ? 0.6 : 1 }}>
        <Switch
          on={wedding.allow_guests_add_partner}
          onChange={() => !saving && patch({ allow_guests_add_partner: !wedding.allow_guests_add_partner })}
          label="Guests may add a partner by default"
        />
        <span style={{ fontSize: 13, color: T.ink }}>Guests may add a partner by default</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10, opacity: saving ? 0.6 : 1 }}>
        <Switch on={wedding.allow_guests_add_children} onChange={toggleChildren} label="Guests may add children by default" />
        <span style={{ fontSize: 13, color: T.ink }}>Guests may add children by default</span>
      </div>

      {wedding.allow_guests_add_children && (
        <div role="group" aria-label="Children per guest" style={{ marginTop: 12, marginLeft: 4, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12.5, color: T.muted }}>Children per guest</div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: T.ink }}>
            <input type="radio" name="children-cap" checked={capMode === "unlimited"} onChange={chooseNoCap} />
            No cap — a guest can add as many children as they need
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, color: T.ink }}>
            <input
              type="radio"
              name="children-cap"
              checked={capMode === "capped"}
              onChange={() => setCapMode("capped")}
            />
            Cap at
            <input
              type="number"
              min={0}
              max={MAX_CHILDREN_CAP}
              value={capInput}
              aria-label="Most children per guest"
              onChange={(e) => {
                setCapInput(e.target.value);
                setCapMode("capped");
              }}
              placeholder="e.g. 3"
              style={{ width: 72 }}
            />
            children per guest
          </label>
          {capMode === "capped" && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {/* "Saved" when what's on screen is what's stored: it holds
                  even when saving refreshes the wedding and remounts this. */}
              {capInput.trim() !== "" && String(wedding.max_children_per_guest) === capInput.trim() ? (
                <span role="status" style={{ fontSize: 12.5, color: T.greenInk }}>
                  Saved
                </span>
              ) : (
                <button type="button" className="u-link" onClick={saveCap} disabled={saving} style={{ color: T.accentInk, fontSize: 13 }}>
                  Save the cap
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div style={{ fontSize: 12, color: T.faint, marginTop: 10, lineHeight: 1.45 }}>
        To make an exception for one guest, open their page: look for “Can add a partner from their RSVP” and “Can
        add children from their RSVP”.
      </div>

      {err && (
        <div role="alert" style={{ color: T.danger, fontSize: 12, marginTop: 8 }}>
          {err}
        </div>
      )}
    </Card>
  );
}
