import { editorPB } from "@/features/auth/admin-auth";
import { archivfotos } from "./archivfotos";
import type { DokumentRecord, LagerRecord, FotoalbumRecord } from "@/lib/pb-types";

export async function lagerListe() {
  const pb = await editorPB();
  return pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" });
}

export async function lagerBearbeiten(id: string) {
  const pb = await editorPB();
  if (!/^[a-z0-9]{15}$/.test(id)) return null;
  const filter = pb.filter("lager = {:id}", { id });
  const [lager, dokumente, albums] = await Promise.all([
    pb.collection("lager").getFullList<LagerRecord>({ filter: pb.filter("id = {:id}", { id }) }).then(([l]) => l),
    pb.collection("dokumente").getFullList<DokumentRecord>({ filter, sort: "sort,name" }),
    pb.collection("fotoalben").getList<FotoalbumRecord>(1, 1, { filter }),
  ]);
  if (!lager) return null;
  const { bilder } = await archivfotos(pb, lager, true);
  return { lager, dokumente, fotoalbum: albums.items[0] ?? null, fotos: bilder };
}
