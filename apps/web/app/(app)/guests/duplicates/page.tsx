"use client";

import React, { useEffect, useState } from "react";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { useWedding } from "@/lib/wedding";
import {
  fetchDuplicateGroups,
  fetchGuests,
  fetchHiddenDuplicateClusters,
  hideDuplicateCluster,
  unhideDuplicateCluster,
  type DuplicateCandidate,
  type GuestWithRsvp,
} from "@/lib/data";
import { BackHeader } from "@/components/BackHeader";
import { Card, Button, Loading, SectionLabel } from "@/components/ui";
import { MergeReviewPanel } from "@/components/MergeReviewPanel";
import { RelationshipCombobox } from "@/components/RelationshipCombobox";

function groupKey(group: DuplicateCandidate[]): string {
  return group.map((g) => g.id).sort().join(",");
}

export default function DuplicatesPage() {
  const { wedding } = useWedding();
  const t = useT().duplicates;
  const [groupsData, setGroupsData] = useState<DuplicateCandidate[][] | null>(null);
  const [hidden, setHidden] = useState<DuplicateCandidate[][]>([]);
  const [allGuests, setAllGuests] = useState<GuestWithRsvp[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [reviewingKey, setReviewingKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual merge — user picks two guests the auto-detector didn't
  // flag, then steps into the same review panel used for suggestions.
  const [manualAId, setManualAId] = useState<string>("");
  const [manualBId, setManualBId] = useState<string>("");
  const [manualReviewing, setManualReviewing] = useState(false);

  const reload = async () => {
    if (!wedding) return;
    const [live, hid, guests] = await Promise.all([
      fetchDuplicateGroups(wedding.id),
      fetchHiddenDuplicateClusters(wedding.id),
      fetchGuests(wedding.id),
    ]);
    setGroupsData(live);
    setHidden(hid);
    setAllGuests(guests);
  };

  useEffect(() => {
    if (!wedding) return;
    Promise.all([
      fetchDuplicateGroups(wedding.id),
      fetchHiddenDuplicateClusters(wedding.id),
      fetchGuests(wedding.id),
    ])
      .then(([live, hid, guests]) => {
        setGroupsData(live);
        setHidden(hid);
        setAllGuests(guests);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : t.loadFailed);
        setGroupsData([]);
        setHidden([]);
      });
  }, [wedding, t]);

  const dismiss = async (group: DuplicateCandidate[]) => {
    if (!wedding) return;
    const key = groupKey(group);
    setBusyKey(key);
    try {
      await hideDuplicateCluster(
        wedding.id,
        group.map((g) => g.id),
      );
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.hideFailed);
    } finally {
      setBusyKey(null);
    }
  };

  const restore = async (group: DuplicateCandidate[]) => {
    if (!wedding) return;
    const key = groupKey(group);
    setBusyKey(key);
    try {
      await unhideDuplicateCluster(
        wedding.id,
        group.map((g) => g.id),
      );
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.restoreFailed);
    } finally {
      setBusyKey(null);
    }
  };

  const totalLive = groupsData?.length ?? 0;
  const totalHidden = hidden.length;

  return (
    <main className="u-main">
      <BackHeader
        title={t.title}
        subtitle={t.subtitle}
        fallback="/guests"
      />

      {groupsData === null && <Loading />}

      {groupsData !== null && totalLive === 0 && (
        <Card style={{ textAlign: "center", padding: 24 }}>
          <div style={{ fontSize: 15, color: T.ink }}>{t.nothing}</div>
          <div style={{ fontSize: 13, color: T.muted, marginTop: 6 }}>
            {t.nothingBody}
          </div>
        </Card>
      )}

      {error && (
        <div className="error" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {groupsData?.map((group) => {
        const key = groupKey(group);
        return (
          <ClusterCard
            key={key}
            cluster={group}
            reviewing={reviewingKey === key}
            busy={busyKey === key}
            onStartReview={() => setReviewingKey(key)}
            onCancelReview={() => setReviewingKey(null)}
            onMerged={() => {
              setReviewingKey(null);
              void reload();
            }}
            onHide={() => void dismiss(group)}
            hidden={false}
          />
        );
      })}

      <SectionLabel>{t.manual}</SectionLabel>
      <Card>
        {manualReviewing && manualAId && manualBId ? (
          (() => {
            const a = allGuests.find((g) => g.id === manualAId);
            const b = allGuests.find((g) => g.id === manualBId);
            if (!a || !b) {
              return (
                <div style={{ fontSize: 13, color: T.muted }}>
                  {t.gone}
                </div>
              );
            }
            return (
              <MergeReviewPanel
                guests={[a, b]}
                onDone={() => {
                  setManualReviewing(false);
                  setManualAId("");
                  setManualBId("");
                  void reload();
                }}
                onCancel={() => setManualReviewing(false)}
              />
            );
          })()
        ) : (
          <>
            <div style={{ fontSize: 13, color: T.muted, marginBottom: 10 }}>
              {t.manualBody}
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              <ManualMergeSlot
                label={t.first}
                guests={allGuests}
                selectedId={manualAId}
                excludeIds={[manualBId].filter(Boolean)}
                onPick={setManualAId}
                onClear={() => setManualAId("")}
              />
              <ManualMergeSlot
                label={t.second}
                guests={allGuests}
                selectedId={manualBId}
                excludeIds={[manualAId].filter(Boolean)}
                onPick={setManualBId}
                onClear={() => setManualBId("")}
              />
            </div>
            <Button
              onClick={() => setManualReviewing(true)}
              disabled={!manualAId || !manualBId || manualAId === manualBId}
              style={{ marginTop: 10, minHeight: 38, fontSize: 13 }}
            >
              {t.compare}
            </Button>
          </>
        )}
      </Card>

      {totalHidden > 0 && (
        <div style={{ marginTop: 16 }}>
          <button
            type="button"
            onClick={() => setShowHidden((v) => !v)}
            className="u-link"
            style={{
              fontSize: 13,
              color: T.muted,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {showHidden ? "▾" : "▸"} {t.hidden(totalHidden)}
          </button>
          {showHidden && (
            <div style={{ marginTop: 8, display: "grid", gap: 10 }}>
              {hidden.map((group) => {
                const key = groupKey(group);
                return (
                  <ClusterCard
                    key={key}
                    cluster={group}
                    reviewing={reviewingKey === key}
                    busy={busyKey === key}
                    onStartReview={() => setReviewingKey(key)}
                    onCancelReview={() => setReviewingKey(null)}
                    onMerged={() => {
                      setReviewingKey(null);
                      void reload();
                    }}
                    onHide={() => void restore(group)}
                    hidden={true}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function ManualMergeSlot({
  label,
  guests,
  selectedId,
  excludeIds,
  onPick,
  onClear,
}: {
  label: string;
  guests: GuestWithRsvp[];
  selectedId: string;
  excludeIds: string[];
  onPick: (id: string) => void;
  onClear: () => void;
}) {
  const t = useT().duplicates;
  const chosen = selectedId ? guests.find((g) => g.id === selectedId) : null;
  if (chosen) {
    return (
      <div style={{ display: "grid", gap: 4 }}>
        <div style={{ fontSize: 13, color: T.muted }}>{label}</div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 12px",
            background: T.tanSoft,
            border: `1px solid ${T.line3}`,
            borderRadius: 20,
            fontSize: 13,
          }}
        >
          <span style={{ flex: 1 }}>
            {chosen.first_name} {chosen.last_name ?? ""}
            {chosen.email ? ` · ${chosen.email}` : ""}
            {chosen.guest_group ? ` · ${chosen.guest_group}` : ""}
          </span>
          <button
            type="button"
            aria-label={t.change}
            onClick={onClear}
            style={{
              background: "transparent",
              border: "none",
              color: T.muted,
              cursor: "pointer",
              fontSize: 14,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>
      </div>
    );
  }
  return (
    <RelationshipCombobox
      label={label}
      placeholder={t.typeName}
      guests={guests}
      excludeIds={excludeIds}
      canCreate={false}
      onPickExisting={(g) => onPick(g.id)}
      onStartCreate={() => undefined}
    />
  );
}

function ClusterCard({
  cluster,
  reviewing,
  busy,
  onStartReview,
  onCancelReview,
  onMerged,
  onHide,
  hidden,
}: {
  cluster: DuplicateCandidate[];
  reviewing: boolean;
  busy: boolean;
  onStartReview: () => void;
  onCancelReview: () => void;
  onMerged: () => void;
  onHide: () => void;
  hidden: boolean;
}) {
  const t = useT().duplicates;
  return (
    <Card style={{ marginBottom: 14, opacity: hidden ? 0.82 : 1 }}>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
        {cluster[0].first_name} {cluster[0].last_name ?? ""}{" "}
        <span style={{ fontWeight: 400, color: T.muted, fontSize: 12 }}>
          · {t.matches(cluster.length)}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cluster.map((g) => (
          <div
            key={g.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 12,
              border: `1px solid ${T.line3}`,
              background: T.white,
            }}
          >
            <div style={{ flex: 1, fontSize: 13 }}>
              <div style={{ color: T.ink }}>
                {g.first_name} {g.last_name ?? ""}
                {g.age_years != null ? ` · ${t.age(g.age_years)}` : ""}
              </div>
              <div style={{ fontSize: 11.5, color: T.faint }}>
                {g.email || g.phone || t.noContact}
                {g.guest_group ? ` · ${g.guest_group}` : ""}
                {g.rsvp_status && g.rsvp_status !== "pending"
                  ? ` · ${t.reply[g.rsvp_status] ?? g.rsvp_status}`
                  : ""}
                {g.added_by_first_name ? ` · ${t.addedBy(g.added_by_first_name)}` : ""}
              </div>
            </div>
          </div>
        ))}
      </div>

      {reviewing ? (
        <div style={{ marginTop: 12 }}>
          <MergeReviewPanel
            guests={cluster}
            onDone={onMerged}
            onCancel={onCancelReview}
          />
        </div>
      ) : (
        <div
          style={{
            marginTop: 12,
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          {hidden ? (
            <>
              <Button
                variant="secondary"
                onClick={onHide}
                disabled={busy}
                style={{ minHeight: 36, fontSize: 13 }}
              >
                {busy ? "…" : t.restore}
              </Button>
              <Button
                onClick={onStartReview}
                disabled={busy}
                style={{ minHeight: 36, fontSize: 13 }}
              >
                {t.review}
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={onStartReview}
                disabled={busy}
                style={{ minHeight: 36, fontSize: 13, flex: 1 }}
              >
                {t.review}
              </Button>
              <button
                type="button"
                onClick={onHide}
                disabled={busy}
                style={{
                  background: "transparent",
                  border: "none",
                  color: T.muted,
                  fontSize: 12,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                {busy ? "…" : t.different}
              </button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
