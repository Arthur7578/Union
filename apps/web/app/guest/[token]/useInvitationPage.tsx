"use client";

import { useEffect, useState } from "react";
import {
  canAddChildren,
  canAddPartner as mayAddPartner,
  mayAttend,
  normalizeQuestions,
  rsvpCardLine,
  rsvpAnswers as rsvpAnswersOffered,
} from "@union/shared";
import type { AnsweredRsvpStatus, FormAnswers } from "@union/shared";
import { useWelcomeResponses } from "@/components/guest/WelcomeGate";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import { coupleText, coupleTextOr, rsvpDefaults, rsvpWording } from "@/lib/i18n/text";
import { takeRsvpHandoff } from "@/lib/rsvpHandoff";
import { CustomFormFlow, type Respondent } from "./CustomFormFlow";
import { type FormItem } from "./FormList";
import { useReplyEmail } from "./ReplyEmailField";
import type { AddKind } from "./registerCompanion";
import { RsvpFlow, type RsvpAnswers, type RsvpReply } from "./RsvpFlow";
import type { DBInvitation } from "./page";
import { rsvpWindowOf } from "./rsvpWindow";

type CustomForm = NonNullable<DBInvitation["custom_forms"]>[number];

/**
 * The guest's own space (see weddingPage.ts): everything a wedding page does
 * with a known guest's reply, whatever it looks
 * like: the reply as last saved, the RSVP and the couple's own forms (which
 * one is open, their answers), the people in the household, the RSVP's
 * wording and window. Shared by every template, so a new design reuses the
 * same RSVP logic and only changes how it looks. Render `overlays` once, at
 * the page's root: the open form, full screen.
 */
