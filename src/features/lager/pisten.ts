import { tageBis } from "../../lib/datum.ts";
import type { LagerRecord } from "../../lib/pb-types.ts";

const BERICHT_URL = "https://api.surselva.info/de/wintersportbericht/berichte/winterbericht";
const INTERVALL = 5 * 60_000;

type Zahlen = { pisten: number; pistenOffen: number; anlagen: number; anlagenOffen: number };
export type Pistenbericht = { zahlen: Zahlen | null; abgerufen: number; aktualisierenAb: number };

export function pistenInBrigels(daten: unknown): Zahlen | null {
  if (!daten || typeof daten !== "object" || !("content" in daten) || !Array.isArray(daten.content)) return null;
  const bericht = daten.content.find((block) => block?.type === "spotsanity_reports");
  const gebiete = bericht?.content?.items?.liftsAndSlopes;
  if (bericht?.plugin?.isOutOfSeason !== false || !Array.isArray(gebiete)) return null;
  // Die Summen zählen jede Piste einmal, auch wenn mehrere Lifte dorthin führen.
  const ort = gebiete.find((gebiet) => gebiet?.facetId === "breil-brigels");
  if (!ort) return null;
  const {
    numberSlopes: pisten, numberSlopesOpen: pistenOffen,
    numberLifts: anlagen, numberLiftsOpen: anlagenOffen,
  } = ort;
  if (![pisten, pistenOffen, anlagen, anlagenOffen].every(Number.isSafeInteger)) return null;
  if (pisten < 1 || pistenOffen < 0 || pistenOffen > pisten) return null;
  if (anlagen < 1 || anlagenOffen < 0 || anlagenOffen > anlagen) return null;
  return { pisten, pistenOffen, anlagen, anlagenOffen };
}

async function abrufen() {
  const res = await fetch(BERICHT_URL, { cache: "no-store", signal: AbortSignal.timeout(2000) });
  if (!res.ok) throw new Error(`Surselva-Abfrage fehlgeschlagen: ${res.status}`);
  const zahlen = pistenInBrigels(await res.json());
  if (!zahlen) throw new Error("Keine aktuellen Betriebszahlen für Breil/Brigels");
  return zahlen;
}

let abruf: Promise<Zahlen | null> | undefined;
let abgerufen = 0;

export async function getPistenbericht(lager: Pick<LagerRecord, "status" | "datum_von" | "datum_bis">): Promise<Pistenbericht | null> {
  if (lager.status !== "veroeffentlicht" || !lager.datum_von || !lager.datum_bis) return null;
  const jetzt = Date.now();
  const heute = new Date(jetzt);
  if (!(tageBis(lager.datum_von, heute) <= 0 && tageBis(lager.datum_bis, heute) >= 0)) return null;

  if (!abruf || jetzt >= abgerufen + INTERVALL) {
    abgerufen = jetzt;
    abruf = abrufen().catch((fehler) => {
      console.warn("fitundfun: Pistenbericht nicht verfügbar", fehler);
      return null;
    });
  }
  return { zahlen: await abruf, abgerufen, aktualisierenAb: abgerufen + INTERVALL };
}
