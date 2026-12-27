import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { UserJot } from "@/components/UserJot";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { LocaleProvider } from "@/lib/i18n/client";
import { getDictionary } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { Contentsquare } from "@/components/Contentsquare";
import { CSS_VARS, T } from "@/lib/theme";
import { fontVariables } from "@/components/fonts";

const SITE_URL = "https://union-silk.vercel.app";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await resolveLocale()).meta;
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: "Union",
    title: {
      default: t.title,
      template: "%s · Union",
    },
    description: t.description,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: "Union",
      // Translucent bar lets our cream background flow under the status bar.
      statusBarStyle: "black-translucent",
    },
    formatDetection: { telephone: false },
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: {
      type: "website",
      url: SITE_URL,
      siteName: "Union",
      title: t.title,
      description: t.tagline,
    },
    twitter: {
      card: "summary_large_image",
      title: t.title,
      description: t.shortTagline,
    },
  };
}

export const viewport: Viewport = {
  themeColor: T.bgTop,
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  // Draw under the notch / home indicator so safe-area insets work edge-to-edge.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await resolveLocale();
  return (
    <html
      lang={locale}
      className={fontVariables}
      style={CSS_VARS as React.CSSProperties}
    >
      <body>
        <LocaleProvider initialLocale={locale}>
          <Contentsquare />
          {children}
          <UserJot />
          <ServiceWorkerRegister />
          <SpeedInsights />
          <Analytics />
        </LocaleProvider>
      </body>
    </html>
  );
}
