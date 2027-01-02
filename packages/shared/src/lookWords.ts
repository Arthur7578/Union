import { isTextEmpty, type LocalizedText } from "./localized";
import type { GuestPageTemplate } from "./guestPage";

/**
 * The sentences a look says by itself: what its author wrote on the drawing,
 * between the couple's own parts. The couple can rewrite each one, per
 * language; one they leave empty keeps the author's words.
 *
 * What already has a field elsewhere is not here: the card, the venue, the
 * outfit, the trips, the places to stay, the questions, and the reply's title,
 * sentence and three answers (the RSVP form).
 */
export const LOOK_WORD_GROUPS = ["start", "weekend", "drive", "reply"] as const;
export type LookWordGroup = (typeof LOOK_WORD_GROUPS)[number];

export type LookWord = {
  key: string;
  group: LookWordGroup;
  /** The author's words, which also say where they stand: the page replaces
   *  this French text wherever it writes it (langue.js, `mots`). */
  fr: string;
  en: string;
  /** What its place on the drawing holds. */
  max: number;
};

const PROVENCE: readonly LookWord[] = [
  // The key, then the envelope on the seat.
  { key: "start_title", group: "start", fr: "Accompagne-nous\ndans ce beau voyage", en: "Come with us\non this lovely journey", max: 60 },
  { key: "start_line", group: "start", fr: "Touche la clé pour démarrer.", en: "Tap the key to start.", max: 50 },
  { key: "start_sound", group: "start", fr: "Avec le son, c’est encore mieux.", en: "Even better with the sound on.", max: 50 },
  { key: "seat_kicker", group: "start", fr: "Bienvenue à bord", en: "Welcome aboard", max: 28 },
  { key: "seat_title", group: "start", fr: "On a quelque chose à te dire", en: "We have something to tell you", max: 50 },
  { key: "seat_line", group: "start", fr: "Ouvre l’enveloppe posée sur le siège.", en: "Open the envelope on the seat.", max: 70 },
  { key: "photo_push", group: "start", fr: "Pousse la photo vers le haut", en: "Push the photo up", max: 36 },
  // The estate and the road.
  { key: "venue_kicker", group: "weekend", fr: "Rendez-vous au", en: "Join us at", max: 30 },
  { key: "venue_swipe", group: "weekend", fr: "Fais glisser, on t’emmène !", en: "Swipe, we’ll take you there!", max: 40 },
  { key: "weekend_title", group: "weekend", fr: "Le déroulé du week-end", en: "The weekend", max: 30 },
  // At the wheel.
  { key: "drive_title", group: "drive", fr: "Prépare ton voyage", en: "Plan your journey", max: 32 },
  { key: "drive_line", group: "drive", fr: "Touche les étiquettes\npour tout découvrir.", en: "Tap the labels\nto explore everything.", max: 80 },
  { key: "drive_more", group: "drive", fr: "Continue ta découverte,\nou touche la clé pour prendre la route.", en: "Keep exploring,\nor tap the key to hit the road.", max: 90 },
  { key: "drive_locked", group: "drive", fr: "La boîte à gants s’ouvre après\nla carte, les photos et la mallette.", en: "The glove box opens after\nthe map, the photos and the suitcase.", max: 100 },
  { key: "drive_box", group: "drive", fr: "La boîte à gants vient de s’ouvrir :\non y répond à tes questions.", en: "The glove box just opened:\nyour questions are answered there.", max: 90 },
  { key: "drive_key", group: "drive", fr: "Tourne la clé\npour démarrer la voiture.", en: "Turn the key\nto start the car.", max: 70 },
  // The gate, the reply card, and after it.
  { key: "gate_title", group: "reply", fr: "Vous êtes arrivés !", en: "You have arrived!", max: 32 },
  { key: "gate_line", group: "reply", fr: "On t’a laissé quelque chose\ndans la boîte à gants.", en: "We left something for you\nin the glove box.", max: 90 },
  { key: "ask_guest", group: "reply", fr: "{prénom}, seras-tu des nôtres ?", en: "{name}, will you be joining us?", max: 60 },
  { key: "ask_companion", group: "reply", fr: "{prénom} nous rejoindra ?", en: "Will {name} be joining us?", max: 60 },
  { key: "ask_more", group: "reply", fr: "Quelqu’un d’autre t’accompagne ?", en: "Is anyone else coming with you?", max: 70 },
  { key: "yes_title", group: "reply", fr: "On a hâte de te voir !", en: "We can’t wait to see you!", max: 32 },
  { key: "yes_line", group: "reply", fr: "Touche le compteur ou la radio.", en: "Tap the dial or the radio.", max: 90 },
  { key: "yes_key", group: "reply", fr: "Tourne la clé pour entrer au domaine.", en: "Turn the key to drive in.", max: 90 },
  { key: "maybe_title", group: "reply", fr: "On croise les doigts !", en: "Fingers crossed!", max: 32 },
  { key: "maybe_line", group: "reply", fr: "Dès que tu sais, rouvre la boîte à gants.", en: "As soon as you know, open the glove box again.", max: 90 },
  { key: "no_title", group: "reply", fr: "Tu vas nous manquer !", en: "We’ll miss you!", max: 32 },
  { key: "no_line", group: "reply", fr: "On pensera fort à toi.\nSi tu changes d’avis, rouvre la boîte à gants.", en: "You’ll be in our thoughts.\nIf you change your mind, open the glove box again.", max: 110 },
  { key: "goodbye", group: "reply", fr: "À très vite !", en: "See you very soon!", max: 24 },
  { key: "soon_line", group: "reply", fr: "Tu pourras bientôt nous répondre ici.", en: "You’ll be able to reply here soon.", max: 80 },
  { key: "closed_title", group: "reply", fr: "Merci d’être là !", en: "Thank you for being here!", max: 32 },
  { key: "closed_line", group: "reply", fr: "Les réponses sont closes.\nÉcris-nous directement !", en: "Replies are closed.\nWrite to us directly!", max: 90 },
];

