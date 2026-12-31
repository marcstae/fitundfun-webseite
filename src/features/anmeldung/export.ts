import "server-only";
import { createHash } from "node:crypto";
import { editorPB } from "@/features/auth/admin-auth";
import { formatTagKurz } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";
import { telefonAnzeige } from "@/lib/telefon";
import { alterAm, LEITER, naechte, NIVEAU, PREISART, skitage, SPORT, type Preisart } from "./personen";
import type { Anmeldung } from "./queries";
import { csvZeile } from "./zahlen";

const KOPF = ["Nachname", "Vorname", "Geboren", "Alter", "Anreise", "Abreise", "Nächte", "Sport", "Niveau", "Skipass von", "Skipass bis", "Skitage", "Ausweis", "Vegetarisch", "Allergien", LEITER, "Kontakt", "Strasse", "PLZ", "Ort", "E-Mail", "Telefon", "Bemerkung", "Bestätigt", "Nicht da", "Eigener Preis", "Nächte auswärts", "Skipass-Pause"];

/** Excel-Liste, eine Zeile je Person, und ihre Prüfsumme. Nur ein anderer Inhalt ergibt eine neue Version. */
export function excelListe(lager: LagerRecord, anmeldungen: Anmeldung[]) {
  const tag = (iso: string) => (iso ? formatTagKurz(iso) : "");
  const zeilen = anmeldungen.filter((a) => a.status === "angemeldet").reverse().flatMap((a) => a.personen.map((p) => [
    p.nachname, p.vorname, tag(p.geburtsdatum), alterAm(p.geburtsdatum, lager.datum_von.slice(0, 10)), tag(p.anreise), tag(p.abreise), naechte(p),
    p.sport ? SPORT[p.sport] : "", p.niveau ? NIVEAU[p.niveau] : "", tag(p.skipass_von), tag(p.skipass_bis), skitage(p),
    p.ausweis, p.vegetarisch, p.allergien, p.leiter, `${a.kontakt.vorname} ${a.kontakt.nachname}`, a.kontakt.strasse, a.kontakt.plz, a.kontakt.ort, a.kontakt.email, telefonAnzeige(a.kontakt.telefon), a.bemerkung, !!a.bestaetigt,
    (p.weg ?? []).map(tag).join(", "), Object.entries(p.preis ?? {}).map(([art, r]) => `${PREISART[art as Preisart]} ${(r / 100).toFixed(2)}`).join(", "),
    (p.ohne_nacht ?? []).map(tag).join(", "), (p.pause ?? []).map(tag).join(", "),
  ]));
  const csv = [KOPF, ...zeilen].map(csvZeile).join("\r\n");
  return { csv, stand: createHash("sha256").update(csv).digest("hex") };
}

/** Welche Version ein Download jetzt ergäbe, und ob sie neu ist. */
export async function naechsteVersion(lagerId: string, stand: string): Promise<{ version: number; neu: boolean }> {
  const pb = await editorPB();
  const [letzter] = await pb.collection("exporte").getFullList<{ version: number; stand: string }>({ filter: pb.filter("lager = {:id}", { id: lagerId }) });
  const neu = letzter?.stand !== stand;
  return { version: (letzter?.version ?? 0) + (neu ? 1 : 0), neu };
}
