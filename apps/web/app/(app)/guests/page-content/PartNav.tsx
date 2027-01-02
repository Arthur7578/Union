"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { followingBlock, lookShows, type GuestModules, type GuestPageTemplate, type PageBlock } from "@union/shared";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { PREVIEW_HOME } from "@/lib/previewExit";
import { useLookWords } from "../lookWords";
import { partHref } from "./partHref";
import type { SaveState } from "./fields";

const Edits = createContext<((card: string, unsaved: boolean) => void) | null>(null);

/** Which cards of the page hold changes that were not saved. */
export function useUnsavedCards() {
  const [cards, setCards] = useState<ReadonlySet<string>>(new Set());
  const mark = useCallback((card: string, unsaved: boolean) => {
    setCards((prev) => {
      if (prev.has(card) === unsaved) return prev;
      const next = new Set(prev);
      if (unsaved) next.add(card);
      else next.delete(card);
      return next;
    });
  }, []);
  return { unsaved: cards.size > 0, mark };
}

export const UnsavedCards = Edits.Provider;

/**
 * A card's side of it: anything typed, chosen, added or removed marks it; its
 * own save clears it, unless something changed while it was being saved. What
 * saves by itself (a photo) sits under `data-saves-itself`.
 */
export function useCardEdits(card: string, state: SaveState) {
  const mark = useContext(Edits);
  const changedSince = useRef(false);
  useEffect(() => {
    if (state === "saving") changedSince.current = false;
    if (state === "saved" && !changedSince.current) mark?.(card, false);
  }, [state, card, mark]);
  const touch = (e: React.SyntheticEvent) => {
    const target = e.target as Element;
    if (target.closest("[data-saves-itself]")) return;
    if (e.type === "click" && !target.closest("button")) return;
    changedSince.current = true;
    mark?.(card, true);
  };
  return { onInput: touch, onClick: touch };
}

const pill: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 48,
  padding: "8px 18px",
  borderRadius: 999,
  border: `1px solid ${T.accentBorder}`,
  background: T.surface,
  color: T.accentInk,
  fontWeight: 600,
  fontSize: 14.5,
  textAlign: "center",
  textDecoration: "none",
};

/**
 * Under a part's editor: on to the next part guests will see, or, after the
 * last, to the page read as a guest; and back to the guest page's own screen.
 * With changes not saved, it says so before leaving.
 */
export function PartNav({
  block,
  template,
  modules,
  unsaved,
}: {
  /** Null for the look's own sentences, which come last. */
  block: PageBlock | null;
  template: GuestPageTemplate;
  modules: GuestModules;
  unsaved: boolean;
}) {
  const words = useLookWords();
  const seeAsGuest = useT().guests.modules.previewAsGuest;
  const [asked, setAsked] = useState<string | null>(null);
  const next = block ? followingBlock(template, modules, block) : null;
  const onward = next
    ? { href: partHref(next), label: words.s.next(words.block(next).label) }
    : { href: "/guest/preview", label: seeAsGuest };
  const guard = (href: string) => (e: React.MouseEvent) => {
    if (!unsaved) return;
    e.preventDefault();
    setAsked(href);
  };
  return (
    <nav aria-label={words.s.list} style={{ margin: "4px 0 8px" }}>
      {unsaved && asked ? (
        <div role="alert" style={{ fontSize: 13.5, color: T.ink, margin: "0 4px 10px" }}>
          {words.s.unsaved}{" "}
          <Link href={asked} style={{ color: T.accentInk, fontWeight: 600, textDecoration: "underline" }}>
            {words.s.leaveAnyway}
          </Link>
        </div>
      ) : null}
      <Link href={onward.href} onClick={guard(onward.href)} style={pill}>
        {onward.label}
      </Link>
      <Link
        href={PREVIEW_HOME}
        onClick={guard(PREVIEW_HOME)}
        style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 6, fontSize: 14, fontWeight: 600, color: T.accentInk }}
      >
        {words.s.backToPage}
      </Link>
    </nav>
  );
}

/** The look guests see the page in, and the way to change it. */
export function CurrentLook({ template }: { template: GuestPageTemplate }) {
  const words = useLookWords();
  return (
    <p style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 10px", margin: "-8px 2px 10px", fontSize: 13.5, color: T.muted }}>
      {words.s.currentLook(words.look(template))}
      <Link href={PREVIEW_HOME} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600, color: T.accentInk }}>
        {words.s.changeLook}
      </Link>
    </p>
  );
}

/** That guests do not see this part with the current look, and where it comes
 *  back; or what the look takes of it, when it draws only some. */
export function LookNote({ template, block }: { template: GuestPageTemplate; block: PageBlock }) {
  const words = useLookWords();
  const note = lookShows(template, block) ? words.partlyLong(template, block) : words.hiddenLong(template, block);
  if (!note) return null;
  return (
    <p role="note" style={{ margin: "0 0 14px", padding: "12px 14px", borderRadius: 14, background: T.tanSoft, color: T.ink, fontSize: 13.5, lineHeight: 1.45 }}>
      {note}
    </p>
  );
}

/**
 * A part in the page that lists them all. One the look leaves out keeps its
 * place, folded under its name with why, instead of disappearing.
 */
export function PartSlot({ template, block, children }: { template: GuestPageTemplate; block: PageBlock; children: React.ReactNode }) {
  const words = useLookWords();
  if (lookShows(template, block))
    return (
      <>
        <LookNote template={template} block={block} />
        {children}
      </>
    );
  return (
    <section
      aria-label={words.block(block).label}
      style={{ background: T.surface, border: `1px dashed ${T.line3}`, borderRadius: 18, padding: "14px 16px 6px", marginBottom: 16 }}
    >
      <div className="u-serif" style={{ fontSize: 22, fontWeight: 600, color: T.ink, marginBottom: 10 }}>
        {words.block(block).label}
      </div>
      <LookNote template={template} block={block} />
      <details>
        <summary style={{ minHeight: 44, display: "flex", alignItems: "center", fontSize: 14, fontWeight: 600, color: T.accentInk, cursor: "pointer" }}>
          {words.s.showAnyway}
        </summary>
        {children}
      </details>
    </section>
  );
}
