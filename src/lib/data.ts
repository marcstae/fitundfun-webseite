import { sichtbarerKontakt } from "./inhaltsseiten";
import type PocketBase from "pocketbase";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { mitFamilienkonto } from "./family-access";
import { pickNeustesFotoalbum } from "../features/lager/auswahl.ts";
import { letzteSchneemessung } from "../features/lager/schnee.ts";
import { pbRequest } from "./pb";
import type {
  DokumentRecord,
  FotoalbumRecord,
  EinstellungenRecord,
  KontaktgruppeRecord,
  KontaktRecord,
  LagerRecord,
  LinkRecord,
  SeiteRecord,
} from "./pb-types";

export async function getAktuellesLager(): Promise<LagerRecord | null> {
  const all = await getLager();
  return all.find((lager) => lager.status === "veroeffentlicht") ?? null;
}

// Öffentliche Seiten nutzen ISR. Innerhalb eines Renderdurchlaufs teilen Layout und Seite
// die Abfragen. Kein zweiter persistenter Cache mit eigenen Ablaufzeiten und alten Datensatz-IDs.
async function listAll<T>(collection: string, sort = "") {
  try {
    return await pbRequest().collection(collection).getFullList<T>({ sort });
  } catch (error) {
    // Der Docker-Build läuft ohne PocketBase. Laufzeitfehler dürfen keine leere Seite festschreiben.
    if (process.env.NEXT_PHASE === "phase-production-build") return [];
    throw error;
  }
}

export const getLager = cache(() => listAll<LagerRecord>("lager", "-jahr"));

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

export const getLinks = cache(() => listAll<LinkRecord>("links", "sort"));

export function getKontaktgruppen() {
  return mitFamilienkonto((pb) => pb.collection("kontaktgruppen").getFullList<KontaktgruppeRecord>({ sort: "sort,name" }));
}

// Schutzkennzeichen können jederzeit wechseln. Nur die für diesen Aufruf sichtbaren Felder herausgeben.
export async function getKontakte(zugang: boolean) {
  const kontakte = await mitFamilienkonto((pb) => pb.collection("kontakte").getFullList<KontaktRecord>({ sort: "sort" }));
  return kontakte.map((k) => sichtbarerKontakt(k, zugang));
}

const getSeiten = cache(() => listAll<SeiteRecord>("seiten", "slug"));

export const getEinstellungen = cache(async () => {
  const [einstellungen] = await listAll<EinstellungenRecord>("einstellungen");
  return einstellungen ?? null;
});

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

export async function getDokumenteForLager(lagerId: string, authCookie = "", familyAccess = false) {
  const laden = async (pb: PocketBase, accessGranted: boolean) => {
    const filter = pb.filter("lager = {:id}", { id: lagerId });
    const [items, albums] = await Promise.all([
      pb.collection("dokumente").getFullList<DokumentRecord>({ filter, sort: "sort,name" }),
      pb.collection("fotoalben").getList<FotoalbumRecord>(1, 1, { filter, fields: accessGranted ? "id,url,lager" : "id" }),
    ]);
    return {
      items: items.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
      fotoalbum: accessGranted ? albums.items[0] ?? null : null,
      hasProtectedPhoto: !!albums.items[0],
      accessGranted,
    };
  };
  const session = authCookie ? pbRequest(authCookie) : null;
  if (session?.authStore.isValid) {
    try {
      return await laden(session, true);
    } catch (e) {
      if ((e as { status?: number })?.status !== 401) console.error("Lager-Vorschau nicht verfügbar", e);
    }
  }
  try {
    return await mitFamilienkonto((pb) => laden(pb, familyAccess));
  } catch (e) {
    console.error("Familienkonto nicht erreichbar, nur öffentliche Dokumente anzeigen", e);
    return laden(pbRequest(), false);
  }
}

export async function getSeite(slug: string): Promise<SeiteRecord | null> {
  const all = await getSeiten();
  return all.find((s) => s.slug === slug) ?? null;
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
