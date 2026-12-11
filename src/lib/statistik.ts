import { createHash } from "node:crypto";
import { clientIp } from "./family-access.ts";
import { PB_INTERNAL_URL, pbRequest } from "./pb.ts";

/**
 * Eigene Besucherstatistik ohne Cookies (Cockpit «Statistik», PocketBase-Hooks in statistik.pb.js).
 * Seitenaufrufe kommen per Beacon (components/statistik-beacon), Downloads und Freischaltungen
 * zählt der Server selbst: Wer einen PDF-Link aus einer Mail öffnet, lädt nie eine Seite.
 * Je Ereignis: Besucher-Hash mit Salz je Saison (siehe besucherHash), seit E-17 auch IP, Browserkennung,
 * Ort und Netz (anschluss), damit sich im Cockpit nachvollziehen lässt, wer was geöffnet hat.
 */
// «alt»: kam über die alte Adresse (Cloudflare leitet sie mit ?alt=1 weiter, E-18).
export type Ereignis =
  | { typ: "seite"; pfad: string; referrer: string; alt?: boolean }
  | { typ: "download"; sammlung: string; dokument: string; pfad?: string; alt?: boolean }
  | { typ: "freischaltung"; pfad?: string }
  | { typ: "fehlversuch"; pfad?: string };

/** Die alte Adresse der Website; leitet mit ?alt=1 auf fitund.fun weiter. */
export const ALTE_ADRESSE = "fitundfun.marcstaeuble.ch";
/** Ganze URL eines Ereignisses aus Host und Pfad; ohne Host leer. */
export const adresse = (host: string, pfad: string) => (host && pfad ? `https://${host}${pfad}` : "");
/** Einstieg zum Anzeigen: ganze URL; ohne gespeicherten Host (vor E-18) der Pfad oder der Name des Dokuments. */
export const einstiegText = (host = "", pfad = "", sonst = "") => adresse(host, pfad) || pfad || sonst;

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

/**
 * Besucher-Hash aus IP und Browserkennung mit dem Salz der Saison: Dieselbe Person bleibt eine Saison
 * erkennbar. Das Salz liegt in PocketBase und wird nach der Saison gelöscht, die IP-Adressen der Saison mit
 * ihm (statistik.js, salzAufraeumen); danach ist kein Eintrag mehr einer Person zuzuordnen.
 * ponytail: Wechselt die IP (Handy, neuer Anschluss), zählt dieselbe Person doppelt.
 */
export const besucherHash = (salz: string, ip: string, ua: string) =>
  createHash("sha256").update(`${salz}|${ip}|${ua}`).digest("hex").slice(0, 16);

// Auf globalThis: Next.js bündelt Route-Handler und Server Actions getrennt (ein Modul-let gäbe es zweimal).
const speicher = globalThis as { fitundfunSalz?: { saison: number; wert: string } };
/** Salz der Saison von PocketBase (dort beim ersten Bedarf angelegt), bis zum Saisonwechsel gemerkt. */
async function saisonSalz(saison: number, schluessel: string): Promise<string> {
  if (speicher.fitundfunSalz?.saison === saison) return speicher.fitundfunSalz.wert;
  const antwort = await fetch(`${PB_INTERNAL_URL}/api/statistik/salz?saison=${saison}`, { headers: { "X-Statistik-Schluessel": schluessel } });
  if (!antwort.ok) throw new Error(`Salz nicht lesbar (${antwort.status})`);
  const { wert } = (await antwort.json()) as { wert: string };
  speicher.fitundfunSalz = { saison, wert };
  return wert;
}

/** Nur die echte Auslieferung zählt: kein HEAD (Next.js beantwortet ihn mit GET), keine Fortsetzung. */
export const zaehltDownload = (methode: string, range: string | null) =>
  methode === "GET" && (!range || /^bytes=0-/.test(range));

const LAND = /^[A-Z]{2}$/;
const LAENDER = new Intl.DisplayNames(["de-CH"], { type: "region" });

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

/** Cloudflare schickt Ortsnamen als UTF-8, Node liest Header als Latin-1 («ZÃ¼rich»): zurückwandeln. */
function utf8(wert: string): string {
  const neu = Buffer.from(wert, "latin1").toString("utf8");
  return /[^\x00-\xff]/.test(wert) || neu.includes("\uFFFD") ? wert : neu;
}

/**
 * Anschluss der Person (E-17): IP (cf-connecting-ip, siehe clientIp), Ort (cf-ipcity aus «Add visitor location
 * headers») und Netz (x-client-asn, Transform Rule in Cloudflare, siehe docs/betrieb.md). Ohne Header leer.
 */
export function anschluss(headers: Pick<Headers, "get">): { ip: string; ort: string; asn: string } {
  const ip = clientIp(headers as Headers);
  const asn = headers.get("x-client-asn")?.trim() ?? "";
  return {
    ip: /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : "",
    ort: utf8(headers.get("cf-ipcity")?.trim() ?? "").slice(0, 100),
    asn: /^[0-9]{1,10}$/.test(asn) && asn !== "0" ? asn : "",
  };
}

