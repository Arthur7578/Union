"use client";

import { useState } from "react";
import { isRsvpAnswerAllowed, mayAttend, rsvpAnswers as offeredAnswers } from "@union/shared";
import type { AnsweredRsvpStatus, FormAnswers, RsvpQuestion } from "@union/shared";
import { Flow, useFlow, type FlowStep } from "@/components/guest/flow/Flow";
import { FlowChoices, FlowText } from "@/components/guest/flow/fields";
import { OliveBranch } from "@/components/guest/OliveBranch";
import { useLocale } from "@/lib/i18n/client";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { suggestEmailFix } from "@/lib/emailSuggest";
import { RSVP_DIETARY_QUESTION_ID } from "@/lib/rsvpQuestions";
import { submitGuestRsvp, type CompanionRsvp, type RsvpStatus } from "@/lib/submitRsvp";
import type { DBInvitation } from "./page";
import { questionStep, sendFromLastStep } from "./questionStep";
import type { ReplyEmail } from "./ReplyEmailField";

export type Companion = DBInvitation["companions"][number];
type Candidates = DBInvitation["self_merge_candidates"];
type AddKind = "partner" | "child";

/** Who is coming, as the hub keeps it between visits to the form. The answers
 *  to the RSVP form's questions are kept per form, beside it. */
export type RsvpReply = {
  status: RsvpStatus;
  companions: Record<string, CompanionRsvp>;
};

/** Answers to an RSVP form's questions, keyed by the person they're for. */
export type RsvpAnswers = Record<string, FormAnswers>;

/**
 * The guest's own answer, at the top of the form once it is behind them: a
 * reminder of what they picked, and the way back to change it. Not shown on
 * the answer's own step, nor before or after the questions.
 */
function AnswerChip({ label, hidden }: { label: string | null; hidden: readonly string[] }) {
  const { t } = useLocale();
  const flow = useFlow();
  if (!label || hidden.includes(flow.currentKey)) return null;
  return (
    <button
      type="button"
      className="tf-answer"
      onClick={() => flow.goTo("attend", -1)}
      aria-label={t.rsvpFlow.changeAnswer(label)}
    >
      {label}
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 13l1-3 6.5-6.5 2 2L6 12l-3 1z" />
      </svg>
    </button>
  );
}

