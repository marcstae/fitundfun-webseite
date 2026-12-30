import { mehrzahl } from "../../lib/utils.ts";
import { ganzeWoche, type Person } from "./personen.ts";

/** Was die Lagerleitung nicht übersehen darf. Alles Übliche bleibt still. */
export function besonderes(personen: Person[], lager: { von: string; bis: string }): string[] {
  const n = (wahl: (p: Person) => unknown) => personen.filter(wahl).length;
  return [
    [n((p) => p.allergien), "Allergie", "Allergien"],
    [n((p) => p.vegetarisch), "vegetarisch", "vegetarisch"],
    [n((p) => !ganzeWoche(p, lager)), "teilweise da", "teilweise da"],
    [n((p) => p.leiter), "potenzieller Leiter", "potenzielle Leiter"],
    [n((p) => p.preis), "mit eigenem Preis", "mit eigenem Preis"],
  ].filter(([anzahl]) => anzahl).map(([anzahl, eins, viele]) => mehrzahl(Number(anzahl), String(eins), String(viele)));
}
