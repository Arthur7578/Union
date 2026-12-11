"use client";

import React, { useState } from "react";
import Link from "next/link";
import { T } from "@/lib/theme";
import { Card, SectionLabel, Button } from "@/components/ui";
import { SampleBadge } from "@/components/SampleBadge";
import { Spark } from "@/components/icons";
import { useWedding } from "@/lib/wedding";
import { getSample } from "@/lib/sample";
import { useT } from "@/lib/i18n/client";
import type { Autonomy } from "@union/shared";
import { LatitudeChip } from "./LatitudeChip";

/**
 * The Union tab: only for delegating (docs/product/organiser-ia.md). A
 * composer, the request types (finding a photographer first), and the
 * requests already handed over. How Union behaves in general is set in
 * You › Union. Everything here is a sample until Union can take requests.
 */
export default function UnionPage() {
  const t = useT();
  const { wedding } = useWedding();
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState(false);
  const [latitude, setLatitude] = useState<Autonomy | null>(null);

  if (!wedding) return null;
  const search = getSample(t).search;

  return (
    <main className="u-main">
      <div style={{ padding: "0 2px" }}>
        <div className="u-kicker">{t.union.kicker}</div>
        <h1
          className="u-serif"
          style={{ fontWeight: 600, fontSize: 34, lineHeight: 1.06, color: T.ink, margin: "9px 0 0" }}
        >
          {t.union.title}
        </h1>
      </div>

      {/* Composer (sample: nothing reads free-form requests yet) */}
      <SectionLabel style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{t.union.composerLabel}</span>
        <SampleBadge />
      </SectionLabel>
      <Card style={{ padding: 14 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) setSent(true);
          }}
        >
          <textarea
            aria-label={t.union.composerLabel}
            placeholder={t.union.composerPlaceholder}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setSent(false);
            }}
            rows={3}
            style={{ width: "100%", minHeight: 84 }}
          />
          <div style={{ marginTop: 10 }}>
            <LatitudeChip weddingDefault={wedding.autonomy} value={latitude} onChange={setLatitude} />
          </div>
          <Button type="submit" disabled={!draft.trim()} style={{ width: "100%", marginTop: 12 }}>
            {t.union.send}
          </Button>
          {sent && (
            <div role="status" style={{ fontSize: 12.5, color: T.blueInk, marginTop: 10, lineHeight: 1.45 }}>
              {t.union.composerSample}
            </div>
          )}
        </form>
      </Card>

      {/* Request types */}
      <SectionLabel>{t.union.startSection}</SectionLabel>
      <Link href="/union/photographer">
        <Card onClick={() => {}} style={{ display: "flex", alignItems: "center", gap: 13 }}>
          <span
            aria-hidden
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: T.accentSoft,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Spark size={15} color={T.accent} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{t.union.photographerTitle}</div>
            <div style={{ fontSize: 12.5, color: T.faint, marginTop: 2 }}>{t.union.photographerSub}</div>
          </div>
          <span aria-hidden style={{ color: T.faint }}>›</span>
        </Card>
      </Link>

      {/* Open requests (sample) */}
      <SectionLabel style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{t.union.openSection}</span>
        <SampleBadge />
      </SectionLabel>
      <Link href="/union/photographer/active">
        <Card onClick={() => {}} style={{ display: "flex", alignItems: "center", gap: 13 }}>
          <span
            aria-hidden
            style={{ width: 9, height: 9, borderRadius: "50%", background: T.amber, flexShrink: 0 }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{search.title}</div>
            <div style={{ fontSize: 12.5, color: T.faint, marginTop: 2 }}>
              {search.started} · {t.union.requestProgress(search.reachedOut, search.finalists)}
            </div>
          </div>
          <span style={{ fontWeight: 600, fontSize: 11, color: T.amberInk, flexShrink: 0 }}>
            {t.vendors.filters.comparing}
          </span>
        </Card>
      </Link>
    </main>
  );
}
