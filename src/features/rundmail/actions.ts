"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { lagerAngaben } from "@/features/anmeldung/annehmen";
import { editorPB, requireEditor } from "@/features/auth/admin-auth";
import { betreffZeile } from "@/features/post/mail";
import { postVersenden } from "@/features/post/versand";
import { pbWebsite } from "@/lib/pb";
import { siteUrl } from "@/lib/site";
import { empfaengerListe, type Empfaenger } from "./empfaenger";
import { rundmailLaden } from "./queries";
import { rundmailInhalt } from "./rundmail";

export type Antwort = { ok: boolean; meldung: string };

/** Mehrere Adressen auf einmal. Bereits vorhandene bleiben unverändert, ein zweiter Versuch schadet nicht. */
export async function adressenEinfuegen(liste: Empfaenger[]): Promise<Antwort> {
  const pb = await editorPB();
  if (liste.length > 1000) return { ok: false, meldung: "Höchstens 1000 Adressen auf einmal. Es ist keine dazugekommen." };
  let neu = 0;
  const falsch: string[] = [];
  for (const { name, email } of liste) {
    try {
      await pb.collection("adressen").create({ name: String(name).slice(0, 120), email: String(email).toLowerCase(), aktiv: true });
      neu++;
    } catch (e) {
      const { status, response } = e as { status?: number; response?: { data?: { email?: { code?: string } } } };
      if (status !== 400) throw e;
      if (response?.data?.email?.code !== "validation_not_unique") falsch.push(String(email));
    }
  }
  revalidatePath("/admin", "layout");
  const text = neu === 1 ? "1 Adresse hinzugefügt" : `${neu} Adressen hinzugefügt`;
  return { ok: !falsch.length, meldung: falsch.length ? `${text}. Ungültig: ${falsch.join(", ")}` : text };
}

/** `stand`: die Fassung auf dem Bildschirm. Hat jemand den Text seither geändert, lehnt PocketBase ab. */
async function einlegen(id: string, stand: string, zeitraum: string, test: string | null, erwartet: string[]): Promise<Antwort> {
  const daten = await rundmailLaden(id);
  if (!daten?.rundmail) return { ok: false, meldung: "Diese E-Mail gibt es nicht mehr." };
  const { rundmail: r, lager } = daten;
  if (r.status !== "entwurf") return { ok: false, meldung: "Diese E-Mail ist schon verschickt." };
  if (!lager.datum_von || !lager.datum_bis) return { ok: false, meldung: "Das Lager hat noch kein Datum." };
  const angaben = lagerAngaben(lager);
  if (zeitraum !== angaben.zeitraum) {
    revalidatePath("/admin", "layout");
    return { ok: false, meldung: "Der Lagerzeitraum hat sich geändert. Bitte die Vorschau nochmals prüfen." };
  }
  const ohne = new Set(r.ohne ?? []);
  const an = test ? [test] : empfaengerListe(r.gruppe, daten.adressen, daten.angemeldete).map((e) => e.email).filter((e) => !ohne.has(e));
  // Seit dem Öffnen der Seite hat sich jemand angemeldet oder eine Adresse geändert: zuerst zeigen, dann senden.
  // Adressen vergleichen, nicht ihre Zahl: Kommt eine dazu und fällt eine weg, bleibt sie gleich.
  if (!test && (an.length !== erwartet.length || an.some((e) => !erwartet.includes(e)))) { revalidatePath("/admin", "layout"); return { ok: false, meldung: `Die Empfänger haben sich geändert, es sind jetzt ${an.length}. Bitte nochmals prüfen.` }; }
  if (!an.length) return { ok: false, meldung: "Es ist niemand ausgewählt." };
  const mail = { betreff: (test ? "Test: " : "") + betreffZeile(r.betreff), ...rundmailInhalt(r, angaben, daten.dokumente, siteUrl()) };
  const antwort = await pbWebsite(`/api/rundmail/${id}/senden`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stand, zeitraum: lager.datum_von + lager.datum_bis, an, mail, test: !!test }) });
  if (antwort.ok) after(postVersenden);
  revalidatePath("/admin", "layout");
  return antwort.ok ? { ok: true, meldung: test ? `Testmail an ${test} unterwegs` : an.length === 1 ? "1 E-Mail unterwegs" : `${an.length} E-Mails unterwegs` }
    : { ok: false, meldung: antwort.status === 409 ? "Diese E-Mail wurde inzwischen geändert oder verschickt. Bitte nochmals prüfen." : "Das hat nicht geklappt. Bitte die Adresse prüfen." };
}

export async function testSenden(id: string, stand: string, zeitraum: string, an: string): Promise<Antwort> {
  await requireEditor();
  return einlegen(id, stand, zeitraum, String(an).trim(), []);
}

export async function rundmailSenden(id: string, stand: string, zeitraum: string, erwartet: string[]): Promise<Antwort> {
  await requireEditor();
  return einlegen(id, stand, zeitraum, null, erwartet);
}
