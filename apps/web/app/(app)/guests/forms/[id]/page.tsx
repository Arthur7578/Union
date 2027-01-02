"use client";

import { fromDateInput, toDateInput } from "@/lib/dateLabels";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import type {
  AnsweredRsvpStatus,
  Form,
  FormGuestCopy,
  LocalizedText,
  RsvpBlockCopy,
  RsvpQuestion,
} from "@union/shared";
import {
  isAutoTranslated,
  lookReplyDefaults,
  moveRsvpAnswer,
  rsvpAnswers,
  setTextForLocale,
  textForLocale,
} from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { previewHrefFrom } from "@/lib/previewExit";
import {
  deleteForm,
  fetchForm,
  formGuestCopy,
  formQuestions,
  formStatus,
  rsvpCopy,
  updateForm,
  updateWedding,
} from "@/lib/data";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { useLocale, useT } from "@/lib/i18n/client";
import { getDictionary, LOCALES, type Locale } from "@/lib/i18n";
import { rsvpDefaults } from "@/lib/i18n/text";
import {
  applyTranslations,
  collectTranslatable,
  requestTranslations,
} from "@/lib/formTranslation";
import { BackHeader } from "@/components/BackHeader";
import { Card, Chip, Button, Loading, Switch, StatusPill } from "@/components/ui";
import { ExtraGuestsRights } from "./ExtraGuestsRights";
import { QuestionIdeas } from "./QuestionIdeas";
import { useLookWords } from "../../lookWords";
import { wordsHref } from "../../page-content/partHref";
import { useGuestPageLook } from "../../useGuestPageLook";

const KIND_TONE: Record<RsvpQuestion["kind"], { bg: string; fg: string }> = {
  single: { bg: T.violetBg, fg: T.violetInk },
  multi: { bg: T.greenBg, fg: T.greenDeep },
  short: { bg: T.amberBg, fg: T.amberInk },
  comment: { bg: T.amberBg, fg: T.amberInk },
};
const KINDS = ["single", "multi", "short", "comment"] as const;

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `q-${Math.random().toString(36).slice(2)}`;
}

type BuilderWords = ReturnType<typeof useT>["forms"]["builder"];

/** A one-language seed for text the couple is about to write. New questions
 *  and options start life in whichever language they're authoring in, not in
 *  the app's default — a French couple shouldn't have to delete an English
 *  "New question" before writing their own. */
function seed(locale: Locale, text: (t: BuilderWords) => string): LocalizedText {
  return { [locale]: text(getDictionary(locale).forms.builder) };
}

/** The language name as that language writes it ("Français", not "French") —
 *  a tab label is read by whoever is switching to it. */
function localeName(locale: Locale): string {
  return getDictionary(locale).lang[locale];
}


/** Section wrapper — a tinted container + kicker is how organiser-only
 *  settings, guest-facing questions, and access/rights stay visually
 *  distinct as you scroll, instead of blurring into one long form. */
