import { browser } from "./herkunft.ts";
import { type Person } from "./typen.ts";
import { kurzDatum, zuerichTag } from "./zeitraum.ts";

export const UHR = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
export const STUNDE = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Zurich" });
export const TAG_LANG = new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
export const LAENDER = new Intl.DisplayNames(["de-CH"], { type: "region" });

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
