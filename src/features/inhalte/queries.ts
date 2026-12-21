import { editorPB } from "@/features/auth/admin-auth";
import type { KontaktgruppeRecord, KontaktRecord, LinkRecord, SeiteRecord, EinstellungenRecord } from "@/lib/pb-types";

export async function inhaltsseite(slug: "kontakt" | "lagerhaus" | "archiv") {
  const pb = await editorPB();
  const { items: [seite] } = await pb.collection("seiten").getList<SeiteRecord>(1, 1, { filter: pb.filter("slug = {:slug}", { slug }) });
  return seite ?? null;
}

export async function kontakteBearbeiten() {
  const pb = await editorPB();
  return Promise.all([
    inhaltsseite("kontakt"),
    pb.collection("kontakte").getFullList<KontaktRecord>({ sort: "sort" }),
    pb.collection("kontaktgruppen").getFullList<KontaktgruppeRecord>({ sort: "sort,name" }),
  ]);
}

export async function linksBearbeiten() {
  return (await editorPB()).collection("links").getFullList<LinkRecord>({ sort: "sort,titel" });
}

export async function einstellungenBearbeiten() {
  const pb = await editorPB();
  const { items } = await pb.collection("einstellungen").getList<EinstellungenRecord>(1, 1);
  return items[0] ?? null;
}
