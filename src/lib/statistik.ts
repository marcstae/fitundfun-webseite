import { createHash, randomBytes } from "node:crypto";
import { clientIp } from "./family-access.ts";
import { PB_INTERNAL_URL, pbRequest } from "./pb.ts";

/**
 * Eigene Besucherstatistik ohne Cookies (Cockpit «Statistik», PocketBase-Hooks in statistik.pb.js).
 * Seitenaufrufe kommen per Beacon (components/statistik-beacon), Downloads und Freischaltungen
 * zählt der Server selbst: Wer einen PDF-Link aus einer Mail öffnet, lädt nie eine Seite.
 * Gespeichert wird keine IP-Adresse, nur ein Hash mit Tagessalz (siehe besucherHash).
 */
export type Ereignis =
  | { typ: "seite"; pfad: string; referrer: string }
  | { typ: "download"; sammlung: string; dokument: string }
  | { typ: "freischaltung" };

// Link-Vorschauen (WhatsApp, iMessage, Teams …), Crawler, Mail-Scanner und Skripte.
// ponytail: eigene Liste statt des Pakets isbot; erkennt die üblichen, nicht jeden getarnten Scanner.
const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|skype|linkedin|embedly|headless|lighthouse|pagespeed|ms-office|office existence|python|curl|wget|go-http|java\/|node-fetch|undici|axios|okhttp|libwww|httpclient|scanner|monitor|uptime|proofpoint|mimecast|barracuda/i;

export const istBot = (ua: string) => !ua || BOT.test(ua);

// ponytail: iPads im Desktop-Modus melden sich als Mac und zählen als Computer.
export function geraet(ua: string): "handy" | "tablet" | "computer" {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return "handy";
  return "computer";
}

export function system(ua: string): string {
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Macintosh|Mac OS X/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Andere";
}

const QUELLEN: [RegExp, string][] = [
  // Webmail und Mail-Apps (Android meldet die App, z. B. android-app://com.google.android.gm).
  [/^mail\.google\.|^outlook\.(live|office)\.com$|bluewin\.ch$|gmx\.|web\.de$|icloud\.com$|^mail\.|^com\.google\.android\.gm$|^com\.microsoft\.office\.outlook$/, "E-Mail"],
  [/whatsapp/, "WhatsApp"],
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/ecosia\.org$/, "Ecosia"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
  [/instagram\.com$/, "Instagram"],
];
export const DIREKT = "Direkt / E-Mail";

/** Woher jemand kam; "" für Wechsel innerhalb der Website. Ohne Referrer: Link aus Mail, App oder Lesezeichen. */
export function herkunft(referrer: string | null | undefined, eigenerHost: string): string {
  if (!referrer) return DIREKT;
  let host: string;
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return DIREKT;
  }
  if (!host) return DIREKT;
  // Der Host-Header kann einen Port tragen (localhost:3100), hostname nie.
  if (host === eigenerHost.replace(/^www\./, "").replace(/:\d+$/, "")) return "";
  return QUELLEN.find(([muster]) => muster.test(host))?.[1] ?? host.slice(0, 100);
}

const TAG = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" });
/** Kalendertag in der Schweiz als YYYY-MM-DD. */
export const zuerichTag = (datum = new Date()) => TAG.format(datum);

export function tagPlus(tag: string, tage: number): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
}

// Tagessalz nur im Speicher: Am nächsten Tag ist der Hash keiner Person mehr zuzuordnen (Plausible-Methode).
// Auf globalThis: Next.js bündelt Route-Handler und Server Actions getrennt, ein Modul-let gäbe es
// zweimal (Freischaltung und Download derselben Person hätten verschiedene Hashes).
// ponytail: Ein Neustart (Deploy) beginnt ein neues Salz; an dem Tag zählt dieselbe Person doppelt.
const speicher = globalThis as { fitundfunSalz?: { tag: string; wert: string } };
export function besucherHash(ip: string, ua: string, tag = zuerichTag()): string {
  if (speicher.fitundfunSalz?.tag !== tag) speicher.fitundfunSalz = { tag, wert: randomBytes(16).toString("hex") };
  return createHash("sha256").update(`${speicher.fitundfunSalz.wert}|${ip}|${ua}`).digest("hex").slice(0, 16);
}

