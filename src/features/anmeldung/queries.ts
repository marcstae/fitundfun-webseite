import "server-only";
import { cache } from "react";
import { editorPB } from "@/features/auth/admin-auth";
import { betreffZeile } from "@/features/post/mail";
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

export const POST_FELDER = "id,an,betreff,status,fehler,gesendet,created,updated,bezug";
export interface Postzeile { id: string; an: string; betreff: string; status: "wartend" | "sendet" | "gesendet" | "fehler" | "unklar"; fehler: string; gesendet: string; created: string; updated: string; bezug: string }

const ID = /^[a-z0-9]{15}$/;

/** Je Seitenaufruf einmal: Der Rahmen zählt dieselben, welche die Seite zeigt. */
export const anmeldungenListe = cache(async (lagerId: string) => {
  const pb = await editorPB();
  return pb.collection("anmeldungen").getFullList<Anmeldung>({ filter: pb.filter("lager = {:id}", { id: lagerId }), sort: "-created" });
});

/** Was auf die Zusage wartet, das Älteste zuerst: Wer zuerst kam, wird zuerst geprüft. */
export const zuPruefen = (alle: Anmeldung[]) => alle.filter((a) => a.status === "angemeldet" && !a.bestaetigt).reverse();

/** Dieselbe Mailadresse zweimal: vermutlich hat sich eine Familie doppelt angemeldet. */
export function moeglicheDoppel(alle: Anmeldung[]): Set<string> {
  const aktiv = alle.filter((a) => a.status === "angemeldet"), adresse = (a: Anmeldung) => a.kontakt.email.toLowerCase();
  return new Set(aktiv.filter((a) => aktiv.some((b) => b.id !== a.id && adresse(b) === adresse(a))).map((a) => a.id));
}

/** Mails zu diesen Einträgen, die nicht angekommen sind: was noch zu tun ist. Storniertes und Bezahltes ist erledigt, Testmails einer Rundmail zählen nicht. */
export async function offenePost(art: "anmeldungen" | "rechnungen" | "rundmails", eintraege: { id: string; status: string; betreff?: string }[]) {
  const pb = await editorPB();
  const offen = new Map(eintraege.filter((e) => !["storniert", "bezahlt"].includes(e.status)).map((e) => [e.id, e]));
  const post = await pb.collection("post").getFullList<Postzeile>({
    filter: pb.filter('bezug_art = {:art} && (status = "fehler" || status = "unklar")', { art }), fields: POST_FELDER,
  });
  return post.filter((m) => {
    const e = offen.get(m.bezug);
    return !!e && (e.betreff === undefined || m.betreff === betreffZeile(e.betreff));
  });
}

export async function anmeldungLaden(id: string) {
  const pb = await editorPB();
  if (!ID.test(id)) return null;
  try {
    const anmeldung = await pb.collection("anmeldungen").getOne<Anmeldung>(id);
    const [lager, post] = await Promise.all([
      pb.collection("lager").getOne<LagerRecord>(anmeldung.lager),
      pb.collection("post").getFullList<Postzeile>({ filter: pb.filter("bezug = {:id}", { id }), sort: "created", fields: POST_FELDER }),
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