/** "Someone like this is already on the list": add anyway, or don't. */
function Lookalikes({
  candidates,
  onAddAnyway,
  onCancel,
}: {
  candidates: Candidates;
  /** Creates the companion regardless; answers the step to go to. */
  onAddAnyway: () => Promise<string | false>;
  onCancel: () => void;
}) {
  const { t } = useLocale();
  const flow = useFlow();
  const copy = t.rsvpFlow;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="tf-candidates">
      <p>{copy.lookalike}</p>
      <ul>
        {candidates.map((c) => (
          <li key={c.id}>
            {[c.first_name, c.last_name].filter(Boolean).join(" ")}
            {c.added_by_first_name ? ` (${copy.addedBy(c.added_by_first_name)})` : ""}
          </li>
        ))}
      </ul>
      <div className="row">
        <button
          type="button"
          className="tf-ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            try {
              const target = await onAddAnyway();
              if (target) flow.goTo(target);
            } catch (e) {
              console.error("Failed to add companion:", e);
              setFailed(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? t.common.saving : copy.addAnyway}
        </button>
        <button
          type="button"
          className="tf-ghost"
          disabled={busy}
          onClick={() => {
            onCancel();
            flow.goTo("add");
          }}
        >
          {copy.cancel}
        </button>
      </div>
      {failed ? (
        <p className="tf-error" role="alert">
          {t.guestFlow.error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The RSVP, one question at a time: the guest's own answer and the couple's
 * questions for them, then — if they are coming — each companion's answer and
 * the questions for each one who comes, and anyone they may add. Nothing is
 * saved until the last step sends it all, in one transaction.
 */
export function RsvpFlow({
  token,
  isDemo,
  formId,
  questions,
  guestId,
  title,
  subtitle,
  labelAttending,
  labelMaybe,
  labelDeclined,
  allowMaybe,
  guestFirstName,
  coupleNames,
  replyEmail,
  afterReply,
  skipIntro = false,
  answer,
  initial,
  initialAnswers,
  companions,
  canAddPartner,
  canAddKids,
  onCompanionAdded,
  onSaved,
  onClose,
}: {
  token: string;
  isDemo: boolean;
  /** The RSVP form being answered; null when it couldn't be loaded. */
  formId: string | null;
  /** That form's questions, which the couple edits in the form builder. */
  questions: RsvpQuestion[];
  guestId: string;
  title: string;
  subtitle: string;
  labelAttending: string;
  labelMaybe: string;
  labelDeclined: string;
  /** Whether this wedding offers "maybe" as an answer (`weddings.allow_rsvp_maybe`). */
  allowMaybe: boolean;
  guestFirstName: string;
  coupleNames: string;
  /** The guest's email, asked here when the couple has none (see ReplyEmailField). */
  replyEmail?: ReplyEmail;
  /** Shown on the last screen, once the reply is sent, whatever the answer. */
  afterReply?: React.ReactNode;
  /** Start at the first question (opened from the faire-part's "respond"). */
  skipIntro?: boolean;
  /** Already answered on the page's RSVP card: picked, and the form opens on
   *  what comes after it. The guest can still go back and change it. */
  answer?: AnsweredRsvpStatus;
  initial: RsvpReply;
  initialAnswers: RsvpAnswers;
  companions: Companion[];
  canAddPartner: boolean;
  canAddKids: boolean;
  /** A companion is created on the spot, before the RSVP itself is sent. */
  onCompanionAdded: (companion: Companion, kind: AddKind) => void;
  onSaved: (reply: RsvpReply, answers: RsvpAnswers) => void;
  onClose: () => void;
}) {
  const { t, locale } = useLocale();
  const copy = t.rsvpFlow;
  const flowCopy = t.guestFlow;

  const [status, setStatus] = useState<RsvpStatus>(answer ?? initial.status);
  const [replies, setReplies] = useState<Record<string, CompanionRsvp>>(initial.companions);
  const [answers, setAnswers] = useState<RsvpAnswers>(initialAnswers);

  // Adding a partner or a child, through rsvp_register_companion (which
  // enforces the permissions and catches duplicates server-side).
  const [addChoice, setAddChoice] = useState<AddKind | "none" | null>(null);
  const [addFirst, setAddFirst] = useState("");
  const [addLast, setAddLast] = useState("");
  const [candidates, setCandidates] = useState<Candidates | null>(null);
  // The guest's answer to "is this email correct?", reset when they edit it.
  const [emailChoice, setEmailChoice] = useState<"suggestion" | "typed" | "fix" | null>(null);

  const reply = (id: string): CompanionRsvp => replies[id] ?? { rsvp_status: "pending" };
  const setReply = (id: string, patch: Partial<CompanionRsvp>) =>
    setReplies((prev) => ({ ...prev, [id]: { ...reply(id), ...patch } }));

  const resetAdd = () => {
    setAddChoice(null);
    setAddFirst("");
    setAddLast("");
    setCandidates(null);
  };

  /** Creates the companion; answers the step to jump to, or false to stay. */
  const addCompanion = async (resolve: "auto" | "force_create"): Promise<string | false> => {
    if (addChoice !== "partner" && addChoice !== "child") return false;
    const kind = addChoice;
    const first = addFirst.trim();
    const last = addLast.trim();
    let id: string;
    if (isDemo) {
      id = `demo-${kind}-${Date.now()}`;
    } else {
      const { data, error } = await getBrowserSupabase().rpc("rsvp_register_companion", {
        p_token: token,
        p_kind: kind,
        p_first_name: first,
        p_last_name: last || undefined,
        p_resolve: resolve,
      });
      if (error) throw error;
      const result = data as { status: "candidates" | "created"; candidates?: Candidates; guest_id?: string };
      if (result.status === "candidates") {
        setCandidates(result.candidates ?? []);
        return false;
      }
      id = result.guest_id as string;
    }
    onCompanionAdded(
      {
        id,
        first_name: first,
        last_name: last || null,
        age_years: null,
        relationship: kind === "partner" ? "partner_of" : "parent_of",
        rsvp_status: "pending",
        dietary_notes: null,
      },
      kind,
    );
    setReply(id, { rsvp_status: "pending" });
    resetAdd();
    return `companion-${id}`;
  };

  const coming = status === "attending";
  // A guest who might come is asked what one who is coming is asked — the
  // dietary question included — and answers for their companions too: asking
  // again once they firm up is what makes people stop replying.
  const mayCome = mayAttend(status);
  // Whether what is picked is something this wedding accepts. Not the same as
  // "something is picked": a stored "maybe" is still there after the couple
  // turns the option off, and sending it again would be refused.
  const answerable = isRsvpAnswerAllowed(status, allowMaybe);
  // Everyone the couple's questions are asked of, and which questions: all of
  // them for each person who may come; for a guest who declines, everything
  // but the dietary question, so they can still leave the couple a word.
  const respondents: Array<{ id: string; name: string; questions: RsvpQuestion[] }> =
    status === "pending"
      ? []
      : [
          {
            id: guestId,
            name: guestFirstName,
            questions: mayCome ? questions : questions.filter((q) => q.id !== RSVP_DIETARY_QUESTION_ID),
          },
          ...(mayCome
            ? companions
                .filter((c) => mayAttend(reply(c.id).rsvp_status))
                .map((c) => ({ id: c.id, name: c.first_name, questions }))
            : []),
        ];

  const send = async (): Promise<void | false> => {
    if (!isRsvpAnswerAllowed(status, allowMaybe)) return false;
    const asked = respondents.filter((r) => r.questions.length > 0);
    if (!isDemo) {
      const supabase = getBrowserSupabase();
      await submitGuestRsvp(
        { submitResponse: (args) => supabase.rpc("submit_rsvp_response", args) },
        {
          token,
          formId,
          primaryStatus: status,
          allowMaybe,
          companions,
          companionsRsvp: replies,
          responses: formId ? asked.map((r) => ({ guestId: r.id, answers: answers[r.id] ?? {} })) : [],
        },
      );
    }
    onSaved({ status, companions: replies }, answers);
  };

  // One lookup so a button's wording can never end up on a different answer.
  const answerLabel: Record<AnsweredRsvpStatus, string> = {
    attending: labelAttending,
    maybe: labelMaybe,
    declined: labelDeclined,
  };
  const answerOptions = offeredAnswers(allowMaybe).map((id) => ({ id, label: answerLabel[id] }));
  // Say whose answer each question is for whenever the guest may answer for
  // others too — decided up front, so their own questions are labelled even
  // before a companion has said they're coming.
  const several = mayCome && companions.length > 0 && questions.length > 0;
  // A question step for one person; `last` is settled once every step is known.
  const questionsFor = (person: (typeof respondents)[number]) =>
    person.questions.map((q) => (last: boolean) =>
      questionStep({
        key: `q-${person.id}-${q.id}`,
        question: q,
        answers: answers[person.id] ?? {},
        onChange: (next) => setAnswers((prev) => ({ ...prev, [person.id]: next })),
        locale,
        copy: flowCopy,
        person: several ? (person.id === guestId ? flowCopy.forYou : flowCopy.forPerson(person.name)) : undefined,
        last,
      }),
    );

  // Asked first, before the answer itself, when the couple has no email for
  // this guest (see ReplyEmailField); a group-link arrival must give one.
  // Two steps: the address, then whether it is right, since the guest can't
  // change it afterwards; a likely typo leads with the fix. Where the form
  // goes once it is given: past the answer when it was already picked on the
  // page's card, else to the answer. Set once every step is known, below.
  let afterEmailKey = "attend";
  const emailSteps: FlowStep[] = [];
  if (replyEmail?.show) {
    const typed = replyEmail.email.trim();
    const suggestion = suggestEmailFix(replyEmail.email);
    const editEmail = (value: string) => {
      replyEmail.setEmail(value);
      setEmailChoice(null);
    };
    emailSteps.push({
      key: "email",
      title: t.replyEmail.label,
      description: replyEmail.required ? t.replyEmail.hintRequired(coupleNames) : t.replyEmail.hintOptional(coupleNames),
      body: (
        <>
          <FlowText
            type="email"
            value={replyEmail.email}
            onChange={editEmail}
            placeholder={t.replyEmail.placeholder}
            label={t.replyEmail.label}
            autoComplete="email"
          />
          {suggestion ? (
            <div className="tf-links">
              <button type="button" className="tf-link" onClick={() => editEmail(suggestion)}>
                {t.replyEmail.suggestion(suggestion)}
              </button>
            </div>
          ) : null}
          {replyEmail.error ? (
            <p className="tf-error" role="alert">
              {replyEmail.error}
            </p>
          ) : null}
        </>
      ),
      // A required address that's missing or malformed keeps the guest here;
      // an optional one left empty skips the confirmation.
      onNext: () => {
        const checked = replyEmail.check();
        return checked === "skip" ? afterEmailKey : checked === "confirm" ? "email-confirm" : false;
      },
    });
    if (typed) {
      emailSteps.push({
        key: "email-confirm",
        title: suggestion ? t.replyEmail.suggestion(suggestion) : t.replyEmail.confirmTitle,
        description: suggestion ? t.replyEmail.suggestionBody(typed) : t.replyEmail.confirmBody(coupleNames),
        body: (
          <>
            {suggestion ? null : <p className="tf-email">{typed}</p>}
            <FlowChoices
              options={
                suggestion
                  ? [
                      { id: "suggestion", label: t.replyEmail.useSuggestion(suggestion) },
                      { id: "typed", label: t.replyEmail.keepTyped },
                    ]
                  : [
                      { id: "typed", label: t.replyEmail.confirmYes },
                      { id: "fix", label: t.replyEmail.confirmFix },
                    ]
              }
              value={emailChoice}
              onChange={(id) => setEmailChoice(id as "suggestion" | "typed" | "fix")}
            />
            {replyEmail.error ? (
              <p className="tf-error" role="alert">
                {replyEmail.error}
              </p>
            ) : null}
          </>
        ),
        valid: emailChoice !== null,
        hideOk: emailChoice === null,
        // Saved as given (unconfirmed) before the reply itself is sent. Once
        // saved these steps leave the list, so it names what comes next.
        onNext: async () => {
          if (emailChoice === "fix") {
            setEmailChoice(null);
            return "email";
          }
          const chosen = emailChoice === "suggestion" && suggestion ? suggestion : typed;
          return (await replyEmail.save(chosen)) ? afterEmailKey : false;
        },
      });
    }
  }

  const steps: Array<FlowStep | ((last: boolean) => FlowStep)> = [];
  // From the faire-part's "respond", the faire-part was the introduction.
  if (!skipIntro) {
    steps.push({
      key: "intro",
      kind: "intro",
      before: <OliveBranch className="tf-ornament" />,
      title,
      description: subtitle,
      body: <p className="tf-meta">{flowCopy.duration(1)}</p>,
    });
  }
  steps.push(...emailSteps);
  steps.push(
    {
      key: "attend",
      title: copy.attend(guestFirstName),
      // A stored "maybe" the couple no longer accepts: say why nothing is picked.
      description: status === "maybe" && !answerable ? copy.firmAnswerNeeded : undefined,
      body: (
        <FlowChoices
          options={answerOptions}
          value={answerable ? status : null}
          onChange={(id) => setStatus(id as RsvpStatus)}
        />
      ),
      valid: answerable,
      hideOk: !answerable,
    },
  );

  const self = respondents.find((r) => r.id === guestId);
  if (self) steps.push(...questionsFor(self));

  if (mayCome) {
    for (const c of companions) {
      const r = reply(c.id);
      steps.push({
        key: `companion-${c.id}`,
        title: copy.companion(c.first_name),
        description: flowCopy.optional,
        body: (
          <FlowChoices
            options={answerOptions}
            value={r.rsvp_status === "pending" ? null : r.rsvp_status}
            onChange={(id) => setReply(c.id, { rsvp_status: id as RsvpStatus })}
          />
        ),
      });
      const person = respondents.find((p) => p.id === c.id);
      if (person) steps.push(...questionsFor(person));
    }

    if (canAddPartner || canAddKids) {
      steps.push({
        key: "add",
        title: copy.addSomeone,
        body: (
          <FlowChoices
            options={[
              ...(canAddPartner ? [{ id: "partner", label: copy.addPartner }] : []),
              ...(canAddKids ? [{ id: "child", label: copy.addChild }] : []),
              { id: "none", label: copy.addNobody },
            ]}
            value={addChoice}
            onChange={(id) => {
              setCandidates(null);
              setAddChoice(id as AddKind | "none");
            }}
          />
        ),
        valid: addChoice !== null,
        hideOk: addChoice === null,
      });
      if (addChoice === "partner" || addChoice === "child") {
        steps.push({
          key: "add-name",
          title: addChoice === "partner" ? copy.partnerName : copy.childName,
          body: (
            <>
              <div className="tf-pair">
                <FlowText
                  value={addFirst}
                  onChange={(v) => {
                    setAddFirst(v);
                    setCandidates(null);
                  }}
                  placeholder={copy.firstName}
                  label={copy.firstName}
                  autoComplete="given-name"
                />
                <FlowText
                  value={addLast}
                  onChange={(v) => {
                    setAddLast(v);
                    setCandidates(null);
                  }}
                  placeholder={copy.lastName}
                  label={copy.lastName}
                  autoFocus={false}
                  autoComplete="family-name"
                />
              </div>
              {candidates ? (
                <Lookalikes
                  candidates={candidates}
                  onAddAnyway={() => addCompanion("force_create")}
                  onCancel={() => {
                    resetAdd();
                    setAddChoice("none");
                  }}
                />
              ) : null}
            </>
          ),
          valid: addFirst.trim() !== "",
          invalidMessage: copy.firstNameRequired,
          hideOk: !!candidates,
          onNext: () => addCompanion("auto"),
        });
      }
    }
  }

  const resolved = steps.map((step, i) => (typeof step === "function" ? step(i === steps.length - 1) : step));
  // Whichever step comes last — a question, a companion's answer, "anyone
  // else?", or the guest's own answer — sends the reply.
  sendFromLastStep(resolved, send, flowCopy.send);
  resolved.push({
    key: "end",
    kind: "end",
    before: <OliveBranch className="tf-ornament" />,
    title: coming
      ? copy.thanksComing(guestFirstName)
      : status === "maybe"
        ? copy.thanksMaybe(guestFirstName)
        : copy.thanksNotComing(guestFirstName),
    description: coming
      ? copy.comingBody(coupleNames)
      : status === "maybe"
        ? copy.maybeBody(coupleNames)
        : copy.notComingBody(coupleNames),
    // The email the guest gave, said back where they'll read it, with what
    // to do if it's wrong: only the couple can change it (#77).
    body:
      replyEmail?.shown || afterReply ? (
        <>
          {replyEmail?.shown ? <p className="tf-note">{t.replyEmail.thanksEmail(replyEmail.shown, coupleNames)}</p> : null}
          {afterReply ? <div className="tf-after">{afterReply}</div> : null}
        </>
      ) : undefined,
    okLabel: flowCopy.back,
    onNext: () => {
      onClose();
      return false;
    },
  });

  // Answered on the card: open on the email step if there is one (asked
  // before anything else), else on the step after the answer. When the answer
  // is the last step it is the one that sends, so the form opens on it.
  let initialKey: string | undefined;
  if (answer) {
    const at = resolved.findIndex((step) => step.key === "attend");
    const next = resolved[at + 1];
    const pastAnswer = next && next.key !== "end" ? next.key : "attend";
    afterEmailKey = pastAnswer;
    initialKey = replyEmail?.show ? "email" : pastAnswer;
  }

  return (
    <Flow
      label={title}
      steps={resolved}
      onClose={onClose}
      initialKey={initialKey}
      topRight={
        <AnswerChip
          label={answerable ? answerLabel[status as AnsweredRsvpStatus] : null}
          hidden={["intro", "email", "email-confirm", "attend", "end"]}
        />
      }
    />
  );
}
