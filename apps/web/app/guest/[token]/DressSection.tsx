"use client";

import { resolveText, type GuestPageContent, type StoredText } from "@union/shared";
import { useLocale } from "@/lib/i18n/client";
import { LOCALES } from "@/lib/i18n";
import { useId } from "react";
import { paletteColumns, swatchLines } from "@/lib/brushSwatch";
import { BrushSwatch } from "./BrushSwatch";
import { SectionHead } from "./SectionHead";

/** La tenue: the dress code, a word on it, the palette and a last line. */
export function DressSection({ content }: { content: GuestPageContent }) {
  const { t, locale } = useLocale();
  const copy = t.weddingPage;
  const say = (value: StoredText) => resolveText(value, locale, LOCALES);
  const code = say(content.page?.dress_code);
  const text = say(content.page?.dress_text);
  const note = say(content.page?.dress_note);
  const palette = content.page?.palette ?? [];
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <>
      <SectionHead title={copy.dressTitle} />
      <div className="wp-dress">
        {code ? <p className="wp-dress-code">{code}</p> : null}
        {text ? <p>{text}</p> : null}
        {palette.length ? (
          <ul
            className="wp-swatches"
            aria-label={copy.palette}
            style={{ "--cols": paletteColumns(palette.length) } as React.CSSProperties}
          >
            {palette.map((s, i) => {
              const name = (s.name ? say(s.name) : "") ?? "";
              const lines = swatchLines(name);
              return (
                <li key={`${s.color}-${i}`}>
                  <BrushSwatch color={s.color} seed={i + 1} id={`${uid}-sw${i}`} />
                  {lines.length ? (
                    <span className="wp-swatch-name">
                      {lines.map((line, k) => (
                        <span key={k}>
                          {line}
                          {k < lines.length - 1 ? " " : null}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="wp-sr">{s.color}</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
        {note ? <p className="wp-dress-note">{note}</p> : null}
      </div>
    </>
  );
}
