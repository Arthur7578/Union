import type { Dictionary } from "@/lib/i18n/dictionaries/en";

export type Section = { href: string; label: string };

/** Plan's sections, shown by DsSectionTabs at the top of each of its pages. */
export function planSections(t: Dictionary): Section[] {
  return [
    { href: "/today", label: t.sections.today },
    { href: "/plan", label: t.sections.comingUp },
    { href: "/plan/weekend", label: t.sections.weekend },
  ];
}

/** Budget's sections: the lines, and the vendors behind them. */
export function budgetSections(t: Dictionary): Section[] {
  return [
    { href: "/plan/budget", label: t.sections.budgetLines },
    { href: "/vendors", label: t.sections.vendors },
  ];
}
