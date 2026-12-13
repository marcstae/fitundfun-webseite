import { type Auswertung } from "./typen.ts";
import { zuerichTag, tagPlus, saisonJahr, tageZwischen, montag } from "./zeitraum.ts";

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

const ZUERICH_STUNDE = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" });
/**
 * Wochentag (0 = Montag) × Stunde in Schweizer Zeit aus Tag (Schweizer Datum) und UTC-Stunde.
 * ponytail: Abstand zu UTC je Tag mittags bestimmt; in der Nacht der Zeitumstellung um eine Stunde daneben.
 */
export function heatmap(stunden: { tag: string; stunde: number; besucher: number }[]): number[][] {
  const raster = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const s of stunden) {
    const mittag = new Date(`${s.tag}T12:00:00Z`);
    const abstand = Number(ZUERICH_STUNDE.format(mittag)) - 12;
    const wochentag = (mittag.getUTCDay() + 6) % 7;
    raster[wochentag][(s.stunde + abstand + 24) % 24] += s.besucher;
  }
  return raster;
}

const KENNZAHLEN = ["besucher", "seitenaufrufe", "downloads", "freischaltungen", "handy"] as const;
export type Kennzahl = (typeof KENNZAHLEN)[number];
export type Balken = { von: string; bis: string } & Record<Kennzahl, number>;

/** Lückenlos pro Tag; über 60 Tage pro Woche (ab Montag) gebündelt, damit die Säulen lesbar bleiben. */
export function verlauf(tage: ({ tag: string } & Partial<Record<Kennzahl, number>>)[], von: string, bis: string): Balken[] {
  const proTag = new Map(tage.map((t) => [t.tag, t]));
  const alle: Balken[] = [];
  for (let tag = von; tag <= bis; tag = tagPlus(tag, 1)) {
    const t = proTag.get(tag);
    alle.push({ von: tag, bis: tag, ...(Object.fromEntries(KENNZAHLEN.map((k) => [k, t?.[k] ?? 0])) as Record<Kennzahl, number>) });
  }
  if (alle.length <= 60) return alle;
  const wochen: Balken[] = [];
  for (const t of alle) {
    const montag = new Date(`${t.von}T00:00:00Z`).getUTCDay() === 1;
    const letzte = wochen.at(-1);
    if (!letzte || montag) wochen.push({ ...t });
    else {
      letzte.bis = t.bis;
      for (const k of KENNZAHLEN) letzte[k] += t[k];
    }
  }
  return wochen;
}

export type Punkt = { von: string; bis: string; besucher: number; downloads: number };
/**
 * Langzeit: pro Tag; über 60 Tage pro Woche mit den eindeutigen Besuchern der Woche (aus «wochen»,
 * nicht die Summe der Tage: wer an drei Tagen kommt, ist ein Besucher).
 */
export function langzeit(d: { tage: Parameters<typeof verlauf>[0]; wochen: Auswertung["wochen"] }, von: string, bis: string): Punkt[] {
  const balken = verlauf(d.tage, von, bis);
  const proWoche = new Map(d.wochen.map((w) => [w.montag, w]));
  return balken.map((b) => {
    const w = b.von === b.bis ? b : proWoche.get(montag(b.von));
    return { von: b.von, bis: b.bis, besucher: w?.besucher ?? 0, downloads: w?.downloads ?? 0 };
  });
}

export type Stunde = { tag: string; stunde: number; tagName: string; label: string; besucher: number; downloads: number };
/** Die letzten 48 Stunden bis und mit der laufenden, in Schweizer Zeit beschriftet. */
export function letzte48(zeilen: Auswertung["letzte48"], jetzt = new Date()): Stunde[] {
  const proStunde = new Map(zeilen.map((z) => [z.stunde, z]));
  const ende = Math.floor(jetzt.getTime() / 3600000) * 3600000;
  const heute = zuerichTag(jetzt);
  return Array.from({ length: 48 }, (_, i) => {
    const zeit = new Date(ende - (47 - i) * 3600000);
    const z = proStunde.get(zeit.toISOString().slice(0, 13).replace("T", " "));
    const tag = zuerichTag(zeit);
    const stunde = Number(ZUERICH_STUNDE.format(zeit));
    const tagName = tag === heute ? "Heute" : tag === tagPlus(heute, -1) ? "Gestern" : "Vorgestern";
    return { tag, stunde, tagName, label: `${tagName} ${stunde}–${stunde + 1} Uhr`, besucher: z?.besucher ?? 0, downloads: z?.downloads ?? 0 };
  });
}

export type Tagesname = { name: string; von: number; rechts: boolean };
/**
 * Tagesnamen unter den 48 Stunden, je am Tagesbeginn. Ein angebrochener erster Tag erst ab 12 Stunden (sonst
 * stösst «Vorgestern» an «Gestern»); «Heute» unter 12 Stunden rechtsbündig, dann ohne «jetzt».
 */
export function tagesnamen(stunden: Pick<Stunde, "tagName">[]): { namen: Tagesname[]; jetzt: boolean } {
  const tage: { name: string; von: number; laenge: number }[] = [];
  stunden.forEach((s, i) => {
    const t = tage.at(-1);
    if (t?.name === s.tagName) t.laenge++;
    else tage.push({ name: s.tagName, von: i, laenge: 1 });
  });
  const jetzt = (tage.at(-1)?.laenge ?? 0) >= 12;
  const namen = tage.flatMap((t, i) => (i === 0 && t.laenge < 12 ? [] : [{ name: t.name, von: t.von, rechts: i === tage.length - 1 && !jetzt }]));
  return { namen, jetzt };
}
