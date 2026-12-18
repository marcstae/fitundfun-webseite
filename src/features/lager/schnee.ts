type Schneemessung = { cm: number; zeit: number };
export type Schneestand = { messung: Schneemessung | null; serverzeit: number; aktualisierenAb: number };

const STATION = "TUM2"; // Val Miez, 2191 m
const INTERVALL = 30 * 60_000;
const MAX_ALTER = 210 * 60_000; // Wie auf der Messwertkarte des SLF.

export function letzteSchneemessung(messungen: unknown, jetzt = Date.now()): Schneemessung | null {
  if (!Array.isArray(messungen)) return null;
  let letzte: Schneemessung | null = null;
  for (const m of messungen) {
    if (m?.station_code !== STATION || typeof m.measure_date !== "string") continue;
    if (!Number.isFinite(m.HS) || m.HS < -0.5) continue;
    const zeit = Date.parse(m.measure_date);
    if (zeit <= jetzt && jetzt - zeit <= MAX_ALTER && (!letzte || zeit > letzte.zeit)) {
      letzte = { cm: Math.max(0, Math.round(m.HS)), zeit };
    }
  }
  return letzte;
}

// ponytail: shortcut: Cache pro Prozess, bei mehreren Web-Instanzen den Stand gemeinsam speichern.
let zuletzt: Schneemessung | null = null;
let naechsterAbruf = 0;
let abruf: Promise<void> | null = null;

async function aktualisieren() {
  const res = await fetch(`https://measurement-api.slf.ch/public/api/imis/station/${STATION}/measurements`, {
    cache: "no-store", signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`SLF-Abfrage fehlgeschlagen: ${res.status}`);
  const neu = letzteSchneemessung(await res.json());
  if (neu && (!zuletzt || neu.zeit >= zuletzt.zeit)) zuletzt = neu;
}

// Auch der erste Besuch nach einer Pause wartet auf die neue Messung. Gleichzeitige Aufrufe teilen sie.
export async function getSchneehoehe(): Promise<Schneestand> {
  if (Date.now() >= naechsterAbruf) {
    abruf ??= aktualisieren()
      .catch((fehler) => console.warn("fitundfun: Schneehöhe nicht verfügbar", fehler))
      .finally(() => {
        naechsterAbruf = Date.now() + INTERVALL;
        abruf = null;
      });
    await abruf;
  }
  const jetzt = Date.now();
  const messung = zuletzt && zuletzt.zeit <= jetzt && jetzt - zuletzt.zeit <= MAX_ALTER ? zuletzt : null;
  const aktualisierenAb = messung ? Math.min(naechsterAbruf, messung.zeit + MAX_ALTER + 1) : naechsterAbruf;
  return { messung, serverzeit: jetzt, aktualisierenAb };
}