export function useInvitationPage({
  token,
  invitation,
  isDemo,
  emailMissing,
  afterReply,
}: {
  token: string;
  invitation: DBInvitation;
  isDemo: boolean;
  emailMissing: boolean;
  /** What a template offers on the RSVP's last screen, whatever the answer. */
  afterReply?: React.ReactNode;
}) {
  const { t, locale } = useLocale();
  const hub = t.guestHub;

  // Which form is open, full screen: the RSVP (its first ask, or the later
  // reconfirmation nudge — same answers, only the framing differs) or one of
  // the couple's own forms.
  const [rsvpOpen, setRsvpOpen] = useState<"primary" | "reconfirmation" | null>(null);
  // Opened straight from "Respond to the invitation": the faire-part was the
  // introduction, so the form starts at its first question.
  const [rsvpFromWelcome, setRsvpFromWelcome] = useState(false);
  // Answered on the page's RSVP card: the form opens on what follows.
  const [rsvpAnswer, setRsvpAnswer] = useState<AnsweredRsvpStatus | undefined>(undefined);
  const openRsvp = (context: "primary" | "reconfirmation", answer?: AnsweredRsvpStatus) => {
    setRsvpFromWelcome(false);
    setRsvpAnswer(answer);
    setRsvpOpen(context);
  };
  const [openFormId, setOpenFormId] = useState<string | null>(null);

  // The guest's reply as last saved, so the page shows it without a reload.
  const [reply, setReply] = useState<RsvpReply>(() => ({
    status: invitation.guest.rsvp_status,
    companions: Object.fromEntries(invitation.companions.map((c) => [c.id, { rsvp_status: c.rsvp_status }])),
  }));
  // Answers to each RSVP form's questions (the first ask and the final
  // check-in ask their own), per person, as last saved — so reopening a form
  // starts from what was sent, not from blank fields that would overwrite it.
  const [rsvpAnswers, setRsvpAnswers] = useState<Record<string, RsvpAnswers>>(() => {
    const byForm: Record<string, RsvpAnswers> = {};
    for (const form of [invitation.rsvp_form, invitation.rsvp_reconfirmation]) {
      if (!form?.id) continue;
      byForm[form.id] = { ...(form.companion_answers ?? {}), [invitation.guest.id]: form.answers ?? {} };
    }
    return byForm;
  });

  // Companions — local state (not just the invitation prop) so a partner or
  // child added mid-RSVP shows up at once.
  const [companions, setCompanions] = useState(invitation.companions);
  const [kidsRemaining, setKidsRemaining] = useState<number | null>(invitation.permissions.kids_remaining);

  // get_invitation hands back whatever jsonb holds, which for a form written
  // before the localization migration is bare-string titles and options. Fold
  // those into the localized shape here, once, so nothing downstream has to
  // care which era a form was authored in.
  const [customForms, setCustomForms] = useState(() =>
    (invitation.custom_forms ?? []).map((f) => ({
      ...f,
      questions: normalizeQuestions(f.questions, DEFAULT_LOCALE),
    })),
  );

  // "Respond to the invitation" — on the faire-part, or on the group link
  // before being sent here — goes straight into the RSVP when there is one to
  // answer. A guest who has already replied lands on the page, their answer on
  // show; so does anyone opening the link again later (the flag is one-shot).
  const welcomeResponses = useWelcomeResponses();
  // The RSVP follows the same published + opens/closes window as any other
  // form: its answers are saved through the form, which refuses them outside
  // it. Unpublished, it isn't shown at all.
  const primaryForm = invitation.rsvp_form ?? null;
  const rsvpWindow = rsvpWindowOf(primaryForm);
  const rsvpLive = rsvpWindow === "live";
  const answerNow = reply.status === "pending" && rsvpLive;
  useEffect(() => {
    // Next frame: the page paints once, then the form slides in over it. The
    // flag is taken there too, so an effect React runs twice in development
    // (and cancels once) doesn't spend it on the cancelled run.
    const frame = requestAnimationFrame(() => {
      const handoff = takeRsvpHandoff(token);
      if (!handoff || !answerNow) return;
      // Answered on the group link's page already: on to what follows.
      setRsvpAnswer(handoff === true ? undefined : handoff);
      setRsvpFromWelcome(true);
      setRsvpOpen("primary");
    });
    return () => cancelAnimationFrame(frame);
    // Only a new "respond" should open it, not a reply changing answerNow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcomeResponses, token]);

  // A guest the couple has no email for is asked for one as part of the RSVP.
  const replyEmail = useReplyEmail({ token, emailMissing, onFile: invitation.guest_email, isDemo });

  const { partner_one: partnerOne, partner_two: partnerTwo } = invitation.wedding;
  const coupleNames = `${partnerOne} & ${partnerTwo}`;
  const guestFirstName = invitation.guest.first_name;

  // RSVP wording — the couple's own copy in this guest's language if they've
  // written one, else Union's default copy in that language. Wording is the
  // *only* thing an override can change: which rsvp_status an answer submits
  // is fixed in code.
  const wording = rsvpWording(invitation.rsvp_form, locale);
  const { title: rsvpTitle, subtitle: rsvpSubtitle, labelAttending, labelMaybe, labelDeclined } = wording;
  // "Maybe" is the couple's decision. A server that doesn't send the flag (one
  // older than the column) reads as off: the two-answer RSVP guests had before.
  const allowMaybe = invitation.wedding.allow_rsvp_maybe === true;
  // The answers offered, in the couple's order.
  const offered = rsvpAnswersOffered(allowMaybe, invitation.rsvp_form?.answer_order);

  // The optional late "still coming?" touchpoint — shown only when the couple
  // has published it and it's within its window.
  const reconfirmation = invitation.rsvp_reconfirmation ?? null;
  const now = new Date();
  const reconfirmationLive =
    !!reconfirmation?.published &&
    (!reconfirmation.opens_at || new Date(reconfirmation.opens_at) <= now) &&
    (!reconfirmation.closes_at || new Date(reconfirmation.closes_at) >= now);
  const reconfirmDefaults = rsvpDefaults(locale, "reconfirmation");
  const reconfirmTitle = coupleTextOr(reconfirmation?.title, locale, reconfirmDefaults.title);
  const reconfirmSubtitle = coupleTextOr(reconfirmation?.subtitle, locale, reconfirmDefaults.subtitle);

  // A custom form's live/scheduled/closed state is the same published +
  // opens_at/closes_at window the admin's formStatus() uses — only published
  // forms ever reach the guest, so there's no "draft" case here.
  const customFormState = (f: CustomForm): "scheduled" | "live" | "closed" => {
    if (f.opens_at && new Date(f.opens_at) > now) return "scheduled";
    if (f.closes_at && new Date(f.closes_at) < now) return "closed";
    return "live";
  };
  /** A custom form's heading in this guest's language, falling back to the
   *  couple's own (untranslated) name for it rather than a blank card. */
  const customFormHeading = (f: CustomForm) => coupleTextOr(f.guest_copy?.title, locale, f.title);
  const openForm = customForms.find((f) => f.id === openFormId) ?? null;

  // A guest may add at most one partner; children only within the wedding's
  // kids budget.
  const canAddPartner = mayAddPartner({
    allowed: invitation.permissions.can_add_partner,
    hasPartner: companions.some((c) => c.relationship === "partner_of"),
  });
  const canAddKids = canAddChildren({ allowed: invitation.permissions.can_add_kids, remaining: kidsRemaining });

  // Everyone a custom form is answered for: just the guest, or — when the
  // couple asks it once per person — them and each relative who is coming.
  const respondentsFor = (f: CustomForm): Respondent[] => {
    const self = { id: invitation.guest.id, name: guestFirstName };
    if (!f.per_person) return [self];
    return [
      self,
      ...companions
        .filter((c) => mayAttend(reply.companions[c.id]?.rsvp_status))
        .map((c) => ({ id: c.id, name: c.first_name })),
    ];
  };
  /** The answers on record for one person of a custom form, if any. */
  const answersOf = (f: CustomForm, personId: string) =>
    personId === invitation.guest.id ? f.answers : (f.companion_answers?.[personId] ?? null);

  // The RSVP form the open flow answers: its questions are the couple's, and
  // the final check-in asks its own.
  const activeRsvpForm = rsvpOpen === "reconfirmation" ? reconfirmation : (invitation.rsvp_form ?? null);
  const activeRsvpFormId = activeRsvpForm?.id || null;

  // The guest's answer in one line: their own answer when invited alone, one
  // name per person for a household ("Arthur : Présent, Guinevere : Absent").
  const replyLine =
    reply.status === "pending"
      ? rsvpSubtitle
      : rsvpCardLine({
          guest: { name: guestFirstName, status: reply.status },
          companions: companions.map((c) => ({
            name: c.first_name,
            status: reply.companions[c.id]?.rsvp_status ?? "pending",
          })),
          label: (status) => ({ attending: labelAttending, maybe: labelMaybe, declined: labelDeclined })[status],
          locale,
        });

  // Under the RSVP card: the final check-in and the couple's own forms. They
  // are for guests who may come, so they wait for a yes or a maybe: nothing
  // else to fill in before replying, nor after a no.
  const otherForms: FormItem[] = !mayAttend(reply.status) ? [] : [
    // No record says whether a guest has done the final check-in, so it
    // stays "to do" for as long as the couple keeps it open.
    ...(reconfirmationLive
      ? [
          {
            key: "reconfirmation",
            title: reconfirmTitle,
            meta: reconfirmSubtitle,
            state: "todo" as const,
            onOpen: () => openRsvp("reconfirmation"),
            actionLabel: hub.confirm,
          },
        ]
      : []),
    ...customForms.map((f): FormItem => {
      const open = customFormState(f);
      // Counts replies on record, not filled-in fields: an all-optional form
      // sent back empty is a considered "nothing to declare".
      const people = respondentsFor(f);
      const answered = people.filter((p) => answersOf(f, p.id) != null).length;
      const progress = people.length > 1 && answered > 0 ? hub.answeredFor(answered, people.length) : null;
      return {
        key: f.id,
        title: customFormHeading(f),
        meta:
          progress ??
          coupleText(f.guest_copy?.subtitle, locale) ??
          (f.questions.length ? hub.questions(f.questions.length) : undefined),
        state:
          open === "scheduled" ? "soon" : open === "closed" ? "closed" : answered === people.length ? "done" : "todo",
        onOpen: open === "live" ? () => setOpenFormId(f.id) : undefined,
      };
    }),
  ];

  // What a reply changes on the page, whichever way it was given: in Union's
  // form, or on a page's own card (Provence).
  const companionAdded = (companion: DBInvitation["companions"][number], kind: AddKind) => {
    setCompanions((prev) => [...prev, companion]);
    if (kind === "child") setKidsRemaining((k) => (k !== null ? Math.max(k - 1, 0) : k));
  };
  const replySaved = (formId: string | null, saved: RsvpReply, answers: RsvpAnswers) => {
    setReply(saved);
    if (formId) setRsvpAnswers((prev) => ({ ...prev, [formId]: { ...prev[formId], ...answers } }));
  };

  const overlayOpen = Boolean(rsvpOpen || openForm);

  const overlays = (
    <>
      {rsvpOpen && (
        <RsvpFlow
          skipIntro={rsvpFromWelcome || Boolean(rsvpAnswer)}
          answer={rsvpAnswer}
          token={token}
          isDemo={isDemo}
          formId={activeRsvpFormId}
          questions={normalizeQuestions(activeRsvpForm?.questions, DEFAULT_LOCALE)}
          guestId={invitation.guest.id}
          title={rsvpOpen === "reconfirmation" ? reconfirmTitle : rsvpTitle}
          subtitle={rsvpOpen === "reconfirmation" ? reconfirmSubtitle : rsvpSubtitle}
          labelAttending={labelAttending}
          labelMaybe={labelMaybe}
          labelDeclined={labelDeclined}
          allowMaybe={allowMaybe}
          offered={offered}
          guestFirstName={guestFirstName}
          coupleNames={coupleNames}
          replyEmail={replyEmail}
          afterReply={afterReply}
          initial={reply}
          initialAnswers={(activeRsvpFormId && rsvpAnswers[activeRsvpFormId]) || {}}
          companions={companions}
          canAddPartner={canAddPartner}
          canAddKids={canAddKids}
          onCompanionAdded={companionAdded}
          onSaved={(saved, answers) => replySaved(activeRsvpFormId, saved, answers)}
          onClose={() => setRsvpOpen(null)}
        />
      )}

      {openForm && (
        <CustomFormFlow
          token={token}
          isDemo={isDemo}
          formId={openForm.id}
          heading={customFormHeading(openForm)}
          subtitle={coupleText(openForm.guest_copy?.subtitle, locale)}
          questions={openForm.questions}
          guestId={invitation.guest.id}
          respondents={respondentsFor(openForm)}
          initial={Object.fromEntries(respondentsFor(openForm).map((p) => [p.id, answersOf(openForm, p.id) ?? {}]))}
          onSaved={(byPerson: Record<string, FormAnswers>) =>
            setCustomForms((prev) =>
              prev.map((f) => {
                if (f.id !== openForm.id) return f;
                const { [invitation.guest.id]: own, ...relatives } = byPerson;
                return {
                  ...f,
                  answers: own ?? f.answers,
                  companion_answers: { ...(f.companion_answers ?? {}), ...relatives },
                };
              }),
            )
          }
          onClose={() => setOpenFormId(null)}
        />
      )}
    </>
  );

  return {
    audience: "guest" as const,
    reply,
    companions,
    primaryForm,
    rsvpWindow,
    openRsvp,
    wording,
    allowMaybe,
    offered,
    replyLine,
    otherForms,
    overlayOpen,
    overlays,
    coupleNames,
    guestFirstName,
    own: {
      answers: (primaryForm?.id && rsvpAnswers[primaryForm.id]) || {},
      canAddPartner,
      canAddKids,
      kidsRemaining,
      companionAdded,
      replySaved,
    },
  };
}
