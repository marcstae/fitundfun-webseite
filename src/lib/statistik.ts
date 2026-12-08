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

// Erkennbare Dienste mit Namen (und Favicon, siehe herkunftDomain). Android meldet Apps als
// android-app://com.google.android.gm. Unbekannte Webmail: «E-Mail»; Unbekanntes sonst: die Domain.
const QUELLEN: [RegExp, string][] = [
  [/^mail\.google\.|^com\.google\.android\.gm$/, "Gmail"],
  [/^outlook\.(live|office|office365)\.com$|^com\.microsoft\.office\.outlook$/, "Outlook"],
  [/(^|\.)bluewin\.ch$/, "Bluewin"],
  [/(^|\.)gmx\.(ch|de|net|at)$/, "GMX"],
  [/(^|\.)web\.de$/, "Web.de"],
  [/(^|\.)icloud\.com$/, "iCloud Mail"],
  [/^mail\./, "E-Mail"],
  [/^teams\.(microsoft|live)\.com$|^teams\.[a-z.]*\.microsoft$|^com\.microsoft\.teams$/, "Microsoft Teams"],
  [/whatsapp/, "WhatsApp"],
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/ecosia\.org$/, "Ecosia"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
  [/instagram\.com$/, "Instagram"],
];
/** Ohne Herkunft: Mail-Apps (iPhone), Lesezeichen, eingetippte Adresse. */
export const DIREKT = "Direkt";

// Domain für den Icon-Dienst von DuckDuckGo; ein Pfad (/icons/…) ist ein eigenes Icon. Gmail: DuckDuckGo
// liefert für gmail.com dasselbe «G» wie für Google, darum das Gmail-Logo aus Simple Icons (CC0).
const FAVICON: Record<string, string> = {
  Gmail: "/icons/gmail.svg",
  Outlook: "outlook.com",
  Bluewin: "bluewin.ch",
  GMX: "gmx.ch",
  "Web.de": "web.de",
  "iCloud Mail": "icloud.com",
  "Microsoft Teams": "teams.microsoft.com",
  WhatsApp: "whatsapp.com",
  Google: "google.com",
  Bing: "bing.com",
  DuckDuckGo: "duckduckgo.com",
  Ecosia: "ecosia.org",
  Facebook: "facebook.com",
  Instagram: "instagram.com",
};
/** Bildadresse fürs Favicon einer Herkunft; null für «Direkt» und «E-Mail» (eigenes Symbol). */
export function herkunftIcon(name: string): string | null {
  if (name === DIREKT || name === "E-Mail") return null;
  // Nur eigene Einträge: «constructor» als Herkunft (Referrer frei wählbar) träfe sonst Object.prototype.
  const ziel = Object.hasOwn(FAVICON, name) ? FAVICON[name] : /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(name) ? name : null;
  if (!ziel) return null;
  return ziel.startsWith("/") ? ziel : `https://icons.duckduckgo.com/ip3/${ziel}.ico`;
}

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

/** Gleitende Zeiträume bis heute; dazu kommen die Saisons (siehe zeitraum). */
export const ZEITRAEUME = [
  { key: "7", label: "7 Tage", tage: 7 },
  { key: "30", label: "30 Tage", tage: 30 },
  { key: "12m", label: "12 Monate", tage: 365 },
] as const;

/** Startjahr der Saison, in der ein Tag liegt. Eine Saison läuft vom 1. Oktober bis 30. September. */
export function saisonJahr(tag: string): number {
  const [jahr, monat] = tag.split("-").map(Number);
  return monat >= 10 ? jahr : jahr - 1;
}
export const saisonName = (jahr: number) => `${jahr}/${String(jahr + 1).slice(2)}`;

const TAG_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
/** Tage von a bis b (b − a), beide YYYY-MM-DD. */
export const tageZwischen = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export type Zeitraum = { key: string; von: string; bis: string };

/**
 * Gewählter Zeitraum aus ?zeitraum=: 7, 30, 12m oder saison-2025 (saison = die laufende).
 * Saisons enden am 30. September, die laufende heute. Mit ?von=&bis= (Klick auf eine Säule) eine
 * freie Auswahl bis heute, höchstens zehn Jahre. Unbekanntes: 30 Tage.
 */