function SectionBlock({
  kicker,
  hint,
  tone,
  children,
}: {
  kicker: string;
  hint?: string;
  tone: { bg: string; border: string; fg: string };
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: tone.bg,
        border: `1px solid ${tone.border}`,
        borderRadius: 20,
        padding: 16,
        marginTop: 18,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          fontSize: 11,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: tone.fg,
        }}
      >
        {kicker}
      </div>
      {hint && (
        <div style={{ fontSize: 12.5, color: T.muted, marginTop: 4, lineHeight: 1.45 }}>
          {hint}
        </div>
      )}
      <div style={{ marginTop: 13, display: "flex", flexDirection: "column", gap: 11 }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Which language the couple is writing in, and the one-click way to fill the
 * others.
 *
 * One switcher for the whole form rather than one per field: every
 * guest-facing string on the page follows it, so "now I'm writing the French
 * version" is a single decision instead of a per-input mode the couple has to
 * keep track of.
 */
function LanguageBar({
  editing,
  onEdit,
  onTranslate,
  translating,
  translateHint,
}: {
  editing: Locale;
  onEdit: (locale: Locale) => void;
  onTranslate: (target: Locale) => void;
  translating: boolean;
  translateHint: string | null;
}) {
  const t = useT().forms.builder.language;
  const others = LOCALES.filter((l) => l !== editing);
  return (
    <div
      style={{
        marginTop: 18,
        padding: "12px 14px",
        borderRadius: 16,
        background: T.surface,
        border: `1px solid ${T.line}`,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 600, color: T.faint, letterSpacing: "0.06em", textTransform: "uppercase" }}>
        {t.kicker}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 9 }}>
        {LOCALES.map((locale) => {
          const active = locale === editing;
          return (
            <button
              key={locale}
              type="button"
              onClick={() => onEdit(locale)}
              aria-pressed={active}
              style={{
                border: `1px solid ${active ? T.accentInk : T.line3}`,
                background: active ? T.accentInk : "transparent",
                color: active ? T.white : T.muted2,
                borderRadius: 20,
                padding: "6px 13px",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {localeName(locale)}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 9, lineHeight: 1.45 }}>
        {t.writing.before}
        <b style={{ color: T.ink2 }}>{localeName(editing)}</b>
        {t.writing.after}
        {t.body}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10, alignItems: "center" }}>
        {others.map((target) => (
          <button
            key={target}
            type="button"
            onClick={() => onTranslate(target)}
            disabled={translating}
            className="u-link"
            style={{ fontSize: 12.5, color: translating ? T.faint : T.accentInk }}
          >
            {translating
              ? t.translating
              : t.translate(localeName(target))}
          </button>
        ))}
      </div>
      {translateHint && (
        <div style={{ fontSize: 11.5, color: T.muted2, marginTop: 8, lineHeight: 1.45 }}>
          {translateHint}
        </div>
      )}
    </div>
  );
}

export default function FormBuilderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { wedding, refresh } = useWedding();
  const { t: words, locale } = useLocale();
  const t = words.forms.builder;
  const [form, setForm] = useState<Form | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [questions, setQuestions] = useState<RsvpQuestion[]>([]);
  const [rsvpCopyState, setRsvpCopyState] = useState<RsvpBlockCopy>({});
  const [guestCopyState, setGuestCopyState] = useState<FormGuestCopy>({});
  // Authoring starts in the couple's own app language — the version they're
  // most likely to write first.
  const [editingLocale, setEditingLocale] = useState<Locale>(locale);
  const [translating, setTranslating] = useState(false);
  const [translateHint, setTranslateHint] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [published, setPublished] = useState(false);
  // Whether this custom form is asked once per person or once per invitation.
  // A meal choice is per person; a song request isn't — so it's the
  // organiser's call, not a default worth guessing at.
  const [perPerson, setPerPerson] = useState(false);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.id) return;
    let ok = true;
    fetchForm(params.id)
      .then((f) => {
        if (!ok) return;
        if (!f) {
          setNotFound(true);
          return;
        }
        setForm(f);
        setQuestions(formQuestions(f));
        setRsvpCopyState(rsvpCopy(f));
        setGuestCopyState(formGuestCopy(f));
        setTitle(f.title);
        setPublished(f.published);
        setPerPerson(f.per_person);
        setOpensAt(toDateInput(f.opens_at, "opens"));
        setClosesAt(toDateInput(f.closes_at, "closes"));
      })
      .catch(() => ok && setNotFound(true));
    return () => {
      ok = false;
    };
  }, [params.id]);

  if (notFound) {
    return (
      <main className="u-main">
        <BackHeader title={t.form} fallback="/guests/forms" />
        <Card style={{ textAlign: "center", padding: "28px 20px" }}>
          <div style={{ fontSize: 14, color: T.muted }}>
            {t.notFound}
          </div>
        </Card>
      </main>
    );
  }

  if (!wedding || !form) {
    return (
      <main className="u-main">
        <BackHeader title={t.form} fallback="/guests/forms" />
        <Loading />
      </main>
    );
  }

  const markDirty = () => setDirty(true);

  const patchQuestion = (id: string, next: Partial<RsvpQuestion>) => {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...next } : q)));
    markDirty();
  };

  const changeKind = (id: string, kind: RsvpQuestion["kind"]) => {
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q;
        const needsOptions = kind === "single" || kind === "multi";
        return {
          ...q,
          kind,
          options: needsOptions
            ? q.options ?? [
                { id: newId(), label: seed(editingLocale, (w) => w.option(1)) },
                { id: newId(), label: seed(editingLocale, (w) => w.option(2)) },
              ]
            : q.options,
        };
      }),
    );
    markDirty();
  };

  /** Rewrite one question's title in the language being edited. */
  const patchQuestionTitle = (id: string, text: string) => {
    setQuestions((qs) =>
      qs.map((q) =>
        q.id === id
          ? { ...q, title: setTextForLocale(q.title, editingLocale, text) }
          : q,
      ),
    );
    markDirty();
  };

  /** Rewrite one option's label. The option's id never changes, so answers
   *  already given keep pointing at this choice however it's reworded. */
  const patchOptionLabel = (questionId: string, optionId: string, text: string) => {
    setQuestions((qs) =>
      qs.map((q) =>
        q.id === questionId
          ? {
              ...q,
              options: (q.options ?? []).map((option) =>
                option.id === optionId
                  ? {
                      ...option,
                      label: setTextForLocale(option.label, editingLocale, text),
                    }
                  : option,
              ),
            }
          : q,
      ),
    );
    markDirty();
  };

  const removeQuestion = (id: string) => {
    setQuestions((qs) => qs.filter((q) => q.id !== id));
    markDirty();
  };

  const moveQuestion = (id: string, dir: -1 | 1) => {
    setQuestions((qs) => {
      const list = [...qs];
      const i = list.findIndex((q) => q.id === id);
      if (i < 0) return list;
      const j = i + dir;
      if (j < 0 || j >= list.length) return list;
      [list[i], list[j]] = [list[j], list[i]];
      return list;
    });
    markDirty();
  };

  const addQuestion = (kind: RsvpQuestion["kind"]) => {
    setQuestions((qs) => [
      ...qs,
      {
        id: newId(),
        kind,
        title: seed(editingLocale, (w) => w.newQuestion),
        required: false,
        options:
          kind === "single" || kind === "multi"
            ? [
                { id: newId(), label: seed(editingLocale, (w) => w.option(1)) },
                { id: newId(), label: seed(editingLocale, (w) => w.option(2)) },
              ]
            : undefined,
      },
    ]);
    markDirty();
  };

  /**
   * Fill another language from the one on screen.
   *
   * Only touches slots that are empty or hold a previous machine translation
   * — anything a person typed in the target language is left exactly as they
   * wrote it. Nothing is saved here: the results land in the form as editable,
   * badged drafts, and the couple still presses Save.
   */
  const translateInto = async (target: Locale) => {
    if (translating) return;
    setTranslating(true);
    setTranslateHint(null);
    setError(null);
    const draft = {
      rsvpCopy: rsvpCopyState,
      guestCopy: guestCopyState,
      questions,
    };
    try {
      const slots = collectTranslatable(draft, editingLocale, target);
      if (slots.length === 0) {
        setTranslateHint(
          t.language.nothing(localeName(target)),
        );
        return;
      }
      const supabase = getBrowserSupabase();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken = session?.access_token;
      if (!accessToken) throw new Error(t.language.signedOut);

      const translations = await requestTranslations(
        form.id,
        slots,
        editingLocale,
        target,
        accessToken,
      );
      const filled = Object.keys(translations).length;
      if (filled === 0) {
        setTranslateHint(t.language.empty);
        return;
      }
      // Applied through functional updates, each against the live value, so a
      // keystroke that landed while the request was in flight isn't clobbered
      // by the snapshot we sent off.
      const apply = (partial: Partial<typeof draft>) =>
        applyTranslations({ ...draft, ...partial }, translations, editingLocale, target);
      setRsvpCopyState((prev) => apply({ rsvpCopy: prev }).rsvpCopy);
      setGuestCopyState((prev) => apply({ guestCopy: prev }).guestCopy);
      setQuestions((prev) => apply({ questions: prev }).questions);
      markDirty();
      setEditingLocale(target);
      setTranslateHint(
        t.language.filled(filled, localeName(target)),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.language.failed,
      );
    } finally {
      setTranslating(false);
    }
  };

  const status = formStatus({ ...form, published, opens_at: fromDateInput(opensAt, "opens"), closes_at: fromDateInput(closesAt, "closes") });

  const save = async () => {
    setSaving(true);
    setError(null);
    setNote(null);
    try {
      const updated = await updateForm(form.id, {
        title: title.trim() || form.title,
        published,
        opens_at: fromDateInput(opensAt, "opens"),
        closes_at: fromDateInput(closesAt, "closes"),
        questions,
        ...(form.kind === "rsvp"
          ? { rsvp_copy: rsvpCopyState }
          : { guest_copy: guestCopyState }),
        // The RSVP block is per person by construction, so this only ever
        // applies to a custom form.
        ...(form.kind === "custom" ? { per_person: perPerson } : {}),
      });
      setForm(updated);
      setDirty(false);
      setNote(t.savedNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t.deleteAsk(form.title))) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteForm(form);
      router.push("/guests/forms");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.deleteFailed);
      setDeleting(false);
    }
  };

  return (
    <main className="u-main">
      <BackHeader
        title={form.title}
        subtitle={dirty ? t.unsaved : t.saved}
        fallback="/guests/forms"
        right={<StatusPill tone={status === "live" ? "green" : status === "scheduled" ? "blue" : status === "closed" ? "accent" : "sand"}>
          {words.forms.status[status]}
        </StatusPill>}
      />

      {/* ---------------- Organiser-only settings ---------------- */}
      <SectionBlock
        kicker={t.settings.kicker}
        hint={
          form.kind === "custom"
            ? t.settings.hintCustom
            : t.settings.hintRsvp
        }
        tone={{ bg: T.sandBg, border: alpha(T.sand, 0.35), fg: T.sand }}
      >
        <Card style={{ padding: "13px 15px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: T.faint, marginBottom: 5 }}>
            {t.settings.name}
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              markDirty();
            }}
            placeholder={t.settings.namePlaceholder}
            className="u-serif"
            style={{
              fontFamily: T.serif,
              fontWeight: 600,
              fontSize: 18,
              color: T.ink,
              padding: "8px 10px",
              minHeight: 40,
              border: `1px solid ${T.line3}`,
              borderRadius: 10,
              background: T.cream,
            }}
          />
        </Card>

        <Card style={{ padding: "13px 15px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: T.faint, marginBottom: 9 }}>
            {t.settings.when}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: T.faint }}>{t.settings.opens}</label>
              <input
                type="date"
                value={opensAt}
                onChange={(e) => {
                  setOpensAt(e.target.value);
                  markDirty();
                }}
                style={{
                  marginTop: 4,
                  minHeight: 38,
                  padding: "8px 10px",
                  fontSize: 14,
                  border: `1px solid ${T.line}`,
                  borderRadius: 10,
                  background: T.surface,
                  color: T.ink,
                }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: T.faint }}>{t.settings.closes}</label>
              <input
                type="date"
                value={closesAt}
                onChange={(e) => {
                  setClosesAt(e.target.value);
                  markDirty();
                }}
                style={{
                  marginTop: 4,
                  minHeight: 38,
                  padding: "8px 10px",
                  fontSize: 14,
                  border: `1px solid ${T.line}`,
                  borderRadius: 10,
                  background: T.surface,
                  color: T.ink,
                }}
              />
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: T.faint, marginTop: 8 }}>
            {t.settings.whenHint}
          </div>
        </Card>
      </SectionBlock>

      {/* ---------------- Which language you're writing ---------------- */}
      <LanguageBar
        editing={editingLocale}
        onEdit={setEditingLocale}
        onTranslate={translateInto}
        translating={translating}
        translateHint={translateHint}
      />

      {/* ---------------- RSVP block wording (guarded) ---------------- */}
      {form.kind === "rsvp" && (
        <RsvpWordingEditor
          weddingId={wedding.id}
          purpose={form.purpose === "reconfirmation" ? "reconfirmation" : "primary"}
          copy={rsvpCopyState}
          locale={editingLocale}
          allowMaybe={wedding.allow_rsvp_maybe}
          onChange={(next) => {
            setRsvpCopyState(next);
            markDirty();
          }}
        />
      )}

      {/* ---------------- Custom form headline (guarded) ---------------- */}
      {form.kind === "custom" && (
        <SectionBlock
          kicker={t.heading.kicker}
          hint={t.heading.hint}
          tone={{ bg: T.accentSoft, border: T.accentBorder, fg: T.accentInk }}
        >
          <CopyField
            caption={t.heading.title(localeName(editingLocale))}
            value={textForLocale(guestCopyState.title, editingLocale)}
            placeholder={title.trim() || form.title}
            auto={isAutoTranslated(guestCopyState.title, editingLocale)}
            onChange={(v) => {
              setGuestCopyState((prev) => ({
                ...prev,
                title: setTextForLocale(prev.title, editingLocale, v),
              }));
              markDirty();
            }}
          />
          <CopyField
            caption={t.heading.line(localeName(editingLocale))}
            value={textForLocale(guestCopyState.subtitle, editingLocale)}
            placeholder={t.heading.linePlaceholder}
            auto={isAutoTranslated(guestCopyState.subtitle, editingLocale)}
            onChange={(v) => {
              setGuestCopyState((prev) => ({
                ...prev,
                subtitle: setTextForLocale(prev.subtitle, editingLocale, v),
              }));
              markDirty();
            }}
          />
        </SectionBlock>
      )}

      {/* ---------------- Guest-facing questions ---------------- */}
      <SectionBlock
        kicker={form.kind === "rsvp" ? t.asked.kickerRsvp : t.asked.kickerCustom}
        hint={
          form.kind === "rsvp"
            ? t.asked.hintRsvp
            : t.asked.hintCustom
        }
        tone={{ bg: T.accentSoft, border: T.accentBorder, fg: T.accentInk }}
      >
        {questions.map((q, idx) => {
          const kind = KIND_TONE[q.kind];
          return (
            <Card key={q.id} style={{ padding: "15px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <select
                  value={q.kind}
                  aria-label={t.asked.type}
                  onChange={(e) => changeKind(q.id, e.target.value as RsvpQuestion["kind"])}
                  style={{
                    background: kind.bg,
                    color: kind.fg,
                    fontWeight: 600,
                    fontSize: 11.5,
                    padding: "5px 10px",
                    borderRadius: 20,
                    border: "none",
                    minHeight: 0,
                  }}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t.kinds[k]}
                    </option>
                  ))}
                </select>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    onClick={() => moveQuestion(q.id, -1)}
                    disabled={idx === 0}
                    aria-label={t.asked.up}
                    className="u-link"
                    style={{ fontSize: 11, color: idx === 0 ? T.faint : T.muted2 }}
                    type="button"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveQuestion(q.id, +1)}
                    disabled={idx === questions.length - 1}
                    aria-label={t.asked.down}
                    className="u-link"
                    style={{ fontSize: 11, color: idx === questions.length - 1 ? T.faint : T.muted2 }}
                    type="button"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={q.required}
                    onClick={() => patchQuestion(q.id, { required: !q.required })}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        width: 16,
                        height: 16,
                        flexShrink: 0,
                        borderRadius: 5,
                        border: `1.5px solid ${q.required ? T.accentInk : alpha(T.ink, 0.28)}`,
                        background: q.required ? T.accentInk : "transparent",
                        color: T.white,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 10,
                        fontWeight: 700,
                        lineHeight: 1,
                        transition: "background .12s ease, border-color .12s ease",
                      }}
                    >
                      {q.required ? "✓" : ""}
                    </span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: q.required ? T.accentInk : T.faint }}>
                      {t.asked.required}
                    </span>
                  </button>
                </div>
              </div>

              {isAutoTranslated(q.title, editingLocale) && (
                <div style={{ marginTop: 11, display: "flex" }}>
                  <AutoBadge />
                </div>
              )}
              <input
                type="text"
                value={textForLocale(q.title, editingLocale)}
                onChange={(e) => patchQuestionTitle(q.id, e.target.value)}
                placeholder={t.asked.titlePlaceholder(localeName(editingLocale))}
                className="u-serif"
                style={{
                  fontFamily: T.serif,
                  fontWeight: 600,
                  fontSize: 18,
                  color: T.ink,
                  padding: "8px 10px",
                  marginTop: 11,
                  minHeight: 40,
                  border: `1px solid ${T.line3}`,
                  borderRadius: 10,
                  background: T.cream,
                }}
              />

              {(q.kind === "single" || q.kind === "multi") && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 11 }}>
                  {(q.options ?? []).map((opt) => (
                    <div key={opt.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input
                        type="text"
                        value={textForLocale(opt.label, editingLocale)}
                        onChange={(e) => patchOptionLabel(q.id, opt.id, e.target.value)}
                        placeholder={localeName(editingLocale)}
                        style={{
                          flex: 1,
                          minHeight: 36,
                          padding: "6px 12px",
                          fontSize: 13,
                          color: T.ink,
                          border: `1px solid ${alpha(T.ink, 0.08)}`,
                          borderRadius: 10,
                          background: T.cream,
                        }}
                      />
                      {isAutoTranslated(opt.label, editingLocale) && <AutoBadge />}
                      <button
                        onClick={() => {
                          // Removing a choice orphans any answer already
                          // pointing at it — deliberate, and the same
                          // trade-off as before ids existed.
                          patchQuestion(q.id, {
                            options: (q.options ?? []).filter((o) => o.id !== opt.id),
                          });
                        }}
                        className="u-link"
                        style={{ color: T.muted2, fontSize: 12 }}
                        type="button"
                      >
                        {t.asked.removeOption}
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      patchQuestion(q.id, {
                        options: [
                          ...(q.options ?? []),
                          {
                            id: newId(),
                            label: seed(
                              editingLocale,
                              (w) => w.option((q.options?.length ?? 0) + 1),
                            ),
                          },
                        ],
                      })
                    }
                    className="u-link"
                    style={{ alignSelf: "flex-start", color: T.accentInk, fontSize: 12.5 }}
                  >
                    {t.asked.addOption}
                  </button>
                </div>
              )}

              {(q.kind === "comment" || q.kind === "short") && (
                <div
                  style={{
                    marginTop: 11,
                    borderRadius: 12,
                    background: T.cream,
                    border: `1px solid ${alpha(T.ink, 0.08)}`,
                    padding: "11px 13px",
                    fontSize: 13,
                    color: T.label,
                    fontStyle: "italic",
                  }}
                >
                  {q.kind === "comment" ? t.asked.longAnswer : t.asked.shortAnswer}
                </div>
              )}

              <button
                onClick={() => removeQuestion(q.id)}
                className="u-link"
                style={{ color: T.danger, fontSize: 12, marginTop: 10 }}
                type="button"
              >
                {t.asked.remove}
              </button>
            </Card>
          );
        })}

        <Card soft style={{ padding: "14px 16px" }}>
          <div style={{ fontWeight: 600, fontSize: 13.5, color: T.accentInk }}>
            {t.asked.add}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 11 }}>
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => addQuestion(kind)}
                style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
              >
                <Chip style={{ fontSize: 11.5, padding: "6px 11px" }}>{t.addKinds[kind]}</Chip>
              </button>
            ))}
          </div>
          <QuestionIdeas
            wedding={wedding}
            questions={questions}
            locale={editingLocale}
            newId={newId}
            onAdd={(q) => {
              setQuestions((qs) => [...qs, q]);
              markDirty();
            }}
          />
        </Card>

      </SectionBlock>

      {/* ---------------- Access & rights ---------------- */}
      <SectionBlock
        kicker={t.access.kicker}
        hint={t.access.hint}
        tone={{ bg: T.blueBg, border: alpha(T.blueInk, 0.28), fg: T.blueInk }}
      >
        <Card style={{ padding: "13px 15px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Switch
              on={published}
              onChange={() => {
                setPublished((v) => !v);
                markDirty();
              }}
              label={t.access.published}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, color: T.ink }}>
                {published ? t.access.published : t.access.draft}
              </div>
              <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>
                {t.access.draftHint}
              </div>
            </div>
          </div>
        </Card>

        {form.kind === "custom" && (
          <Card style={{ padding: "13px 15px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Switch
                on={perPerson}
                onChange={() => {
                  setPerPerson((v) => !v);
                  markDirty();
                }}
                label={t.access.perPersonLabel}
              />
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5, color: T.ink }}>
                  {perPerson ? t.access.perPerson : t.access.perInvitation}
                </div>
                <div style={{ fontSize: 12, color: T.faint, marginTop: 1, lineHeight: 1.45 }}>
                  {perPerson
                    ? t.access.perPersonHint
                    : t.access.perInvitationHint}
                </div>
              </div>
            </div>
          </Card>
        )}

        {form.kind === "rsvp" && form.purpose === "primary" && wedding && (
          <>
            <MaybeAnswerRight wedding={wedding} refresh={refresh} />
            <ExtraGuestsRights wedding={wedding} refresh={refresh} />
          </>
        )}
      </SectionBlock>

      {error && <div className="error" style={{ marginTop: 16 }}>{error}</div>}
      {note && (
        <div style={{ marginTop: 12, fontSize: 12, color: T.faint, padding: "0 4px" }}>
          {note}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Button style={{ width: "100%", height: 50 }} onClick={save} disabled={saving || !dirty}>
          {saving ? words.common.saving : dirty ? t.saveChanges : t.saved}
        </Button>
      </div>

      {!(form.kind === "rsvp" && form.purpose === "primary") && (
        <div style={{ marginTop: 14, textAlign: "center" }}>
          <button
            onClick={remove}
            disabled={deleting}
            className="u-link"
            style={{ color: T.danger, fontSize: 13 }}
            type="button"
          >
            {deleting ? t.deleting : t.delete}
          </button>
        </div>
      )}
    </main>
  );
}

