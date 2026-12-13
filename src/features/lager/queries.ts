import { editorPB } from "@/features/auth/admin-auth";
import type { DokumentRecord, LagerRecord, FotoalbumRecord } from "@/lib/pb-types";
import { sanitizeRichText } from "@/lib/sanitize";

export async function lagerListe() {
  const pb = await editorPB();
  return pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" });
}

export async function uebersicht() {
  const pb = await editorPB();
  const [lager, dokumente, fotoalben, passwort] = await Promise.all([
    lagerListe(),
    pb.collection("dokumente").getFullList<Pick<DokumentRecord, "lager">>({ fields: "lager" }),
    pb.collection("fotoalben").getFullList<Pick<FotoalbumRecord, "lager">>({ fields: "lager" }),
    pb.collection("lagerpasswort").getList(1, 1, { filter: 'password_hash != ""', fields: "id" }),
  ]);
  return { lager, dokumente, fotoalben, lagerpasswortGesetzt: passwort.items.length > 0 };
}

export async function lagerBearbeiten(id: string) {
  const pb = await editorPB();
  if (!/^[a-z0-9]{15}$/.test(id)) return null;
  const filter = pb.filter("lager = {:id}", { id });
  const [lager, dokumente, albums] = await Promise.all([
    pb.collection("lager").getOne<LagerRecord>(id),
    pb.collection("dokumente").getFullList<DokumentRecord>({ filter, sort: "sort,name" }),
    pb.collection("fotoalben").getList<FotoalbumRecord>(1, 1, { filter }),
  ]);
  return { lager: { ...lager, beschreibung: sanitizeRichText(lager.beschreibung) }, dokumente, fotoalbum: albums.items[0] ?? null };
}
