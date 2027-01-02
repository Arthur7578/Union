"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Spark } from "@/components/icons";
import { DsSample } from "@/components/DsSample";
import { fetchActivity, fetchUndoable, undoActivity } from "@/lib/data";
import { activityLine, sharedDestination, undoRefused } from "@/lib/activity";
import { timeAgo } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { ActivityLogEntry } from "@union/shared";

/**
 * The one activity feed of the app (docs/product/organiser-ia.md): what
 * Union, co-organisers and guests did, newest first. It used to sit on the
 * Team page as "Who did what"; it also holds the sample "just closed" item
 * Today used to show apart, still marked Sample (`sample`). What an assistant
 * did can be undone from its line (#270); `onUndone` reloads what the page
 * shows beside it.
 */
export function ActivityFeed({
  weddingId,
  sample,
  onUndone,
}: {
  weddingId: string;
  sample?: { title: string; meta: string };
  onUndone?: () => void;
}) {
  const { t, locale } = useLocale();
  // null while loading; "error" when the read failed, which is not "nothing yet".
  const [activity, setActivity] = useState<ActivityLogEntry[] | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [undoable, setUndoable] = useState<ReadonlyMap<string, string[]>>(new Map());
  const [undoing, setUndoing] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let ok = true;
    fetchActivity(weddingId)
      .then((a) => ok && setActivity(a))
      .catch(() => ok && setActivity("error"));
    // Without it the feed still reads: there is only nothing to undo from it.
    fetchUndoable(weddingId).then((u) => ok && setUndoable(u), () => {});
    return () => {
      ok = false;
    };
  }, [weddingId, attempt]);

  const retry = useCallback(() => {
    setActivity(null);
    setAttempt((n) => n + 1);
  }, []);

  const undo = async (ids: string[]) => {
    setUndoing(true);
    setNotice("");
    try {
      const left = await undoActivity(weddingId, ids);
      setNotice(left.length ? undoRefused(left, ids.length, t) : t.plan.undoDone(ids.length));
      setAttempt((n) => n + 1);
      onUndone?.();
    } catch {
      setNotice(t.plan.undoFailed);
    } finally {
      setUndoing(false);
    }
  };

  const sampleItem = sample && (
    <li>
      <span className="ds-face is-attending" aria-hidden>
        ✓
      </span>
      <span className="ds-feed-text">
        <b>{sample.title}</b>
        <span className="ds-feed-meta">{sample.meta}</span>
      </span>
      <DsSample />
    </li>
  );

  return (
    <section aria-labelledby="today-activity">
      <h2 id="today-activity" className="ds-h2">
        {t.today.activity}
      </h2>
      <p role="status" className="ds-quiet" style={{ padding: "0 2px", marginBottom: notice ? 14 : 0 }}>
        {notice}
      </p>
      {activity === null ? (
        <ul className="ds-feed" aria-busy="true" aria-label={t.common.loading}>
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <span className="ds-skeleton" style={{ width: 27, height: 27, borderRadius: "50%" }} />
              <span style={{ flex: 1, display: "grid", gap: 6 }}>
                <span className="ds-skeleton" style={{ height: 12, width: "80%" }} />
                <span className="ds-skeleton" style={{ height: 10, width: "30%" }} />
              </span>
            </li>
          ))}
        </ul>
      ) : activity === "error" ? (
        <div role="alert" style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", alignItems: "baseline", padding: "0 2px" }}>
          <p className="ds-quiet">{t.today.activityError}</p>
          <button type="button" className="ds-link" onClick={retry}>
            {t.common.retry}
          </button>
        </div>
      ) : (
        <>
          {activity.length === 0 && (
            <p className="ds-quiet" style={{ padding: "0 2px", marginBottom: sampleItem ? 14 : 0 }}>
              {t.plan.activityEmpty}
            </p>
          )}
          {(activity.length > 0 || sampleItem) && (
            <ol className="ds-feed">
              {activity.map((a) => {
                const union = a.actor_kind === "union";
                const together = undoable.get(a.id);
                // Offered once for the whole call, on its newest line here.
                const first = !!together && together.length > 1 && activity.find((x) => together.includes(x.id)) === a;
                return (
                  <li key={a.id}>
                    <span className="ds-face" aria-hidden>
                      {union ? <Spark size={13} color="currentColor" /> : a.actor_label.charAt(0)}
                    </span>
                    <span className="ds-feed-text">
                      <b>{a.actor_label}</b> {activityLine(a, t)}
                      <span className="ds-feed-meta">
                        {timeAgo(a.created_at, locale)}
                        {together && (
                          <button type="button" className="ds-link ds-feed-undo" disabled={undoing} aria-label={t.plan.undoOne(activityLine(a, t))} onClick={() => void undo([a.id])}>
                            {t.plan.undo}
                          </button>
                        )}
                      </span>
                      {/* On its own line: it is about the whole call, not this person. */}
                      {first && (
                        <button type="button" className="ds-link ds-feed-undo is-group" disabled={undoing} onClick={() => void undo(together)}>
                          {t.plan.undoAll(together.length, sharedDestination(activity.filter((x) => together.includes(x.id)), t))}
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
              {sampleItem}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
