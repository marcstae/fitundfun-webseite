import { herkunftName } from "./herkunft.ts";
import { pbZeit } from "./formatierung.ts";
import { type Spur, type BesuchSpur } from "./typen.ts";

/** Ereignisse je Besucher, die früheste Person zuerst. */
export function besucheGruppieren(ereignisse: BesuchSpur[]) {
  const je = Map.groupBy(ereignisse, (e) => e.besucher);
  return [...je.entries()]
    .map(([besucher, liste]) => ({ besucher, ereignisse: liste, erster: liste[0].created, letzter: liste.at(-1)!.created }))
    .sort((a, b) => a.erster.localeCompare(b.erster));
}

/** Eine Zeile im Verlauf: ein Ereignis, gleiche direkt hintereinander zusammen («2×»), oder eine Pause. */
export type Zeile<T extends Spur = Spur> = { art: Spur["typ"]; ereignisse: T[] } | { art: "pause"; minuten: number };

/**
 * Verlauf in Zeilen, der Reihe nach (zum Anzeigen umdrehen: neueste zuoberst). Eine Zeile je Ereignis, einheitlich;
 * nur dasselbe direkt hintereinander (gleiche Seite, gleiches Dokument, gleiche Passwort-Eingabe) zählt in einer
 * Zeile mit (Neuladen, Safari lädt PDFs doppelt). Ab «pauseAb» Minuten Abstand steht eine Pause dazwischen.
 */
export function ereignisZeilen<T extends Spur>(liste: T[], pauseAb = 10): Zeile<T>[] {
  const aus: Zeile<T>[] = [];
  liste.forEach((e, i) => {
    const minuten = i ? Math.round((pbZeit(e.created).getTime() - pbZeit(liste[i - 1].created).getTime()) / 60000) : 0;
    if (minuten >= pauseAb) aus.push({ art: "pause", minuten });
    const letzte = aus.at(-1);
    const gruppe = letzte?.art === "pause" ? undefined : letzte?.ereignisse;
    const vorher = gruppe?.[0];
    if (vorher && vorher.besucher === e.besucher && vorher.typ === e.typ && vorher.pfad === e.pfad && vorher.dokument === e.dokument &&
        herkunftName(vorher.herkunft) === herkunftName(e.herkunft)) gruppe.push(e);
    else aus.push({ art: e.typ, ereignisse: [e] });
  });
  return aus;
}

type Besuchsgruppe = ReturnType<typeof besucheGruppieren>[number];
/**
 * Haushalte eines Tages: Personen (Geräte) mit derselben IP im selben Kanton zusammen, sonst allein. Neueste
 * Aktivität zuerst. ponytail: Mobilfunk teilt IPs (CGNAT); selten landen so Fremde im selben Haushalt.
 */
export function haushalte(gruppen: Besuchsgruppe[], info: Map<string, { ip: string; region: string }>) {
  const je = Map.groupBy(gruppen, ({ besucher }) => {
    const infoPerson = info.get(besucher);
    return infoPerson?.ip ? `${infoPerson.ip}|${infoPerson.region}` : besucher;
  });
  return [...je.values()]
    .map((mitglieder) => {
      const ereignisse = mitglieder.flatMap((m) => m.ereignisse).sort((a, b) => a.created.localeCompare(b.created));
      return { schluessel: mitglieder[0].besucher, mitglieder, ereignisse, erster: ereignisse[0].created, letzter: ereignisse.at(-1)!.created };
    })
    .sort((a, b) => b.letzter.localeCompare(a.letzter));
}
