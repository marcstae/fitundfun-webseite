import { alterAm, naechte, skitage, type Kontakt, type Person } from "../anmeldung/personen.ts";
import { stufeFuer, stufenText, type Tarife } from "../planung/tarife.ts";

/** Betrag in Rappen und wie er zustande kommt, etwa «6 Tage». null = Preis fehlt noch. */
export interface Betrag { rappen: number | null; text: string }
export interface Zeile { name: string; kategorie: string; lager: Betrag; skipass: Betrag; kurtaxe: Betrag }
export interface Zusatz { text: string; rappen: number }
export interface Adresse { name: string; strasse: string; plz: string; ort: string }

/** 1'234.50, mit dem Apostroph wie in der Schweiz üblich. */
export const franken = (rappen: number) =>
  (rappen < 0 ? "–" : "") + (Math.abs(rappen) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

/** Ohne eigenen Preis pro Nacht: ein Siebtel der Woche, auf 10 Franken aufgerundet (430 → 70). */
export const nachtpreis = (woche: number | null) => (woche === null ? null : Math.ceil(woche / 7 / 1000) * 1000);

export const summe = (zeilen: Zeile[], zusatz: Zusatz[]) =>
  zeilen.reduce((s, z) => s + (z.lager.rappen ?? 0) + (z.skipass.rappen ?? 0) + (z.kurtaxe.rappen ?? 0), 0) + zusatz.reduce((s, z) => s + z.rappen, 0);

export const fehltPreis = (zeilen: Zeile[]) => zeilen.some((z) => z.lager.rappen === null || z.skipass.rappen === null || z.kurtaxe.rappen === null);

/** Vorschlag aus Anmeldung und Tarifen. Es zählt das Alter am ersten Lagertag. Die Lagerleitung prüft und ändert. */
export function vorschlag(personen: Person[], lager: { von: string; bis: string }, tarife: Tarife): { zeilen: Zeile[]; zusatz: Zusatz[] } {
  const zeilen = personen.map((p): Zeile => {
    const alter = alterAm(p.geburtsdatum, lager.von), n = naechte(p), tage = skitage(p);
    const ganz = p.anreise === lager.von && p.abreise === lager.bis;
    const kost = stufeFuer(tarife.lager, alter), pass = stufeFuer(tarife.skipass, alter, p.ausweis), taxe = stufeFuer(tarife.kurtaxe, alter);
    const nacht = kost?.nacht ?? nachtpreis(kost?.woche ?? null);
    const teil = nacht === null ? null : Math.min(n * nacht, kost?.woche ?? Infinity);
    return {
      name: `${p.vorname} ${p.nachname}`,
      kategorie: kost ? stufenText(kost) : `${alter} Jahre`,
      lager: { rappen: ganz ? kost?.woche ?? null : teil, text: ganz ? "ganze Woche" : mehrzahl(n, "Nacht", "Nächte") },
      skipass: tage ? { rappen: pass?.tage[tage - 1] ?? null, text: mehrzahl(tage, "Tag", "Tage") } : { rappen: 0, text: "" },
      kurtaxe: { rappen: taxe?.nacht == null ? null : taxe.nacht * n, text: mehrzahl(n, "Nacht", "Nächte") },
    };
  });
  const paesse = personen.filter((p) => skitage(p)).length, depot = tarife.kartendepot ?? 0;
  return { zeilen, zusatz: paesse && depot ? [{ text: `Kartendepot, ${paesse} × ${(depot / 100).toFixed(2)}`, rappen: paesse * depot }] : [] };
}

export const adresseAus = (k: Kontakt): Adresse => ({ name: `${k.vorname} ${k.nachname}`, strasse: k.strasse, plz: k.plz, ort: k.ort });

const text = (w: unknown, max: number) => (typeof w === "string" ? w.replace(/\s+/g, " ").trim().slice(0, max) : "");
const rappen = (w: unknown) => (typeof w === "number" && Number.isSafeInteger(w) && Math.abs(w) <= 10_000_000 ? w : null);

/** Bearbeitete Rechnung vom Cockpit übernehmen: nur bekannte Felder, Beträge ganzzahlig in Rappen. */
export function rechnungPruefen(roh: unknown): { an: Adresse; zeilen: Zeile[]; zusatz: Zusatz[]; frist: string } | null {
  const r = (roh ?? {}) as Record<string, unknown>;
  if (!Array.isArray(r.zeilen) || !Array.isArray(r.zusatz) || r.zeilen.length > 100 || r.zusatz.length > 50) return null;
  const a = (r.an ?? {}) as Record<string, unknown>;
  const betrag = (b: unknown): Betrag => { const x = (b ?? {}) as Record<string, unknown>; return { rappen: rappen(x.rappen), text: text(x.text, 40) }; };
  return {
    an: { name: text(a.name, 80), strasse: text(a.strasse, 80), plz: text(a.plz, 10), ort: text(a.ort, 60) },
    zeilen: r.zeilen.map((z) => { const x = (z ?? {}) as Record<string, unknown>; return { name: text(x.name, 170), kategorie: text(x.kategorie, 60), lager: betrag(x.lager), skipass: betrag(x.skipass), kurtaxe: betrag(x.kurtaxe) }; }),
    zusatz: r.zusatz.map((z) => { const x = (z ?? {}) as Record<string, unknown>; return { text: text(x.text, 60), rappen: rappen(x.rappen) ?? 0 }; }).filter((z) => z.text || z.rappen),
    frist: typeof r.frist === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.frist) ? r.frist : "",
  };
}
