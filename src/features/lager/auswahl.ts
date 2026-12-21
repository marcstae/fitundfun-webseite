import type { FotoalbumRecord, LagerRecord } from "../../lib/pb-types.ts";

/** Ab dem Lager 2023 bleibt Immich zuständig, auch nach der Archivierung (Migration 51). */
export function hatFotoarchiv(lager: Pick<LagerRecord, "status" | "jahr">) {
  return lager.status === "archiviert" && lager.jahr <= 2022;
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

/**
 * Admin-Übersicht: welches Lager im Entwurf und welches aktive Lager im Fokus steht.
 * Aktiv: das veröffentlichte Lager (die DB erlaubt nur eines, siehe Migration 14).
 * Entwurf: von mehreren der nächste anstehende (frühestes Jahr ab heute), sonst der neueste.
 */
export function fokusLager(lager: LagerRecord[], jahrHeute: number) {
  const entwuerfe = lager.filter((l) => l.status === "entwurf").sort((a, b) => b.jahr - a.jahr);
  const entwurf = entwuerfe.findLast((l) => l.jahr >= jahrHeute) ?? entwuerfe[0] ?? null;
  return {
    aktiv: lager.find((l) => l.status === "veroeffentlicht") ?? null,
    entwurf,
    weitereEntwuerfe: entwuerfe.filter((l) => l !== entwurf),
  };
}
