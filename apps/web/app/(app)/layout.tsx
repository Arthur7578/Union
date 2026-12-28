"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/AppShell";
import { UserJotIdentify } from "@/components/UserJotIdentify";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { stepThen } from "@/lib/returnTo";
import { useWedding } from "@/lib/wedding";
import { supabaseConfigured } from "@/lib/supabaseConfig";
import { ConfigNotice } from "@/components/ConfigNotice";
import { useT } from "@/lib/i18n/client";

function Guard({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const {
    wedding,
    invitedWeddingId,
    needsSelection,
    loading: wLoading,
  } = useWedding();
  const router = useRouter();
  const t = useT();
  const wasSignedIn = useRef(false);

  useEffect(() => {
    if (authLoading) return;
    // The page a link led to is kept through the steps before it. Not after
    // signing out from here: whoever signs in next did not ask for this page.
    const { pathname, search, hash } = window.location;
    const page = pathname + search + hash;
    if (!session) {
      router.replace(wasSignedIn.current ? "/sign-in" : stepThen("/sign-in", page));
      return;
    }
    wasSignedIn.current = true;
    if (!wLoading && invitedWeddingId) {
      router.replace("/invitation");
      return;
    }
    if (!wLoading && !wedding) {
      router.replace(needsSelection ? stepThen("/choose-wedding", page) : "/onboarding");
    }
  }, [
    authLoading,
    session,
    wLoading,
    wedding,
    invitedWeddingId,
    needsSelection,
    router,
  ]);

  if (authLoading || (session && wLoading)) {
    return (
      <div className="u-app">
        <Loading label={t.today.openingUnion} />
      </div>
    );
  }
  if (!session || !wedding || invitedWeddingId) {
    return (
      <div className="u-app">
        <Loading label={t.common.oneMoment} />
      </div>
    );
  }
  return <AppShell>{children}</AppShell>;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured) return <ConfigNotice />;
  return (
    <Providers>
      <UserJotIdentify />
      <Guard>{children}</Guard>
    </Providers>
  );
}
