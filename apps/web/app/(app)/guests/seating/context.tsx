"use client";

import React, { createContext, useContext } from "react";
import type { People, SeatStatus, SeatingPlan } from "@union/shared";
import type { useT } from "@/lib/i18n/client";
import type { SeatingState, useSeatingPlan } from "./useSeatingPlan";

type Store = ReturnType<typeof useSeatingPlan>;
export type Seating = Omit<Store, "state"> & {
  s: SeatingState;
  plan: SeatingPlan;
  people: People;
  t: ReturnType<typeof useT>["seating"];
  /** Short name of a person, and what a chair says under it. */
  name: (id: string) => string;
  detail: (id: string) => string;
  status: (id: string) => SeatStatus;
};

const Ctx = createContext<Seating | null>(null);
export const SeatingProvider = ({ value, children }: { value: Seating; children: React.ReactNode }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);
export function useSeating(): Seating {
  const value = useContext(Ctx);
  if (!value) throw new Error("useSeating outside its provider");
  return value;
}

export const seatingHref = {
  tables: "/guests/seating",
  room: "/guests/seating?view=room",
  wishes: "/guests/seating?view=wishes",
  share: "/guests/seating?view=share",
  proposal: "/guests/seating?view=proposal",
  table: (id: string) => `/guests/seating?table=${encodeURIComponent(id)}`,
  guide: (step: number) => `/guests/seating?view=guide&step=${step + 1}`,
};
