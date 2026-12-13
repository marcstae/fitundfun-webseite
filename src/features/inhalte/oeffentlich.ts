import { sichtbarerKontakt } from "./inhaltsseiten";
import { mitFamilienkonto } from "@/features/auth/family-access";
import type { EinstellungenRecord, KontaktgruppeRecord, KontaktRecord, LinkRecord, SeiteRecord } from "@/lib/pb-types";
import { publicList } from "@/lib/cache";

export const getLinks = publicList<LinkRecord>("links", "sort");

export function getKontaktgruppen() {
  return mitFamilienkonto((pb) => pb.collection("kontaktgruppen").getFullList<KontaktgruppeRecord>({ sort: "sort,name" }));
}

// Schutzkennzeichen können jederzeit wechseln. Nur die für diesen Aufruf sichtbaren Felder herausgeben.
export async function getKontakte(zugang: boolean) {
  const kontakte = await mitFamilienkonto((pb) => pb.collection("kontakte").getFullList<KontaktRecord>({ sort: "sort" }));
  return kontakte.map((k) => sichtbarerKontakt(k, zugang));
}

const getSeiten = publicList<SeiteRecord>("seiten", "slug");

const getAlleEinstellungen = publicList<EinstellungenRecord>("einstellungen");

export async function getEinstellungen() {
  return (await getAlleEinstellungen())[0] ?? null;
}

export async function getSeite(slug: string): Promise<SeiteRecord | null> {
  const all = await getSeiten();
  return all.find((s) => s.slug === slug) ?? null;
}
