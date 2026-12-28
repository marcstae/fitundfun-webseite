import { documentHref } from "../dokumente/links.ts";
import { knopfTeil, mailInhalt, zeilen } from "../post/mail.ts";
import type { DokumentRecord } from "../../lib/pb-types.ts";
import type { Gruppe } from "./empfaenger.ts";

export interface Rundmail {
  id: string; lager: string; status: "entwurf" | "gesendet"; betreff: string; inhalt: string; knopf: "" | "anmeldung" | "lager";
  dokumente: string[]; gruppe: Gruppe; ohne: string[] | null; gesendet: string; anzahl: number; created: string; updated: string;
}
export const KNOPF = { anmeldung: "Zur Anmeldung", lager: "Zur Lagerseite" };

/** Inhalt der Mail, gleich für Vorschau und Versand. Dokumente sind Links, damit auch spätere Fassungen stimmen. */
export function rundmailInhalt(r: Pick<Rundmail, "betreff" | "inhalt" | "knopf" | "dokumente">, lager: { jahr: number; zeitraum: string }, dokumente: DokumentRecord[], website: string) {
  const gewaehlt = dokumente.filter((d) => r.dokumente.includes(d.id)).map((d) => ({ symbol: "dokument" as const, text: d.name, url: website + documentHref(d) }));
  return mailInhalt({
    zeitraum: lager.zeitraum, titel: r.betreff, inhalt: r.inhalt, teile: [
      ...(gewaehlt.length ? [zeilen("Dokumente", gewaehlt)] : []),
      ...(r.knopf ? [knopfTeil(KNOPF[r.knopf], `${website}/lager/${lager.jahr}${r.knopf === "anmeldung" ? "/anmeldung" : ""}`)] : []),
    ],
  });
}
