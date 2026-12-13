import type PocketBase from "pocketbase";
import { editorPB } from "@/lib/admin-auth";
import type { DokumentRecord, LagerRecord } from "@/lib/pb-types";
import { einstellungenBearbeiten } from "@/features/inhalte/queries";
import { hinweisListe, type Hinweis } from "./hinweise";
import type { Auswertung, BesucherDetail, BesuchTag, KurzAuswertung, PasswortTag, Person, Woche } from "./typen";
import { tagPlus, type Zeitraum } from "./zeitraum";

type GesehenRecord = { id: string; schluessel: string; stand: string; updated: string; expand?: { von?: { name?: string; email?: string } } };
/** gekuerzt, dokumentGekuerzt: Die Liste hat die Obergrenze des Hooks erreicht (MAX_PERSONEN in statistik.js). */
type HinweisDaten = {
  personen: Person[];
  gekuerzt: boolean;
  wochen: Woche[];
  dokument: Person[] | null;
  dokumentGekuerzt: boolean;
  passwortTage: PasswortTag[];
  tage30: { tag: string; besucher: number; alt: number }[];
};

/** Hinweise aus PocketBase (statistik.js, hinweisDaten) und was davon schon gesehen ist; null, wenn nicht lesbar. */
async function ladeHinweise(pb: PocketBase, dokument = "") {
  const [daten, gesehen] = await Promise.all([
    pb.send<HinweisDaten>("/api/statistik/hinweise", { query: dokument ? { dokument } : {} }).catch((e) => {
      console.error("fitundfun: Hinweise nicht lesbar", e);
      return null;
    }),
    pb.collection("statistik_gesehen").getFullList<GesehenRecord>({ expand: "von" }).catch(() => [] as GesehenRecord[]),
  ]);
  if (!daten) return null;
  const wer = (g: GesehenRecord) => g.expand?.von?.name || g.expand?.von?.email || "";
  const liste = gesehen.map((g) => ({ id: g.id, schluessel: g.schluessel, stand: g.stand, updated: g.updated, wer: wer(g) }));
  return { ...daten, ...hinweisListe(daten.personen, daten.wochen, liste, undefined, daten.passwortTage) };
}

export type Dokument = Pick<DokumentRecord, "id" | "name" | "lager" | "created" | "updated" | "sort" | "sensibel">;

export async function statistikUebersicht(anfrage: Zeitraum, vergleich: Zeitraum) {
  const pb = await editorPB();
  const auswerten = <T extends KurzAuswertung = Auswertung>(z: Zeitraum, kurz = false) =>
    pb.send<T>("/api/statistik", { query: { von: z.von, bis: z.bis, ...(kurz ? { teil: "kurz" } : {}) } }).catch((e) => {
      console.error("fitundfun: Statistik nicht lesbar", e);
      return null;
    });
  const [daten, vorher, dokumente, alleLager, einstellungen, hinweise] = await Promise.all([
    auswerten(anfrage),
    // «Alle» hat keine Vorperiode.
    anfrage.key === "alle" ? null : auswerten<KurzAuswertung>(vergleich, true),
    pb.collection("dokumente").getFullList<Dokument>({ fields: "id,name,lager,created,updated,sort,sensibel", sort: "sort" }),
    // Mit der Anmeldung lesen: Entwürfe (Lager in Vorbereitung) sind öffentlich nicht sichtbar.
    pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" }).catch(() => [] as LagerRecord[]),
    einstellungenBearbeiten().catch(() => null),
    ladeHinweise(pb),
  ]);
  return { daten, vorher, dokumente, alleLager, einstellungen, hinweise };
}

export async function besucherUebersicht(tag: string, dokument: string) {
  const pb = await editorPB();
  const [daten, hinweise, name] = await Promise.all([
    dokument
      ? null
      : pb.send<BesuchTag>("/api/statistik/besuche", { query: { tag } }).catch((e) => {
          console.error("fitundfun: Besuche nicht lesbar", e);
          return null;
        }),
    ladeHinweise(pb, dokument),
    dokument ? dokumentName(pb, dokument) : "",
  ]);
  return { daten, hinweise, name };
}

async function dokumentName(pb: PocketBase, id: string) {
  const d = await pb.collection("dokumente").getOne<{ name: string }>(id, { fields: "name" }).catch(() => null);
  return d?.name ?? "Gelöschtes Dokument";
}

async function lagerjahre(pb: PocketBase) {
  const lager = await pb.collection("lager").getFullList<{ jahr: number }>({ fields: "jahr", sort: "jahr" });
  return lager.map((l) => l.jahr);
}

export async function hinweisUebersicht() {
  const pb = await editorPB();
  const [daten, jahreAlle] = await Promise.all([ladeHinweise(pb), lagerjahre(pb)]);
  return { daten, jahreAlle };
}

export async function belege(offen: Hinweis[]) {
  const pb = await editorPB();
  // Belege: Verlauf der offenen Personen, Seiten und Herkunft der Wochen.
  const mitVerlauf = offen.filter((h) => h.art === "person").slice(0, 5);
  const [details, wochen] = await Promise.all([
    // Verlauf nur für die ersten 5 Personen (je eine Abfrage); die übrigen über «Alle Einzelheiten».
    Promise.all(offen.map((h) => (h.art === "person" && mitVerlauf.includes(h) ? pb.send<BesucherDetail>(`/api/statistik/besucher/${h.person.besucher}`, {}).catch(() => null) : null))),
    Promise.all(offen.map((h) => (h.art === "woche" ? pb.send<KurzAuswertung>("/api/statistik", { query: { von: h.woche.montag, bis: tagPlus(h.woche.montag, 6), teil: "kurz" } }).catch(() => null) : null))),
  ]);
  return { details, wochen };
}

export async function besucherDetail(id: string) {
  const pb = await editorPB();
  const [daten, jahreAlle] = await Promise.all([
    pb.send<BesucherDetail>(`/api/statistik/besucher/${id}`, {}).catch((e) => {
      if (e.status === 404) return undefined;
      console.error("fitundfun: Besucher nicht lesbar", e);
      return null;
    }),
    lagerjahre(pb),
  ]);
  return { daten, jahreAlle };
}
