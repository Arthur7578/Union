"use client";

import React, { useEffect, useState } from "react";
import { useMe } from "@/lib/useMyName";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { T, alpha } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useWedding } from "@/lib/wedding";
import { useLocale } from "@/lib/i18n/client";
import { fetchCollaborators } from "@/lib/data";
import { initial, formatWeddingDays } from "@/lib/format";
import { PageHeader, Card, SectionLabel, Avatar, Button } from "@/components/ui";
import { SampleBadge } from "@/components/SampleBadge";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ChevronRight, Spark } from "@/components/icons";

const rowStyle: React.CSSProperties = {
  textDecoration: "none",
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "14px 15px",
  width: "100%",
  border: "none",
  background: "transparent",
  cursor: "pointer",
  textAlign: "left",
  font: "inherit",
};

export default function AccountPage() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const { profile } = useProfile();
  const { wedding, weddings } = useWedding();
  const { locale, t } = useLocale();
  const { name: myName, askName } = useMe();
  const [teamCount, setTeamCount] = useState(1);

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    fetchCollaborators(wedding.id)
      .then((c) => ok && setTeamCount(1 + c.length))
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, [wedding]);

  if (!wedding) return null;

  const known = profile?.full_name || myName;
  const email = session?.user?.email ?? "";
  const coupleLine =
    [wedding.partner_one, wedding.partner_two].filter(Boolean).join(" & ") ||
    t.account.weddingRowFallback;
  const weddingSub =
    wedding.first_day || wedding.venue_name
      ? [wedding.venue_name, formatWeddingDays(wedding, locale)]
          .filter(Boolean)
          .join(" · ")
      : t.account.weddingRowFallback;

  const doSignOut = async () => {
    await signOut();
    router.replace("/sign-in");
  };

  return (
    <main className="u-main">
      <PageHeader kicker={t.account.kicker} title={t.account.title} />

      <Link href="/account/profile" style={{ textDecoration: "none" }}>
        <Card
          onClick={() => {}}
          style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 14, padding: "18px 16px" }}
        >
          <Avatar letter={initial(known || email || t.account.title)} size={58} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="u-serif" style={{ fontWeight: 600, fontSize: 22, color: T.ink }}>
              {known || (askName ? t.account.addYourName : t.account.title)}
            </div>
            {email && (
              <div style={{ fontSize: 13, color: T.faint, marginTop: 1 }}>{email}</div>
            )}
          </div>
          <ChevronRight size={18} stroke={T.taupe} />
        </Card>
      </Link>

      <SectionLabel>{t.account.weddingSection}</SectionLabel>
      <div style={{ borderRadius: 18, background: T.surface, border: `1px solid ${T.line}`, overflow: "hidden" }}>
        {weddings.length > 1 && (
          <Link href="/choose-wedding" style={{ ...rowStyle, borderBottom: `1px solid ${T.line}` }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>
                {t.account.switchWedding}
              </div>
              <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>
                {t.account.switchWeddingSub(weddings.length)}
              </div>
            </div>
            <ChevronRight size={16} stroke={T.taupe} />
          </Link>
        )}
        <Link href="/account/wedding" style={{ ...rowStyle, borderBottom: `1px solid ${T.line}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{coupleLine}</div>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{weddingSub}</div>
          </div>
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
        <Link href="/plan/team" style={rowStyle}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>
              {t.account.teamRowTitle}
            </span>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>
              {t.account.teamRowSub(teamCount)}
            </div>
          </div>
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
      </div>

      {/* Two different AIs, told apart by their names: Union's (what it does
          on its own; the Union tab hands it work) and the one the organiser
          already uses, connected to Union. */}
      <SectionLabel>{t.account.aiSection}</SectionLabel>
      <div style={{ borderRadius: 18, background: T.surface, border: `1px solid ${T.line}`, overflow: "hidden" }}>
        <Link href="/account/union" style={{ ...rowStyle, borderBottom: `1px solid ${T.line}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{t.account.unionTitle}</div>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{t.account.unionRowSub}</div>
          </div>
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
        <Link href="/account/assistants" style={rowStyle}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{t.account.assistants.title}</div>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{t.account.assistantsRowSub}</div>
          </div>
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
      </div>

      {/* Union Plus — no billing backend yet, clearly marked as a preview */}
      <div
        style={{
          marginTop: 14,
          borderRadius: 22,
          background: T.heroGradient,
          padding: "18px 18px 16px",
          boxShadow: `inset 0 1px 0 ${alpha(T.white, 0.7)}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Spark size={15} color={T.accent} />
            <span
              style={{
                fontWeight: 600,
                fontSize: 11,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: T.accentInk,
              }}
            >
              {t.account.plusKicker}
            </span>
          </div>
          <SampleBadge />
        </div>
        <div className="u-serif" style={{ fontWeight: 600, fontSize: 23, color: T.ink, marginTop: 9, lineHeight: 1.15 }}>
          {t.account.plusTitle}
        </div>
        <div style={{ fontSize: 13, color: T.ink2, marginTop: 6, lineHeight: 1.5 }}>
          {t.account.plusBody}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
          <div style={{ fontSize: 12.5, color: T.muted2 }}>{t.account.plusRenews}</div>
          <Button disabled style={{ height: 38, padding: "0 16px", fontSize: 13 }}>
            {t.account.managePlan}
          </Button>
        </div>
      </div>

      <SectionLabel>{t.account.accountSection}</SectionLabel>
      <div style={{ borderRadius: 18, background: T.surface, border: `1px solid ${T.line}`, overflow: "hidden" }}>
        <div style={{ ...rowStyle, borderBottom: `1px solid ${T.line}`, cursor: "default" }}>
          <span style={{ fontWeight: 600, fontSize: 14.5, color: T.ink, flex: 1 }}>
            {t.account.billing}
          </span>
          <SampleBadge />
        </div>
        <Link href="/account/union/notifications" style={{ ...rowStyle, borderBottom: `1px solid ${T.line}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{t.account.notificationsRow}</div>
            <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{t.account.notificationsSub}</div>
          </div>
          <SampleBadge />
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
        {/* The app's language, here on a phone as on desktop: the rail has
            no room for it. */}
        <div style={{ ...rowStyle, borderBottom: `1px solid ${T.line}`, cursor: "default" }}>
          <span style={{ fontWeight: 600, fontSize: 14.5, color: T.ink, flex: 1 }}>
            {t.lang.switchTo}
          </span>
          <LanguageSwitcher />
        </div>
        <Link href="/account/privacy" style={rowStyle}>
          <span style={{ fontWeight: 600, fontSize: 14.5, color: T.ink, flex: 1 }}>
            {t.account.privacyRow}
          </span>
          <ChevronRight size={16} stroke={T.taupe} />
        </Link>
      </div>

      {/* Help & feedback — deliberately a card rather than a row in the list
          above: the floating widget is gone, so this is the way in. */}
      <Link href="/account/feedback" style={{ textDecoration: "none" }}>
        <Card
          onClick={() => {}}
          style={{
            marginTop: 14,
            display: "flex",
            alignItems: "center",
            gap: 13,
            padding: "16px 16px",
            border: `1px solid ${T.accentBorder}`,
          }}
        >
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              background: T.accentSoft,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Spark size={18} color={T.accent} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: T.ink }}>
              {t.feedback.hubTitle}
            </div>
            <div style={{ fontSize: 12.5, color: T.faint, marginTop: 1 }}>
              {t.feedback.hubBody}
            </div>
          </div>
          <ChevronRight size={16} stroke={T.taupe} />
        </Card>
      </Link>

      <Button
        variant="secondary"
        style={{ width: "100%", marginTop: 14, color: T.accentInk }}
        onClick={doSignOut}
      >
        {t.common.signOut}
      </Button>
      <div style={{ textAlign: "center", fontSize: 11.5, color: T.label, padding: "14px 0 4px" }}>
        {t.account.version}
      </div>
    </main>
  );
}
