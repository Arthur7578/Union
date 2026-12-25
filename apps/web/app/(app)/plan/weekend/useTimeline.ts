"use client";

import { useCallback, useEffect, useState } from "react";
import { timelineDays, type Wedding } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import {
  deleteMoments, fetchMoments, fetchVendorNames, saveMoment, sortMoments, type EditableMoment, type VendorName,
} from "@/lib/momentsData";
import { useWedding } from "@/lib/wedding";

/** The wedding's moments, both kinds, and the vendors they can name. A change
 *  is stored first, then shown. */
export function useTimeline(wedding: Wedding) {
  const { t: dict, locale } = useLocale();
  const t = dict.timeline;
  const { setWedding } = useWedding();
  const sourceLocale = wedding.default_locale || locale;
  const [data, setData] = useState<{ moments: EditableMoment[]; vendors: VendorName[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback(async () => {
    try {
      const [moments, vendors] = await Promise.all([fetchMoments(wedding.id, sourceLocale), fetchVendorNames(wedding.id)]);
      setData({ moments, vendors });
      setFailed(false);
    } catch (e) {
      console.error("Failed to load the timeline:", e);
      setFailed(true);
    }
  }, [wedding.id, sourceLocale]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading on arrival
    void load();
  }, [load]);

  const show = (moments: EditableMoment[], text: string) => {
    setData((d) => d && { ...d, moments: sortMoments(moments) });
    setNotice({ id: Date.now(), text });
    // The rest of the app shows the new dates without a reload.
    const days = timelineDays(moments);
    if (days.first_day !== wedding.first_day || days.last_day !== wedding.last_day) setWedding({ ...wedding, ...days });
  };

  const moments = data?.moments ?? null;
  /** Both throw when nothing was stored. */
  const save = async (before: EditableMoment | null, after: EditableMoment) => {
    await saveMoment(wedding.id, before, after, sourceLocale);
    show([...(moments ?? []).filter((m) => m.id !== after.id), after], t.saved);
  };
  const remove = async (id: string) => {
    await deleteMoments([id]);
    show((moments ?? []).filter((m) => m.id !== id), t.removed);
  };

  return { moments, vendors: data?.vendors ?? [], failed, load, notice, save, remove };
}

export type Timeline = ReturnType<typeof useTimeline>;
