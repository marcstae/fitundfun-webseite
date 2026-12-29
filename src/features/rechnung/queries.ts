import "server-only";
import { createHash } from "node:crypto";
import { editorPB } from "@/features/auth/admin-auth";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import type { Anmeldung, Postzeile } from "@/features/anmeldung/queries";
import { ibanFehler, type Lagerplanung } from "@/features/planung/tarife";
import { formatTag, zuerichTag } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";
import { adresseAus, fehltPreis, type Adresse, type Zeile, type Zusatz } from "./rechnen";
import { rechnungPdf } from "./rechnung-pdf";

export interface Rechnung {
  id: string; anmeldung: string; lager: string; nummer: string; status: "entwurf" | "gesendet" | "bezahlt" | "storniert";
  email: string; an: Adresse; zeilen: Zeile[]; zusatz: Zusatz[]; total: number; frist: string; stand_anmeldung: string;
  gesendet: string; bezahlt: string; pdf: string; created: string; updated: string;
}

/** Was von einer Anmeldung auf der Rechnung steht, als Kennung. Ändert sich nur bei Angaben, die den Betrag oder die Adresse betreffen. */
export const kennungAnmeldung = ({ kontakt, personen }: Pick<Anmeldung, "kontakt" | "personen">) =>
  createHash("sha1").update(JSON.stringify([kontakt.email, Object.values(adresseAus(kontakt)), personen.map((p) => [p.vorname, p.nachname, p.geburtsdatum, p.anreise, p.abreise, p.skipass_von, p.skipass_bis, p.ausweis])])).digest("hex");

export async function rechnungenListe(lagerId: string) {
  const pb = await editorPB();
  return pb.collection("rechnungen").getFullList<Rechnung>({ filter: pb.filter("lager = {:id}", { id: lagerId }), sort: "-nummer,-created" });
}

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
    return { rechnung, lager, planung: planungen[0] ?? null, post, anmeldung, ersetzt: frueher[0]?.nummer ?? "" };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}
export type Rechnungsdaten = NonNullable<Awaited<ReturnType<typeof rechnungLaden>>>;

/** Was einem Entwurf vor dem Senden noch fehlt, sonst leer. */
export function hindernis(r: Rechnung, planung: Lagerplanung | null, anmeldungStatus: Anmeldung["status"] | undefined): string {
  const k = planung?.konto;
  if (anmeldungStatus !== "angemeldet") return "Die Anmeldung ist storniert.";
  if (!r.zeilen.length) return "Die Rechnung hat keine Positionen.";
  if (fehltPreis(r.zeilen)) return "Es fehlt noch ein Preis.";
  if (r.total > 0 && !r.frist) return "Es fehlt das Datum «Zahlbar bis».";
  if (r.total > 0 && r.frist < zuerichTag()) return "«Zahlbar bis» liegt in der Vergangenheit.";
  if (r.total > 0 && (!k?.name || !k.strasse || !k.plz || !k.ort || !k.iban || ibanFehler(k.iban))) return "Es fehlt das Konto unter «Einstellungen».";
  return "";
}

export function pdfErzeugen({ rechnung: r, lager, planung, anmeldung }: Rechnungsdaten, nummer: string) {
  const tag = anmeldung && zuerichTag(new Date(anmeldung.created));
  const grundlage = `${tag ? `Anmeldung vom ${formatTag(tag).replace(/^\S+ /, "")} ${tag.slice(0, 4)} und ` : ""}Lagerbeschrieb ${lager.jahr}`;
  return rechnungPdf({ lager: lagerAngaben(lager), nummer, datum: zuerichTag(), frist: r.frist, an: r.an, zeilen: r.zeilen, zusatz: r.zusatz, total: r.total, konto: planung?.konto ?? null, grundlage });
}

/** Wann Anmeldungen und Rechnungen entstanden sind: Damit warnt «Backups», was ein altes Backup nicht enthält. */
export async function entstanden(): Promise<[string, string[]][]> {
  const pb = await editorPB();
  const zeiten = async (sammlung: string) => (await pb.collection(sammlung).getFullList<{ created: string }>({ fields: "created" })).map((x) => x.created.replace(" ", "T")); // sonst liest Safari das Datum nicht
  return Promise.all([["Anmeldungen", "anmeldungen"], ["Rechnungen", "rechnungen"]].map(async ([art, sammlung]) => [art, await zeiten(sammlung)] as [string, string[]]));
}
