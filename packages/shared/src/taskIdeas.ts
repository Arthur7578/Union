import { lineOffers, lineStage, serviceOf, type Budget, type BudgetLine, type Service } from "./budget";
import { CHILD_AGE_LIMIT } from "./guestExport";
import type { Task } from "./tasks";

/**
 * Tasks to suggest: what couples usually plan, minus what this one already has.
 * Fixed rules, no AI: a suggestion goes away when a task (done or not) speaks
 * of it, when the wedding's data shows it is handled, or when the couple
 * answered it. Nothing becomes a task without them.
 */

type Rule = {
  /** Months before the day it is usually looked at. Within the ranges French
   *  and English planning guides give (checked 2026-12-25), which differ from
   *  one another: a rule of thumb. */
  months: number;
  /** No guide gives a time for it: say why it helps instead of when. */
  tip?: true;
  /** With fewer months left than this, it is too late to be useful. */
  until?: number;
  /** Beginnings of words that show a task is already about it, French and
   *  English, without accents. */
  words: string[];
  service?: Service;
};

const RULES = {
  guest_list: { months: 12, words: ["liste des invites", "guest list"] },
  venue: { months: 12, words: ["lieu", "salle", "domaine", "venue"], service: "venue" },
  catering: { months: 10, words: ["traiteur", "repas", "menu", "cater"], service: "catering" },
  photo: { months: 10, words: ["photo"], service: "photo" },
  music: { months: 9, words: ["dj", "musi", "groupe", "orchestre", "band"], service: "music" },
  save_the_date: { months: 8, until: 4, words: ["save the date", "save-the-date", "prevenir les invites", "tell guests"] },
  witnesses: { months: 9, words: ["temoin", "witness", "bridesmaid", "best man", "demoiselle"] },
  outfits: { months: 8, words: ["tenue", "robe", "costume", "outfit", "dress", "tux"], service: "outfits" },
  lodging: { months: 9, words: ["loge", "hebergement", "hotel", "chambre", "lodg", "accommodation", "where guests sleep", "dorm"], service: "lodging" },
  ceremony: { months: 8, words: ["ceremon", "officiant"], service: "officiant" },
  flowers: { months: 6, words: ["fleur", "bouquet", "florist", "flower"], service: "flowers" },
  invitations: { months: 5, until: 1.5, words: ["invitation", "faire-part", "faire part"] },
  paperwork: { months: 3, words: ["mairie", "dossier", "papiers", "town hall", "paperwork", "licen"] },
  rings: { months: 4, words: ["alliance", "bague", "ring"], service: "rings" },
  cake: { months: 4, words: ["gateau", "piece montee", "dessert", "cake"], service: "cake" },
  beauty: { months: 6, words: ["coiff", "maquill", "hair", "makeup", "make-up"], service: "beauty" },
  children: { months: 3, words: ["enfant", "baby", "child", "kid"] },
  rain_plan: { months: 3, tip: true, words: ["pluie", "meteo", "rain", "weather"] },
  transport: { months: 5, words: ["transport", "trajet", "get around", "navette", "voiture", "bus", "shuttle", "taxi"], service: "transport" },
  speeches: { months: 3, words: ["discours", "speech", "toast"] },
  seating: { months: 2, words: ["plan de table", "placement", "seating", "table plan"] },
  diets: { months: 1, words: ["regime", "allerg", "diet"] },
  day_contact: { months: 1, tip: true, words: ["jour j", "coordinat", "personne a appeler", "on the day", "day-of"] },
  thank_you: { months: 0, words: ["remerci", "thank"] },
} satisfies Record<string, Rule>;

export type TaskIdeaKey = keyof typeof RULES;
export const TASK_IDEAS = Object.keys(RULES) as TaskIdeaKey[];

/** Why it is suggested: a fact of this wedding when there is one, otherwise
 *  how many months before couples usually look at it. */
