import { documentHref } from "../dokumente/links.ts";
import { mailInhalt } from "../post/mail.ts";
import type { DokumentRecord } from "../../lib/pb-types.ts";
import type { Gruppe } from "./empfaenger.ts";

export interface Rundmail {
  id: string; lager: string; status: "entwurf" | "gesendet"; betreff: string; inhalt: string; knopf: "" | "anmeldung" | "lager";
  dokumente: string[]; gruppe: Gruppe; ohne: string[] | null; gesendet: string; anzahl: number; created: string; updated: string;
}
export const KNOPF = { anmeldung: "Zur Anmeldung", lager: "Zur Lagerseite" };

/** Inhalt der Mail, gleich für Vorschau und Versand. Dokumente sind Links, damit auch spätere Fassungen stimmen. */
export function rundmailInhalt(r: Pick<Rundmail, "betreff" | "inhalt" | "knopf" | "dokumente">, lager: { jahr: number; zeitraum: string }, dokumente: DokumentRecord[], website: string) {
  return mailInhalt({
    zeitraum: lager.zeitraum, titel: r.betreff, inhalt: r.inhalt,
    links: dokumente.filter((d) => r.dokumente.includes(d.id)).map((d) => ({ text: d.name, url: website + documentHref(d) })),
    knopf: r.knopf ? { text: KNOPF[r.knopf], url: `${website}/lager/${lager.jahr}${r.knopf === "anmeldung" ? "/anmeldung" : ""}` } : undefined,
  });
}
