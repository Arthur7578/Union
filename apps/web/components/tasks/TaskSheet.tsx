"use client";

import React, { useEffect, useState } from "react";
import { TASK_NOTE_MAX, TASK_PRIORITIES, TASK_STATUSES, TASK_TITLE_MAX, knownName, uniqueNames, type Task } from "@union/shared";
import { FormSheet } from "@/components/budget/forms";
import { fetchCollaborators } from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import type { TaskFields } from "@/lib/tasksApi";
import { useWedding } from "@/lib/wedding";
import { NameField } from "./NameField";

/** Names to offer as an owner: the couple, the team, then anyone already
 *  given a task. The team's names are a help: without them the rest stands. */
export function useOwnerNames(tasks: readonly Task[] | null): string[] {
  const { wedding } = useWedding();
  const [team, setTeam] = useState<(string | null)[]>([]);
  const weddingId = wedding?.id;
  useEffect(() => {
    if (!weddingId) return;
    let here = true;
    fetchCollaborators(weddingId).then(
      (people) => here && setTeam(people.map((p) => p.profile_full_name)),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [weddingId]);
  const couple = [wedding?.partner_one, wedding?.partner_two].map((name) => name?.trim().split(/\s+/)[0]);
  return uniqueNames([...couple, ...team, ...(tasks ?? []).map((t) => t.owner_name)]);
}

function Pick<V extends string>({ label, options, names, value, onChange }: {
  label: string; options: readonly V[]; names: Record<V, string>; value: V; onChange: (value: V) => void;
}) {
  return (
    <div className="ds-form-field">
      <p className="ds-label" aria-hidden>{label}</p>
      <div className="ds-chips is-wrap is-quiet" role="group" aria-label={label} style={{ marginBottom: 0 }}>
        {options.map((o) => (
          <button key={o} type="button" className="ds-chip" aria-pressed={value === o} onClick={() => onChange(o)}>{names[o]}</button>
        ))}
      </div>
    </div>
  );
}

/** Everything about one task. Nothing changes before the button. */
export function TaskSheet({ task, tasks, onSave, onRemove, onClose }: {
  task: Task; tasks: readonly Task[]; onSave: (fields: TaskFields) => void; onRemove: () => void; onClose: () => void;
}) {
  const t = useT().tasks;
  const names = useOwnerNames(tasks);
  const categories = uniqueNames(tasks.map((other) => other.category));
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.due_on ?? "");
  const [owner, setOwner] = useState(task.owner_name ?? "");
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority);
  const [category, setCategory] = useState(task.category ?? "");
  const [note, setNote] = useState(task.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim()) return setError(t.needTitle);
    // The name as it was, unless retyped: another spelling in use must not replace it.
    const same = (typed: string, stored: string | null, known: string[]) => (typed === (stored ?? "") ? stored : knownName(typed, known));
    onSave({
      title: title.trim(),
      due_on: due || null,
      owner_name: same(owner, task.owner_name, names),
      status,
      priority,
      category: same(category, task.category, categories),
      note: note.trim() || null,
    });
  };

  return (
    <FormSheet title={t.editTitle} submit={t.save} error={error} onSubmit={submit} onClose={onClose}>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="task-title">{t.title}</label>
        <textarea id="task-title" rows={2} maxLength={TASK_TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))} />
      </div>
      <Pick label={t.status} options={TASK_STATUSES} names={t.statuses} value={status} onChange={setStatus} />
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="task-due">{t.dueOn}</label>
        <input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <NameField id="task-owner" label={t.owner} hint={t.ownerHint} value={owner} onChange={setOwner} names={names} />
      <Pick label={t.priority} options={TASK_PRIORITIES} names={t.priorities} value={priority} onChange={setPriority} />
      <NameField id="task-category" label={t.category} value={category} onChange={setCategory} names={categories} />
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="task-note">{t.note}</label>
        <textarea id="task-note" rows={3} maxLength={TASK_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <button type="button" className="ds-link is-danger" style={{ minHeight: 40 }} onClick={onRemove}>{t.remove}</button>
    </FormSheet>
  );
}