export function zeitraum(param: string | undefined, heute = zuerichTag(), von?: string, bis?: string): Zeitraum {
  if (von && bis && TAG_FORMAT.test(von) && TAG_FORMAT.test(bis) && von <= bis && bis <= heute && tageZwischen(von, bis) <= 3660) {
    return { key: "auswahl", von, bis };
  }
  const jahr = param === "saison" ? saisonJahr(heute) : Number(/^saison-(\d{4})$/.exec(param ?? "")?.[1]);
  if (jahr >= 2000 && jahr <= saisonJahr(heute)) {
    const ende = `${jahr + 1}-09-30`;
    return { key: `saison-${jahr}`, von: `${jahr}-10-01`, bis: ende < heute ? ende : heute };
  }
  const z = ZEITRAEUME.find((x) => x.key === param) ?? ZEITRAEUME[1];
  return { key: z.key, von: tagPlus(heute, -(z.tage - 1)), bis: heute };
}

/** Saisons mit Daten, neueste zuerst: ab der Saison des ältesten Eintrags bis zur laufenden. */
export function saisons(aeltesterTag: string, heute = zuerichTag()): number[] {
  const bis = saisonJahr(heute);
  const von = aeltesterTag ? Math.min(saisonJahr(aeltesterTag), bis) : bis;
  return Array.from({ length: bis - von + 1 }, (_, i) => bis - i);
}

/**
 * Aufbewahrung in ganzen Saisons: die laufende und so viele abgeschlossene davor ("1", "2", "5");
 * leer = 2, damit immer zwei vollständige Saisons zu sehen sind. Gleiche Regel in pb_hooks/statistik.js.
 * Gibt die älteste Saison zurück, die bleibt, oder null bei «unbegrenzt».
 */
export function aeltesteSaison(wert: string | undefined, heute = zuerichTag()): number | null {
  if (wert === "unbegrenzt") return null;
  return saisonJahr(heute) - (Number(wert) || 2);
}

/**
 * Womit der Zeitraum verglichen wird: eine Saison mit der Vorsaison bis zum gleichen Tag (abgeschlossen:
 * ganz), sonst mit dem gleich langen Zeitraum direkt davor.
 */
export function vergleichsZeitraum(z: Zeitraum): Zeitraum & { label: string } {
  const saison = /^saison-(\d{4})$/.exec(z.key);
  if (saison) {
    const vor = Number(saison[1]) - 1;
    const von = `${vor}-10-01`;
    return { key: `saison-${vor}`, von, bis: tagPlus(von, tageZwischen(z.von, z.bis)), label: `Vorsaison ${saisonName(vor)}` };
  }
  const laenge = tageZwischen(z.von, z.bis) + 1;
  return { key: "vorher", von: tagPlus(z.von, -laenge), bis: tagPlus(z.von, -1), label: laenge === 1 ? "Vortag" : `${laenge} Tage davor` };
}

/** Veränderung in Prozent (gerundet); null, wenn es vorher nichts gab. */
export const veraenderung = (aktuell: number, vorher: number) => (vorher > 0 ? Math.round(((aktuell - vorher) / vorher) * 100) : null);

