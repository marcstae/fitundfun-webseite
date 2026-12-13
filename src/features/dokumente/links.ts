import type { DokumentRecord } from "../../lib/pb-types.ts";

/** Dauerhafter Download-Link mit lesbarem Namen, z. B. für Mails der Lagerleitung. */
export function documentHref(doc: Pick<DokumentRecord, "sensibel" | "id" | "name" | "datei">): string {
  const extension = doc.datei.toLowerCase().endsWith(".docx") ? ".docx" : ".pdf";
  const slug =
    doc.name
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "dokument";
  return `/api/download/${doc.sensibel ? "dokumente_intern" : "dokumente"}/${doc.id}/${slug}${extension}`;
}

/**
 * Content-Disposition, die auch «–», „“ oder Emoji im Dokumentnamen übersteht (RFC 6266/5987).
 * PDF öffnet als Ansicht im Browser; Word wird heruntergeladen, statt auf dem Handy nur als Vorschau zu erscheinen.
 */
export function contentDisposition(filename: string): string {
  const art = filename.toLowerCase().endsWith(".pdf") ? "inline" : "attachment";
  const ascii = filename
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]|["\\/]/g, "_");
  const utf8 = encodeURIComponent(filename).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${art}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
