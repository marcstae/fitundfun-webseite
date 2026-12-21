import "server-only";
import type PocketBase from "pocketbase";
import { cookies } from "next/headers";
import { FAMILY_ACCESS_COOKIE, hasFamilyAccess, mitFamilienkonto } from "@/features/auth/family-access";
import { pbRequest } from "@/lib/pb";
import type { DokumentRecord, FotoalbumRecord, LagerRecord } from "@/lib/pb-types";
import { archivfotos } from "@/features/lager/archivfotos";

export async function getDokumenteForLager(lager: LagerRecord) {
  const cookieStore = await cookies();
  const laden = async (pb: PocketBase, accessGranted: boolean) => {
    const filter = pb.filter("lager = {:id}", { id: lager.id });
    const [items, albums, archiv] = await Promise.all([
      pb.collection("dokumente").getFullList<DokumentRecord>({ filter, sort: "sort,name" }),
      pb.collection("fotoalben").getList<FotoalbumRecord>(1, 1, { filter, fields: accessGranted ? "id,url,lager" : "id" }),
      archivfotos(pb, lager, accessGranted),
    ]);
    return {
      items: items.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
      fotoalbum: accessGranted ? albums.items[0] ?? null : null,
      hasProtectedPhoto: !!albums.items[0],
      archiv,
      accessGranted,
    };
  };
  const session = pbRequest(cookieStore.toString());
  if (session.authStore.isValid) {
    try {
      return await laden(session, true);
    } catch (e) {
      if ((e as { status?: number })?.status !== 401) console.error("Lager-Vorschau nicht verfügbar", e);
    }
  }
  try {
    const familyAccess = await hasFamilyAccess(cookieStore.get(FAMILY_ACCESS_COOKIE)?.value);
    return await mitFamilienkonto((pb) => laden(pb, familyAccess));
  } catch (e) {
    console.error("Familienkonto nicht erreichbar, nur öffentliche Dokumente anzeigen", e);
    return laden(pbRequest(), false).catch(() => null);
  }
}
