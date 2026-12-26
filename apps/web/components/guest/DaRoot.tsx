import type { GuestPageTemplate } from "@union/shared";
import { guestLookVars } from "@/lib/guestLook";

/** Hosts the look's colours (as CSS variables) for a guest screen. */
export function DaRoot({ look = "classic", children }: { look?: GuestPageTemplate; children: React.ReactNode }) {
  return (
    <div data-look={look} style={guestLookVars(look) as React.CSSProperties}>
      {children}
    </div>
  );
}
