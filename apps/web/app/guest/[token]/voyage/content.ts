import { isMomentIcon, textForLocale, type GuestPageMoment, type MomentIcon, type StoredText } from "@union/shared";
import { fairePartFields, readFairePartCopy, renderTemplate } from "@/lib/fairePart";
import { guestPlaceFields } from "@/lib/guestAddress";
import type { WeddingPageData } from "../weddingPage";

/**
 * What the couple writes in Union, laid out for the voyage's drawings. The page
 * is in French, so only what is written in French goes in: an English text
 * never lands among Margot's. What is absent here keeps the drawing's own
 * words (public/templates/voyage/contenu.js); which parts are taken, and how
 * far, is said to the couple from packages/shared/src/pageLook.ts.
 */
export type VoyageContent = {
  carte: { celebration?: string; dates?: string; place?: string; mot?: string };
  /** `adresse` is empty when the couple does not show it to their guests. */
  lieu: { nom?: string; adresse: string; intro?: string };
  /** One per drawn scene, in the order of the road; none: the drawing's own. */
  moments: VoyageStop[];
  trajets: { auto?: string; train?: string; avion?: string };
  /** The back of the four drawn cards, whose names are part of the picture. */
  dormir: Partial<Record<StayCard, string>>;
  tenue: { code?: string; note?: string };
};

type Scene = "petanque" | "arche" | "table" | "volley";
type StayCard = "venturi" | "arc" | "logement" | "domaine";
export type VoyageStop = { scene: Scene; jour: string; heure?: string; titre?: string };

const FR = "fr";
/** What is written in French, else nothing. */
const fr = (value: StoredText): string | undefined => textForLocale(value, FR).trim() || undefined;

/** The road's four pictures, and the moments each can stand for: its first
 *  kind, then one that may share the stop ("Dîner et fête"). */
const SCENES: { scene: Scene; kinds: MomentIcon[] }[] = [
  { scene: "petanque", kinds: ["petanque"] },
  { scene: "arche", kinds: ["rings"] },
  { scene: "table", kinds: ["dinner", "party"] },
  { scene: "volley", kinds: ["brunch"] },
];

const WORDS: [MomentIcon, RegExp][] = [
  ["petanque", /p[ée]tanque/i],
  ["rings", /c[ée]r[ée]monie|[ée]glise|mairie/i],
  ["brunch", /brunch|volley|piscine/i],
  ["dinner", /d[îi]ner|repas|banquet/i],
  ["party", /f[êe]te|soir[ée]e dansante|\bbal\b/i],
];

/** A moment's kind: the picture the couple chose, else its title. Nothing is
 *  guessed beyond that: an arrival or a cocktail has no scene on this road. */
function kindOf(m: GuestPageMoment, title: string): MomentIcon | null {
  if (isMomentIcon(m.icon)) return m.icon;
  return WORDS.find(([, re]) => re.test(title))?.[0] ?? null;
}

/** "16:30:00" → "16h30", as Margot writes her hours. */
const hour = (time: string | null) => {
  const [, h, m] = /^(\d{1,2}):(\d{2})/.exec(time ?? "") ?? [];
  return h ? `${Number(h)}h${m === "00" ? "" : m}` : undefined;
};

const dayName = (day: string) => {
  const text = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** "La fête" after "Dîner": "Dîner et fête". */
const joined = (first: string, second: string) => {
  const bare = second.replace(/^(la |le |les |l['’])/i, "");
  return `${first} et ${bare.charAt(0).toLowerCase()}${bare.slice(1)}`;
};

function stops(moments: readonly GuestPageMoment[]): VoyageStop[] {
  const known = moments
    .map((m) => ({ m, title: fr(m.title) ?? "" }))
    .filter(({ title }) => title)
    .map((x) => ({ ...x, kind: kindOf(x.m, x.title) }))
    .sort((a, b) => a.m.day.localeCompare(b.m.day) || (a.m.starts_at ?? "99").localeCompare(b.m.starts_at ?? "99"));

  let day = "";
  const drawn = SCENES.map(({ scene, kinds }) => {
    // The road only goes forward: a moment of an earlier day has no place on it.
    const here = known.filter((x) => x.kind && kinds.includes(x.kind) && x.m.day >= day);
    const first = kinds.map((k) => here.find((x) => x.kind === k)).find(Boolean);
    if (!first) return { scene, day: null as string | null };
    day = first.m.day;
    const second = here.find((x) => x.kind !== first.kind && x.m.day === day);
    return {
      scene,
      day,
      heure: hour(first.m.starts_at),
      titre: second ? joined(first.title, second.title) : first.title,
    };
  });
  if (!day) return [];
  // A scene with no moment goes by without a word, under the day around it.
  return drawn.map(({ scene, day: own, ...words }, i) => {
    const around = own ?? drawn.slice(0, i).reverse().find((d) => d.day)?.day ?? drawn.find((d) => d.day)!.day!;
    return { scene, jour: dayName(around), ...words };
  });
}

/** Which drawn card a place of the couple's is, from the name guests read. */
const CARDS: [StayCard, RegExp][] = [
  ["venturi", /vent[uùú]ri/i],
  ["arc", /vall[ée]e de l['’ ]?arc/i],
  ["logement", /airbnb|g[îi]te/i],
  ["domaine", /^(au|le) domaine\b/i],
];

export function voyageContent({ wedding, guest_page }: Pick<WeddingPageData, "wedding" | "guest_page">): VoyageContent {
  const page = guest_page?.page ?? null;
  const place = guestPlaceFields(wedding);
  const fields = fairePartFields(
    { partnerOne: wedding.partner_one, partnerTwo: wedding.partner_two, firstDay: wedding.first_day, lastDay: wedding.last_day, place },
    FR,
  );
  const copy = readFairePartCopy(wedding.faire_part_copy);
  // Only what they wrote: Union's default wording does not replace Margot's.
  const line = (slot: keyof typeof copy) => {
    const own = fr(copy[slot] ?? null);
    return own ? renderTemplate(own, fields) || undefined : undefined;
  };

  // What guestPlaceFields leaves out of a card, the street and the postal
  // code, this screen shows when the couple shows it.
  const tier = wedding.address_visibility;
  const address = wedding.address;
  const code = (tier === "partial" || tier === "venue" || tier === "full") && address?.postal_code ? address.postal_code : "";
  const town = [code, place.city || place.area].filter(Boolean).join(" ");
  const street = tier === "full" ? address?.line?.trim() : "";

  const dormir: VoyageContent["dormir"] = {};
  for (const stay of guest_page?.stays ?? []) {
    const card = CARDS.find(([, re]) => re.test(fr(stay.guest_name ?? null) ?? stay.name))?.[0];
    const text = fr(stay.guest_text ?? null);
    if (card && text) dormir[card] = text;
  }

  return {
    carte: { celebration: line("front_intro"), dates: line("front_dates"), place: line("moments"), mot: line("hope") },
    lieu: { nom: place.venue || undefined, adresse: [street, town].filter(Boolean).join(", "), intro: fr(page?.venue_intro ?? null) },
    moments: stops(guest_page?.moments ?? []),
    trajets: { auto: fr(page?.travel_car ?? null), train: fr(page?.travel_train ?? null), avion: fr(page?.travel_plane ?? null) },
    dormir,
    tenue: { code: fr(page?.dress_code ?? null), note: fr(page?.dress_note ?? null) },
  };
}
