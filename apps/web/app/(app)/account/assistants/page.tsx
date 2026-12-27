"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Database } from "@union/shared";
import { AssistantRights } from "@/components/AssistantRights";
import { ChevronLeft } from "@/components/icons";
import { timeAgo } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { DS } from "@/lib/theme";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { useWedding } from "@/lib/wedding";

type Connected = Database["public"]["Functions"]["wedding_assistants"]["Returns"][number];
type Copy = "idle" | "copied" | "failed";

/** Where each assistant explains adding a custom connector. Their menus move
 *  often, so the page links to them instead of naming the path. */
const GUIDES = [
  { name: "Claude", href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" },
  { name: "ChatGPT", href: "https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt" },
  { name: "Mistral", href: "https://docs.mistral.ai/le-chat/knowledge-integrations/connectors/mcp-connectors" },
];

function Step({ n, title, body, children }: { n: number; title: string; body: string; children?: React.ReactNode }) {
  return (
    <li style={{ display: "flex", gap: 12 }}>
      <span
        aria-hidden
        style={{ flexShrink: 0, width: 28, height: 28, borderRadius: "50%", background: DS.accentSoft, color: DS.accentStrong, display: "grid", placeItems: "center", fontWeight: 600, fontSize: 14 }}
      >
        {n}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3 className="ds-row-title" style={{ margin: "3px 0 0", whiteSpace: "normal" }}>{title}</h3>
        <p className="ds-quiet" style={{ margin: "3px 0 0" }}>{body}</p>
        {children}
      </div>
    </li>
  );
}

/**
 * You › Your AI assistant: the address to give an assistant (Claude, ChatGPT,
 * Mistral…), those the team allowed and who
 * allowed each, and taking one's own back. How it works:
 * docs/assistants.md. Design system v2 (apps/web/DESIGN.md).
 */
export default function AssistantsPage() {
  const { t: all, locale } = useLocale();
  const t = all.account.assistants;
  const weddingId = useWedding().wedding?.id;
  const [connected, setConnected] = useState<Connected[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copy, setCopy] = useState<Copy>("idle");
  const field = useRef<HTMLInputElement>(null);
  const address = typeof window === "undefined" ? "" : `${window.location.origin}/api/mcp`;

  const load = useCallback(async () => {
    if (!weddingId) return;
    const { data, error: failed } = await getBrowserSupabase().rpc("wedding_assistants", { p_wedding_id: weddingId });
    setLoadFailed(!!failed);
    if (data) setConnected(data);
  }, [weddingId]);
  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopy("copied");
    } catch {
      field.current?.select();
      setCopy("failed");
    }
  };

  const disconnect = async (clientId: string, name: string) => {
    if (!window.confirm(t.disconnectConfirm(name))) return;
    setBusy(clientId);
    setError(null);
    const { error: failed } = await getBrowserSupabase().auth.oauth.revokeGrant({ clientId });
    if (failed) setError(t.disconnectFailed);
    else setConnected((list) => (list ?? []).filter((c) => c.client_id !== clientId));
    setBusy(null);
  };

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start" }}>
          <Link href="/account" className="ds-back" aria-label={all.common.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <div style={{ minWidth: 0 }}>
            <h1 className="ds-h1" style={{ fontSize: 30 }}>{t.title}</h1>
            <p className="ds-sub" style={{ marginBottom: 0 }}>{t.subtitle}</p>
          </div>
        </header>

        <section className="ds-card" aria-labelledby="assistant-connect">
          <h2 id="assistant-connect" className="ds-h2" style={{ margin: 0 }}>{t.connect}</h2>
          <p className="ds-quiet" style={{ margin: "6px 0 0" }}>{t.availability}</p>
          <ol style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 20 }}>
            <Step n={1} {...t.steps.copy}>
              <div style={{ display: "flex", gap: 9, marginTop: 10 }}>
                <div className="ds-field" style={{ flex: 1, minWidth: 0 }}>
                  <input
                    ref={field} readOnly value={address} aria-label={t.address} suppressHydrationWarning
                    onFocus={(e) => e.target.select()}
                  />
                </div>
                <button type="button" className="ds-btn" onClick={copyAddress} style={{ flexShrink: 0 }}>
                  {copy === "copied" ? t.copied : t.copy}
                </button>
              </div>
              <p role="status" className={copy === "failed" ? "ds-error" : "ds-sr"}>
                {copy === "failed" ? t.copyFailed : copy === "copied" ? t.copied : ""}
              </p>
            </Step>
            <Step n={2} {...t.steps.paste}>
              <p className="ds-quiet" style={{ margin: "10px 0 0" }}>{t.guides}</p>
              <div style={{ display: "flex", flexWrap: "wrap", columnGap: 20 }}>
                {GUIDES.map(({ name, href }) => (
                  <a key={name} href={href} target="_blank" rel="noreferrer" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>
                    {name}
                  </a>
                ))}
              </div>
            </Step>
            <Step n={3} {...t.steps.allow} />
            <Step n={4} {...t.steps.ask} />
          </ol>
        </section>

        <h2 className="ds-h2" id="assistant-list">{t.connected}</h2>
        {loadFailed ? (
          <p className="ds-error">
            {t.loadFailed}{" "}
            <button type="button" className="ds-link" onClick={() => void load()}>{t.retry}</button>
          </p>
        ) : connected === null ? (
          <div className="ds-skeleton" style={{ height: 60, borderRadius: 18 }} aria-busy="true" aria-label={all.common.loading} />
        ) : connected.length === 0 ? (
          <p className="ds-quiet">{t.none}</p>
        ) : (
          <ul className="ds-group" aria-labelledby="assistant-list">
            {connected.map(({ assistant, organiser, is_me, client_id, granted_at }, i) => {
              const name = assistant || t.unnamed;
              return (
                <li key={client_id ?? `${organiser}-${granted_at}-${i}`} className="ds-row is-static">
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="ds-row-title">{t.ofWhom(name, organiser, is_me)}</span>
                    <span className="ds-row-sub">{t.since(timeAgo(granted_at, locale))}</span>
                  </span>
                  {client_id && (
                    <button
                      type="button" className="ds-link is-danger" onClick={() => disconnect(client_id, name)} disabled={busy === client_id}
                      aria-label={t.disconnectOne(name)} style={{ flexShrink: 0, minHeight: 44 }}
                    >
                      {t.disconnect}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {connected?.some((c) => !c.is_me) && <p className="ds-quiet" style={{ marginTop: 10 }}>{t.ownOnly}</p>}
        {error && <p className="ds-error" role="alert">{error}</p>}

        <h2 className="ds-h2">{t.whatTitle}</h2>
        <section className="ds-card" style={{ paddingTop: 10 }}>
          <AssistantRights />
        </section>
      </div>
    </main>
  );
}
