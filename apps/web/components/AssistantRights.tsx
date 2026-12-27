"use client";

import { useT } from "@/lib/i18n/client";

/** What a connected assistant can and cannot do: said before allowing one,
 *  and where they are managed. Enforced by the database
 *  (20270103090000_assistant_access.sql). */
export function AssistantRights() {
  const t = useT().account.assistants;
  return (
    <>
      <ul className="ds-quiet" style={{ margin: "10px 0 0", paddingLeft: 20, display: "grid", gap: 8 }}>
        {[...t.can, t.asks, t.cannot, t.signed].map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="ds-warn" style={{ marginTop: 12 }}>{t.privacy}</p>
    </>
  );
}