/** Nur die echte Auslieferung zählt: kein HEAD (Next.js beantwortet ihn mit GET), keine Fortsetzung. */
export const zaehltDownload = (methode: string, range: string | null) =>
  methode === "GET" && (!range || /^bytes=0-/.test(range));

const LAND = /^[A-Z]{2}$/;

/**
 * Land und Region aus den Cloudflare-Headern: cf-ipcountry (IP Geolocation) und cf-region-code
 * (Managed Transform «Add visitor location headers»). XX/T1 = unbekannt bzw. Tor.
 * ponytail: Die Website ist nur über den Tunnel erreichbar; ist der Transform aus, könnte ein Client
 * eigene Werte schicken. Das verfälscht höchstens die Statistik.
 */
export function standort(headers: Pick<Headers, "get">): { land: string; region: string } {
  const land = (headers.get("cf-ipcountry") || "").toUpperCase();
  if (!LAND.test(land) || land === "XX" || land === "T1") return { land: "", region: "" };
  const code = (headers.get("cf-region-code") || "").toUpperCase();
  return { land, region: /^[A-Z0-9]{1,3}$/.test(code) ? `${land}-${code}` : "" };
}

/** Ereignis prüfen, anreichern und intern an PocketBase schicken. Fehler nur ins Log. */
export async function erfassen(headers: Pick<Headers, "get">, ereignis: Ereignis): Promise<void> {
  const schluessel = process.env.REVALIDATE_SECRET;
  const ua = headers.get("user-agent") || "";
  if (!schluessel || istBot(ua)) return;
  // Eigene Besuche aus dem Cockpit (angemeldet) zählen nicht.
  if (pbRequest(headers.get("cookie") || "").authStore.isValid) return;

  const tag = zuerichTag();
  const referrer = ereignis.typ === "seite" ? ereignis.referrer : headers.get("referer");
  const daten = {
    tag,
    typ: ereignis.typ,
    pfad: ereignis.typ === "seite" ? ereignis.pfad : "",
    sammlung: ereignis.typ === "download" ? ereignis.sammlung : "",
    dokument: ereignis.typ === "download" ? ereignis.dokument : "",
    herkunft: ereignis.typ === "freischaltung" ? "" : herkunft(referrer, headers.get("x-forwarded-host") || headers.get("host") || ""),
    geraet: geraet(ua),
    system: system(ua),
    ...standort(headers),
    besucher: besucherHash(clientIp(headers as Headers), ua, tag),
  };
  try {
    const antwort = await fetch(`${PB_INTERNAL_URL}/api/statistik`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Statistik-Schluessel": schluessel },
      body: JSON.stringify(daten),
    });
    if (!antwort.ok) console.error("fitundfun: Statistik nicht gespeichert", antwort.status, await antwort.text());
  } catch (e) {
    console.error("fitundfun: Statistik nicht erreichbar", e);
  }
}

// ---- Auswertung fürs Cockpit ----

export const ZEITRAEUME = [
  { key: "7", label: "7 Tage" },
  { key: "30", label: "30 Tage" },
  { key: "saison", label: "Saison" },
  { key: "12m", label: "12 Monate" },
] as const;
export type Zeitraum = (typeof ZEITRAEUME)[number]["key"];

