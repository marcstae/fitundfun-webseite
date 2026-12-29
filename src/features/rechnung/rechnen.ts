import { alterAm, ganzeWoche, naechte, skitage, type Kontakt, type Person, type Preisart } from "../anmeldung/personen.ts";
import { nachtpreis, rappenText, stufeFuer, stufenText, type Tarife } from "../planung/tarife.ts";

/** Betrag in Rappen und wie er zustande kommt, etwa «6 Tage». null = Preis fehlt noch. */
export interface Betrag { rappen: number | null; text: string }
export interface Zeile { name: string; kategorie: string; lager: Betrag; skipass: Betrag; kurtaxe: Betrag; /** Grund, warum jemand nichts bezahlt, etwa «Ski-Leiter». */ gratis?: string }
export interface Zusatz { text: string; rappen: number }
export interface Adresse { name: string; strasse: string; plz: string; ort: string }

const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

export const summe = (zeilen: Zeile[], zusatz: Zusatz[]) =>
  zeilen.reduce((s, z) => s + (z.lager.rappen ?? 0) + (z.skipass.rappen ?? 0) + (z.kurtaxe.rappen ?? 0), 0) + zusatz.reduce((s, z) => s + z.rappen, 0);

export const fehltPreis = (zeilen: Zeile[]) => zeilen.some((z) => z.lager.rappen === null || z.skipass.rappen === null || z.kurtaxe.rappen === null);

/** Einmal je Skipass, den jemand bezahlt. */
export const kartendepot = (paesse: number, depot: number | null): Zusatz[] => (paesse && depot ? [{ text: `Kartendepot, ${paesse} × ${(depot / 100).toFixed(2)}`, rappen: paesse * depot }] : []);
/**
 * Zusatzzeilen, wenn statt `vorher` nur noch `nachher` Skipässe bezahlt werden. Ersetzt nur die Zeile, die von selbst entstand:
 * Was jemand umbenannt, geändert oder ergänzt hat, bleibt stehen.
 */
export function depotAnpassen(zusatz: { text: string; betrag: string }[], vorher: number, nachher: number, depot: number | null) {
  const zeile = (paesse: number) => kartendepot(paesse, depot).map((z) => ({ text: z.text, betrag: rappenText(z.rappen) }));
  if (vorher === nachher) return zusatz;
  const [alt] = zeile(vorher), [neu] = zeile(nachher);
  // Vorher keine Zeile erwartet, aber eine umbenannte über denselben Betrag blieb stehen: nicht nochmals verrechnen.
  if (!alt && zusatz.some((z) => /depot/i.test(z.text) && z.betrag === neu?.betrag)) return zusatz;
  const stelle = alt ? zusatz.findIndex((z) => z.text === alt.text && z.betrag === alt.betrag) : 0;
  return stelle < 0 ? zusatz : [...zusatz.slice(0, stelle), ...(neu ? [neu] : []), ...zusatz.slice(stelle + (alt ? 1 : 0))];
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
      kategorie: kost ? stufenText(kost) : `${alter} Jahre`,
      lager: { rappen: preis("lager", ganz ? kost?.woche ?? null : teil), text: ganz ? "ganze Woche" : uebernachtung },
      skipass: { rappen: preis("skipass", p.pause?.length && skipass ? null : skipass), text: tage ? mehrzahl(tage, "Tag", "Tage") : "" },
      kurtaxe: { rappen: preis("kurtaxe", !n ? 0 : taxe?.nacht == null ? null : taxe.nacht * n), text: uebernachtung },
    };
  });
  return { zeilen, zusatz: kartendepot(personen.filter((p) => skitage(p)).length, tarife.kartendepot) };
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
    zeilen: r.zeilen.map((z) => { const x = (z ?? {}) as Record<string, unknown>, gratis = text(x.gratis, 40); return { name: text(x.name, 170), kategorie: text(x.kategorie, 60), lager: betrag(x.lager), skipass: betrag(x.skipass), kurtaxe: betrag(x.kurtaxe), ...(gratis ? { gratis } : {}) }; }),
    zusatz: r.zusatz.map((z) => { const x = (z ?? {}) as Record<string, unknown>; return { text: text(x.text, 60), rappen: rappen(x.rappen) ?? 0 }; }).filter((z) => z.text || z.rappen),
    frist: typeof r.frist === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.frist) ? r.frist : "",
  };
}
