const NB = [
  "Jan",
  "Feb",
  "Mär",
  "Apr",
  "Mai",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Okt",
  "Nov",
  "Dez",
];
const NB_LONG = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

// Lagerdaten sind reine Kalendertage, gespeichert als UTC-Mitternacht. Deshalb überall
// UTC lesen, sonst verschiebt sich das Datum westlich von UTC um einen Tag.
const asDate = (d: string | Date) => (typeof d === "string" ? new Date(d) : d);

/** Gemeinsame Regeln für Entwürfe, veröffentlichte und historische Lager. */
export function lagerzeitFehler(jahr: number, von: string, bis: string, oeffentlich = false) {
  if (!Number.isInteger(jahr) || jahr < 1900 || jahr > 2100) return "Bitte ein ganzes Lagerjahr von 1900 bis 2100 eingeben.";
  if (!von && !bis) return oeffentlich ? "Vor dem Veröffentlichen braucht das Lager einen Zeitraum." : null;
  if (!von || !bis) return "Bitte Start- und Enddatum gemeinsam ausfüllen oder beide leer lassen.";
  if (bis < von) return "Das Enddatum darf nicht vor dem Startdatum liegen.";
  if (![von, bis].some((datum) => datum.startsWith(jahr + "-"))) {
    return "Das Lagerjahr muss zum Start- oder Enddatum passen. Bitte Jahr oder Zeitraum anpassen.";
  }
  return null;
}

/** "30. Jan – 6. Feb 2027" — de-CH, ohne führende Null beim Tag. */
export function formatDateRange(von: string | Date, bis: string | Date): string {
  const a = asDate(von);
  const b = asDate(bis);
  const startjahr = a.getUTCFullYear() === b.getUTCFullYear() ? "" : ` ${a.getUTCFullYear()}`;
  return `${a.getUTCDate()}. ${NB[a.getUTCMonth()]}${startjahr} – ${b.getUTCDate()}. ${NB[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
/** «Sa» für einen Kalendertag */
export const wochentag = (tag: string) => WOCHENTAG[new Date(tag).getUTCDay()];

/** Kurzform für den Lagerpass. Das Jahr steht bereits im Titel. */
export function formatDateRangeWithDays(von: string | Date, bis: string | Date): string {
  const a = asDate(von);
  const b = asDate(bis);
  const start = `${WOCHENTAG[a.getUTCDay()]} ${a.getUTCDate()}.`;
  const ende = `${WOCHENTAG[b.getUTCDay()]} ${b.getUTCDate()}.`;
  if (a.getUTCFullYear() !== b.getUTCFullYear()) {
    return `${start} ${NB[a.getUTCMonth()]} ${a.getUTCFullYear()} – ${ende} ${NB[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
  }
  if (a.getUTCMonth() === b.getUTCMonth()) return `${start} – ${ende} ${NB_LONG[b.getUTCMonth()]}`;
  return `${start} ${NB[a.getUTCMonth()]} – ${ende} ${NB[b.getUTCMonth()]}`;
}

/** Für Dokumente und Mails: «5. – 12. Februar 2028», über den Monatswechsel «31. Januar – 7. Februar 2026». */
export function formatZeitraum(von: string | Date, bis: string | Date): string {
  const a = asDate(von), b = asDate(bis);
  const ende = `${b.getUTCDate()}. ${NB_LONG[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${a.getUTCDate()}. ${NB_LONG[a.getUTCMonth()]} ${a.getUTCFullYear()} – ${ende}`;
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}. – ${ende}` : `${a.getUTCDate()}. ${NB_LONG[a.getUTCMonth()]} – ${ende}`;
}

// Einmal für alle: Das Erzeugen dauert viel länger als das Formatieren, die Statistik ruft es tausendfach auf.
const ZUERICH = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" });
/** Heutiger Kalendertag in der Schweiz als YYYY-MM-DD. */
export const zuerichTag = (jetzt: Date = new Date()) => ZUERICH.format(jetzt);

/** «06.02.2027» */
export const formatTagKurz = (datum: string) => datum.slice(0, 10).split("-").reverse().join(".");

/** «Sa 6. Feb» */
export function formatTagMitWochentag(datum: string | Date): string {
  const d = asDate(datum);
  return `${WOCHENTAG[d.getUTCDay()]} ${d.getUTCDate()}. ${NB[d.getUTCMonth()]}`;
}

/** «Samstag, 6. Februar» */
export function formatTag(datum: string | Date): string {
  return asDate(datum).toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** Wie `formatTag`, für einen Zeitpunkt aus der Datenbank: Kurz nach Mitternacht ist es in UTC noch der Vortag. */
export const formatZeitpunkt = (zeit: string) => formatTag(zuerichTag(new Date(zeit)));

/** Ganze Tage vom heutigen Zürcher Kalendertag bis zum Datum (negativ = vorbei). */
export function tageBis(datum: string | Date, jetzt: Date = new Date()): number {
  const [y, m, d] = zuerichTag(jetzt).split("-").map(Number);
  const ziel = asDate(datum);
  const zielTag = Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth(), ziel.getUTCDate());
  return Math.round((zielTag - Date.UTC(y, m - 1, d)) / 86_400_000);
}

export function isoToDateInput(d: string | Date): string {
  return asDate(d).toISOString().slice(0, 10);
}
