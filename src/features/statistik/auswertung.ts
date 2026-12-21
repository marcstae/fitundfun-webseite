import type { Auswertung, Werte } from "./typen.ts";
import { STUNDE } from "./formatierung.ts";
import { zuerichTag, tagPlus, saisonJahr, tageZwischen, type Zeitraum } from "./zeitraum.ts";

/** Anteile in ganzen Prozent, die zusammen 100 ergeben (grösste Reste zuerst). */
export function anteile(werte: number[]): number[] {
  const summe = werte.reduce((s, w) => s + w, 0);
  if (!summe) return werte.map(() => 0);
  const roh = werte.map((w) => (w / summe) * 100);
  const ganz = roh.map(Math.floor);
  const rest = 100 - ganz.reduce((s, w) => s + w, 0);
  roh.map((r, i) => [r - ganz[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => ganz[i]++);
  return ganz;
}

export interface SaisonKurve {
  jahr: number;
  /** x: Tage relativ zum Lagerbeginn (oder zum 1. Oktober, wenn kein Lager bekannt), y: kumuliert. */
  punkte: { x: number; y: number; tag: string }[];
  amLager: boolean;
}

/** Kumulierte Werte je Saison, ausgerichtet auf den Lagerbeginn der Saison (Lager liegen nicht jedes Jahr gleich). */
export function saisonKurven(
  alleTage: { tag: string; besucher: number; downloads: number }[],
  lagerbeginne: Record<number, string>,
  feld: "besucher" | "downloads",
  heute = zuerichTag()
): SaisonKurve[] {
  const proTag = new Map(alleTage.map((t) => [t.tag, t[feld]]));
  const jahre = [...new Set(alleTage.map((t) => saisonJahr(t.tag)))].sort((a, b) => b - a);
  return jahre.map((jahr) => {
    const start = `${jahr}-10-01`;
    const ende = `${jahr + 1}-09-30` < heute ? `${jahr + 1}-09-30` : heute;
    const anker = lagerbeginne[jahr] ?? start;
    const punkte: SaisonKurve["punkte"] = [];
    let summe = 0;
    for (let tag = start; tag <= ende; tag = tagPlus(tag, 1)) {
      summe += proTag.get(tag) ?? 0;
      punkte.push({ x: tageZwischen(anker, tag), y: summe, tag });
    }
    return { jahr, punkte, amLager: jahr in lagerbeginne };
  });
}

/** Wochentag (0 = Montag) und Stunde in Schweizer Zeit, auch in der Nacht der Zeitumstellung. */
export function heatmap(stunden: Pick<Auswertung["stunden"][number], "zeit" | "besucher">[]): number[][] {
  const raster = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const s of stunden) {
    const tag = zuerichTag(new Date(s.zeit));
    const wochentag = (new Date(tag).getUTCDay() + 6) % 7;
    raster[wochentag][Number(STUNDE.format(s.zeit))] += s.besucher;
  }
  return raster;
}

const NULL = { besucher: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0 };
export type Punkt = Werte & { tag: string; zeit?: number };
export type Messwerte = Pick<Auswertung, "tage" | "stunden" | "fein">;

// Um 00:00 UTC gilt in Zürich noch der Abstand von Mitternacht, auch an beiden Umstellungstagen.
function mitternacht(tag: string) {
  const utc = Date.parse(tag + "T00:00:00Z");
  return utc - Number(STUNDE.format(utc)) * 3600_000;
}

/** Tage bleiben Tageswerte, auch bei «Alle». Stunden bis jetzt, ohne Nullen für die Zukunft. */
export function verlauf(daten: Messwerte, z: Zeitraum, jetzt: number): Punkt[] {
  if (!z.fenster && z.key !== "7" && z.key !== "tag") {
    const tage = new Map(daten.tage.map((t) => [t.tag, t]));
    return Array.from({ length: tageZwischen(z.von, z.bis) + 1 }, (_, i) => {
      const tag = tagPlus(z.von, i);
      return tage.get(tag) ?? { tag, ...NULL };
    });
  }
  const werte = new Map((daten.fein ?? daten.stunden).map((t) => [t.zeit, t]));
  const ab = z.fenster?.ab ?? mitternacht(z.von);
  const ende = z.fenster?.ende ?? Math.min(mitternacht(tagPlus(z.bis, 1)), jetzt + 1);
  const schritt = (z.fenster?.minuten ?? 60) * 60_000;
  const punkte: Punkt[] = [];
  for (let zeit = ab; zeit < ende; zeit += schritt) {
    punkte.push({ tag: zuerichTag(new Date(zeit)), zeit, ...(werte.get(zeit) ?? NULL) });
  }
  return punkte;
}

/** Stunden nach Schweizer Uhrzeit statt nach Position zuordnen, falls eine Woche 23/25-Stunden-Tage hat. */
export function vergleichsPunkte(punkte: Punkt[], davor: Punkt[], minuten: number) {
  if (minuten !== 60 || !davor.length) return davor;
  const schluessel = (p: Punkt, start: string) => tageZwischen(start, p.tag) * 24 + Number(STUNDE.format(p.zeit));
  const nachStunde = new Map(davor.map((p) => [schluessel(p, davor[0].tag), p]));
  return punkte.map((p) => nachStunde.get(schluessel(p, punkte[0].tag)));
}

/** Kleine Mengen in Einerschritten, darüber rund fünf gut lesbare Abschnitte. */
export function skala(max: number) {
  const basis = 10 ** Math.floor(Math.log10(Math.max(1, max / 5)));
  const schritt = max <= 7 ? 1 : [1, 2, 5, 10].map((s) => s * basis).find((s) => s * 6 >= max)!;
  const oben = Math.max(1, Math.ceil(max / schritt)) * schritt;
  return Array.from({ length: oben / schritt + 1 }, (_, i) => i * schritt);
}
