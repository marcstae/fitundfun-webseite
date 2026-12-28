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

function zaehlen(liste: string[]): [text: string, anzahl: number][] {
  const n = new Map<string, number>();
  for (const x of liste) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Was die Lagerleitung für Küche, Skipass-Bestellung und Gruppen braucht. */
export function zusammenzug(personen: Person[], lager: { von: string; bis: string }, tarife: Tarife | null) {
  const mitSkipass = personen.filter((p) => skitage(p));
  return {
    personen: personen.length,
    vegetarisch: personen.filter((p) => p.vegetarisch).length,
    allergien: personen.filter((p) => p.allergien).map((p) => `${p.vorname} ${p.nachname}: ${p.allergien}`),
    leiter: personen.filter((p) => p.leiter).map((p) => `${p.vorname} ${p.nachname}${p.sport ? ` (${SPORT[p.sport]})` : ""}`),
    /** Übernachtungen je Nacht, damit Teilwochen in der Küchen- und Bettenplanung stimmen. */
    naechte: tage(lager.von, lager.bis).slice(0, -1).map((tag) => [kurz(tag), personen.filter((p) => p.anreise <= tag && tag < p.abreise).length] as [string, number]),
    gruppen: zaehlen(personen.filter((p) => p.sport).map((p) => `${SPORT[p.sport as keyof typeof SPORT]}${p.niveau ? ` ${NIVEAU[p.niveau].toLowerCase()}` : ""}`)),
    skipaesse: zaehlen(mitSkipass.map((p) => {
      const n = skitage(p), stufe = tarife && stufeFuer(tarife.skipass, alterAm(p.geburtsdatum, lager.von), p.ausweis);
      return `${stufe ? `${stufenText(stufe)}, ` : ""}${n} ${n === 1 ? "Tag" : "Tage"} (${kurz(p.skipass_von)}${n > 1 ? `–${kurz(p.skipass_bis)}` : ""})`;
    })),
  };
}

/** Eine Zeile für Excel: Semikolon, Anführungszeichen, und nichts, was Excel als Formel ausführt. */
export const csvZeile = (werte: (string | number | boolean)[]) => werte.map((w) => {
  const s = typeof w === "boolean" ? (w ? "ja" : "") : String(w);
  const formel = typeof w === "string" && /^[=+\-@\t\r]/.test(s) && !/^\+[\d\s]+$/.test(s); // Telefonnummern sind harmlos
  return `"${(formel ? `'${s}` : s).replace(/"/g, '""')}"`;
}).join(";");