/** The third reply.
 *
 *  Off by default, because a third answer changes what a headcount means: a
 *  couple whose caterer needs a firm number by a date would rather chase an
 *  unsure guest than bank an unsure yes. A couple running a destination
 *  weekend has the opposite problem — forcing yes/no eight months out gets
 *  them answers that are guesses, revised later as a silent status flip that
 *  carries no hint the guest was ever unsure.
 *
 *  Saves immediately rather than waiting for the form's Save button: it is a
 *  wedding setting rather than form content, which is the same reason
 *  ExtraGuestsRights below saves on the spot. */
function MaybeAnswerRight({
  wedding,
  refresh,
}: {
  wedding: NonNullable<ReturnType<typeof useWedding>["wedding"]>;
  refresh: () => Promise<void> | void;
}) {
  const builder = useT().forms.builder;
  const t = builder.maybe;
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const on = wedding.allow_rsvp_maybe;

  const toggle = async () => {
    if (saving) return;
    setSaving(true);
    setErr(null);
    try {
      await updateWedding(wedding.id, { allow_rsvp_maybe: !on });
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : builder.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={{ padding: "13px 15px" }}>
      <div style={{ fontWeight: 600, fontSize: 13.5, color: T.ink }}>
        {t.title}
      </div>
      <div style={{ fontSize: 12, color: T.faint, marginTop: 3, lineHeight: 1.45 }}>
        {t.body}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, opacity: saving ? 0.6 : 1 }}>
        <Switch
          on={on}
          onChange={toggle}
          label={t.allow}
        />
        <span style={{ fontSize: 13, color: T.ink }}>
          {t.allow}
        </span>
      </div>

      <div style={{ fontSize: 11.5, color: T.faint, marginTop: 10, lineHeight: 1.45 }}>
        {on ? (
          <>
            {t.on.before}
            <Link href="/guests/forms" className="u-link" style={{ color: T.accentInk }}>
              {t.on.link}
            </Link>
            {t.on.after}
          </>
        ) : (
          t.off
        )}
      </div>

      {err && <div style={{ color: T.danger, fontSize: 12, marginTop: 8 }}>{err}</div>}
    </Card>
  );
}

