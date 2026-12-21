"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { istEditor, sitzungskonto } from "@/features/auth/sitzung";
import { pbRequest } from "@/lib/pb";

const SCHLUESSEL = /^[a-z0-9-]{3,60}$/;

/** Erst nach einem erfolgreichen Abruf entscheiden, ob die Markierung neu ist. */
export async function hinweisMarkieren(_vorher: string, formData: FormData): Promise<string> {
  const schluessel = String(formData.get("schluessel") ?? "");
  const aktion = formData.get("aktion");
  if (!SCHLUESSEL.test(schluessel) || (aktion !== "gesehen" && aktion !== "oeffnen")) return "Ungültiger Hinweis.";
  try {
    const pb = pbRequest((await cookies()).toString());
    const konto = await sitzungskonto(pb);
    if (!konto || !istEditor(konto)) return "Bitte erneut im Cockpit anmelden.";
    const liste = pb.collection("statistik_gesehen");
    const { items: [bisher] } = await liste.getList(1, 1, {
      filter: pb.filter("schluessel = {:s}", { s: schluessel }), fields: "id",
    });
    if (aktion === "oeffnen") {
      if (bisher) await liste.delete(bisher.id);
    } else {
      const daten = { schluessel, stand: String(formData.get("stand") ?? "").slice(0, 40), von: konto.id };
      if (bisher) await liste.update(bisher.id, daten);
      else await liste.create(daten);
    }
  } catch (e) {
    console.error("fitundfun: Hinweis nicht gespeichert", e);
    return "Markierung nicht gespeichert. Bitte nochmals versuchen.";
  }
  revalidatePath("/admin/statistik", "layout");
  return "";
}
