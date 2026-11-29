"use client";

import React, { useEffect, useState } from "react";
import { T, alpha } from "@/lib/theme";
import { SectionLabel, Loading } from "@/components/ui";
import { Spark } from "@/components/icons";
import { fetchActivity } from "@/lib/data";
import { activityLine } from "@/lib/activity";
import { timeAgo } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { ActivityLogEntry } from "@union/shared";

/**
 * The one activity feed of the app (docs/product/organiser-ia.md): what
 * Union, co-organisers and guests did, newest first. It used to sit on the
 * Team page as "Who did what".
 */
export function ActivityFeed({ weddingId }: { weddingId: string }) {
  const { t, locale } = useLocale();
  const [activity, setActivity] = useState<ActivityLogEntry[] | null>(null);

  useEffect(() => {
    let ok = true;
    fetchActivity(weddingId)
      .then((a) => ok && setActivity(a))
      .catch(() => ok && setActivity([]));
    return () => {
      ok = false;
    };
  }, [weddingId]);

  return (
    <section aria-labelledby="today-activity">
      <SectionLabel>
        <span id="today-activity">{t.today.activity}</span>
      </SectionLabel>
      {activity === null ? (
        <Loading />
      ) : activity.length === 0 ? (
        <div style={{ fontSize: 13.5, color: T.faint, padding: "0 4px" }}>
          {t.plan.activityEmpty}
        </div>
      ) : (
        <ol style={{ position: "relative", paddingLeft: 26, margin: 0, listStyle: "none" }}>
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: 8,
              top: 6,
              bottom: 12,
              width: 2,
              background: alpha(T.ink, 0.08),
            }}
          />
          {activity.map((a) => {
            const union = a.actor_kind === "union";
            return (
              <li key={a.id} style={{ position: "relative", paddingBottom: 17 }}>
                <span
                  aria-hidden
                  style={{
                    position: "absolute",
                    left: union ? -25 : -24,
                    top: union ? 0 : 1,
                    width: union ? 19 : 17,
                    height: union ? 19 : 17,
                    borderRadius: "50%",
                    background: union ? T.accentSoft : T.accentPink,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: T.serif,
                    fontWeight: 600,
                    fontSize: 10,
                    color: T.accentInk,
                  }}
                >
                  {union ? <Spark size={11} color={T.accent} /> : a.actor_label.charAt(0)}
                </span>
                <div style={{ fontWeight: 500, fontSize: 14, color: T.ink, lineHeight: 1.4 }}>
                  <b style={{ fontWeight: 600 }}>{a.actor_label}</b> {activityLine(a, t)}
                </div>
                <div style={{ fontSize: 12, color: T.faint, marginTop: 2 }}>
                  {timeAgo(a.created_at, locale)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
