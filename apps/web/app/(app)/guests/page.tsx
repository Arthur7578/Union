import { Suspense } from "react";
import { GuestList } from "./GuestList";

/**
 * Guests › List, the tab's first segment: who is invited and where each
 * stands. The filter and search come from the URL, which needs a Suspense
 * boundary around the client component that reads it.
 */
export default function GuestsPage() {
  return (
    <Suspense fallback={null}>
      <GuestList />
    </Suspense>
  );
}
