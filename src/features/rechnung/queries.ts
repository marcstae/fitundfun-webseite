import "server-only";
import { cache } from "react";
import { editorPB } from "@/features/auth/admin-auth";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { anmeldungenListe, type Anmeldung, type Postzeile } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import type { Lagerplanung } from "@/features/planung/tarife";
import { formatTag, zuerichTag } from "@/lib/datum";
import { telefonLink } from "@/lib/telefon";
import type { LagerRecord } from "@/lib/pb-types";
import { rechnungslage, rechnungsstand, type Rechnung } from "./lage";
import { rechnungPdf } from "./rechnung-pdf";

/** Alle Rechnungen eines Lagers mit ihrem Stand (lage.ts). */
export const rechnungenLaden = cache(async (lagerId: string) => {
  const pb = await editorPB(), daten = await planungLaden(lagerId);
  if (!daten) return null;
  const [rechnungen, anmeldungen] = await Promise.all([
    pb.collection("rechnungen").getFullList<Rechnung>({ filter: pb.filter("lager = {:id}", { id: lagerId }), sort: "-nummer,-created" }), anmeldungenListe(lagerId),
  ]);
  return { ...daten, rechnungen, anmeldungen, ...rechnungslage({ ...daten, rechnungen, anmeldungen, heute: zuerichTag() }) };
});

export async function rechnungLaden(id: string) {
  const pb = await editorPB();
  if (!/^[a-z0-9]{15}$/.test(id)) return null;
  try {
    const rechnung = await pb.collection("rechnungen").getOne<Rechnung>(id);
    const [lager, planungen, post, anmeldung, frueher] = await Promise.all([
      pb.collection("lager").getOne<LagerRecord>(rechnung.lager),
      pb.collection("lagerplanung").getFullList<Lagerplanung>({ filter: pb.filter("lager = {:id}", { id: rechnung.lager }) }),
      pb.collection("post").getFullList<Postzeile>({ filter: pb.filter("bezug = {:id}", { id }), sort: "created", fields: "id,an,betreff,status,fehler,gesendet,created,bezug" }),
      rechnung.anmeldung ? pb.collection("anmeldungen").getOne<Anmeldung>(rechnung.anmeldung) : null,
      pb.collection("rechnungen").getFullList<Rechnung>({ filter: pb.filter('anmeldung = {:a} && anmeldung != "" && status = "storniert" && gesendet != ""', { a: rechnung.anmeldung }), sort: "-nummer" }),
    ]);
    const planung = planungen[0] ?? null;
    return { rechnung, lager, planung, post, anmeldung, ersetzt: frueher[0]?.nummer ?? "", ...rechnungsstand(rechnung, anmeldung, { lager, planung, heute: zuerichTag() }) };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}
export type Rechnungsdaten = NonNullable<Awaited<ReturnType<typeof rechnungLaden>>>;

/** Österreich hat wie die Schweiz vierstellige Postleitzahlen, und nach dem Land fragt das Formular nicht. */
const imAusland = (telefon: string) => /^\+(?!41)/.test(telefonLink(telefon));

export function pdfErzeugen({ rechnung: r, lager, planung, anmeldung }: Rechnungsdaten, nummer: string) {
  const tag = anmeldung && zuerichTag(new Date(anmeldung.created));
  const grundlage = `${tag ? `Anmeldung vom ${formatTag(tag).replace(/^\S+ /, "")} ${tag.slice(0, 4)} und ` : ""}Lagerbeschrieb ${lager.jahr}`;
  return rechnungPdf({ lager: lagerAngaben(lager), nummer, datum: zuerichTag(), frist: r.frist, an: r.an, zeilen: r.zeilen, zusatz: r.zusatz, total: r.total, konto: planung?.konto ?? null, grundlage, ausland: imAusland(anmeldung?.kontakt.telefon ?? "") });
}

/**
 * Wann Anmeldungen entstanden und Rechnungen hinausgingen, Entwürfe zählen ab dem Erstellen: Damit warnt «Backups», was ein
 * altes Backup nicht enthält. Eine Rechnung, die darin noch Entwurf ist, ginge sonst ein zweites Mal hinaus.
 */
export async function entstanden(): Promise<[string, string[]][]> {
  const pb = await editorPB();
  const zeiten = async (sammlung: string) => (await pb.collection(sammlung).getFullList<{ created: string; gesendet?: string }>({ fields: "created,gesendet" })).map((x) => (x.gesendet || x.created).replace(" ", "T")); // sonst liest Safari das Datum nicht
  return Promise.all([["Anmeldungen", "anmeldungen"], ["Rechnungen", "rechnungen"]].map(async ([art, sammlung]) => [art, await zeiten(sammlung)] as [string, string[]]));
}
