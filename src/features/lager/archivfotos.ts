import "server-only";
import type PocketBase from "pocketbase";
import type { Archivfoto, LagerRecord } from "@/lib/pb-types";
import { hatFotoarchiv } from "./auswahl";

/** Bei gesperrtem Album verlässt auch keine Bild-ID den Server. */
export async function archivfotos(pb: PocketBase, lager: LagerRecord, freigeschaltet: boolean) {
  if (!hatFotoarchiv(lager)) return { bilder: [], gesperrt: false };
  const filter = pb.filter("lager = {:id}", { id: lager.id });
  const fotos = pb.collection("archivfotos");
  if (!freigeschaltet) {
    const { items } = await fotos.getList(1, 1, { filter, fields: "id", skipTotal: true });
    return { bilder: [], gesperrt: items.length > 0 };
  }
  const bilder = await fotos.getFullList<Archivfoto>({ filter, sort: "created,bild", fields: "id,gruppe" });
  return { bilder, gesperrt: false };
}
