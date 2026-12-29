import { stufeFuer, stufenText, type Tarife } from "../planung/tarife.ts";
import { alterAm, aufPiste, istDa, NIVEAU, schlaeft, skitage, SPORT, tage, type Person } from "./personen.ts";

const TAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const kurz = (tag: string) => TAG[new Date(tag).getUTCDay()];

const NIVEAUS = Object.keys(NIVEAU) as (keyof typeof NIVEAU)[];
const voll = (p: Person) => `${p.vorname} ${p.nachname}`;

/** Was die Lagerleitung für Betten, Skipass-Bestellung, Gruppen und Küche braucht. */
export function zusammenzug(personen: Person[], lager: { von: string; bis: string }, tarife: Tarife | null) {
  // Samstag gibt es zweimal: dann mit Datum, sonst zählte ein Pass vom ersten mit einem vom letzten zusammen.
  const woche = tage(lager.von, lager.bis), genau = (tag: string) => kurz(tag) + (woche.filter((t) => kurz(t) === kurz(tag)).length > 1 ? ` ${Number(tag.slice(8))}.` : "");
  const skipaesse = new Map<string, { stufe: string; tage: number; zeitraum: string; anzahl: number }>();
  for (const p of personen) {
    const n = skitage(p);
    if (!n) continue;
    const stufe = tarife && stufeFuer(tarife.skipass, alterAm(p.geburtsdatum, lager.von), p.ausweis);
    const zeile = { stufe: stufe ? stufenText(stufe) : "Ohne Tarif", tage: n, zeitraum: p.pause?.length ? tage(p.skipass_von, p.skipass_bis).filter((t) => aufPiste(p, t)).map(genau).join(", ") : `${genau(p.skipass_von)}${n > 1 ? `–${genau(p.skipass_bis)}` : ""}`, anzahl: 0 };
    const key = JSON.stringify(zeile);
    skipaesse.set(key, skipaesse.get(key) ?? zeile);
    skipaesse.get(key)!.anzahl++;
  }
  return {
    personen: personen.length,
    /** Übernachtungen je Nacht, damit Teilwochen in der Küchen- und Bettenplanung stimmen. */
    naechte: tage(lager.von, lager.bis).slice(0, -1).map((tag) => ({ tag: kurz(tag), anzahl: personen.filter((p) => schlaeft(p, tag)).length })),
    /** Wer an einem Tag da ist, aber weder davor noch danach im Haus schläft: Die Küche muss trotzdem mit ihm rechnen. */
    tagesgaeste: tage(lager.von, lager.bis).map((tag, i, woche) => ({ tag: kurz(tag), anzahl: personen.filter((p) => istDa(p, tag) && !schlaeft(p, tag) && !(i && schlaeft(p, woche[i - 1]))).length })).filter((t) => t.anzahl),
    skipaesse: [...skipaesse.values()].sort((a, b) => b.anzahl - a.anzahl || b.tage - a.tage || a.stufe.localeCompare(b.stufe)),
    /** Ski und Snowboard je Niveau, in der Reihenfolge von NIVEAU. */
    gruppen: (["ski", "snowboard"] as const).map((sport) => ({ sport: SPORT[sport], niveaus: NIVEAUS.map((n) => ({ name: NIVEAU[n], anzahl: personen.filter((p) => p.sport === sport && p.niveau === n).length })) })),
    leiter: personen.filter((p) => p.leiter).map((p) => ({ name: voll(p), sport: p.sport ? SPORT[p.sport] : "" })),
    allergien: personen.filter((p) => p.allergien).map((p) => ({ name: voll(p), text: p.allergien })),
    vegetarisch: personen.filter((p) => p.vegetarisch).map(voll),
  };
}
export type Zusammenzug = ReturnType<typeof zusammenzug>;

/** Eine Zeile für Excel: Semikolon, Anführungszeichen, und nichts, was Excel als Formel ausführt. */
export const csvZeile = (werte: (string | number | boolean)[]) => werte.map((w) => {
  const s = typeof w === "boolean" ? (w ? "ja" : "") : String(w);
  const formel = typeof w === "string" && /^[=+\-@\t\r]/.test(s) && !/^\+[\d\s]+$/.test(s); // Telefonnummern sind harmlos
  return `"${(formel ? `'${s}` : s).replace(/"/g, '""')}"`;
}).join(";");