/** Erster Tag des Zeitraums; die Saison beginnt am 1. Oktober (Einladungen ab Ende Oktober). */
export function vonTag(zeitraum: Zeitraum, heute = zuerichTag()): string {
  if (zeitraum === "saison") {
    const [jahr, monat] = heute.split("-").map(Number);
    return `${monat >= 10 ? jahr : jahr - 1}-10-01`;
  }
  return tagPlus(heute, -({ "7": 7, "30": 30, "12m": 365 }[zeitraum] - 1));
}

export interface Auswertung {
  summen: { besucher: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number };
  tage: { tag: string; besucher: number; downloads: number }[];
  dokumente: { sammlung: string; dokument: string; name: string; jahr: number; downloads: number; zuletzt: string }[];
  seiten: { name: string; anzahl: number }[];
  herkunft: { name: string; anzahl: number }[];
  geraete: { name: string; anzahl: number }[];
  systeme: { name: string; anzahl: number }[];
  laender: { name: string; anzahl: number }[];
  regionen: { name: string; anzahl: number }[];
}

export interface Balken {
  von: string;
  bis: string;
  besucher: number;
  downloads: number;
}

/** Lückenlos pro Tag; über 60 Tage pro Woche (ab Montag) gebündelt, damit die Säulen lesbar bleiben. */
export function verlauf(tage: Auswertung["tage"], von: string, bis: string): Balken[] {
  const proTag = new Map(tage.map((t) => [t.tag, t]));
  const alle: Balken[] = [];
  for (let tag = von; tag <= bis; tag = tagPlus(tag, 1)) {
    const t = proTag.get(tag);
    alle.push({ von: tag, bis: tag, besucher: t?.besucher ?? 0, downloads: t?.downloads ?? 0 });
  }
  if (alle.length <= 60) return alle;
  const wochen: Balken[] = [];
  for (const t of alle) {
    const montag = new Date(`${t.von}T00:00:00Z`).getUTCDay() === 1;
    const letzte = wochen.at(-1);
    if (!letzte || montag) wochen.push({ ...t });
    else Object.assign(letzte, { bis: t.bis, besucher: letzte.besucher + t.besucher, downloads: letzte.downloads + t.downloads });
  }
  return wochen;
}

const DATUM = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", timeZone: "UTC" });
/** «8. Dez.» für einen Tag YYYY-MM-DD. */
export const kurzDatum = (tag: string) => DATUM.format(new Date(`${tag}T00:00:00Z`));
export const zeitraumText = (b: Balken) => (b.von === b.bis ? kurzDatum(b.von) : `${kurzDatum(b.von)} – ${kurzDatum(b.bis)}`);

const SEITEN: Record<string, string> = {
  "/": "Startseite",
  "/lager": "Alle Lagerjahre",
  "/lagerhaus": "Lagerhaus",
  "/kontakt": "Kontakt",
  "/dokumente": "Dokumente",
  "/fotos": "Fotos",
};
const KANTONE: Record<string, string> = {
  AG: "Aargau", AI: "Appenzell Innerrhoden", AR: "Appenzell Ausserrhoden", BE: "Bern", BL: "Basel-Landschaft",
  BS: "Basel-Stadt", FR: "Freiburg", GE: "Genf", GL: "Glarus", GR: "Graubünden", JU: "Jura", LU: "Luzern",
  NE: "Neuenburg", NW: "Nidwalden", OW: "Obwalden", SG: "St. Gallen", SH: "Schaffhausen", SO: "Solothurn",
  SZ: "Schwyz", TG: "Thurgau", TI: "Tessin", UR: "Uri", VD: "Waadt", VS: "Wallis", ZG: "Zug", ZH: "Zürich",
};
/** Kantone ausgeschrieben, andere Regionen als Code mit Land (DE-BY). */
export const regionName = (code: string) => (code.startsWith("CH-") && KANTONE[code.slice(3)]) || code;

export function seitenName(pfad: string): string {
  const jahr = /^\/lager\/(\d{4})$/.exec(pfad)?.[1];
  return SEITEN[pfad] ?? (jahr ? `Lager ${jahr}` : pfad);
}
