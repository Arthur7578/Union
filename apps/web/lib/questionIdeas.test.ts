import { describe, expect, it } from "vitest";
import { questionFromIdea, questionIdeas } from "@union/shared";

const weekend = { first_day: "2027-06-11", last_day: "2027-06-13" };

describe("ready-made questions", () => {
  it("asks which days with the wedding's own days, only when there are several", () => {
    const days = questionIdeas(weekend, [])[0];
    expect(days).toMatchObject({ key: "days", kind: "multi" });
    expect(days.options?.map((o) => o.fr)).toEqual(["Vendredi 11 juin", "Samedi 12 juin", "Dimanche 13 juin"]);
    expect(days.options?.[0].en).toBe("Friday, June 11");
    expect(questionIdeas({ first_day: "2027-06-12", last_day: "2027-06-12" }, []).map((i) => i.key)).not.toContain("days");
    expect(questionIdeas({}, []).map((i) => i.key)).not.toContain("days");
  });

  it("never lists more than a week of days", () => {
    expect(questionIdeas({ first_day: "2027-06-11", last_day: "2028-06-13" }, [])[0].options).toHaveLength(7);
  });

  it("no longer offers what the form asks, in either language", () => {
    const left = questionIdeas(weekend, [{ title: { fr: "Où dormez-vous ?" } }, { title: { en: "Any allergy or special diet?" } }]);
    expect(left.map((i) => i.key)).toEqual(["days", "transport", "song", "note"]);
  });

  it("makes an optional question, with its own ids", () => {
    let n = 0;
    const newId = () => `id${n++}`;
    const [, transport] = questionIdeas(weekend, []);
    const q = questionFromIdea(transport, newId);
    expect(q).toMatchObject({ kind: "single", required: false, title: { fr: "Comment venez-vous ?", en: "How are you coming?" } });
    expect(new Set([q.id, ...(q.options ?? []).map((o) => o.id)]).size).toBe(5);
  });
});
