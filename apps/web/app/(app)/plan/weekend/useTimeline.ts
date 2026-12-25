"use client";

import { useCallback, useEffect, useState } from "react";
import { isStep, timeChanged, timelineDays, type StepLink, type VendorContact, type Wedding } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import {
  clearStep, deleteMoments, fetchMoments, fetchStepLinks, fetchVendorContacts, fetchVendorNames, markReviewed, saveMoment, saveStepLinks, sortMoments,
  type EditableMoment, type VendorName,
} from "@/lib/momentsData";
import { useWedding } from "@/lib/wedding";

/** The wedding's moments, both kinds, which actions serve which steps, and the vendors they can name. A change
 *  is stored first, then shown. */
export function useTimeline(wedding: Wedding) {
  const { t: dict, locale } = useLocale();
  const t = dict.timeline;
  const { setWedding } = useWedding();
  const sourceLocale = wedding.default_locale || locale;
  const [data, setData] = useState<{ moments: EditableMoment[]; vendors: VendorName[]; contacts: VendorContact[]; links: StepLink[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback(async () => {
    try {
      const [moments, vendors, links, contacts] = await Promise.all([
        fetchMoments(wedding.id, sourceLocale), fetchVendorNames(wedding.id), fetchStepLinks(wedding.id),
        // A help beside a vendor's name: without it the timeline still stands.
        fetchVendorContacts(wedding.id).catch((e): VendorContact[] => {
          console.error("Failed to load the vendors' contacts:", e);
          return [];
        }),
      ]);
      setData({ moments, vendors, contacts, links });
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

  const show = (moments: EditableMoment[], links: StepLink[], text: string) => {
    setData((d) => d && { ...d, moments: sortMoments(moments), links });
    setNotice({ id: Date.now(), text });
    // The rest of the app shows the new dates without a reload.
    const days = timelineDays(moments);
    if (days.first_day !== wedding.first_day || days.last_day !== wedding.last_day) setWedding({ ...wedding, ...days });
  };

  const moments = data?.moments ?? null;
  const links = data?.links ?? [];
  /** These throw when the change was not stored whole: sent again, it completes. */
  const save = async (before: EditableMoment | null, after: EditableMoment, stepIds: readonly string[]) => {
    const step = isStep(after);
    const had = links.filter((l) => l.moment_id === after.id);
    const wanted = step ? [] : stepIds;
    await saveMoment(wedding.id, before, after, sourceLocale);
    await saveStepLinks(wedding.id, after.id, had.map((l) => l.step_id), wanted);
    if (!step && links.some((l) => l.step_id === after.id)) await clearStep(after.id);
    // The database flags what a moved step puts in question: read it back.
    const next = await fetchStepLinks(wedding.id).catch(() => [
      ...links.filter((l) => l.moment_id !== after.id && (step || l.step_id !== after.id)),
      ...wanted.map((step_id) => had.find((l) => l.step_id === step_id) ?? { moment_id: after.id, step_id, to_review: false }),
    ]);
    const flagged = before && timeChanged(before, after) ? next.filter((l) => l.step_id === after.id && l.to_review).length : 0;
    show([...(moments ?? []).filter((m) => m.id !== after.id), after], next, flagged ? t.savedReview(flagged) : t.saved);
  };
  const reviewed = async (id: string) => {
    await markReviewed(id);
    setData((d) => d && { ...d, links: d.links.map((l) => (l.moment_id === id ? { ...l, to_review: false } : l)) });
  };
  const remove = async (id: string) => {
    await deleteMoments([id]);
    show((moments ?? []).filter((m) => m.id !== id), links.filter((l) => l.moment_id !== id && l.step_id !== id), t.removed);
  };

  return { moments, vendors: data?.vendors ?? [], contacts: data?.contacts ?? [], links, failed, load, notice, save, reviewed, remove };
}

export type Timeline = ReturnType<typeof useTimeline>;