const WORDS: Partial<Record<GuestPageTemplate, readonly LookWord[]>> = { provence: PROVENCE };

/** The sentences this look says by itself; none for the looks that say nothing. */
export const lookWords = (template: GuestPageTemplate): readonly LookWord[] => WORDS[template] ?? [];

/** What this look writes for the reply where the couple wrote nothing in
 *  their form, in place of Union's own default. */
const REPLY_DEFAULTS: Partial<Record<GuestPageTemplate, Record<"fr" | "en", LookReplyWords>>> = {
  provence: {
    fr: {
      title: "Alors, tu nous rejoins ?",
      subtitle: "Touche l’enveloppe pour nous répondre.",
      labelAttending: "Oui, avec joie !",
      labelMaybe: "Je ne sais pas encore",
      labelDeclined: "Non, malheureusement",
    },
    en: {
      title: "So, will you join us?",
      subtitle: "Tap the envelope to reply.",
      labelAttending: "Yes, with joy!",
      labelMaybe: "I don’t know yet",
      labelDeclined: "No, unfortunately",
    },
  },
};
export type LookReplyWords = { title: string; subtitle: string; labelAttending: string; labelMaybe: string; labelDeclined: string };
export const lookReplyDefaults = (template: GuestPageTemplate, locale: "fr" | "en"): LookReplyWords | null =>
  REPLY_DEFAULTS[template]?.[locale] ?? null;

/** What the couple rewrote, by sentence, for one look. */
export type LookCopy = Record<string, LocalizedText>;

/** Reads `look_words` for one look: only the sentences it has, only texts. */
export function readLookCopy(template: GuestPageTemplate, raw: unknown): LookCopy {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const all = raw as Record<string, unknown>;
  return Object.fromEntries(
    lookWords(template).flatMap(({ key }) => {
      const v = all[key];
      return typeof v === "object" && v !== null && !Array.isArray(v) && !isTextEmpty(v as LocalizedText) ? [[key, v as LocalizedText]] : [];
    }),
  );
}