// Netzbetreiber nach AS-Nummer (geprüft per whois, RIPE/RADB, 2026-12-10). Unbekannte: «AS12345».
// ponytail: feste Liste der häufigen Schweizer und deutschen Anbieter und grossen Rechenzentren.
const ANBIETER: Record<string, string> = {
  "3303": "Swisscom", "6730": "Sunrise", "6830": "Sunrise (UPC)", "15796": "Salt", "1836": "green.ch", "13030": "Init7",
  "15600": "Quickline", "8758": "iWay", "12350": "VTX", "559": "SWITCH (Hochschulen)",
  "3320": "Telekom", "3209": "Vodafone", "8881": "1&1 Versatel", "6805": "Telefónica",
  "24940": "Hetzner", "16276": "OVH", "16509": "Amazon", "14618": "Amazon", "15169": "Google", "8075": "Microsoft",
  "14061": "DigitalOcean", "31898": "Oracle", "63949": "Linode", "20473": "Vultr", "29222": "Infomaniak", "51852": "Private Layer",
};
const RECHENZENTRUM = new Set(["24940", "16276", "16509", "14618", "15169", "8075", "14061", "31898", "63949", "20473", "29222", "51852"]);
/** Internetanschlüsse für zu Hause in der Schweiz (für «spricht für eine Lagerfamilie»). */
const HEIMANSCHLUSS = new Set(["3303", "6730", "6830", "15796", "1836", "13030", "15600", "8758", "12350"]);
export const anbieter = (asn: string) => (!asn ? "" : Object.hasOwn(ANBIETER, asn) ? ANBIETER[asn] : `AS${asn}`);