export type TaskIdeaReason =
  | { kind: "budget" }
  | { kind: "children"; count: number }
  | { kind: "diets"; count: number }
  | { kind: "after" }
  | { kind: "tip" }
  | { kind: "usual"; months: number };
export type TaskIdea = { key: TaskIdeaKey; reason: TaskIdeaReason };

export type IdeaGuest = {
  age_years: number | null;
  role: string | null;
  room_block_id: string | null;
  own_lodging: boolean | null;
  seating_table_id: string | null;
  rsvps: { status: string; dietary_notes: string | null } | null;
};

const plain = (text: string) => ` ${text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9-]+/g, " ")}`;
const speaksOf = (text: string, rule: Rule) => rule.words.some((word) => plain(text).includes(` ${word}`));

/** The line is what a suggested task is about. */
const isAbout = (line: Pick<BudgetLine, "name" | "service">, rule: Rule) =>
  (rule.service && serviceOf(line.service) === rule.service) || (!line.service && speaksOf(line.name, rule));

/** Whether suggested tasks take care of finding someone for this line. */
export const hasTaskIdea = (line: Pick<BudgetLine, "name" | "service">) => TASK_IDEAS.some((key) => isAbout(line, RULES[key]));

export function taskIdeas(input: {
  tasks: readonly Task[];
  budget: Budget;
  guests: readonly IdeaGuest[];
  venue: string | null;
  /** Days to go; null when no date is set, negative once it has passed. */
  days: number | null;
  /** Suggestions already answered. */
  answered: readonly string[];
}): TaskIdea[] {
  const { tasks, budget, guests, venue, days, answered } = input;
  const months = days === null ? null : days / 30.4;
  const coming = guests.filter((g) => g.rsvps?.status !== "declined");
  const children = coming.filter((g) => g.age_years !== null && g.age_years < CHILD_AGE_LIMIT).length;
  const diets = coming.filter((g) => g.rsvps?.dietary_notes?.trim()).length;

  const handled: Partial<Record<TaskIdeaKey, boolean>> = {
    guest_list: guests.length > 0,
    venue: !!venue?.trim(),
    lodging: guests.some((g) => g.room_block_id || g.own_lodging),
    witnesses: guests.some((g) => g.role && speaksOf(g.role, RULES.witnesses)),
    // Someone answered: the invitations are out.
    invitations: guests.some((g) => g.rsvps && g.rsvps.status !== "pending"),
    seating: guests.some((g) => g.seating_table_id),
    children: children === 0,
    diets: diets === 0,
  };

  const ideas: TaskIdea[] = [];
  for (const key of TASK_IDEAS) {
    const rule: Rule = RULES[key];
    if (answered.includes(key) || handled[key] || tasks.some((task) => speaksOf(task.title, rule))) continue;
    if (key === "thank_you") {
      if (days !== null && days < 0) ideas.push({ key, reason: { kind: "after" } });
      continue;
    }
    if (days !== null && days < 0) continue;
    const lines = budget.lines.filter((line) => isAbout(line, rule));
    const stages = lines.map((line) => lineStage(lineOffers(budget, line)));
    // Chosen, signed, or made by the couple themselves: nothing left to find.
    if (stages.some((stage) => stage === "chosen" || stage === "signed" || stage === "home")) continue;
    // A month ahead of when it is usually looked at, not earlier.
    if (months !== null && (rule.months < months - 1 || (rule.until !== undefined && months < rule.until))) continue;
    const reason: TaskIdeaReason = lines.length
      ? { kind: "budget" }
      : key === "children"
        ? { kind: "children", count: children }
        : key === "diets"
          ? { kind: "diets", count: diets }
          : rule.tip
            ? { kind: "tip" }
            : { kind: "usual", months: rule.months };
    ideas.push({ key, reason });
  }
  // What is usually planned earliest is the most overdue.
  return ideas.sort((a, b) => RULES[b.key].months - RULES[a.key].months);
}
