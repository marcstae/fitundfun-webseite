import { stufeFuer, stufenText, type Tarife } from "../planung/tarife.ts";
import { formatTag } from "../../lib/datum.ts";
import { alterAm, istOffen, NIVEAU, skitage, SPORT, tage, type Person } from "./personen.ts";

const TAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const kurz = (tag: string) => TAG[new Date(tag).getUTCDay()];

/** Stand der Anmeldung in einem Satz, für Liste und Übersicht. */
export function fensterText(fenster: { ab: string; bis: string } | null, status: string, heute: string): string {
  if (!fenster?.ab) return "Die Anmeldung ist noch nicht eingerichtet.";
  if (istOffen(fenster, heute)) return status === "veroeffentlicht" ? `Offen bis ${formatTag(fenster.bis)}` : "Offen, sobald das Lager veröffentlicht ist";
  return heute < fenster.ab ? `Öffnet am ${formatTag(fenster.ab)}` : `Geschlossen seit ${formatTag(fenster.bis)}`;
}

const NIVEAUS = Object.keys(NIVEAU) as (keyof typeof NIVEAU)[];
const voll = (p: Person) => `${p.vorname} ${p.nachname}`;

/** Was die Lagerleitung für Betten, Skipass-Bestellung, Gruppen und Küche braucht. */
export function zusammenzug(personen: Person[], lager: { von: string; bis: string }, tarife: Tarife | null) {
  const skipaesse = new Map<string, { stufe: string; tage: number; zeitraum: string; anzahl: number }>();
  for (const p of personen) {
    const n = skitage(p);
    if (!n) continue;
    const stufe = tarife && stufeFuer(tarife.skipass, alterAm(p.geburtsdatum, lager.von), p.ausweis);
    const zeile = { stufe: stufe ? stufenText(stufe) : "Ohne Tarif", tage: n, zeitraum: `${kurz(p.skipass_von)}${n > 1 ? `–${kurz(p.skipass_bis)}` : ""}`, anzahl: 0 };
    const key = JSON.stringify(zeile);
    skipaesse.set(key, skipaesse.get(key) ?? zeile);
    skipaesse.get(key)!.anzahl++;
  }
  return {
    personen: personen.length,
    /** Übernachtungen je Nacht, damit Teilwochen in der Küchen- und Bettenplanung stimmen. */
    naechte: tage(lager.von, lager.bis).slice(0, -1).map((tag) => ({ tag: kurz(tag), anzahl: personen.filter((p) => p.anreise <= tag && tag < p.abreise).length })),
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
