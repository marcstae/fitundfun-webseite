import type PocketBase from "pocketbase";
import { unstable_cache } from "next/cache";
import { mitFamilienkonto } from "@/features/auth/family-access";
import { pickNeustesFotoalbum } from "./auswahl.ts";
import { letzteSchneemessung } from "./schnee.ts";
import { pbRequest } from "@/lib/pb";
import type { FotoalbumRecord, LagerRecord } from "@/lib/pb-types";
import { publicList } from "@/lib/cache";

export async function getAktuellesLager(): Promise<LagerRecord | null> {
  const all = await getLager();
  return all.find((lager) => lager.status === "veroeffentlicht") ?? null;
}

export const getLager = publicList<LagerRecord>("lager", "-jahr");

export async function getNeustesFotoalbum(
  authCookie = "",
  familyAccess = false
): Promise<{
  fotoalbum: FotoalbumRecord | null;
  jahr: number | null;
  hasFotoalbum: boolean;
}> {
  const empty = { fotoalbum: null, jahr: null, hasFotoalbum: false };
  const laden = async (pb: PocketBase, reveal: boolean) => {
    const [albums, lager] = await Promise.all([
      pb.collection("fotoalben").getFullList<FotoalbumRecord>(),
      getLager(),
    ]);
    const latest = pickNeustesFotoalbum(albums, lager);
    return {
      fotoalbum: reveal ? latest?.fotoalbum || null : null,
      jahr: latest?.jahr || null,
      hasFotoalbum: !!latest,
    };
  };

  const request = authCookie ? pbRequest(authCookie) : null;
  if (request?.authStore.isValid) {
    try {
      return await laden(request, true);
    } catch (e) {
      // Seit PocketBase 0.42 gibt ein ungültig gewordenes Admin-Token 401: weiter wie ohne Anmeldung.
      if ((e as { status?: number })?.status !== 401) console.error("fitundfun: Fotoalben mit Admin-Cookie fehlgeschlagen", e);
    }
  }

  try {
    return await mitFamilienkonto((pb) => laden(pb, familyAccess));
  } catch (e) {
    console.error("fitundfun: Fotoalben konnten nicht geladen werden", e);
    return empty;
  }
}

export async function getLagerByJahr(
  jahr: number,
  authCookie = ""
): Promise<LagerRecord | null> {
  if (authCookie) {
    const authenticated = pbRequest(authCookie);
    if (authenticated.authStore.isValid) {
      try {
        return await authenticated
          .collection("lager")
          .getFirstListItem<LagerRecord>(`jahr = ${jahr}`);
      } catch {
        // Ungültige/abgelaufene Sitzung oder kein sichtbarer Datensatz:
        // mit der öffentlichen Sicht fortfahren.
      }
    }
  }
  const all = await getLager();
  return all.find((l) => l.jahr === jahr) ?? null;
}

// SLF-Station Val Miez (TUM2, 2191 m) im Skigebiet Brigels, misst alle 30 Minuten. Ein gemeinsamer
// Cache für alle Besuchenden: höchstens eine SLF-Abfrage pro 30 Minuten, und nur wenn jemand die Seite
// öffnet. Schlägt sie fehl, wird geworfen, damit der letzte gute Wert stehen bleibt.
export const getSchneehoehe = unstable_cache(
  async () => {
    const res = await fetch("https://measurement-api.slf.ch/public/api/imis/station/TUM2/measurements", {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`SLF-Abfrage fehlgeschlagen: ${res.status}`);
    return letzteSchneemessung(await res.json());
  },
  // v2: zwischengespeichert wird der Messwert samt Messzeit, das Alter prüft die Lagerseite.
  ["schneehoehe-tum2-v2"],
  { revalidate: 1800 }
);
