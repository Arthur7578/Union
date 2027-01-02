"use client";

import React from "react";
import Link from "next/link";
import { PAGE_BLOCKS, blockDrawing, blockHasSwitch, blockModule, isBespokeTemplate, lookShows, lookWords, type GuestModuleKey, type GuestModules, type GuestPageTemplate, type PageBlock } from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { Switch } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { useLookWords } from "../lookWords";
import { partHref, wordsHref } from "../page-content/partHref";

/**
 * Step 2's list: every part the couple can write, always all of them and
 * always in the same order. One the look does not draw stays in its place,
 * marked hidden, and still opens: nobody has to wonder where their text went.
 */
export function PartsList({
  template,
  modules,
  written,
  onToggle,
}: {
  /** null while it loads, or if it could not be read. */
  template: GuestPageTemplate | null;
  modules: GuestModules;
  /** Whether something is written there; null when not known. */
  written: (block: PageBlock) => boolean | null;
  onToggle: (key: GuestModuleKey) => void;
}) {
  const t = useT().guests.modules;
  const words = useLookWords();

  const status = (block: PageBlock): { text: string; tone: string; note?: string } => {
    const filled = written(block);
    if (template && !lookShows(template, block))
      return { text: words.hidden(template), tone: "is-quiet", note: filled && block !== "travel" ? words.s.keptText : undefined };
    // Its drawing has words of its own: nothing is ever missing there.
    if (template && blockDrawing(template, block) === "partly") return { text: words.partly(template), tone: "", note: words.partlyShort(block) };
    const key = blockModule(block);
    if (key && !modules[key]) return { text: t.deactivated, tone: "is-quiet" };
    // The carpool board has no real trips yet (issue #109): say so when on.
    if (block === "travel") return { text: t.travelSample, tone: "is-warn" };
    if (block === "card") return { text: t.ready, tone: "" };
    if (filled === null) return { text: t.activated, tone: "" };
    if (filled) return { text: t.ready, tone: "" };
    if (template && block === "faq" && isBespokeTemplate(template)) return { text: t.ready, tone: "", note: words.s.ownQuestions };
    return block === "details" ? { text: words.s.optional, tone: "is-quiet" } : { text: t.empty, tone: "is-warn" };
  };

  return (
    <div className="ds-group" role="group" aria-label={words.s.list}>
      {PAGE_BLOCKS.map((block) => {
        const key = blockModule(block);
        const { label, sub } = words.block(block);
        const s = status(block);
        const inside = (
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="ds-row-title" style={{ whiteSpace: "normal" }}>
              {label}
            </span>
            <span className="ds-row-sub">{sub}</span>
            <span className={`ds-badge ${s.tone} ds-part-state`}>{s.text}</span>
            {s.note ? <span className="ds-row-sub">{s.note}</span> : null}
          </span>
        );
        return (
          <div key={block} role="group" aria-label={label} className="ds-page-part">
            {block === "travel" ? (
              <div className="ds-row is-static">{inside}</div>
            ) : (
              <Link href={partHref(block)} className="ds-row" aria-label={`${t.edit} · ${label}`}>
                {inside}
                <span className="ds-chev">
                  <ChevronRight stroke="currentColor" />
                </span>
              </Link>
            )}
            {/* Off or on would change nothing for guests while the look leaves it out. */}
            {key && (template === null || blockHasSwitch(template, block)) ? <Switch on={modules[key]} onChange={() => onToggle(key)} label={label} /> : null}
          </div>
        );
      })}
      {template && lookWords(template).length ? (
        <div role="group" aria-label={words.s.words.label} className="ds-page-part">
          <Link href={wordsHref()} className="ds-row" aria-label={`${t.edit} · ${words.s.words.label}`}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="ds-row-title" style={{ whiteSpace: "normal" }}>
                {words.s.words.label}
              </span>
              <span className="ds-row-sub">{words.s.words.sub}</span>
            </span>
            <span className="ds-chev">
              <ChevronRight stroke="currentColor" />
            </span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
