"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { OAuthAuthorizationDetails } from "@supabase/supabase-js";
import { AssistantRights } from "@/components/AssistantRights";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n/client";
import { leaveTo, signInThenConsent } from "@/lib/returnTo";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { useWedding } from "@/lib/wedding";

const requestId = () => new URLSearchParams(window.location.search).get("authorization_id");

/** Leaves for the assistant; false when its address is not one to follow. */
function leave(url: string): boolean {
  const to = leaveTo(url);
  if (to) window.location.assign(to);
  return to !== null;
}

/** Who gets the answer. An app's own scheme has no host: its address is said. */
const hostOf = (uri: string) => {
  try {
    return new URL(uri).host || uri;
  } catch {
    return uri;
  }
};

/**
 * An assistant asks to act for this person (docs/assistants.md). Supabase
 * sends them here, signed in or not, and gets the answer. The name shown is
 * the one the assistant gave itself, so where the answer goes is shown too.
 */
export default function ConsentPage() {
  const { t: all, locale, locales, setLocale } = useLocale();
  const t = all.account.consent;
  const router = useRouter();
  const { session, loading } = useAuth();
  const { weddings, loading: weddingsLoading } = useWedding();
  const [request, setRequest] = useState<OAuthAuthorizationDetails | "invalid" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    if (loading) return;
    let ok = true;
    const read = async () => {
      const id = requestId();
      if (id && !userId) return router.replace(signInThenConsent(id));
      const { data } = id ? await getBrowserSupabase().auth.oauth.getAuthorizationDetails(id) : { data: null };
      if (!ok) return;
      if (!data) setRequest("invalid");
      else if ("authorization_id" in data) setRequest(data);
      // Allowed before: Supabase answers with the way back.
      else if (!leave(data.redirect_url)) setRequest("invalid");
    };
    void read().catch(() => ok && setRequest("invalid"));
    return () => {
      ok = false;
    };
  }, [loading, userId, router]);

  const decide = async (allow: boolean) => {
    if (!request || request === "invalid") return;
    setLeaving(true);
    setFailed(false);
    const { oauth } = getBrowserSupabase().auth;
    const options = { skipBrowserRedirect: true };
    const { data } = await (allow
      ? oauth.approveAuthorization(request.authorization_id, options)
      : oauth.denyAuthorization(request.authorization_id, options)
    ).catch(() => ({ data: null }));
    if (data && leave(data.redirect_url)) return;
    setLeaving(false);
    setFailed(true);
  };

  const name = request && request !== "invalid" ? request.client.name || all.account.assistants.unnamed : "";
  return (
    <main className="ds" style={{ minHeight: "100dvh", display: "grid", alignItems: "center", alignContent: "center", justifyItems: "center", gap: 16, padding: "24px 16px" }}>
      <div className="ds-card" style={{ width: "100%", maxWidth: 480 }}>
        {request === null ? (
          <div className="ds-skeleton" style={{ height: 240 }} aria-busy="true" aria-label={all.common.loading} />
        ) : request === "invalid" ? (
          <>
            <h1 className="ds-lede" style={{ margin: 0 }}>{t.invalidTitle}</h1>
            <p className="ds-quiet" style={{ margin: "8px 0 18px" }}>{t.invalidBody}</p>
            <Link href="/today" className="ds-btn">{t.home}</Link>
          </>
        ) : (
          <>
            <h1 className="ds-lede" style={{ margin: 0, overflowWrap: "anywhere" }}>{t.title(name)}</h1>
            <p className="ds-quiet" style={{ marginTop: 8, overflowWrap: "anywhere" }}>{t.asYou(request.user.email)}</p>
            {!weddingsLoading && weddings.length > 0 && (
              <>
                <h2 className="ds-h2" style={{ margin: "18px 0 6px" }}>{t.weddings}</h2>
                <ul className="ds-quiet" style={{ margin: 0, paddingLeft: 20 }}>
                  {weddings.map((w) => (
                    <li key={w.id}>{[w.partner_one, w.partner_two].filter(Boolean).join(" & ") || all.account.weddingRowFallback}</li>
                  ))}
                </ul>
              </>
            )}
            <h2 className="ds-h2" style={{ margin: "18px 0 0" }}>{all.account.assistants.whatTitle}</h2>
            <AssistantRights />
            <p className="ds-quiet" style={{ marginTop: 14, overflowWrap: "anywhere" }}>{t.returnsTo(hostOf(request.redirect_uri))}</p>
            {failed && <p className="ds-error" role="alert">{t.failed}</p>}
            <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
              <button type="button" className="ds-btn is-ghost" style={{ flex: 1 }} disabled={leaving} onClick={() => decide(false)}>{t.deny}</button>
              <button type="button" className="ds-btn" style={{ flex: 1 }} disabled={leaving} onClick={() => decide(true)}>
                {leaving ? t.working : t.allow}
              </button>
            </div>
            <p className="ds-quiet" style={{ marginTop: 14 }}>{t.stop}</p>
          </>
        )}
      </div>
      {/* People come from their assistant, not from Union: no other screen let them choose. */}
      <div className="ds-segments" role="group" aria-label={all.lang.switchTo} style={{ width: 220, margin: 0 }}>
        {locales.map((code) => (
          <button key={code} type="button" aria-pressed={locale === code} onClick={() => setLocale(code)}>{all.lang[code]}</button>
        ))}
      </div>
    </main>
  );
}
