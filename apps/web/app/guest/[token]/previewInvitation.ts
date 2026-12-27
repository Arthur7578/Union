import {
  type Form,
  type FormGuestCopy,
  type GuestPageTemplate,
  type RsvpBlockCopy,
  type RsvpQuestion,
  type StoredText,
  type Wedding,
} from "@union/shared";
import type { DBInvitation } from "./page";
import type { WeddingPageData } from "./weddingPage";

/**
 * The shuttle as a guest who has not replied reads it: at once on the carton
 * look, where it helps decide whether to come, and only after a yes on the
 * others (the rule get_guest_page applies to the look on file).
 */
export function shuttleBeforeReply(look: GuestPageTemplate, shuttle: StoredText | undefined): StoredText {
  return look === "carton" ? (shuttle ?? null) : null;
}

/**
 * The couple's own page as a first visit by a guest of that name: no reply
 * yet, no household, no answer to any form, the faire-part not seen, no email
 * on file. Nobody on the guest list is involved.
 */
export function firstVisit({
  page,
  forms,
  wedding,
  look,
  shuttle,
  guestName,
}: {
  /** What the group link discloses. */
  page: WeddingPageData;
  /** Every form of the wedding, drafts included. */
  forms: Form[];
  wedding: Pick<Wedding, "allow_guests_add_partner" | "allow_guests_add_children" | "max_children_per_guest">;
  /** The look being drawn, on file or tried. */
  look: GuestPageTemplate;
  shuttle: StoredText;
  guestName: string;
}): DBInvitation {
  const rsvp = (purpose: string) => forms.find((f) => f.kind === "rsvp" && f.purpose === purpose);
  const blank = (f: Form) => ({
    id: f.id,
    published: f.published,
    opens_at: f.opens_at,
    closes_at: f.closes_at,
    questions: (f.questions ?? []) as unknown as RsvpQuestion[],
    answers: null,
    companion_answers: {},
  });
  const primary = rsvp("primary");
  const later = rsvp("reconfirmation");
  const laterCopy = (later?.rsvp_copy ?? {}) as RsvpBlockCopy;
  const guestPage = page.guest_page;
  return {
    wedding: page.wedding,
    guest: {
      id: "preview-guest",
      first_name: guestName,
      last_name: null,
      age_years: null,
      rsvp_status: "pending",
      dietary_notes: null,
      message: null,
      locale: null,
      welcome_seen_at: null,
    } as DBInvitation["guest"],
    companions: [],
    permissions: {
      can_add_partner: wedding.allow_guests_add_partner,
      can_add_kids: wedding.allow_guests_add_children,
      kids_remaining: wedding.allow_guests_add_children ? wedding.max_children_per_guest : 0,
    },
    self_merge_candidates: [],
    rsvp_form: page.rsvp_form && primary ? { ...page.rsvp_form, ...blank(primary) } : page.rsvp_form,
    rsvp_reconfirmation: later
      ? { ...blank(later), title: laterCopy.title ?? null, subtitle: laterCopy.subtitle ?? null }
      : null,
    custom_forms: forms
      .filter((f) => f.kind === "custom" && f.published)
      .map((f) => ({
        ...blank(f),
        title: f.title,
        guest_copy: (f.guest_copy ?? null) as FormGuestCopy | null,
        per_person: f.per_person,
      })),
    guest_page: guestPage?.page
      ? { ...guestPage, page: { ...guestPage.page, shuttle: shuttleBeforeReply(look, shuttle) } }
      : guestPage,
  } as DBInvitation;
}
