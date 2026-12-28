"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireEditor } from "@/features/auth/admin-auth";
import { postVersenden } from "@/features/post/versand";
import { pbWebsite } from "@/lib/pb";
import { anmeldungAendern, anmeldungBestaetigen, anmeldungSpeichern } from "./annehmen";
import type { Fehler } from "./personen";
import { anmeldungenListe, anmeldungLaden, lagerLaden } from "./queries";

export type Antwort = { ok: true; id: string } | { ok: false; meldung: string; fehler?: Fehler };
const ANGABEN = "Bitte die markierten Angaben prüfen.";

/** Von Hand erfassen, etwa wenn jemand weiterhin per Mail zusagt. */
export async function erfassen(lagerId: string, schluessel: string, angaben: unknown, notiz: string): Promise<Antwort> {
  await requireEditor();
  const lager = await lagerLaden(lagerId);
  if (!lager?.datum_von || !lager.datum_bis) return { ok: false, meldung: "Das Lager hat noch kein Datum." };
  if (!/^[0-9a-f-]{36}$/.test(schluessel)) return { ok: false, meldung: "Bitte die Seite neu laden." };
  const e = await anmeldungSpeichern({ lager, roh: angaben, schluessel, quelle: "cockpit", mailAn: "", notiz: String(notiz).slice(0, 2000) });
  if (e.ok) { revalidatePath("/admin", "layout"); return e; }
  return e.grund === "angaben" ? { ok: false, meldung: ANGABEN, fehler: e.fehler } : { ok: false, meldung: "Diese Anmeldung ist schon gespeichert." };
}

export async function korrigieren(id: string, stand: string, angaben: unknown, notiz: string, status: "angemeldet" | "storniert"): Promise<Antwort> {
  await requireEditor();
  const daten = await anmeldungLaden(id);
  if (!daten) return { ok: false, meldung: "Diese Anmeldung gibt es nicht mehr." };
  const e = await anmeldungAendern({ id, lager: daten.lager, roh: angaben, stand, eingang: daten.anmeldung.created, notiz: String(notiz).slice(0, 2000), status: status === "storniert" ? "storniert" : "angemeldet" });
  if (e.ok) { revalidatePath("/admin", "layout"); return { ok: true, id }; }
  return e.grund === "angaben" ? { ok: false, meldung: ANGABEN, fehler: e.fehler } : { ok: false, meldung: "Diese Anmeldung wurde inzwischen geändert. Bitte deine Eingaben vor dem Neuladen kopieren." };
}

export async function nochmalsSenden(id: string, an: string): Promise<{ ok: boolean }> {
  await requireEditor();
  if (!/^[a-z0-9]{15}$/.test(id)) return { ok: false };
  const antwort = await pbWebsite(`/api/post/${id}/nochmals`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ an }) });
  if (antwort.ok) after(postVersenden);
  revalidatePath("/admin", "layout");
  return { ok: antwort.ok };
}

/** Definitiv zusagen: eine Anmeldung oder ohne `id` alle des Lagers, die noch offen sind. */
export async function bestaetigen(lagerId: string, id?: string): Promise<{ ok: boolean; meldung: string }> {
  await requireEditor();
  const lager = await lagerLaden(lagerId);
  if (!lager?.datum_von || !lager.datum_bis) return { ok: false, meldung: "Das Lager hat noch kein Datum." };
  const offen = (await anmeldungenListe(lagerId)).filter((a) => a.status === "angemeldet" && !a.bestaetigt && (!id || a.id === id));
  let n = 0;
  for (const a of offen) if (await anmeldungBestaetigen(lager, a)) n++;
  if (n) after(postVersenden);
  revalidatePath("/admin", "layout");
  return n ? { ok: true, meldung: n === 1 ? "Bestätigt, die Mail ist unterwegs" : `${n} bestätigt, die Mails sind unterwegs` } : { ok: false, meldung: "Hier gibt es nichts mehr zu bestätigen." };
}
