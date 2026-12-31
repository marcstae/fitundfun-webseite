/** Beträge immer in Rappen. Leer (null) = noch kein Preis, die Rechnung zeigt das an statt 0 zu rechnen. */
export interface Stufe { name: string; ab: number; bis: number | null }
export interface Tarife {
  /** `nacht` leer: automatisch, siehe `nachtpreis`. */
  lager: (Stufe & { woche: number | null; nacht: number | null })[];
  /** `tage[0]` ist der Preis für einen Tag. Mit `ausweis` nur für Studierende und Lernende. */
  skipass: (Stufe & { ausweis: boolean; tage: (number | null)[] })[];
  kurtaxe: (Stufe & { nacht: number | null })[];
  kartendepot: number | null;
}
export interface Konto { name: string; strasse: string; plz: string; ort: string; iban: string }

export interface Lagerplanung {
  id: string;
  lager: string;
  anmeldung_ab: string;
  anmeldung_bis: string;
  mail_an: string;
  tarife: Tarife | null;
  konto: Konto | null;
  zahlbar_bis: string;
  updated: string;
}

/** Altersstufen ohne Preise für den ersten Start. Danach übernimmt jedes neue Lager die Werte des letzten. */
export const LEERE_TARIFE: Tarife = {
  lager: [
    { name: "Babys", ab: 0, bis: 3, woche: 0, nacht: null }, { name: "Kinder", ab: 4, bis: 6, woche: null, nacht: null }, { name: "Kinder", ab: 7, bis: 9, woche: null, nacht: null },
    { name: "Jugendliche", ab: 10, bis: 20, woche: null, nacht: null }, { name: "Erwachsene", ab: 21, bis: null, woche: null, nacht: null },
  ],
  skipass: [
    { name: "Kinder", ab: 0, bis: 5, ausweis: false, tage: Array(8).fill(0) },
    { name: "Junior", ab: 6, bis: 17, ausweis: false, tage: Array(8).fill(null) },
    { name: "Erwachsene", ab: 18, bis: null, ausweis: false, tage: Array(8).fill(null) },
  ],
  kurtaxe: [{ name: "Alle", ab: 0, bis: null, nacht: null }],
  kartendepot: null,
};
export const LEERES_KONTO: Konto = { name: "", strasse: "", plz: "", ort: "", iban: "" };

/** Passende Altersstufe. Wer einen Ausweis hat, bekommt eine Stufe mit Ausweis, wenn es sie gibt. */
export function stufeFuer<T extends Stufe & { ausweis?: boolean }>(stufen: T[], alter: number, ausweis = false): T | null {
  const passt = stufen.filter((s) => alter >= s.ab && (s.bis === null || alter <= s.bis) && (!s.ausweis || ausweis));
  return passt.find((s) => s.ausweis) ?? passt[0] ?? null;
}

export const stufenText = ({ name, ab, bis }: Stufe) => (ab === 0 && bis === null ? name : bis === null ? `${name} ab ${ab}` : `${name} ${ab}–${bis}`);

/** Üblicher Preis pro Nacht für alle, die nicht die ganze Woche bleiben: ein Siebtel der Woche, auf 10 Franken aufgerundet (430 → 70). */
export const nachtpreis = (woche: number | null) => (woche === null ? null : Math.ceil(woche / 7 / 1000) * 1000);

/**
 * Eingegeben wird nur, bis zu welchem Alter eine Stufe gilt: Die nächste beginnt ein Jahr darüber, die letzte ist nach oben offen.
 * So gibt es weder Lücken noch Überschneidungen. Stufen mit Ausweis gelten zusätzlich und haben eigene Grenzen.
 */
export function anschliessen<T extends Record<string, string>>(stufen: T[]): T[] {
  let ab = "0";
  const letzte = stufen.findLastIndex((s) => !s.ausweis);
  return stufen.map((s, i) => {
    if (s.ausweis) return s;
    const neu = { ...s, ab, bis: i === letzte ? "" : s.bis };
    ab = /^\d+$/.test(neu.bis) ? String(Number(neu.bis) + 1) : "";
    return neu;
  });
}

/** Jedes Alter muss genau eine Stufe haben, sonst fehlt jemandem der Preis oder er ist zufällig. */
export function stufenFehler(stufen: (Stufe & { ausweis?: boolean })[]): string | null {
  const normal = stufen.filter((s) => !s.ausweis);
  if (stufen.some((s) => !Number.isInteger(s.ab) || s.ab < 0 || (s.bis !== null && (!Number.isInteger(s.bis) || s.bis < s.ab)))) return "Bitte das Alter prüfen, die Jüngsten stehen zuoberst.";
  for (let alter = 0; alter <= 110; alter++) {
    const n = normal.filter((s) => alter >= s.ab && (s.bis === null || alter <= s.bis)).length;
    if (stufen.filter((s) => s.ausweis && alter >= s.ab && (s.bis === null || alter <= s.bis)).length > 1) return `Mit ${alter} Jahren passen zwei Stufen mit Ausweis.`;
    if (n !== 1) return n ? `Mit ${alter} Jahren passen zwei Stufen.` : `Für ${alter} Jahre fehlt eine Stufe.`;
  }
  return null;
}

/** «510», «510.50», «1'020.–» in Rappen. Leer = null, Unlesbares = undefined. */
export function rappenAus(text: string): number | null | undefined {
  const s = text.replace(/['’\s]|chf|fr\.?/gi, "").replace(/\.?[-–]+$/, "").replace(",", ".");
  if (!s) return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : undefined;
}
export const rappenText = (rappen: number | null) => (rappen === null ? "" : rappen % 100 ? (rappen / 100).toFixed(2) : String(rappen / 100));

/** 1'234.50, mit dem Apostroph wie in der Schweiz üblich. */
export const franken = (rappen: number) =>
  (rappen < 0 ? "–" : "") + (Math.abs(rappen) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

/** Schweizer IBAN mit Prüfziffer. QR-IBANs gehen nicht: Sie brauchen eine andere Referenz. */
export function ibanFehler(iban: string): string | null {
  const s = iban.replace(/\s/g, "").toUpperCase();
  if (!/^(CH|LI)\d{7}[0-9A-Z]{12}$/.test(s)) return "Das ist keine Schweizer IBAN.";
  const zahl = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (z) => String(z.charCodeAt(0) - 55));
  if (BigInt(zahl) % 97n !== 1n) return "Die IBAN hat einen Tippfehler.";
  const bank = Number(s.slice(4, 9));
  return bank >= 30000 && bank <= 31999 ? "Das ist eine QR-IBAN. Bitte die normale IBAN eintragen." : null;
}
