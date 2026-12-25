import type { TaskPriority, TaskStatus } from "@union/shared";

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const tasks = {
  loading: "Loading your tasks",
  loadFailed: "Your tasks could not be loaded.",
  saveFailed: { strong: "Not saved yet.", rest: "Your change stays on screen here. Check your connection." },
  refused: "Someone else changed the tasks at the same time. This is the latest version: check it before going on.",
  retry: "Try again",
  close: "Close",

  open: (count: number) => `${count} to do`,
  late: (count: number) => `${count} late`,
  lateTasks: (count: number) => n(count, "task late", "tasks late"),
  noneLate: "No task late",

  addLabel: "New task or point to check",
  addPlaceholder: "A task, a point to check…",
  add: "Add",
  addMore: "Set a date or a person",
  addMoreHint: "Kept for the next ones you add, until you change them.",
  added: (title: string) => `Added: ${title}`,
  addedMany: (count: number) => `${count} tasks added, one per line.`,

  emptyTitle: "What is left to do?",
  emptyBody:
    "One line is enough: “Book the DJ”, or a point to check like “Is there parking?”. You can also paste a whole list, one task per line.",

  show: "Which tasks",
  showOpen: "To do",
  showDone: "Done",
  who: "Whose tasks",
  everyone: "Everyone",
  nobody: "No one yet",
  noOpen: "Nothing left to do here.",
  noDone: "Nothing done here yet.",
  noDate: "No date",

  markDone: (title: string) => `Mark “${title}” as done`,
  doneToast: (title: string) => `Done: ${title}`,
  reopenedToast: (title: string) => `To do again: ${title}`,
  removedToast: (title: string) => `Deleted: ${title}`,
  lateBadge: "Late",
  today: "Today",
  tomorrow: "Tomorrow",
  high: "High priority",

  editTitle: "The task",
  title: "Task",
  needTitle: "Write what there is to do.",
  dueOn: "Date",
  owner: "Who does it",
  ownerHint: "Anyone who helps, even without a Union account. They get no message.",
  status: "Where it stands",
  statuses: { todo: "To do", doing: "In progress", waiting: "Waiting", done: "Done" } satisfies Record<TaskStatus, string>,
  priority: "Priority",
  priorities: { high: "High", normal: "Normal", low: "Low" } satisfies Record<TaskPriority, string>,
  category: "Category",
  clear: (field: string) => `Clear: ${field}`,
  choices: (field: string) => `${field}: names in use`,
  note: "Note",
  save: "Save",
  remove: "Delete this task",

  unionLater:
    "What Union takes care of by itself, like chasing a contract or comparing photographers, will show here once it can. For now this list holds only your own tasks.",

  yours: "Your tasks",
  noneSoon: "No task late or due in the next 7 days.",
  allDone: "Everything you wrote down is done.",
  startTitle: "What matters now will show here",
  startBody:
    "Union has no task from you yet, so it cannot say how things stand. Add some, with a date when there is one: Union will point out here what is late and what is due this week.",
  seeAll: (count: number) => `See all tasks (${count})`,
  addFirst: "Add your tasks",
};

export type TasksDictionary = typeof tasks;
