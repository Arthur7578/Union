/** Where the person sees, in Union, what a tool just read or changed. One
 *  entry leads to its own page when it has one, several to their list. */
type Answer = Record<string, unknown>;
type Entry = { id?: string };

const only = (list: unknown) => (Array.isArray(list) && list.length === 1 ? (list[0] as Entry).id : undefined);
const page = (list: string, id?: string) => (id ? `${list}/${id}` : list);

const PAGES: Record<string, (answer: Answer) => string> = {
  get_overview: () => "/today",
  list_guests: () => "/guests",
  add_guests: (a) => page("/guests", only(a.added)),
  update_guest: (a) => page("/guests", (a.guest as Entry | undefined)?.id),
  list_tasks: () => "/plan",
  add_tasks: () => "/plan",
  update_task: () => "/plan",
  get_budget: () => "/plan/budget",
  add_budget_lines: (a) => page("/plan/budget", only(a.added)),
  update_budget_line: (a) => page("/plan/budget", only(a.changed)),
  add_offer: (a) => page("/plan/budget", only(a.lines)),
  update_offer: (a) => {
    const lines = (a.offer as { line_ids?: string[] } | undefined)?.line_ids;
    return page("/plan/budget", lines?.length === 1 ? lines[0] : undefined);
  },
  update_vendor: (a) => page("/vendors", (a.vendor as Entry | null)?.id),
  get_timeline: () => "/plan/weekend",
  add_moments: () => "/plan/weekend",
  update_moment: () => "/plan/weekend",
  get_stays: () => "/guests/stays",
  set_stay: (a) => {
    const place = (a.place as Entry | null)?.id;
    return place ? `/guests/stays?stay=${place}` : "/guests/stays";
  },
  get_seating: () => "/guests/seating",
  // Where the activity is, with "Undo" next to each line.
  remove: () => "/today",
  get_recent_changes: () => "/today",
  undo_changes: () => "/today",
};

export const pageFor = (tool: string, answer: unknown): string | null => PAGES[tool]?.(answer as Answer) ?? null;
