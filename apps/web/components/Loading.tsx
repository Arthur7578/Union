"use client";

import { useT } from "@/lib/i18n/client";
import { T } from "@/lib/theme";

/** Centered loading state, in the reader's language unless a label is given. */
export function Loading({ label }: { label?: string }) {
  const t = useT();
  return (
    <div
      style={{
        padding: "80px 0",
        textAlign: "center",
        color: T.faint,
        fontSize: 14,
      }}
    >
      {label ?? t.common.loading}
    </div>
  );
}