const BROWSER: [RegExp, string][] = [
  // In-App-Browser zuerst (ihre Kennung enthält oft auch Safari oder Chrome); Version der App ist hier ohne Nutzen.
  [/Instagram/, "Instagram-App"],
  [/FBAN|FBAV|FB_IAB/, "Facebook-App"],
  [/ GSA\//, "Google-App"],
  [/Edg(?:A|iOS)?\/(\d+)/, "Microsoft Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:CriOS|Chrome)\/(\d+)/, "Google Chrome"],
  [/Version\/(\d+)[.\d]* (?:Mobile\/\S+ )?Safari/, "Safari"],
];
/** «Microsoft Edge 158» aus der Browserkennung; leer, wenn unbekannt. */
export function browser(ua: string): string {
  for (const [muster, name] of BROWSER) {
    const treffer = muster.exec(ua);
    if (treffer) return treffer[1] ? `${name} ${treffer[1]}` : name;
  }
  return "";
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
  let salz: string;
  try {
    salz = await saisonSalz(saisonJahr(tag), schluessel);
  } catch (e) {
    // Ohne das richtige Salz lieber nicht zählen als mit einem falschen (sonst doppelte Besucher).
    console.error("fitundfun: Statistik ohne Salz, nicht gezählt", e);
    return;
  }
  const eigenerHost = (headers.get("x-forwarded-host") || headers.get("host") || "").toLowerCase();
  const alt = (ereignis.typ === "seite" || ereignis.typ === "download") && ereignis.alt;
  const pfad = ereignis.pfad ?? "";
  const daten = {
    tag,
    typ: ereignis.typ,
    pfad: /^\/[^?#\s]*$/.test(pfad) ? pfad.slice(0, 300) : "",
    host: alt ? ALTE_ADRESSE : /^[a-z0-9.:-]{1,100}$/.test(eigenerHost) ? eigenerHost : "",
    sammlung: ereignis.typ === "download" ? ereignis.sammlung : "",
    dokument: ereignis.typ === "download" ? ereignis.dokument : "",
    herkunft: ereignis.typ === "seite" || ereignis.typ === "download" ? herkunft(referrer, eigenerHost) : "",
    geraet: geraet(ua),
    system: system(ua),
    ...standort(headers),
    ...anschluss(headers),
    ua: ua.slice(0, 400),
    besucher: besucherHash(salz, clientIp(headers as Headers), ua),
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

/** Gleitende Zeiträume bis heute und «Alle»; dazu kommen die Saisons (siehe zeitraum). */
export const ZEITRAEUME = [
  { key: "7", label: "7 Tage", tage: 7 },
  { key: "30", label: "30 Tage", tage: 30 },
  { key: "12m", label: "12 Monate", tage: 365 },
  { key: "alle", label: "Alle", tage: 0 },
] as const;

/** Startjahr der Saison, in der ein Tag liegt. Eine Saison läuft vom 1. Oktober bis 30. September. */
export function saisonJahr(tag: string): number {
  const [jahr, monat] = tag.split("-").map(Number);
  return monat >= 10 ? jahr : jahr - 1;
}
export const saisonName = (jahr: number) => `${jahr}/${String(jahr + 1).slice(2)}`;

/** Tage von a bis b (b − a), beide YYYY-MM-DD. */
export const tageZwischen = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export type Zeitraum = { key: string; von: string; bis: string };

/**
 * Gewählter Zeitraum aus ?zeitraum=: 7, 30, 12m, alle oder saison-2025 (saison = die laufende).
 * Saisons enden am 30. September, die laufende heute. Unbekanntes: 30 Tage. «Alle» fragt ab 2000 ab;
 * die Seite setzt den Beginn danach auf den ältesten Eintrag (erst mit der Antwort bekannt).
 */
export function zeitraum(param: string | undefined, heute = zuerichTag()): Zeitraum {
  if (param === "alle") return { key: "alle", von: "2000-01-01", bis: heute };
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

/**
 * Was sich mit der Vorperiode vergleichen lässt. Vor «eindeutigAb» (Umstellung aufs Saison-Salz) zählte
 * dieselbe Person an jedem Tag neu. Pro Tag ist das gleich (Personen pro Tag), über mehrere Tage nicht:
 * Eine Person an drei Tagen zählte dreifach. Darum Besucher-Summen (Kachel) und Wochen erst vergleichen,
 * wenn auch die Vorperiode nach der Umstellung liegt; dazu der Satz, warum Wochen höher sind oder der
 * Vergleich fehlt.
 */
export function vergleichbarkeit(eindeutigAb: string, gewaehlt: Zeitraum, vergleich: Zeitraum, proWoche: boolean, mitVorher: boolean) {
  const besucher = !!eindeutigAb && vergleich.von >= eindeutigAb;
  const gemischt = proWoche && !!eindeutigAb && gewaehlt.von < eindeutigAb;
  const ohneVergleich = proWoche && !!eindeutigAb && mitVorher && !besucher;
  const hinweis =
    gemischt || ohneVergleich
      ? ` Bis ${kurzDatum(eindeutigAb)} ${eindeutigAb.slice(0, 4)} zählte dieselbe Person an jedem Tag neu${gemischt ? ", die Wochen davor sind darum höher" : ""}${ohneVergleich ? "; darum noch ohne Vergleich" : ""}.`
      : "";
  return { besucher, linie: mitVorher && (!proWoche || besucher), hinweis };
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
  /** Ab diesem Tag sind Besucher über die Saison eindeutig, vorher nur pro Tag (leer: unbekannt). */
  eindeutigAb: string;
  summen: { besucher: number; besuche: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number };
  tage: { tag: string; besucher: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number }[];
  alleTage: { tag: string; besucher: number; downloads: number }[];
  dokumentTage: { dokument: string; tag: string; downloads: number }[];
  dokumentSeit: { dokument: string; downloads: number; personen: number }[];
  stunden: { tag: string; stunde: number; besucher: number }[];
  /** Letzte 48 Stunden je UTC-Stunde («2026-12-08 13»). */
  letzte48: { stunde: string; besucher: number; downloads: number }[];
  /** Je Woche (Montag) eindeutige Besucher und Downloads. */
  wochen: { montag: string; besucher: number; downloads: number }[];
  dokumente: { sammlung: string; dokument: string; name: string; jahr: number; downloads: number; personen: number; zuletzt: string }[];
  seiten: { name: string; anzahl: number }[];
  /** Webmail zusammengefasst als «E-Mail»; dienste: die Webmail-Namen darin, mit Komma getrennt. */
  herkunft: { name: string; anzahl: number; dienste: string }[];
  geraete: { name: string; anzahl: number }[];
  systeme: { name: string; anzahl: number }[];
  laender: { name: string; anzahl: number }[];
  regionen: { name: string; anzahl: number }[];
}
/** Antwort mit «teil=kurz» (Vergleichszeitraum, Wochen-Hinweis): nur die Teile, die vom Zeitraum abhängen. */
export type KurzAuswertung = Pick<Auswertung, "summen" | "tage" | "wochen" | "seiten" | "herkunft">;

/** Eine Person (Besucher-Hash) mit ihren Zahlen; Downloads, Dokumente und Jahre nur geschützte, der Takt auch öffentliche. */
export interface Person {
  besucher: string;
  /** PocketBase-Zeit (UTC) des ersten und letzten Ereignisses. */
  erster: string;
  letzter: string;
  ip: string;
  ort: string;
  region: string;
  land: string;
  asn: string;
  ua: string;
  geraet: string;
  system: string;
  seiten: number;
  freischaltungen: number;
  fehlversuche: number;
  downloads: number;
  dokumente: number;
  /** Lagerjahre der geschützten Downloads, mit Komma getrennt. */
  jahre: string;
  /** Meiste verschiedene Dokumente (auch öffentliche) innerhalb von 60 Sekunden; Doppel-Abrufe zählen einmal. */
  proMinute: number;
  /** Alle Downloads, je Dokument und Tag einmal (wie die Übersicht). */
  alleDownloads: number;
  /** Erste Seite (Pfad) oder erstes Dokument (Name, direkt geöffnet) und woher. */
  einstieg: string;
  einstiegHerkunft: string;
  /** Adresse des ersten Ereignisses: Host (alte oder neue Domain) und Pfad, zusammen die ganze URL. */
  einstiegHost: string;
  einstiegPfad: string;
}

/** Ein Ereignis eines Besuchers für den Verlauf (Detailseite). */
export interface Spur {
  /** Kennung des Eintrags (Anker zum Aufklappen); fehlt bei älteren Abfragen. */
  id?: string;
  /** Über welche Adresse (fitund.fun oder die alte); leer bei Einträgen vor E-18. */
  host?: string;
  /** Gerät (Besucher-Hash); nur in Ansichten mit mehreren Geräten (Haushalt). */
  besucher?: string;
  created: string;
  typ: "seite" | "download" | "freischaltung" | "fehlversuch";
  pfad: string;
  sammlung: string;
  dokument: string;
  name: string;
  jahr: number;
  herkunft: string;
  quelle: string;
}

export interface BesucherDetail {
  person: Person;
  ereignisse: Spur[];
  /** Weitere Geräte desselben Haushalts: gleiche IP im selben Kanton (anderer Browser oder anderes Gerät). */
  gleicheIp: { besucher: string; erster: string; letzter: string; anzahl: number; ua: string; geraet: string; system: string }[];
}

/** Ein Ereignis eines Tages mit seinem Besucher (Zeitstrahl /admin/statistik/besuche). */
export type BesuchSpur = Spur & { besucher: string };
export interface BesuchTag {
  tag: string;
  ereignisse: BesuchSpur[];
  besucher: Pick<Person, "besucher" | "geraet" | "system" | "ort" | "region" | "land" | "asn" | "ua" | "ip">[];
  /** Nächster Tag mit Daten davor und danach (leer: keiner). */
  vorher: string;
  nachher: string;
}

/** Ereignisse je Besucher, die früheste Person zuerst. */
export function besucheGruppieren(ereignisse: BesuchSpur[]) {
  const je = new Map<string, BesuchSpur[]>();
  for (const e of ereignisse) {
    const liste = je.get(e.besucher);
    if (liste) liste.push(e);
    else je.set(e.besucher, [e]);
  }
  return [...je.entries()]
    .map(([besucher, liste]) => ({ besucher, ereignisse: liste, erster: liste[0].created, letzter: liste.at(-1)!.created }))
    .sort((a, b) => a.erster.localeCompare(b.erster));
}

/** Eine Zeile im Verlauf: ein Ereignis, gleiche direkt hintereinander zusammen («2×»), oder eine Pause. */
export type Zeile<T extends Spur = Spur> = { art: Spur["typ"]; ereignisse: T[] } | { art: "pause"; minuten: number };

/**
 * Verlauf in Zeilen, der Reihe nach (zum Anzeigen umdrehen: neueste zuoberst). Eine Zeile je Ereignis, einheitlich;
 * nur dasselbe direkt hintereinander (gleiche Seite, gleiches Dokument, gleiche Passwort-Eingabe) zählt in einer
 * Zeile mit (Neuladen, Safari lädt PDFs doppelt). Ab «pauseAb» Minuten Abstand steht eine Pause dazwischen.
 */
export function ereignisZeilen<T extends Spur>(liste: T[], pauseAb = 10): Zeile<T>[] {
  const aus: Zeile<T>[] = [];
  liste.forEach((e, i) => {
    const minuten = i ? Math.round((pbZeit(e.created).getTime() - pbZeit(liste[i - 1].created).getTime()) / 60000) : 0;
    if (minuten >= pauseAb) aus.push({ art: "pause", minuten });
    const letzte = aus.at(-1);
    const vorher = letzte && "ereignisse" in letzte ? letzte.ereignisse[0] : null;
    if (vorher && vorher.besucher === e.besucher && vorher.typ === e.typ && vorher.pfad === e.pfad && vorher.dokument === e.dokument) (letzte as { ereignisse: T[] }).ereignisse.push(e);
    else aus.push({ art: e.typ, ereignisse: [e] });
  });
  return aus;
}

type Besuchsgruppe = ReturnType<typeof besucheGruppieren>[number];
/**
 * Haushalte eines Tages: Personen (Geräte) mit derselben IP im selben Kanton zusammen, sonst allein. Neueste
 * Aktivität zuerst. ponytail: Mobilfunk teilt IPs (CGNAT); selten landen so Fremde im selben Haushalt.
 */
export function haushalte(gruppen: Besuchsgruppe[], info: Map<string, { ip: string; region: string }>) {
  const je = new Map<string, Besuchsgruppe[]>();
  for (const g of gruppen) {
    const i = info.get(g.besucher);
    const schluessel = i?.ip ? `${i.ip}|${i.region}` : g.besucher;
    const liste = je.get(schluessel);
    if (liste) liste.push(g);
    else je.set(schluessel, [g]);
  }
  return [...je.values()]
    .map((mitglieder) => {
      const ereignisse = mitglieder.flatMap((m) => m.ereignisse).sort((a, b) => a.created.localeCompare(b.created));
      return { schluessel: mitglieder[0].besucher, mitglieder, ereignisse, erster: ereignisse[0].created, letzter: ereignisse.at(-1)!.created };
    })
    .sort((a, b) => b.letzter.localeCompare(a.letzter));
}

/** Seitenaufrufe und Besucher je Woche (Montag), für den Hinweis «mehr als üblich». */
export interface Woche {
  montag: string;
  seitenaufrufe: number;
  besucher: number;
}

/** Ein Hinweis, den die Lagerleitung angeschaut hat (Collection statistik_gesehen). */
export interface Gesehen {
  id: string;
  schluessel: string;
  /** Person: Zahlen hinter den Gründen beim Ansehen (hinweisStand, ältere Einträge die letzte Aktivität); Woche: Seitenaufrufe; Tag: falsche Eingaben. */
  stand: string;
  updated: string;
  wer: string;
}

/** Lagerpasswort je Tag: richtig, falsch, Geräte mit falschen Eingaben und wie viele davon auch richtig eingaben. */
export interface PasswortTag {
  tag: string;
  richtig: number;
  falsch: number;
  geraete: number;
  mitRichtig: number;
  /** Besucher-Hashes mit falscher Eingabe an diesem Tag, mit Komma getrennt. */
  falschVon: string;
}

export type Hinweis =
  | { art: "person"; schluessel: string; zeit: string; stand: string; gruende: string[]; person: Person }
  | { art: "woche"; schluessel: string; zeit: string; stand: string; woche: Woche; ueblich: number }
  | { art: "raten"; schluessel: string; zeit: string; stand: string; tag: PasswortTag };

/** Ab hier gibt es einen Hinweis (Lagerpasswort mehrfach falsch, viele Lagerjahre, Takt eines Skripts). */
// Takt: Wer von Hand durch die Lagerjahre klickt, schafft bis 6 pro Minute (Vorfall 10.12.2026), ein Skript Dutzende.
// Raten über mehrere Geräte: so viele falsche Eingaben an einem Tag, verteilt auf so viele Geräte.
export const GRENZEN = { fehlversuche: 3, jahre: 3, proMinute: 10, tagFalsch: 10, tagGeraete: 3 };

export type GrundArt = "jahre" | "passwort" | "tempo" | "rechenzentrum" | "ausland";
/** Was an einer Person ungewöhnlich ist: kurz (Abzeichen), als Satz (Titel) und warum es auffällt. */
export interface Grund {
  art: GrundArt;
  kurz: string;
  titel: string;
  text: string;
}

/** Was an einer Person ungewöhnlich ist, sachlich und für jemanden verständlich, der die Seite zum ersten Mal sieht. */
export function gruende(p: Pick<Person, "fehlversuche" | "freischaltungen" | "jahre" | "proMinute" | "asn" | "land">): Grund[] {
  const jahre = p.jahre ? jahreText(p.jahre) : "";
  const anzahlJahre = p.jahre ? new Set(p.jahre.split(",")).size : 0;
  const land = p.land ? (LAENDER.of(p.land) ?? p.land) : "";
  const liste: (Grund | false)[] = [
    anzahlJahre >= GRENZEN.jahre && {
      art: "jahre",
      kurz: `Dokumente aus ${anzahlJahre} Lagerjahren`,
      titel: `Geschützte Dokumente aus ${anzahlJahre} verschiedenen Lagerjahren geöffnet`,
      text: `Familien holen meist nur die Dokumente des aktuellen Lagers. Hier waren es geschützte Dokumente aus mehreren Lagerjahren (${jahre}).`,
    },
    p.fehlversuche >= GRENZEN.fehlversuche && {
      art: "passwort",
      kurz: `${p.fehlversuche} falsche Lagerpasswörter`,
      // Ohne Reihenfolge: Die Zahlen sagen nicht, ob die richtige Eingabe vor oder nach den falschen kam.
      titel: `Lagerpasswort ${p.fehlversuche}-mal falsch eingegeben, ${p.freischaltungen ? (p.freischaltungen === 1 ? "einmal richtig" : `${p.freischaltungen}-mal richtig`) : "nie richtig"}`,
      text: "Vertippen kommt vor. Viele Versuche ohne Erfolg können heissen, dass jemand das Passwort errät. Nach 10 Versuchen in einer Stunde sperrt die Website.",
    },
    p.proMinute >= GRENZEN.proMinute && {
      art: "tempo",
      kurz: `${p.proMinute} Dokumente in einer Minute`,
      titel: `${p.proMinute} verschiedene Dokumente innerhalb einer Minute heruntergeladen`,
      text: "Von Hand schafft man etwa 5 pro Minute. So schnell lädt eher ein Programm.",
    },
    RECHENZENTRUM.has(p.asn) && {
      art: "rechenzentrum",
      kurz: `Rechenzentrum (${anbieter(p.asn)})`,
      titel: `Über ein Rechenzentrum (${anbieter(p.asn)}) statt über einen Internetanschluss`,
      text: "Familien surfen über Anbieter wie Swisscom, Sunrise oder Salt. Ein Rechenzentrum deutet auf ein Programm oder einen VPN-Dienst hin.",
    },
    !!p.land && p.land !== "CH" && {
      art: "ausland",
      kurz: `aus ${land}`,
      titel: `Aufruf aus ${land}`,
      text: "Die Website ist nur aus der Schweiz und den Nachbarländern erreichbar. Eine Familie in den Ferien ist gut möglich.",
    },
  ];
  return liste.filter((g): g is Grund => !!g);
}

/** Kurzform der Gründe (Abzeichen); leer = nichts Ungewöhnliches. */
export const hinweise = (p: Parameters<typeof gruende>[0]) => gruende(p).map((g) => g.kurz);

const MAILDIENST = /mail|appsuite/i;
/** Was dafür spricht, dass eine Lagerfamilie dahintersteckt (zur Einordnung neben den Gründen). */
export function dafuer(p: Pick<Person, "freischaltungen" | "fehlversuche" | "dokumente" | "einstieg" | "einstiegHerkunft" | "asn"> & Partial<Pick<Person, "einstiegHost">>): string[] {
  const liste: string[] = [];
  if (p.freischaltungen && p.fehlversuche < GRENZEN.fehlversuche)
    liste.push(p.fehlversuche ? `Kannte das Lagerpasswort (dazu ${p.fehlversuche === 1 ? "eine falsche Eingabe" : `${p.fehlversuche} falsche Eingaben`})` : "Kannte das Lagerpasswort, ohne falsche Eingabe");
  else if (!p.freischaltungen && !p.fehlversuche && p.dokumente) liste.push("War auf diesem Gerät schon freigeschaltet, hat das Lagerpasswort also früher eingegeben");
  const lagerseite = /^\/lager\/\d{4}$/.test(p.einstieg);
  if (p.einstiegHerkunft && p.einstiegHerkunft !== DIREKT && (MAILDIENST.test(p.einstiegHerkunft) || MAIL_NAMEN.has(p.einstiegHerkunft)))
    liste.push(`Kam über einen Link in einer E-Mail (${p.einstiegHerkunft})`);
  else if (p.einstiegHerkunft === DIREKT && lagerseite)
    liste.push(
      p.einstiegHost === ALTE_ADRESSE
        ? `Kam über einen alten Link auf «${seitenName(p.einstieg)}» (${adresse(ALTE_ADRESSE, p.einstieg)}), etwa aus einer früheren Lager-Mail`
        : `Kam direkt auf «${seitenName(p.einstieg)}» (${p.einstiegHost ? adresse(p.einstiegHost, p.einstieg) : p.einstieg}), etwa über den Link aus der Lager-Mail`
    );
  else if (p.einstiegHerkunft === DIREKT && p.einstieg && !p.einstieg.startsWith("/")) liste.push("Öffnete direkt ein Dokument, etwa über einen Link aus einer Mail");
  if (HEIMANSCHLUSS.has(p.asn)) liste.push(`Internetanschluss bei ${anbieter(p.asn)}, wie bei Familien üblich`);
  return liste;
}
const MAIL_NAMEN = new Set(["Gmail", "Outlook", "Bluewin", "GMX", "Web.de", "iCloud Mail", "E-Mail"]);

export type Stufe = "familie" | "anschauen" | "offen";
export const STUFE_TEXT: Record<Stufe, string> = {
  familie: "Wahrscheinlich eine Lagerfamilie",
  anschauen: "Genauer anschauen",
  offen: "Nicht eindeutig",
};
/**
 * Einschätzung einer Person: «genauer anschauen» bei Zeichen eines Programms oder des Ratens (falsches Passwort,
 * Tempo, Rechenzentrum), «wahrscheinlich eine Lagerfamilie» ab zwei Zeichen dafür, sonst «nicht eindeutig».
 * ponytail: einfache Regel, keine Gewichtung; die Gründe stehen immer daneben.
 */
export function einschaetzung(p: Parameters<typeof gruende>[0] & Parameters<typeof dafuer>[0]): Stufe {
  if (gruende(p).some((g) => g.art === "passwort" || g.art === "tempo" || g.art === "rechenzentrum")) return "anschauen";
  return dafuer(p).length >= 2 ? "familie" : "offen";
}

/** «Windows-Computer», «iPhone», «Android-Handy» aus Gerät und System. */
export function geraetName(p: Pick<Person, "geraet" | "system">): string {
  if (p.system === "iOS") return p.geraet === "tablet" ? "iPad" : "iPhone";
  if (p.system === "Android") return p.geraet === "tablet" ? "Android-Tablet" : "Android-Handy";
  const namen: Record<string, string> = { macOS: "Mac", Windows: "Windows-Computer", ChromeOS: "Chromebook", Linux: "Linux-Computer" };
  if (Object.hasOwn(namen, p.system)) return namen[p.system];
  return Object.hasOwn(GERAET_NAME, p.geraet) ? GERAET_NAME[p.geraet] : "Gerät";
}

/** «aus Frauenfeld TG», «aus dem Kanton Thurgau», «aus Nürnberg (Deutschland)», «aus der Schweiz»; leer ohne Angaben. */
export function herkunftOrt(p: Pick<Person, "ort" | "region" | "land">): string {
  const kanton = p.region.startsWith("CH-") && Object.hasOwn(KANTONE, p.region.slice(3)) ? p.region.slice(3) : "";
  const land = p.land === "CH" ? "der Schweiz" : p.land ? (LAENDER.of(p.land) ?? p.land) : "";
  if (p.ort) return kanton ? `aus ${p.ort} ${kanton}` : p.land && p.land !== "CH" ? `aus ${p.ort} (${land})` : `aus ${p.ort}`;
  if (kanton) return `aus dem Kanton ${KANTONE[kanton]}`;
  return land ? `aus ${land}` : "";
}

/** Name für eine Person, die wir nur über ihr Gerät kennen: «Windows-Computer aus Frauenfeld TG». */
export const personTitel = (p: Pick<Person, "geraet" | "system" | "ort" | "region" | "land">) => [geraetName(p), herkunftOrt(p)].filter(Boolean).join(" ");

/** Titel und Erklärung eines Wochen-Hinweises. */
export const wochenText = (w: Woche, ueblich: number) => ({
  titel: `Mehr Besuche als üblich in der Woche ab ${kurzDatum(w.montag)}`,
  text: `${w.seitenaufrufe} Seitenaufrufe statt sonst etwa ${ueblich} pro Woche. Das kommt oft vor, wenn eine Mail an die Familien geht.`,
});

/** Wochen-Hinweis ab doppelt so vielen Seitenaufrufen wie üblich (Median der 4 Wochen davor) und mindestens 100 mehr. */
export const WOCHE = { faktor: 2, mehr: 100, vorwochen: 4 };

const median = (werte: number[]) => {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Alle Wochen vom ersten Eintrag bis heute, Lücken mit 0. */
export function wochenReihe(wochen: Woche[], heute = zuerichTag()): Woche[] {
  if (!wochen.length) return [];
  const proMontag = new Map(wochen.map((w) => [w.montag, w]));
  const alle: Woche[] = [];
  for (let m = wochen[0].montag; m <= montag(heute); m = tagPlus(m, 7)) alle.push(proMontag.get(m) ?? { montag: m, seitenaufrufe: 0, besucher: 0 });
  return alle;
}

/**
 * Wochen mit deutlich mehr Seitenaufrufen als in den Wochen davor (Lücken = 0, mindestens 2 Wochen Vorlauf). Die
 * erste Woche der Aufzeichnung ist meist angebrochen und zählt nie als Massstab.
 */
export function wochenHinweise(wochen: Woche[], heute = zuerichTag()): Extract<Hinweis, { art: "woche" }>[] {
  const alle = wochenReihe(wochen, heute);
  return alle.flatMap((w, i) => {
    const davor = alle.slice(Math.max(1, i - WOCHE.vorwochen), i).map((x) => x.seitenaufrufe);
    if (davor.length < 2) return [];
    const ueblich = median(davor);
    if (w.seitenaufrufe < WOCHE.faktor * ueblich || w.seitenaufrufe - ueblich < WOCHE.mehr) return [];
    return [{ art: "woche" as const, schluessel: `woche-${w.montag}`, zeit: `${w.montag} 00:00:00.000Z`, stand: String(w.seitenaufrufe), woche: w, ueblich }];
  });
}

/** Tage, an denen viele falsche Lagerpasswörter von mehreren Geräten kamen (Raten mit wechselndem Gerät). */
export function ratenHinweise(tage: PasswortTag[]): Extract<Hinweis, { art: "raten" }>[] {
  return tage
    .filter((t) => t.falsch >= GRENZEN.tagFalsch && t.geraete >= GRENZEN.tagGeraete)
    .map((t) => ({ art: "raten" as const, schluessel: `raten-${t.tag}`, zeit: `${t.tag} 23:59:59.999Z`, stand: String(t.falsch), tag: t }));
}

/** Titel und Erklärung eines Hinweises «Raten an einem Tag». */
export const ratenText = (t: PasswortTag) => ({
  titel: `Lagerpasswort am ${kurzDatum(t.tag)} ${t.falsch}-mal falsch eingegeben, von ${t.geraete} Geräten`,
  text: "An normalen Tagen gibt es höchstens ein paar falsche Eingaben. Viele, verteilt auf mehrere Geräte, können heissen, dass jemand rät und dabei Gerät oder Browser wechselt.",
});

/** Zahlen hinter den Gründen einer Person, kurz gespeichert («j11p0t6r0a0»): Ist eine grösser als beim Ansehen, ist der Hinweis wieder neu. */
const STAND_ART: Record<string, GrundArt> = { j: "jahre", p: "passwort", t: "tempo", r: "rechenzentrum", a: "ausland" };
function standWerte(p: Parameters<typeof gruende>[0]): Record<GrundArt, number> {
  return {
    jahre: p.jahre ? new Set(p.jahre.split(",")).size : 0,
    passwort: p.fehlversuche,
    tempo: p.proMinute,
    rechenzentrum: RECHENZENTRUM.has(p.asn) ? 1 : 0,
    ausland: p.land && p.land !== "CH" ? 1 : 0,
  };
}
export const hinweisStand = (p: Parameters<typeof gruende>[0]) =>
  Object.entries(standWerte(p)).map(([art, wert]) => `${art[0]}${wert}`).join("");

/**
 * Alle Hinweise, neueste zuerst, getrennt in offen und gesehen. Eine Person gibt einen Hinweis, wenn mehr als nur
 * «aus dem Ausland» auffällt (Nachbarländer sind erlaubt, Ferien häufig). Gesehen bleibt gesehen, bis ein Grund
 * dazukommt oder grösser wird; neue Seitenaufrufe allein ändern nichts. Wochen und Tage bleiben gesehen.
 */
export function hinweisListe(personen: Person[], wochen: Woche[], gesehen: Gesehen[], heute = zuerichTag(), tage: PasswortTag[] = []) {
  const alle: Hinweis[] = [
    ...personen.flatMap((p) => {
      const g = gruende(p);
      return g.some((x) => x.art !== "ausland")
        ? [{ art: "person" as const, schluessel: `person-${p.besucher}`, zeit: p.letzter, stand: hinweisStand(p), gruende: g.map((x) => x.kurz), person: p }]
        : [];
    }),
    ...wochenHinweise(wochen, heute),
    ...ratenHinweise(tage),
  ].sort((a, b) => b.zeit.localeCompare(a.zeit));
  const proSchluessel = new Map(gesehen.map((g) => [g.schluessel, g]));
  const istOffen = (h: Hinweis) => {
    const g = proSchluessel.get(h.schluessel);
    if (!g) return true;
    if (h.art !== "person") return false;
    // Ältere Einträge speicherten die Zeit der letzten Aktivität (vor dem 11.12.2026).
    if (/^\d{4}-/.test(g.stand)) return h.person.letzter > g.stand;
    const vorher: Partial<Record<GrundArt, number>> = {};
    for (const [, k, wert] of g.stand.matchAll(/([a-z])(\d+)/g)) if (STAND_ART[k]) vorher[STAND_ART[k]] = Number(wert);
    const jetzt = standWerte(h.person);
    return gruende(h.person).some((x) => jetzt[x.art] > (vorher[x.art] ?? 0));
  };
  return {
    offen: alle.filter(istOffen),
    gesehen: alle.filter((h) => !istOffen(h)).map((h) => ({ ...h, gesehen: proSchluessel.get(h.schluessel)! })),
  };
}

export function passwortText(p: Pick<Person, "freischaltungen" | "fehlversuche" | "dokumente">): string {
  const falsch = p.fehlversuche === 1 ? "1 Fehlversuch" : `${p.fehlversuche} Fehlversuche`;
  if (p.freischaltungen) return p.fehlversuche ? `richtig, ${falsch}` : "richtig, ohne Fehlversuch";
  if (p.fehlversuche) return `nie richtig, ${falsch}`;
  // Ohne Eingabe: geschützte Dokumente heissen, das Gerät war schon freigeschaltet; sonst nur Öffentliches geladen.
  return p.dokumente ? "schon freigeschaltet" : "nicht eingegeben";
}

const GERAET_NAME: Record<string, string> = { handy: "Handy", tablet: "Tablet", computer: "Computer" };
/** «Computer · Windows · Microsoft Edge 158». */
export const geraetText = (p: Pick<Person, "geraet" | "system" | "ua">) =>
  [Object.hasOwn(GERAET_NAME, p.geraet) ? GERAET_NAME[p.geraet] : "", p.system, browser(p.ua)].filter(Boolean).join(" · ");

/** «Frauenfeld, Thurgau», «Zürich» (Ort wie Kanton nur einmal); ohne Region das Land, ohne alles leer. */
export function ortText(p: Pick<Person, "ort" | "region" | "land">): string {
  const gebiet = p.region ? regionName(p.region) : p.land ? (LAENDER.of(p.land) ?? p.land) : "";
  return [...new Set([p.ort, gebiet].filter(Boolean))].join(", ");
}

/** PocketBase-Zeitstempel («2026-12-10 14:01:41.123Z») als Date. */
export const pbZeit = (zeit: string) => new Date(zeit.replace(" ", "T"));
const UHR = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
/** «10. Dez. 15:01–15:49» oder über Tage «8. Dez. 21:44 – 10. Dez. 15:49», Schweizer Zeit. */
export function zeitspanne(von: string, bis: string): string {
  const [a, b] = [pbZeit(von), pbZeit(bis)];
  const [tagA, tagB] = [zuerichTag(a), zuerichTag(b)];
  if (tagA !== tagB) return `${kurzDatum(tagA)} ${UHR.format(a)} – ${kurzDatum(tagB)} ${UHR.format(b)}`;
  return UHR.format(a) === UHR.format(b) ? `${kurzDatum(tagA)} ${UHR.format(a)}` : `${kurzDatum(tagA)} ${UHR.format(a)}–${UHR.format(b)}`;
}

/** Lagerjahre kompakt: «2015–2020, 2022–2026». */
export function jahreText(jahre: string): string {
  const liste = [...new Set(jahre.split(",").map(Number).filter(Boolean))].sort((a, b) => a - b);
  const teile: string[] = [];
  for (let i = 0; i < liste.length; i++) {
    let j = i;
    while (j + 1 < liste.length && liste[j + 1] === liste[j] + 1) j++;
    teile.push(j > i ? `${liste[i]}–${liste[j]}` : String(liste[i]));
    i = j;
  }
  return teile.join(", ");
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

/** Montag der Woche eines Tages (YYYY-MM-DD). */
export function montag(tag: string): string {
  return tagPlus(tag, -((new Date(`${tag}T00:00:00Z`).getUTCDay() + 6) % 7));
}

export type Punkt = { von: string; bis: string; besucher: number; downloads: number };
/**
 * Langzeit: pro Tag; über 60 Tage pro Woche mit den eindeutigen Besuchern der Woche (aus «wochen»,
 * nicht die Summe der Tage: wer an drei Tagen kommt, ist ein Besucher).
 */
export function langzeit(d: { tage: Parameters<typeof verlauf>[0]; wochen: Auswertung["wochen"] }, von: string, bis: string): Punkt[] {
  const balken = verlauf(d.tage, von, bis);
  const proWoche = new Map(d.wochen.map((w) => [w.montag, w]));
  return balken.map((b) => {
    const w = b.von === b.bis ? b : proWoche.get(montag(b.von));
    return { von: b.von, bis: b.bis, besucher: w?.besucher ?? 0, downloads: w?.downloads ?? 0 };
  });
}

export type Stunde = { tag: string; stunde: number; tagName: string; label: string; besucher: number; downloads: number };
/** Die letzten 48 Stunden bis und mit der laufenden, in Schweizer Zeit beschriftet. */
export function letzte48(zeilen: Auswertung["letzte48"], jetzt = new Date()): Stunde[] {
  const proStunde = new Map(zeilen.map((z) => [z.stunde, z]));
  const ende = Math.floor(jetzt.getTime() / 3600000) * 3600000;
  const heute = zuerichTag(jetzt);
  return Array.from({ length: 48 }, (_, i) => {
    const zeit = new Date(ende - (47 - i) * 3600000);
    const z = proStunde.get(zeit.toISOString().slice(0, 13).replace("T", " "));
    const tag = zuerichTag(zeit);
    const stunde = Number(ZUERICH_STUNDE.format(zeit));
    const tagName = tag === heute ? "Heute" : tag === tagPlus(heute, -1) ? "Gestern" : "Vorgestern";
    return { tag, stunde, tagName, label: `${tagName} ${stunde}–${stunde + 1} Uhr`, besucher: z?.besucher ?? 0, downloads: z?.downloads ?? 0 };
  });
}

export type Tagesname = { name: string; von: number; rechts: boolean };
/**
 * Tagesnamen unter den 48 Stunden, je am Tagesbeginn. Ein angebrochener erster Tag erst ab 12 Stunden (sonst
 * stösst «Vorgestern» an «Gestern»); «Heute» unter 12 Stunden rechtsbündig, dann ohne «jetzt».
 */
export function tagesnamen(stunden: Pick<Stunde, "tagName">[]): { namen: Tagesname[]; jetzt: boolean } {
  const tage: { name: string; von: number; laenge: number }[] = [];
  stunden.forEach((s, i) => {
    const t = tage.at(-1);
    if (t?.name === s.tagName) t.laenge++;
    else tage.push({ name: s.tagName, von: i, laenge: 1 });
  });
  const jetzt = (tage.at(-1)?.laenge ?? 0) >= 12;
  const namen = tage.flatMap((t, i) => (i === 0 && t.laenge < 12 ? [] : [{ name: t.name, von: t.von, rechts: i === tage.length - 1 && !jetzt }]));
  return { namen, jetzt };
}

const DATUM = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", timeZone: "UTC" });
/** «8. Dez.» für einen Tag YYYY-MM-DD. */
export const kurzDatum = (tag: string) => DATUM.format(new Date(`${tag}T00:00:00Z`));
export const zeitraumText = (b: { von: string; bis: string }) => (b.von === b.bis ? kurzDatum(b.von) : `${kurzDatum(b.von)} – ${kurzDatum(b.bis)}`);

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
