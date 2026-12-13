"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { istEditor, sitzungskonto } from "@/features/auth/admin-auth";
import { pbRequest } from "@/lib/pb";

const SCHLUESSEL = /^[a-z0-9-]{3,60}$/;

async function konto() {
  const pb = pbRequest((await cookies()).toString());
  const k = await sitzungskonto(pb);
  return istEditor(k) ? { pb, id: k!.id } : null;
}

/** Hinweis als gesehen markieren, bis zum Stand von jetzt (Person: Zahlen hinter den Gründen, siehe hinweisStand). */
export async function alsGesehen(formData: FormData): Promise<void> {
  const schluessel = String(formData.get("schluessel") ?? "");
  const stand = String(formData.get("stand") ?? "").slice(0, 40);
  const k = SCHLUESSEL.test(schluessel) ? await konto() : null;
  if (!k) return;
  const daten = { schluessel, stand, von: k.id };
  try {
    const vorhanden = await k.pb.collection("statistik_gesehen").getFirstListItem(k.pb.filter("schluessel = {:s}", { s: schluessel })).catch(() => null);
    if (vorhanden) await k.pb.collection("statistik_gesehen").update(vorhanden.id, daten);
    else await k.pb.collection("statistik_gesehen").create(daten);
  } catch (e) {
    console.error("fitundfun: Hinweis nicht als gesehen gespeichert", e);
  }
  revalidatePath("/admin/statistik", "layout");
}

/** Hinweis wieder als neu zeigen. */
export async function wiederOeffnen(formData: FormData): Promise<void> {
  const schluessel = String(formData.get("schluessel") ?? "");
  const k = SCHLUESSEL.test(schluessel) ? await konto() : null;
  if (!k) return;
  try {
    const vorhanden = await k.pb.collection("statistik_gesehen").getFirstListItem(k.pb.filter("schluessel = {:s}", { s: schluessel }));
    await k.pb.collection("statistik_gesehen").delete(vorhanden.id);
  } catch (e) {
    console.error("fitundfun: Hinweis nicht wieder geöffnet", e);
  }
  revalidatePath("/admin/statistik", "layout");
}
