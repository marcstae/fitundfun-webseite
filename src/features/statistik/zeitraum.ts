const DATUM = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", timeZone: "UTC" });
/** «8. Dez.» für einen Tag YYYY-MM-DD. */
export const kurzDatum = (tag: string) => DATUM.format(new Date(`${tag}T00:00:00Z`));

const TAG = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" });
/** Kalendertag in der Schweiz als YYYY-MM-DD. */
export const zuerichTag = (datum = new Date()) => TAG.format(datum);

export function tagPlus(tag: string, tage: number): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
}

/** Gleitende Zeiträume bis heute und «Alle»; dazu kommen die Saisons (siehe zeitraum). */
export const ZEITRAEUME = [
  { key: "24h", label: "24 Std.", tage: 1 },
  { key: "48h", label: "48 Std.", tage: 2 },
  { key: "7", label: "7 Tage", tage: 7 },
  { key: "30", label: "30 Tage", tage: 30 },
  { key: "12m", label: "12 Monate", tage: 365 },
  { key: "alle", label: "Alle", tage: 0 },
] as const;

/** Startjahr der Saison, in der ein Tag liegt. Eine Saison läuft vom 1. Oktober bis 30. September. */
export function saisonJahr(tag: string): number {
  const [jahr, monat] = tag.split("-").map(Number);
  return monat >= 10 ? jahr : jahr - 1;
}
export const saisonName = (jahr: number) => `${jahr}/${String(jahr + 1).slice(2)}`;

/** Tage von a bis b (b − a), beide YYYY-MM-DD. */
export const tageZwischen = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export type Zeitraum = { key: string; von: string; bis: string; fenster?: { ab: number; ende: number; minuten: 15 | 30 } };

/** 96 Viertel- bzw. Halbstunden einschliesslich der laufenden. Ende exklusiv. */
export function stundenFenster(key: "24h" | "48h", jetzt: number) {
  const minuten = key === "24h" ? 15 : 30;
  const schritt = minuten * 60_000;
  const ende = (Math.floor(jetzt / schritt) + 1) * schritt;
  const ab = ende - 96 * schritt;
  return { key, von: zuerichTag(new Date(ab)), bis: zuerichTag(new Date(ende - 1)), fenster: { ab, ende, minuten } } as const;
}

/**
 * Gewählter Zeitraum aus ?zeitraum=: 24h, 48h, 7, 30, 12m, alle oder saison-2025 (saison = die laufende).
 * Saisons enden am 30. September, die laufende heute. Unbekanntes: 30 Tage. «Alle» fragt ab 2000 ab;
 * die Abfrage setzt den Beginn danach auf den ältesten Eintrag (erst mit der Antwort bekannt).
 */
export function zeitraum(param: string | undefined, heute = zuerichTag(), jetzt = Date.now()): Zeitraum {
  if (param === "24h" || param === "48h") return stundenFenster(param, jetzt);
  if (param === "alle") return { key: "alle", von: "2000-01-01", bis: heute };
  const jahr = param === "saison" ? saisonJahr(heute) : Number(/^saison-(\d{4})$/.exec(param ?? "")?.[1]);
  if (jahr >= 2000 && jahr <= saisonJahr(heute)) {
    const ende = `${jahr + 1}-09-30`;
    return { key: `saison-${jahr}`, von: `${jahr}-10-01`, bis: ende < heute ? ende : heute };
  }
  const z = ZEITRAEUME.find((x) => x.key === param) ?? ZEITRAEUME.find((x) => x.key === "30")!;
  return { key: z.key, von: tagPlus(heute, -(z.tage - 1)), bis: heute };
}

/** Saisons mit Daten, neueste zuerst: ab der Saison des ältesten Eintrags bis zur laufenden. */
export function saisons(aeltesterTag: string, heute = zuerichTag()): number[] {
  const bis = saisonJahr(heute);
  const von = aeltesterTag ? Math.min(saisonJahr(aeltesterTag), bis) : bis;
  return Array.from({ length: bis - von + 1 }, (_, i) => bis - i);
}

/**
 * Aufbewahrung in ganzen Saisons: die laufende und so viele abgeschlossene davor ("1", "2", "5");
 * leer = 2, damit immer zwei vollständige Saisons zu sehen sind. Gleiche Regel in pb_hooks/statistik.js.
 * Gibt die älteste Saison zurück, die bleibt, oder null bei «unbegrenzt».
 */
export function aeltesteSaison(wert: string | undefined, heute = zuerichTag()): number | null {
  if (wert === "unbegrenzt") return null;
  return saisonJahr(heute) - (Number(wert) || 2);
}

/** Nur warnen, wenn bei dieser Wahl bereits erfasste Tage wegfallen. */
export function aufbewahrungsWarnung(wert: string, aeltester: string, heute: string): string {
  const bleibt = aeltesteSaison(wert, heute);
  return aeltester && bleibt !== null && saisonJahr(aeltester) < bleibt
    ? `Saisons vor ${saisonName(bleibt)} werden heute Nacht endgültig gelöscht.`
    : "";
}

/**
 * Womit der Zeitraum verglichen wird: eine Saison mit der Vorsaison bis zum gleichen Tag (abgeschlossen:
 * ganz), sonst mit dem gleich langen Zeitraum direkt davor.
 */
export function vergleichsZeitraum(z: Zeitraum): Zeitraum & { label: string } {
  if (z.fenster) {
    const key = z.fenster.minuten === 15 ? "24h" : "48h";
    return { ...stundenFenster(key, z.fenster.ab - 1), label: key === "24h" ? "24 Std. davor" : "48 Std. davor" };
  }
  const saison = /^saison-(\d{4})$/.exec(z.key);
  if (saison) {
    const vor = Number(saison[1]) - 1;
    const von = `${vor}-10-01`;
    return { key: `saison-${vor}`, von, bis: tagPlus(von, tageZwischen(z.von, z.bis)), label: `Vorsaison ${saisonName(vor)}` };
  }
  const laenge = tageZwischen(z.von, z.bis) + 1;
  return { key: "vorher", von: tagPlus(z.von, -laenge), bis: tagPlus(z.von, -1), label: laenge === 1 ? "Vortag" : `${laenge} Tage davor` };
}

/** Veränderung in Prozent (gerundet); null, wenn es vorher nichts gab. */
export const veraenderung = (aktuell: number, vorher: number) => (vorher > 0 ? Math.round(((aktuell - vorher) / vorher) * 100) : null);

/** Montag der Woche eines Tages (YYYY-MM-DD). */
export function montag(tag: string): string {
  return tagPlus(tag, -((new Date(`${tag}T00:00:00Z`).getUTCDay() + 6) % 7));
}
