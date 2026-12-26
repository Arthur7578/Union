import type { BedKind } from "@union/shared";

const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);
const beds: Record<BedKind, [one: string, many: string]> = {
  double: ["Double bed", "double beds"],
  single: ["Single bed", "single beds"],
  bunk: ["Bunk bed", "bunk beds"],
  sofa_bed: ["Sofa bed", "sofa beds"],
  cot: ["Baby cot", "baby cots"],
  other: ["Other bed", "other beds"],
};

/** The rooms and beds of a place (Guests › Hosting › Stays). */
export const stayRooms = {
  title: (n: number) => (n ? `Rooms (${n})` : "Rooms and beds"),
  lead: "Optional. Describe the rooms of a house to say who sleeps in which bed. For a hotel, the number of people is enough.",
  add: "Add rooms",
  addTitle: "New room",
  numbered: (n: number) => `Room ${n}`,
  edit: "Edit",
  editNamed: (room: string) => `Edit ${room}`,
  bed: (kind: BedKind, n: number | null) => (n == null ? beds[kind][0] : `${beds[kind][0]} ${n}`),
  bedCount: (kind: BedKind, n: number) => (n === 1 ? `1 ${beds[kind][0].toLowerCase()}` : `${n} ${beds[kind][1]}`),
  couple: "The couple",
  missing: (n: number) => (n === 1 ? "1 bed space missing" : `${n} bed spaces missing`),
  noBeds: "Beds not entered yet",
  bedOver: (bed: string, n: number) => `${bed}: ${n} too many`,
  atLeast: (n: number, capacity: number) => `${people(n)}, at least ${capacity === 1 ? "1 bed space" : `${capacity} bed spaces`}`,
  atLeastFree: (capacity: number) => `At least ${capacity === 1 ? "1 bed space" : `${capacity} bed spaces`}`,
  cardLine: (rooms: number, without: number) =>
    `${rooms === 1 ? "1 room" : `${rooms} rooms`}${without ? `, ${without} without a room yet` : ""}`,
  noRoom: (n: number) => `No room yet (${n})`,
  noRoomAny: "no room yet",
  inRoom: (names: string, room: string) => `${names} in ${room}`,
  noRoomLead: "They sleep in this place. Tap a name to choose a room.",
  noRoomOption: "No room yet",
  noRoomOptionSub: "They stay in this place",
  put: "Put people here",
  putIn: (room: string) => `Put people in ${room}`,
  putTitle: (room: string) => `Who sleeps in ${room}?`,
  alreadyHere: "Already in this place",
  nobodyLeft: "Everyone already has a room or their own bed.",
  room: "Room",
  bedPick: "Bed",
  anyBed: "No bed chosen",
  otherPlace: "Elsewhere",
  settled: (who: string, where: string) => `Saved: ${who}, ${where}.`,
  bedsFor: (n: number, total: number | null) =>
    total == null ? `Beds described for ${people(n)}`
    : n > total ? `Beds described for ${people(n)}, ${n - total} more than your total of ${total}`
    : `Beds described for ${n} of ${people(total)}`,
  extraLead: "Your total is what counts. If the beds are right, change it.",
  useBeds: (n: number) => `Set the total to ${n}`,
  capacityPartial: (rooms: number) =>
    `${rooms === 1 ? "1 room has" : `${rooms} rooms have`} no beds yet, so this is a minimum.`,
  form: {
    name: "Room name",
    beds: "Beds",
    bedsHint: "Tap a bed to add it.",
    addBed: (bed: string) => `Add: ${bed.toLowerCase()}`,
    sleeps: (bed: string) => `People in ${bed.toLowerCase()}`,
    removeBed: (bed: string) => `Remove ${bed.toLowerCase()}`,
    doubleHint: "A double bed counts for 2. Set it to 1 if one person has it to themselves.",
    total: (n: number) => `Sleeps ${people(n)}`,
    alike: "Rooms like this one",
    alikeNames: (first: string, last: string) => `${first} to ${last}`,
    note: "Private note",
    notePlaceholder: "Ground floor, shared bathroom",
    noteHint: "Only you and your team see it.",
    addNext: "Add, then next",
    addClose: "Add and close",
    save: "Save",
    added: (names: string[]) => (names.length === 1 ? `${names[0]} added.` : `${names.length} rooms added.`),
  },
  remove: "Delete this room",
  removeTitle: (room: string) => `Delete ${room}?`,
  removeBody: (n: number) =>
    `${n === 0 ? "Nobody sleeps in it." : `${n === 1 ? "The person who sleeps in it stays" : `The ${n} people who sleep in it stay`} in this place, without a room.`} Its beds go with it. This can't be undone.`,
};

export type StayRoomsDictionary = typeof stayRooms;
