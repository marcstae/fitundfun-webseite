import { netz } from "./ip.ts";

const zaehler = new Map<string, { anzahl: number; bis: number }>();

/**
 * Mehr als `erlaubt` Anfragen pro Stunde vom selben Anschluss?
 * ponytail: im Speicher, je Prozess. Reicht gegen Unfug bei einem einzigen Webserver, sonst in die Datenbank.
 */
export function zuViele(wofuer: string, ip: string, erlaubt: number): boolean {
  const jetzt = Date.now(), schluessel = `${wofuer} ${netz(ip)}`, alt = zaehler.get(schluessel);
  if (!alt || alt.bis < jetzt) {
    // Nur den ältesten Eintrag: Alles zu leeren, höbe auch laufende Sperren auf.
    if (zaehler.size >= 5000) zaehler.delete(zaehler.keys().next().value!);
    zaehler.set(schluessel, { anzahl: 1, bis: jetzt + 3_600_000 });
    return false;
  }
  return ++alt.anzahl > erlaubt;
}
