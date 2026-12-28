import "server-only";
import { editorPB } from "@/features/auth/admin-auth";
import { anmeldungenListe, type Postzeile } from "@/features/anmeldung/queries";
import type { Lagerplanung } from "@/features/planung/tarife";
import type { DokumentRecord, LagerRecord } from "@/lib/pb-types";
import type { Adresse, Empfaenger } from "./empfaenger";
import type { Rundmail } from "./rundmail";

const ID = /^[a-z0-9]{15}$/;

export async function adressenListe() {
  const pb = await editorPB();
  return pb.collection("adressen").getFullList<Adresse>({ sort: "name,email" });
}

/** Wer sich je angemeldet hat, aber noch nicht im Adressbuch steht. */
export async function neueAusAnmeldungen(adressen: Adresse[]): Promise<Empfaenger[]> {
  const pb = await editorPB();
  const alle = await pb.collection("anmeldungen").getFullList<{ kontakt: { vorname: string; nachname: string; email: string } }>({ fields: "kontakt", sort: "created" });
  const bekannt = new Set(adressen.map((a) => a.email.toLowerCase()));
  const neu = new Map(alle.map(({ kontakt: k }) => [k.email.toLowerCase(), { name: `${k.vorname} ${k.nachname}`, email: k.email.toLowerCase() }]));
  return [...neu.values()].filter((e) => !bekannt.has(e.email));
}

export async function rundmailsListe(lagerId: string) {
  const pb = await editorPB();
  return pb.collection("rundmails").getFullList<Rundmail>({ filter: pb.filter("lager = {:id}", { id: lagerId }), sort: "-gesendet,-updated" });
}

/** Alles für die Seite einer Rundmail. Ohne `id` eine neue für das Lager. */
export async function rundmailLaden(id: string | null, lagerId?: string) {
  const pb = await editorPB();
  if (![id, lagerId].some((x) => x && ID.test(x))) return null;
  try {
    const rundmail = id ? await pb.collection("rundmails").getOne<Rundmail>(id) : null;
    const lager = await pb.collection("lager").getOne<LagerRecord>(rundmail?.lager ?? lagerId!);
    const [planungen, dokumente, adressen, anmeldungen, post, heute] = await Promise.all([
      pb.collection("lagerplanung").getFullList<Lagerplanung>({ filter: pb.filter("lager = {:id}", { id: lager.id }) }),
      pb.collection("dokumente").getFullList<DokumentRecord>({ filter: pb.filter("lager = {:id}", { id: lager.id }), sort: "sort,name" }),
      adressenListe(),
      anmeldungenListe(lager.id),
      id ? pb.collection("post").getFullList<Postzeile>({ filter: pb.filter("bezug = {:id}", { id }), sort: "an", fields: "id,an,betreff,status,fehler,gesendet,created,bezug" }) : [],
      pb.collection("post").getList(1, 1, { filter: pb.filter("gesendet > {:seit}", { seit: new Date(Date.now() - 86400000) }), fields: "id" }),
    ]);
    const angemeldete: Empfaenger[] = anmeldungen.filter((a) => a.status === "angemeldet").map((a) => ({ name: `${a.kontakt.vorname} ${a.kontakt.nachname}`, email: a.kontakt.email }));
    return { rundmail, lager, planung: planungen[0] ?? null, dokumente, adressen, angemeldete, post, heute: heute.totalItems };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

/** So, wie sie verschickt wurde. */
export async function verschicktesHtml(id: string, betreff: string) {
  const pb = await editorPB();
  return (await pb.collection("post").getList<{ html: string }>(1, 1, { filter: pb.filter("bezug = {:id} && betreff = {:betreff}", { id, betreff }), fields: "html" })).items[0]?.html ?? "";
}
