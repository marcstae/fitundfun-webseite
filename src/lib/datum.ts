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

/** "30. Jan – 6. Feb 2027" — de-CH, ohne führende Null beim Tag. */
export function formatDateRange(von: string | Date, bis: string | Date): string {
  const a = asDate(von);
  const b = asDate(bis);
  return `${a.getUTCDate()}. ${NB[a.getUTCMonth()]} – ${b.getUTCDate()}. ${NB[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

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

/** Ganze Tage vom heutigen Zürcher Kalendertag bis zum Datum (negativ = vorbei). */
export function tageBis(datum: string | Date, jetzt: Date = new Date()): number {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" })
    .format(jetzt)
    .split("-")
    .map(Number);
  const ziel = asDate(datum);
  const zielTag = Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth(), ziel.getUTCDate());
  return Math.round((zielTag - Date.UTC(y, m - 1, d)) / 86_400_000);
}

export function isoToDateInput(d: string | Date): string {
  return asDate(d).toISOString().slice(0, 10);
}
