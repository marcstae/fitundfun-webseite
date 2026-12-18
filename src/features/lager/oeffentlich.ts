import type PocketBase from "pocketbase";
import { mitFamilienkonto } from "@/features/auth/family-access";
import { pickNeustesFotoalbum } from "./auswahl.ts";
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
