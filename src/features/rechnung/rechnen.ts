import { alterAm, ganzeWoche, jahre, naechte, skitage, type Kontakt, type Person, type Preisart } from "../anmeldung/personen.ts";
import { telefonLink } from "../../lib/telefon.ts";
import { mehrzahl } from "../../lib/utils.ts";
import { nachtpreis, rappenText, stufeFuer, stufenText, type Tarife } from "../planung/tarife.ts";

/** Betrag in Rappen und wie er zustande kommt, etwa «6 Tage». null = Preis fehlt noch. */
export interface Betrag { rappen: number | null; text: string }
export interface Zeile { name: string; kategorie: string; lager: Betrag; skipass: Betrag; kurtaxe: Betrag; /** Grund, warum jemand nichts bezahlt, etwa «Ski-Leiter». */ gratis?: string; /** Beim Wechsel auf 0 fiel das automatische Kartendepot dieser Person weg. */ ohne_depot?: boolean }
export interface Zusatz { text: string; rappen: number }
export interface Adresse { name: string; strasse: string; plz: string; ort: string }

/** Auf dem Zahlteil bleibt die Adresse bei ausländischer Vorwahl oder PLZ (auch Liechtenstein) zum Ausfüllen leer. */
export const zahlbarDurch = (an: Adresse, telefon: string) =>
  !!(an.name && an.strasse && an.ort) && /^(?!94(8[5-9]|9[0-8]))\d{4}$/.test(an.plz) && !/^\+(?!41)/.test(telefonLink(telefon));

export const summe = (zeilen: Zeile[], zusatz: Zusatz[]) =>
  zeilen.reduce((s, z) => s + (z.lager.rappen ?? 0) + (z.skipass.rappen ?? 0) + (z.kurtaxe.rappen ?? 0), 0) + zusatz.reduce((s, z) => s + z.rappen, 0);

export const fehltPreis = (zeilen: Zeile[]) => zeilen.some((z) => z.lager.rappen === null || z.skipass.rappen === null || z.kurtaxe.rappen === null);

/** Ein Gratis-Skipass kostet auch kein Depot. Ein fehlender Preis (null) kommt noch und zählt mit. */
export const mitDepot = (z: Zeile) => !!z.skipass.text && z.skipass.rappen !== 0;
/** Einmal je Skipass, den jemand bezahlt. */
export const kartendepot = (paesse: number, depot: number | null): Zusatz[] => (paesse && depot ? [{ text: `Kartendepot, ${paesse} × ${(depot / 100).toFixed(2)}`, rappen: paesse * depot }] : []);
/**
 * Ein Depot weniger (`um` -1) oder mehr (1) in der Zeile, die von selbst entstand. null: Es gibt sie nicht, weil jemand sie
 * umbenannt, geändert oder gelöscht hat. Dann gibt es nichts wegzunehmen und später auch nichts zurückzuholen.
 */
export function depotAendern(zusatz: { text: string; betrag: string }[], bisher: number, um: 1 | -1, depot: number | null) {
  const zeile = (paesse: number) => kartendepot(paesse, depot).map((z) => ({ text: z.text, betrag: rappenText(z.rappen) }));
  if (!depot) return null;
  if (!bisher) return um > 0 ? [...zeile(1), ...zusatz] : null;
  const [auto] = zeile(bisher);
  const stelle = zusatz.findIndex((z) => auto.text === z.text && auto.betrag === z.betrag);
  if (stelle < 0) return null;
  return [...zusatz.slice(0, stelle), ...zeile(bisher + um), ...zusatz.slice(stelle + 1)];
}

