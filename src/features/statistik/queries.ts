import type PocketBase from "pocketbase";
import { editorPB } from "@/features/auth/admin-auth";
import type { DokumentRecord, EinstellungenRecord, LagerRecord } from "@/lib/pb-types";
import { hinweisListe, type Hinweis } from "./hinweise";
import type { Auswertung, BesucherDetail, BesuchTag, PasswortTag, Person, Vergleich, Woche, WochenBeleg } from "./typen";
import { tagPlus, vergleichsZeitraum, zeitraum, zuerichTag, type Zeitraum } from "./zeitraum";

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
    pb.collection("statistik_gesehen").getFullList<GesehenRecord>({ expand: "von", fields: "id,schluessel,stand,updated,expand.von.name,expand.von.email" }).catch((e) => {
      console.error("fitundfun: Bearbeitungsstand der Hinweise nicht lesbar", e);
      return null;
    }),
  ]);
  if (!daten || !gesehen) return null;
  const wer = (g: GesehenRecord) => g.expand?.von?.name || g.expand?.von?.email || "";
  const liste = gesehen.map((g) => ({ id: g.id, schluessel: g.schluessel, stand: g.stand, updated: g.updated, wer: wer(g) }));
  return { ...daten, ...hinweisListe(daten.personen, daten.wochen, liste, undefined, daten.passwortTage) };
}

export type Dokument = Pick<DokumentRecord, "id" | "name" | "lager" | "updated" | "sensibel">;
export type Lager = Pick<LagerRecord, "id" | "jahr" | "datum_von" | "status">;
export type Aufbewahrung = Pick<EinstellungenRecord, "id" | "statistik_aufbewahrung">;

export async function statistikUebersicht(param?: string) {
  const jetzt = Date.now();
  const heute = zuerichTag(new Date(jetzt));
  const anfrage = zeitraum(param, heute, jetzt);
  const vergleich = vergleichsZeitraum(anfrage);
  const pb = await editorPB();
  type Daten = { uebersicht: Auswertung; vergleich: Vergleich };
  const auswerten = <T extends keyof Daten>(z: Zeitraum, teil: T) =>
    pb.send<Daten[T]>("/api/statistik", { query: { von: z.von, bis: z.bis, ...z.fenster, teil } }).catch((e) => {
      console.error("fitundfun: Statistik nicht lesbar", e);
      return null;
    });
  const [daten, vorher, dokumente, alleLager, einstellungen, hinweise] = await Promise.all([
    auswerten(anfrage, "uebersicht"),
    // «Alle» hat keine Vorperiode.
    anfrage.key === "alle" ? null : auswerten(vergleich, "vergleich"),
    pb.collection("dokumente").getFullList<Dokument>({ fields: "id,name,lager,updated,sensibel", sort: "sort" }),
    // Mit der Anmeldung lesen: Entwürfe (Lager in Vorbereitung) sind öffentlich nicht sichtbar.
    pb.collection("lager").getFullList<Lager>({ fields: "id,jahr,datum_von,status", sort: "-jahr" }).catch(() => [] as Lager[]),
    // null: noch keine Einstellungen. undefined: nicht lesbar, dann lässt sich die Aufbewahrung nicht ändern.
    pb.collection("einstellungen").getList<Aufbewahrung>(1, 1, { fields: "id,statistik_aufbewahrung" })
      .then(({ items }) => items[0] ?? null).catch(() => undefined),
    ladeHinweise(pb),
  ]);
  const aeltester = daten?.aeltester ?? "";
  // «Alle» beginnt beim ältesten gespeicherten Tag.
  const gewaehlt = anfrage.key === "alle" ? { ...anfrage, von: aeltester || heute } : anfrage;
  return {
    daten, dokumente, alleLager, einstellungen, hinweise, aeltester, gewaehlt, heute, jetzt, vergleich,
    // Ein unvollständiger Vergleichszeitraum überzeichnet das Wachstum.
    vorher: aeltester && aeltester <= vergleich.von ? vorher : null,
  };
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
  const alle = [...(hinweise?.offen ?? []), ...(hinweise?.gesehen ?? [])];
  const mitHinweis = new Set(alle.flatMap((h) => h.art === "person" ? [h.person.besucher] : []));
  return { daten, hinweise, name, mitHinweis };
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
    Promise.all(offen.map((h) => (h.art === "woche" ? pb.send<WochenBeleg>("/api/statistik", { query: { von: h.woche.montag, bis: tagPlus(h.woche.montag, 6), teil: "woche" } }).catch(() => null) : null))),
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