/** Marks wording the translator wrote, until a person edits it. A machine
 *  translation of a wedding invitation is a draft, and the couple deserves to
 *  see which lines are still drafts. */
function AutoBadge() {
  const t = useT().forms.builder.language;
  return (
    <span
      title={t.autoTitle}
      style={{
        flexShrink: 0,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: T.amberInk,
        background: T.amberBg,
        borderRadius: 6,
        padding: "3px 6px",
      }}
    >
      {t.auto}
    </span>
  );
}

/** One captioned, anchored input for a single RSVP-copy slot. The caption and
 *  the (optional) fixed color/icon dot never change with what the couple
 *  types — that's the point: there's nothing here to reorder or swap, so a
 *  reworded label can never end up wired to the wrong meaning. */
function CopyField({
  caption,
  dot,
  value,
  placeholder,
  auto,
  onChange,
  move,
}: {
  caption: string;
  dot?: { bg: string; fg: string; symbol: string };
  value: string;
  placeholder: string;
  /** This locale's text came from the translator and hasn't been read yet. */
  auto?: boolean;
  onChange: (v: string) => void;
  /** Its place among its siblings; an end of the list has no way further. */
  move?: { group: string; up?: () => void; down?: () => void };
}) {
  const t = useT().forms.builder.asked;
  return (
    <Card style={{ padding: "13px 15px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
        {dot && (
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              background: dot.bg,
              color: dot.fg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {dot.symbol}
          </span>
        )}
        <div style={{ fontSize: 11, fontWeight: 600, color: T.faint }}>{caption}</div>
        {auto && <AutoBadge />}
        {move && (
          <div role="group" aria-label={move.group} style={{ display: "flex", flexShrink: 0, marginLeft: "auto" }}>
            {([["↑", t.up, move.up], ["↓", t.down, move.down]] as const).map(([arrow, label, go]) => (
              <button
                key={arrow}
                type="button"
                onClick={go}
                disabled={!go}
                aria-label={label}
                className="u-link"
                style={{ minWidth: 40, minHeight: 40, fontSize: 15, color: go ? T.muted2 : T.faint }}
              >
                {arrow}
              </button>
            ))}
          </div>
        )}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          minHeight: 38,
          padding: "8px 10px",
          fontSize: 14,
          color: T.ink,
          border: `1px solid ${T.line3}`,
          borderRadius: 10,
          background: T.cream,
        }}
      />
    </Card>
  );
}

