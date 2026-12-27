"use client";

import React, { useRef, useState } from "react";
import { knownName, parseTaskLines } from "@union/shared";
import { useT } from "@/lib/i18n/client";
import type { NewTask } from "@/lib/useTasks";
import { NameField } from "./NameField";

/** One line, Enter, next: the field keeps the focus so a whole list can be
 *  typed in a row, and a pasted list gives one task per line. A date or a
 *  person, once set, stays for the next ones. `owner`: whose list is being
 *  looked at, so a task added there stays in it. */
export function AddTask({ names, owner, onAdd }: { names: string[]; owner: string | null; onAdd: (tasks: NewTask[]) => void }) {
  const t = useT().tasks;
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [more, setMore] = useState(false);
  const [due, setDue] = useState("");
  const [who, setWho] = useState("");
  const [high, setHigh] = useState(false);
  const [said, setSaid] = useState("");

  const add = (typed: string) => {
    const lines = parseTaskLines(typed);
    field.current?.focus();
    if (!lines.length) return;
    onAdd(lines.map((line) => ({ ...line, due_on: due || null, owner_name: knownName(who, names) ?? owner, priority: high ? "high" : "normal" })));
    setText("");
    // A priority is about one task: it does not follow to the next.
    setHigh(false);
    setSaid(lines.length === 1 ? t.added(lines[0].title) : t.addedMany(lines.length));
  };

  return (
    <div style={{ marginBottom: 18 }}>
      <form
        className="ds-add"
        onSubmit={(e) => {
          e.preventDefault();
          add(text);
        }}
      >
        <label className="ds-sr" htmlFor="task-new">{t.addLabel}</label>
        <input
          ref={field}
          id="task-new"
          type="text"
          autoComplete="off"
          maxLength={200}
          placeholder={t.addPlaceholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (!/\S\s*\n\s*\S/.test(pasted)) return;
            e.preventDefault();
            add(`${text}${pasted}`);
          }}
        />
        <button type="submit" className="ds-btn">{t.add}</button>
      </form>
      <p role="status" className="ds-ok" style={{ overflowWrap: "anywhere" }}>{said}</p>
      {more ? (
        <div className="ds-pair" style={{ marginTop: 10 }}>
          <div className="ds-form-field">
            <label className="ds-label" htmlFor="task-new-due">{t.dueOn}</label>
            <input id="task-new-due" type="date" value={due} aria-describedby="task-new-hint" onChange={(e) => setDue(e.target.value)} />
          </div>
          <NameField id="task-new-who" label={t.owner} value={who} onChange={setWho} names={names} />
          <div style={{ gridColumn: "1 / -1" }}>
            <div className="ds-chips is-quiet" style={{ marginBottom: 0 }}>
              <button type="button" className="ds-chip" aria-pressed={high} onClick={() => setHigh(!high)}>{t.high}</button>
            </div>
            <p className="ds-hint" id="task-new-hint">{t.addMoreHint}</p>
          </div>
        </div>
      ) : (
        <button type="button" className="ds-link" style={{ minHeight: 40, padding: "0 2px" }} onClick={() => setMore(true)}>{t.addMore}</button>
      )}
    </div>
  );
}