/** Vorschlag aus Anmeldung und Tarifen. Es zählt das Alter am ersten Lagertag. Die Lagerleitung prüft und ändert. */
export function vorschlag(personen: Person[], lager: { von: string; bis: string }, tarife: Tarife): { zeilen: Zeile[]; zusatz: Zusatz[] } {
  const zeilen = personen.map((p): Zeile => {
    const alter = alterAm(p.geburtsdatum, lager.von), n = naechte(p), tage = skitage(p);
    const ganz = ganzeWoche(p, lager), uebernachtung = n ? mehrzahl(n, "Nacht", "Nächte") : "ohne Übernachtung";
    // Eine Abmachung der Lagerleitung gilt vor jedem berechneten Preis.
    const preis = (art: Preisart, gerechnet: number | null) => p.preis?.[art] ?? gerechnet;
    const kost = stufeFuer(tarife.lager, alter), pass = stufeFuer(tarife.skipass, alter, p.ausweis), taxe = stufeFuer(tarife.kurtaxe, alter);
    // Skipässe gelten nur am Stück. Was einer mit Lücken kostet, weiss der Tarif nicht: offen lassen statt zu tief rechnen.
    const skipass = tage ? pass?.tage[tage - 1] ?? null : 0;
    const nacht = kost?.nacht ?? nachtpreis(kost?.woche ?? null);
    const teil = !n ? 0 : nacht === null ? null : Math.min(n * nacht, kost?.woche ?? Infinity);
    return {
      name: `${p.vorname} ${p.nachname}`,
      kategorie: kost ? stufenText(kost) : jahre(alter),
      lager: { rappen: preis("lager", ganz ? kost?.woche ?? null : teil), text: ganz ? "ganze Woche" : uebernachtung },
      skipass: { rappen: preis("skipass", p.pause?.length && skipass ? null : skipass), text: tage ? mehrzahl(tage, "Tag", "Tage") : "" },
      kurtaxe: { rappen: preis("kurtaxe", !n ? 0 : taxe?.nacht == null ? null : taxe.nacht * n), text: uebernachtung },
    };
  });
  return { zeilen, zusatz: kartendepot(zeilen.filter(mitDepot).length, tarife.kartendepot) };
}

export const adresseAus = (k: Kontakt): Adresse => ({ name: `${k.vorname} ${k.nachname}`, strasse: k.strasse, plz: k.plz, ort: k.ort });

const text = (w: unknown, max: number) => (typeof w === "string" ? w.replace(/\s+/g, " ").trim().slice(0, max) : "");
const rappen = (w: unknown) => (typeof w === "number" && Number.isSafeInteger(w) && Math.abs(w) <= 10_000_000 ? w : null);

/** Bearbeitete Rechnung vom Cockpit übernehmen: nur bekannte Felder, Beträge ganzzahlig in Rappen. */
export function rechnungPruefen(roh: unknown): { an: Adresse; zeilen: Zeile[]; zusatz: Zusatz[]; frist: string } | null {
  const r = (roh ?? {}) as Record<string, unknown>;
  if (!Array.isArray(r.zeilen) || !Array.isArray(r.zusatz) || r.zeilen.length > 100 || r.zusatz.length > 50) return null;
  if (r.zusatz.some((z) => rappen((z as { rappen?: unknown } | null)?.rappen) === null)) return null;
  const a = (r.an ?? {}) as Record<string, unknown>;
  const betrag = (b: unknown): Betrag => { const x = (b ?? {}) as Record<string, unknown>; return { rappen: rappen(x.rappen), text: text(x.text, 40) }; };
  return {
    an: { name: text(a.name, 80), strasse: text(a.strasse, 80), plz: text(a.plz, 10), ort: text(a.ort, 60) },
    zeilen: r.zeilen.map((z) => { const x = (z ?? {}) as Record<string, unknown>, gratis = text(x.gratis, 40); return { name: text(x.name, 170), kategorie: text(x.kategorie, 60), lager: betrag(x.lager), skipass: betrag(x.skipass), kurtaxe: betrag(x.kurtaxe), ...(gratis ? { gratis } : {}), ...(x.ohne_depot === true ? { ohne_depot: true } : {}) }; }),
    zusatz: r.zusatz.map((z) => { const x = (z ?? {}) as Record<string, unknown>; return { text: text(x.text, 60), rappen: rappen(x.rappen) ?? 0 }; }).filter((z) => z.text || z.rappen),
    frist: typeof r.frist === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.frist) ? r.frist : "",
  };
}
