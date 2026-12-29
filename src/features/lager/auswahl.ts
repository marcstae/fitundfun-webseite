import type { FotoalbumRecord, LagerRecord } from "../../lib/pb-types.ts";

/** Ab dem Lager 2023 bleibt Immich zuständig, auch nach der Archivierung (Migration 51). */
export function hatFotoarchiv(lager: Pick<LagerRecord, "status" | "jahr">) {
  return lager.status === "archiviert" && lager.jahr <= 2022;
}

/** Jahr für «Neues Lager anlegen»: das nächste, das es noch nicht gibt. */
export function naechstesJahr(lager: Pick<LagerRecord, "jahr">[], heute = new Date().getFullYear()) {
  let jahr = heute + 1;
  while (jahr < 2100 && lager.some((l) => l.jahr === jahr)) jahr++;
  return jahr;
}

export function pickNeustesFotoalbum(
  fotoalben: FotoalbumRecord[],
  lager: LagerRecord[]
): { fotoalbum: FotoalbumRecord; jahr: number } | null {
  const jahre = new Map(lager.map((record) => [record.id, record.jahr] as const));
  const jahrVon = (album: FotoalbumRecord) =>
    jahre.get(album.lager) || 0;
  const fotoalbum = fotoalben
    .filter((album) => jahrVon(album) > 0)
    .sort(
      (a, b) => jahrVon(b) - jahrVon(a) || b.updated.localeCompare(a.updated)
    )[0];
  return fotoalbum ? { fotoalbum, jahr: jahrVon(fotoalbum) } : null;
}
