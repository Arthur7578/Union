"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { likelyAlreadyListed, parseGuestList, type ImportedGuest } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { createGuestWithLinks } from "@/lib/data";
import { ChevronLeft } from "@/components/icons";
import { useGuests } from "../useGuests";

const fullName = (g: ImportedGuest) => [g.first_name, g.last_name].filter(Boolean).join(" ");

/**
 * Guests › List › Import: paste a list (Notes, WhatsApp, a spreadsheet) or
 * pick a CSV file, check what Union read, then add the guests. The box is
 * the editor: the preview follows it as the couple types. Guests that look
 * already listed start unticked.
 */
export default function GuestsImportPage() {
  const t = useT();
  const c = t.guests.importList;
  const { wedding } = useWedding();
  const { guests: existing, reload } = useGuests(wedding?.id);
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState(false);
  /** Lines the couple ticked or unticked by hand, over the default. */
  const [choice, setChoice] = useState<Record<number, boolean>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ added: number; failed: number } | null>(null);

  const parsed = useMemo(() => parseGuestList(text), [text]);
  const dupes = useMemo(() => likelyAlreadyListed(parsed.guests, existing ?? []), [parsed, existing]);
  const included = (g: ImportedGuest) => choice[g.line] ?? !dupes.has(g.line);
  const toAdd = parsed.guests.filter(included);

  if (!wedding) return null;

  const edit = (next: string) => {
    setText(next);
    // Line numbers move with the text, so ticks by hand no longer match.
    setChoice({});
    setResult(null);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError(false);
    try {
      edit(await file.text());
    } catch {
      setFileError(true);
    }
  };

  const add = async () => {
    const batch = toAdd;
    if (batch.length === 0) return;
    setResult(null);
    setProgress({ done: 0, total: batch.length });
    const failedLines = new Set<number>();
    let added = 0;
    // One at a time: each guest is created whole or not at all, and a
    // failure leaves the others in.
    for (const g of batch) {
      try {
        await createGuestWithLinks({
          wedding_id: wedding.id,
          first_name: g.first_name,
          last_name: g.last_name,
          email: g.email,
          phone: g.phone,
          primary_group: g.group,
        });
        added += 1;
      } catch {
        failedLines.add(g.line);
      }
      setProgress({ done: added + failedLines.size, total: batch.length });
    }
    // Keep in the box only what didn't go in: the failures, and the lines
    // the couple chose not to add or that had no name.
    const addedLines = new Set(batch.filter((g) => !failedLines.has(g.line)).map((g) => g.line));
    const left = text
      .split(/\r\n|\n|\r/)
      .filter((_, i) => !addedLines.has(i + 1))
      .join("\n");
    // A header row alone, once every guest under it went in, is nothing to keep.
    const rest = parseGuestList(left);
    setText(rest.guests.length + rest.skipped.length > 0 ? left : "");
    setChoice({});
    setProgress(null);
    setResult({ added, failed: failedLines.size });
    await reload().catch(() => {});
  };

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start" }}>
          <Link href="/guests" className="ds-back" aria-label={c.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <h1 className="ds-h1" style={{ fontSize: 30 }}>
            {c.title}
          </h1>
        </header>
        <p className="ds-quiet" style={{ margin: "0 2px 18px" }}>
          {c.lead}
        </p>

        <label htmlFor="ds-import-text" className="ds-row-title" style={{ display: "block", margin: "0 2px 4px" }}>
          {c.pasteLabel}
        </label>
        <p id="ds-import-hint" className="ds-quiet" style={{ margin: "0 2px 8px", fontSize: 13 }}>
          {c.pasteHint}
        </p>
        <div className="ds-field is-area">
          <textarea
            id="ds-import-text"
            aria-describedby="ds-import-hint"
            value={text}
            onChange={(e) => edit(e.target.value)}
            placeholder={c.pastePlaceholder}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <label htmlFor="ds-import-file" className="ds-row-title" style={{ display: "block", margin: "18px 2px 4px" }}>
          {c.fileLabel}
        </label>
        <p className="ds-quiet" style={{ margin: "0 2px 8px", fontSize: 13 }}>
          {c.fileHint}
        </p>
        <input
          id="ds-import-file"
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {fileError && (
          <p role="alert" className="ds-row-sub ds-status is-declined">
            {c.fileError}
          </p>
        )}

        {result && (
          <div role="status" className="ds-banner" style={{ marginTop: 18 }}>
            <span>
              <b>{c.added(result.added)}</b> {result.failed > 0 && c.failed(result.failed)}
            </span>
            <Link href="/guests" className="ds-link">
              {c.seeList}
            </Link>
          </div>
        )}

        {parsed.guests.length > 0 && (
          <section aria-labelledby="ds-import-found">
            <h2 id="ds-import-found" className="ds-h2">
              {c.previewTitle(parsed.guests.length)}
            </h2>
            <ul role="list" aria-label={c.previewTitle(parsed.guests.length)} className="ds-group">
              {parsed.guests.map((g) => {
                const name = fullName(g);
                const contact = [g.email, g.phone, g.group].filter(Boolean).join(" · ");
                return (
                  <li key={g.line}>
                    <label className="ds-row" style={{ cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={included(g)}
                        aria-label={c.include(name)}
                        onChange={(e) => setChoice((prev) => ({ ...prev, [g.line]: e.target.checked }))}
                      />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span className="ds-row-title">{name}</span>
                        {contact && <span className="ds-row-sub">{contact}</span>}
                        {dupes.has(g.line) && (
                          <span className="ds-row-sub ds-status is-pending">{c.alreadyListed}</span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {parsed.skipped.length > 0 && (
          <section aria-labelledby="ds-import-skipped">
            <h2 id="ds-import-skipped" className="ds-h2">
              {c.skippedTitle(parsed.skipped.length)}
            </h2>
            <ul role="list" className="ds-group">
              {parsed.skipped.map((s) => (
                <li key={s.line} className="ds-row">
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="ds-row-sub" style={{ marginTop: 0 }}>
                      {c.line(s.line)}
                    </span>
                    <span className="ds-row-title" style={{ overflowWrap: "anywhere" }}>
                      {s.text}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {parsed.guests.length > 0 && (
          <div style={{ marginTop: 20, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button type="button" className="ds-btn" onClick={add} disabled={progress !== null || toAdd.length === 0}>
              {progress ? c.adding(progress.done, progress.total) : c.add(toAdd.length)}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