/** The RSVP block's guest-facing wording — deliberately not a free-form list
 *  of options. Every slot is its own captioned, color-anchored field bound to
 *  one fixed meaning (attending / declined / framing copy), so rewording it
 *  can change tone without ever being able to silently invert which button
 *  means "coming" and which means "not coming". Moving an answer moves its
 *  meaning and its wording together (`answer_order`). A live preview, rendered
 *  with the exact same colors and icons guests will see, makes any confusing
 *  wording obvious immediately rather than after it's live. */
function RsvpWordingEditor({
  weddingId,
  purpose,
  copy,
  locale,
  allowMaybe,
  onChange,
}: {
  weddingId: string;
  purpose: "primary" | "reconfirmation";
  copy: RsvpBlockCopy;
  /** The language being written and previewed. */
  locale: Locale;
  /** Whether this wedding offers "maybe" — the third label and the third
   *  preview button appear only when there's a button to reword. Wording
   *  already written stays stored either way, so switching the option back on
   *  brings the couple's own phrasing with it. */
  allowMaybe: boolean;
  onChange: (next: RsvpBlockCopy) => void;
}) {
  const t = useT().forms.builder.wording;
  const words = useLookWords();
  // What guests read where nothing is written: the look's own words when it
  // has some, else Union's.
  const look = useGuestPageLook(weddingId);
  const ownWords = purpose === "primary" && look ? lookReplyDefaults(look, locale) : null;
  const defaults = ownWords ?? rsvpDefaults(locale, purpose);
  const title = textForLocale(copy.title, locale);
  const subtitle = textForLocale(copy.subtitle, locale);
  const attending = textForLocale(copy.label_attending, locale);
  const maybe = textForLocale(copy.label_maybe, locale);
  const declined = textForLocale(copy.label_declined, locale);

  /** Every slot writes through here so a hand edit always lands in the
   *  language on screen — and clears that slot's "auto" flag. */
  const write = (slot: Exclude<keyof RsvpBlockCopy, "answer_order">, text: string) =>
    onChange({ ...copy, [slot]: setTextForLocale(copy[slot], locale, text) });

  const answers = rsvpAnswers(allowMaybe, copy.answer_order);
  const move = (status: AnsweredRsvpStatus, by: -1 | 1) =>
    onChange({ ...copy, answer_order: moveRsvpAnswer(copy.answer_order, status, by, allowMaybe) });
  const fields = {
    attending: {
      slot: "label_attending",
      caption: t.attending(localeName(locale)),
      value: attending,
      placeholder: defaults.labelAttending,
      label: attending.trim() || defaults.labelAttending,
      bg: T.greenBg,
      fg: T.greenDeep,
      symbol: "✓",
      button: { symbol: "✓", bg: T.greenBg, fg: T.greenDeep, border: alpha(T.green, 0.35) },
    },
    maybe: {
      slot: "label_maybe",
      caption: t.maybe(localeName(locale)),
      value: maybe,
      placeholder: defaults.labelMaybe,
      label: maybe.trim() || defaults.labelMaybe,
      bg: T.blueBg,
      fg: T.blueInk,
      symbol: "~",
      button: { symbol: "~", bg: T.blueBg, fg: T.blueInk, border: alpha(T.blueInk, 0.28) },
    },
    declined: {
      slot: "label_declined",
      caption: t.declined(localeName(locale)),
      value: declined,
      placeholder: defaults.labelDeclined,
      label: declined.trim() || defaults.labelDeclined,
      bg: T.roseBg,
      fg: T.rose,
      symbol: "✕",
      button: { symbol: "✗", bg: T.accentPink, fg: T.accentInk, border: T.accentBorder },
    },
  } as const;

  return (
    <SectionBlock
      kicker={purpose === "primary" ? t.kickerPrimary : t.kickerReconfirmation}
      hint={
        purpose === "primary"
          ? allowMaybe
            ? t.hintThree
            : t.hintTwo
          : t.hintReconfirmation
      }
      tone={{ bg: T.accentSoft, border: T.accentBorder, fg: T.accentInk }}
    >
      <CopyField
        caption={t.headline(localeName(locale))}
        value={title}
        placeholder={defaults.title}
        auto={isAutoTranslated(copy.title, locale)}
        onChange={(v) => write("title", v)}
      />
      <CopyField
        caption={t.line(localeName(locale))}
        value={subtitle}
        placeholder={defaults.subtitle}
        auto={isAutoTranslated(copy.subtitle, locale)}
        onChange={(v) => write("subtitle", v)}
      />

      {purpose === "primary" && (
        <>
          {answers.map((status, i) => {
            const a = fields[status];
            return (
              <CopyField
                key={status}
                caption={a.caption}
                dot={{ bg: a.bg, fg: a.fg, symbol: a.symbol }}
                value={a.value}
                placeholder={a.placeholder}
                auto={isAutoTranslated(copy[a.slot], locale)}
                onChange={(v) => write(a.slot, v)}
                move={{
                  group: t.place(a.label),
                  up: i > 0 ? () => move(status, -1) : undefined,
                  down: i < answers.length - 1 ? () => move(status, 1) : undefined,
                }}
              />
            );
          })}
        </>
      )}

      {/* Live preview — same colors/icons as the guest portal, so a
          confusing reword is obvious here, not after it's live. */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, color: T.faint, marginBottom: 7 }}>
          {t.preview(localeName(locale))}
        </div>
        <Card soft style={{ padding: "14px 15px" }}>
          <div className="u-serif" style={{ fontWeight: 600, fontSize: 16, color: T.ink }}>
            {title.trim() || defaults.title}
          </div>
          <div style={{ fontSize: 12.5, color: T.muted, marginTop: 3 }}>
            {subtitle.trim() || defaults.subtitle}
          </div>
          {purpose === "primary" && (
            <div role="list" aria-label={t.order} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
              {answers.map((status) => {
                const a = fields[status];
                return (
                  <span
                    key={status}
                    role="listitem"
                    style={{
                      flex: "1 1 auto",
                      textAlign: "center",
                      borderRadius: 10,
                      padding: "8px 10px",
                      fontSize: 13,
                      fontWeight: 600,
                      background: a.button.bg,
                      color: a.button.fg,
                      border: `1px solid ${a.button.border}`,
                    }}
                  >
                    {a.button.symbol} {a.label}
                  </span>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {ownWords && look ? (
        <p role="note" style={{ margin: 0, fontSize: 12.5, color: T.ink2 }}>
          {words.s.words.inForm(words.look(look))}{" "}
          <Link href={wordsHref("reply")} style={{ color: T.accentInk, fontWeight: 600, textDecoration: "underline" }}>
            {words.s.words.label}
          </Link>
          .
        </p>
      ) : null}

      <ReplyEmailNote />
    </SectionBlock>
  );
}

/** The one question Union asks on its own, before the reply: the guest's
 *  email. Said here so the couple isn't surprised when it shows up for some
 *  guests and not others (#77). The guest-side steps live in RsvpFlow. */
function ReplyEmailNote() {
  const t = useT().forms.builder.email;
  const { id } = useParams<{ id: string }>();
  return (
    <Card style={{ padding: "13px 15px" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: T.faint, marginBottom: 5 }}>
        {t.kicker}
      </div>
      <div style={{ fontWeight: 600, fontSize: 14, color: T.ink }}>✉️ {t.title}</div>
      <div style={{ fontSize: 12.5, color: T.muted, lineHeight: 1.5, marginTop: 4 }}>
        {t.body}
      </div>
      <Link href={previewHrefFrom(`/guests/forms/${id}`)} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, fontSize: 12.5, color: T.accentInk }}>
        {t.see}
      </Link>
    </Card>
  );
}
