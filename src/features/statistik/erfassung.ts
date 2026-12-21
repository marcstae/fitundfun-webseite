import { ALTE_ADRESSE, herkunft } from "./herkunft.ts";
import { zuerichTag, saisonJahr } from "./zeitraum.ts";

import { createHash } from "node:crypto";
import { istEditor, sitzungskonto } from "../auth/sitzung.ts";
import { clientIp } from "../../lib/ip.ts";
import { PB_INTERNAL_URL, pbRequest } from "../../lib/pb.ts";

/**
 * Eigene Besucherstatistik ohne Cookies (Cockpit «Statistik», PocketBase-Hooks in statistik.pb.js).
 * Seitenaufrufe kommen per Beacon (statistik-beacon.tsx), Downloads und Freischaltungen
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
export function salzVergessen() {
  delete speicher.fitundfunSalz;
}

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
  const ip = clientIp(headers);
  const asn = headers.get("x-client-asn")?.trim() ?? "";
  return {
    ip: /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : "",
    ort: utf8(headers.get("cf-ipcity")?.trim() ?? "").slice(0, 100),
    asn: /^[0-9]{1,10}$/.test(asn) && asn !== "0" ? asn : "",
  };
}

/** Ereignis prüfen, anreichern und intern an PocketBase schicken. Fehler nur ins Log. */
export async function erfassen(headers: Pick<Headers, "get">, ereignis: Ereignis): Promise<void> {
  const schluessel = process.env.REVALIDATE_SECRET;
  const ua = headers.get("user-agent") || "";
  if (!schluessel || istBot(ua)) return;
  // Eigene Besuche aus dem Cockpit (angemeldet) zählen nicht. Nur eine von PocketBase bestätigte Sitzung
  // gilt, sonst könnte sich jemand mit einem erfundenen Cookie vor der Statistik verstecken.
  const konto = await sitzungskonto(pbRequest(headers.get("cookie") || "")).catch(() => null);
  if (istEditor(konto)) return;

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
  const einstieg = ereignis.typ === "seite" || ereignis.typ === "download";
  // Die Dokumentlinks der Lagerseite öffnen mit rel="noreferrer". Das ist kein neuer Direkteinstieg.
  const intern = ereignis.typ === "download" && headers.get("sec-fetch-site") === "same-origin";
  const pfad = ereignis.pfad ?? "";
  const daten = {
    tag,
    typ: ereignis.typ,
    pfad: /^\/[^?#\s]*$/.test(pfad) ? pfad.slice(0, 300) : "",
    host: einstieg && ereignis.alt ? ALTE_ADRESSE : /^[a-z0-9.:-]{1,100}$/.test(eigenerHost) ? eigenerHost : "",
    sammlung: ereignis.typ === "download" ? ereignis.sammlung : "",
    dokument: ereignis.typ === "download" ? ereignis.dokument : "",
    herkunft: einstieg && !intern ? herkunft(referrer, eigenerHost, ua) : "",
    geraet: geraet(ua),
    system: system(ua),
    ...standort(headers),
    ...anschluss(headers),
    ua: ua.slice(0, 400),
    besucher: besucherHash(salz, clientIp(headers), ua),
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
