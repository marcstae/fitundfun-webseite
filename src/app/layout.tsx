import type { Metadata, Viewport } from "next";
import { Archivo, Fredoka } from "next/font/google";
import Script from "next/script";
import { Toaster } from "sonner";
import "./globals.css";
import { SiteChrome } from "@/components/site-chrome";
import { StatistikBeacon } from "@/components/statistik-beacon";
import { getAktuellesLager, getEinstellungen } from "@/lib/data";
import { siteUrl } from "@/lib/site";
import { akzentfarbe, DUNKLER_GRUND, formatDateRange } from "@/lib/utils";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-archivo",
  display: "swap",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-camp",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "fit&fun Lager Brigels",
    template: "%s · fit&fun Lager Brigels",
  },
  description:
    "Informationen und Dokumente zum fit&fun Familienlager in Brigels, Graubünden.",
  openGraph: {
    title: "fit&fun Lager Brigels",
    description:
      "Informationen und Dokumente zum fit&fun Familienlager in Brigels.",
    locale: "de_CH",
    type: "website",
  },
  robots: { index: true, follow: true },
};

// Seite reicht bis hinter Statusleiste und Notch (Startbild randlos auf dem Handy). Alles, was
// oben oder seitlich klebt, hält mit env(safe-area-inset-*) Abstand; seitlich macht das der body.
export const viewport: Viewport = { viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Ohne PB nur den Menüeintrag des aktuellen Lagers weglassen, nicht jede Seite brechen.
  const [aktuellesLager, einstellungen] = await Promise.all([
    getAktuellesLager().catch(() => null),
    getEinstellungen().catch(() => null),
  ]);
  // Akzentfarben aus dem Cockpit überschreiben die Variablen aus globals.css (nur geprüfte Werte).
  const akzent = akzentfarbe(einstellungen?.akzentfarbe);
  const akzentDunkel = akzentfarbe(einstellungen?.akzentfarbe_dunkel, DUNKLER_GRUND);
  const farben = {
    ...(akzent ? { "--color-accent": akzent } : {}),
    ...(akzentDunkel ? { "--color-accent-light": akzentDunkel } : {}),
  } as React.CSSProperties;
  return (
    <html
      lang="de-CH"
      className={`${archivo.variable} ${fredoka.variable}`}
      style={akzent || akzentDunkel ? farben : undefined}
    >
      <body className="min-h-dvh flex flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <SiteChrome
          aktuellesJahr={aktuellesLager?.jahr ?? null}
          lagerZeitraum={
            aktuellesLager?.datum_von && aktuellesLager.datum_bis
              ? formatDateRange(aktuellesLager.datum_von, aktuellesLager.datum_bis)
              : null
          }
        >
          {children}
        </SiteChrome>
        {/* Im Root-Layout, nicht in Providers: Meldungen überstehen den Wechsel Cockpit ↔ Login. */}
        <Toaster
          containerAriaLabel="Benachrichtigungen"
          position="bottom-center"
          mobileOffset={{ bottom: 80 }}
          toastOptions={{
            style: { borderRadius: "12px", fontFamily: "var(--font-archivo)" },
          }}
          richColors
        />
        {/* Eigene Statistik (Cockpit «Statistik», ohne Cookies); zählt nur, wo REVALIDATE_SECRET gesetzt ist. */}
        <StatistikBeacon />
        {/* Besucherstatistik (Umami, ohne Cookies) nur auf der echten Domain, nicht lokal oder im CI.
            Cockpit und Admin-Login zählen nicht, Query-Strings werden weggelassen. */}
        {new URL(siteUrl()).hostname === "fitundfun.marcstaeuble.ch" && (
          <>
            <Script id="umami-config">
              {`window.umamiConfig={beforeSend:(t,p)=>/^\\/(admin|login)(\\/|$)/.test(new URL(p&&p.url,location.href).pathname)?null:p}`}
            </Script>
            <Script
              src="https://umami.marcstaeuble.ch/script.js"
              data-website-id="0ccce61b-7ba7-452e-9362-fba13a70a209"
              data-exclude-search="true"
            />
          </>
        )}
      </body>
    </html>
  );
}
