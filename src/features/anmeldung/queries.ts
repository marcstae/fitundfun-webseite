import "server-only";
import { editorPB } from "@/features/auth/admin-auth";
import type { LagerRecord } from "@/lib/pb-types";
import type { Kontakt, Person } from "./personen";

export interface Anmeldung {
  id: string;
  lager: string;
  status: "angemeldet" | "storniert";
  quelle: "formular" | "cockpit";
  kontakt: Kontakt;
  personen: Person[];
  bemerkung: string;
  notiz: string;
  /** Wann die Lagerleitung definitiv zugesagt hat, sonst leer. */
  bestaetigt: string;
  pdf: string[];
  created: string;
  updated: string;
}

export interface Postzeile { id: string; an: string; betreff: string; status: "wartend" | "sendet" | "gesendet" | "fehler" | "unklar"; fehler: string; gesendet: string; created: string; bezug: string }

const ID = /^[a-z0-9]{15}$/;

export async function anmeldungenListe(lagerId: string) {
  const pb = await editorPB();
  return pb.collection("anmeldungen").getFullList<Anmeldung>({ filter: pb.filter("lager = {:id}", { id: lagerId }), sort: "-created" });
}

/** Was auf die Zusage wartet, das Älteste zuerst: Wer zuerst kam, wird zuerst geprüft. */
export const zuPruefen = (alle: Anmeldung[]) => alle.filter((a) => a.status === "angemeldet" && !a.bestaetigt).reverse();

/** Dieselbe Mailadresse zweimal: vermutlich hat sich eine Familie doppelt angemeldet. */
export function moeglicheDoppel(alle: Anmeldung[]): Set<string> {
  const aktiv = alle.filter((a) => a.status === "angemeldet"), adresse = (a: Anmeldung) => a.kontakt.email.toLowerCase();
  return new Set(aktiv.filter((a) => aktiv.some((b) => b.id !== a.id && adresse(b) === adresse(a))).map((a) => a.id));
}

/** Mails zu Einträgen einer Art, die nicht angekommen sind. Damit zeigt die Liste, wo etwas zu tun ist. */
export async function offenePost(art: "anmeldungen" | "rechnungen" | "rundmails") {
  const pb = await editorPB();
  return pb.collection("post").getFullList<Postzeile>({
    filter: pb.filter('bezug_art = {:art} && (status = "fehler" || status = "unklar")', { art }), fields: "id,an,betreff,status,fehler,gesendet,created,bezug",
  });
}

export async function anmeldungLaden(id: string) {
  const pb = await editorPB();
  if (!ID.test(id)) return null;
  try {
    const anmeldung = await pb.collection("anmeldungen").getOne<Anmeldung>(id);
    const [lager, post] = await Promise.all([
      pb.collection("lager").getOne<LagerRecord>(anmeldung.lager),
      pb.collection("post").getFullList<Postzeile>({ filter: pb.filter("bezug = {:id}", { id }), sort: "created", fields: "id,an,betreff,status,fehler,gesendet,created,bezug" }),
    ]);
    return { anmeldung, lager, post };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

export async function lagerLaden(id: string) {
  const pb = await editorPB();
  return ID.test(id) ? pb.collection("lager").getOne<LagerRecord>(id) : null;
}