/** Anteile in ganzen Prozent, die zusammen 100 ergeben (grösste Reste zuerst). */
export function anteile(werte: number[]): number[] {
  const summe = werte.reduce((s, w) => s + w, 0);
  if (!summe) return werte.map(() => 0);
  const roh = werte.map((w) => (w / summe) * 100);
  const ganz = roh.map(Math.floor);
  const rest = 100 - ganz.reduce((s, w) => s + w, 0);
  roh.map((r, i) => [r - ganz[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => ganz[i]++);
  return ganz;
}

export interface SaisonKurve {
  jahr: number;
  /** x: Tage relativ zum Lagerbeginn (oder zum 1. Oktober, wenn kein Lager bekannt), y: kumuliert. */
  punkte: { x: number; y: number; tag: string }[];
  amLager: boolean;
}

/** Kumulierte Werte je Saison, ausgerichtet auf den Lagerbeginn der Saison (Lager liegen nicht jedes Jahr gleich). */
export function saisonKurven(
  alleTage: { tag: string; besucher: number; downloads: number }[],
  lagerbeginne: Record<number, string>,
  feld: "besucher" | "downloads",
  heute = zuerichTag()
): SaisonKurve[] {
  const proTag = new Map(alleTage.map((t) => [t.tag, t[feld]]));
  const jahre = [...new Set(alleTage.map((t) => saisonJahr(t.tag)))].sort((a, b) => b - a);
  return jahre.map((jahr) => {
    const start = `${jahr}-10-01`;
    const ende = `${jahr + 1}-09-30` < heute ? `${jahr + 1}-09-30` : heute;
    const anker = lagerbeginne[jahr] ?? start;
    const punkte: SaisonKurve["punkte"] = [];
    let summe = 0;
    for (let tag = start; tag <= ende; tag = tagPlus(tag, 1)) {
      summe += proTag.get(tag) ?? 0;
      punkte.push({ x: tageZwischen(anker, tag), y: summe, tag });
    }
    return { jahr, punkte, amLager: jahr in lagerbeginne };
  });
}

const ZUERICH_STUNDE = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" });
/**
 * Wochentag (0 = Montag) × Stunde in Schweizer Zeit aus Tag (Schweizer Datum) und UTC-Stunde.
 * ponytail: Abstand zu UTC je Tag mittags bestimmt; in der Nacht der Zeitumstellung um eine Stunde daneben.
 */
export function heatmap(stunden: { tag: string; stunde: number; besucher: number }[]): number[][] {
  const raster = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const s of stunden) {
    const mittag = new Date(`${s.tag}T12:00:00Z`);
    const abstand = Number(ZUERICH_STUNDE.format(mittag)) - 12;
    const wochentag = (mittag.getUTCDay() + 6) % 7;
    raster[wochentag][(s.stunde + abstand + 24) % 24] += s.besucher;
  }
  return raster;
}

export interface Auswertung {
  /** Ältester gespeicherter Tag (für die Saison-Knöpfe), leer ohne Daten. */
  aeltester: string;
  summen: { besucher: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number };
  tage: { tag: string; besucher: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number }[];
  alleTage: { tag: string; besucher: number; downloads: number }[];
  dokumentTage: { dokument: string; tag: string; downloads: number }[];
  dokumentSeit: { dokument: string; downloads: number }[];
  stunden: { tag: string; stunde: number; besucher: number }[];
  dokumente: { sammlung: string; dokument: string; name: string; jahr: number; downloads: number; zuletzt: string }[];
  seiten: { name: string; anzahl: number }[];
  herkunft: { name: string; anzahl: number }[];
  geraete: { name: string; anzahl: number }[];
  systeme: { name: string; anzahl: number }[];
  laender: { name: string; anzahl: number }[];
  regionen: { name: string; anzahl: number }[];
}

const KENNZAHLEN = ["besucher", "seitenaufrufe", "downloads", "freischaltungen", "handy"] as const;
export type Kennzahl = (typeof KENNZAHLEN)[number];
export type Balken = { von: string; bis: string } & Record<Kennzahl, number>;

/** Lückenlos pro Tag; über 60 Tage pro Woche (ab Montag) gebündelt, damit die Säulen lesbar bleiben. */
export function verlauf(tage: ({ tag: string } & Partial<Record<Kennzahl, number>>)[], von: string, bis: string): Balken[] {
  const proTag = new Map(tage.map((t) => [t.tag, t]));
  const alle: Balken[] = [];
  for (let tag = von; tag <= bis; tag = tagPlus(tag, 1)) {
    const t = proTag.get(tag);
    alle.push({ von: tag, bis: tag, ...(Object.fromEntries(KENNZAHLEN.map((k) => [k, t?.[k] ?? 0])) as Record<Kennzahl, number>) });
  }
  if (alle.length <= 60) return alle;
  const wochen: Balken[] = [];
  for (const t of alle) {
    const montag = new Date(`${t.von}T00:00:00Z`).getUTCDay() === 1;
    const letzte = wochen.at(-1);
    if (!letzte || montag) wochen.push({ ...t });
    else {
      letzte.bis = t.bis;
      for (const k of KENNZAHLEN) letzte[k] += t[k];
    }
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
const LAENDER = new Intl.DisplayNames(["de-CH"], { type: "region" });
/** Kantone ausgeschrieben, andere Regionen als Land mit Code: «Deutschland (BY)». */
export function regionName(code: string): string {
  if (code.startsWith("CH-") && Object.hasOwn(KANTONE, code.slice(3))) return KANTONE[code.slice(3)];
  const [land, teil] = code.split("-");
  return teil ? `${LAENDER.of(land) ?? land} (${teil})` : code;
}

export function seitenName(pfad: string): string {
  const jahr = /^\/lager\/(\d{4})$/.exec(pfad)?.[1];
  return Object.hasOwn(SEITEN, pfad) ? SEITEN[pfad] : jahr ? `Lager ${jahr}` : pfad;
}
