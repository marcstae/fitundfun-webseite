"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { abgemeldet, requireEditor } from "@/features/auth/admin-auth";
import { postVersenden } from "@/features/post/versand";
import { pbWebsite } from "@/lib/pb";
import { anmeldungAendern, anmeldungBestaetigen, anmeldungSpeichern } from "./annehmen";
import type { Fehler } from "./personen";
import { anmeldungLaden, lagerLaden } from "./queries";

export type Antwort = { ok: true; id: string } | { ok: false; meldung: string; fehler?: Fehler };
const ANGABEN = "Bitte die markierten Angaben prüfen.";

/** Von Hand erfassen, etwa wenn jemand weiterhin per Mail zusagt. */
export async function erfassen(lagerId: string, schluessel: string, angaben: unknown, notiz: string): Promise<Antwort> {
  const grund = await abgemeldet();
  if (grund) return { ok: false, meldung: grund };
  const lager = await lagerLaden(lagerId);
  if (!lager?.datum_von || !lager.datum_bis) return { ok: false, meldung: "Das Lager hat noch kein Datum." };
  if (!/^[0-9a-f-]{36}$/.test(schluessel)) return { ok: false, meldung: "Bitte die Seite neu laden." };
  const e = await anmeldungSpeichern({ lager, roh: angaben, schluessel, quelle: "cockpit", mailAn: "", notiz: String(notiz).slice(0, 2000) });
  if (e.ok) return e;
  return e.grund === "angaben" ? { ok: false, meldung: ANGABEN, fehler: e.fehler } : { ok: false, meldung: "Diese Anmeldung ist schon gespeichert, deine letzten Änderungen aber nicht. Bitte in der Liste öffnen und dort nachtragen." };
}

export async function korrigieren(id: string, stand: string, angaben: unknown, notiz: string): Promise<Antwort> {
  const grund = await abgemeldet();
  if (grund) return { ok: false, meldung: grund };
  const daten = await anmeldungLaden(id);
  if (!daten) return { ok: false, meldung: "Diese Anmeldung gibt es nicht mehr." };
  const e = await anmeldungAendern({ id, lager: daten.lager, roh: angaben, stand, eingang: daten.anmeldung.created, notiz: String(notiz).slice(0, 2000) });
  // Ohne revalidatePath: Es baute das Formular neu auf, bevor es zur Ansicht wechselt. Die lädt ohnehin frisch.
  if (e.ok) return { ok: true, id };
  return e.grund === "angaben" ? { ok: false, meldung: ANGABEN, fehler: e.fehler } : { ok: false, meldung: "Diese Anmeldung wurde inzwischen geändert. Bitte deine Eingaben vor dem Neuladen kopieren." };
}

export async function nochmalsSenden(id: string, stand: string, an: string): Promise<{ ok: boolean; meldung: string }> {
  await requireEditor();
  const falsch = { ok: false, meldung: "Das hat nicht geklappt. Bitte die Adresse prüfen oder die Seite neu laden." };
  if (!/^[a-z0-9]{15}$/.test(id)) return falsch;
  const antwort = await pbWebsite(`/api/post/${id}/nochmals`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stand, an }) });
  if (antwort.ok) after(postVersenden);
  revalidatePath("/admin", "layout");
  if (antwort.status === 409) return { ok: false, meldung: "Die Mail hat sich inzwischen geändert. Bitte das Versandziel nochmals prüfen." };
  return antwort.ok ? { ok: true, meldung: "Wird nochmals verschickt" } : falsch;
}

/** Unklar, ob eine Mail ankam: Die Familie hat sie, also ist nichts mehr zu tun. */
export async function alsAngekommen(id: string): Promise<{ ok: boolean; meldung: string }> {
  await requireEditor();
  const falsch = { ok: false, meldung: "Das hat nicht geklappt. Bitte die Seite neu laden." };
  if (!/^[a-z0-9]{15}$/.test(id)) return falsch;
  const antwort = await pbWebsite(`/api/post/${id}/angekommen`, { method: "POST" });
  revalidatePath("/admin", "layout");
  return antwort.ok ? { ok: true, meldung: "Erledigt" } : falsch;
}

/** Definitiv zusagen. Immer einzeln: Die Lagerleitung soll jede Anmeldung angeschaut haben. */
export async function bestaetigen(id: string, stand: string, zeitraum: string): Promise<{ ok: boolean; meldung: string }> {
  await requireEditor();
  const daten = await anmeldungLaden(id);
  if (!daten) return { ok: false, meldung: "Diese Anmeldung gibt es nicht mehr." };
  const neu = await anmeldungBestaetigen(daten.lager, stand, zeitraum, daten.anmeldung);
  if (neu) after(postVersenden);
  revalidatePath("/admin", "layout");
  return neu ? { ok: true, meldung: "Bestätigt, die Zusage ist unterwegs" } : { ok: false, meldung: "Die Anmeldung oder der Lagerzeitraum wurde inzwischen geändert. Bitte nochmals prüfen." };
}

export async function statusSetzen(id: string, stand: string, status: "angemeldet" | "storniert"): Promise<{ ok: boolean; meldung: string }> {
  await requireEditor();
  if (!/^[a-z0-9]{15}$/.test(id) || !["angemeldet", "storniert"].includes(status)) return { ok: false, meldung: "Das hat nicht geklappt." };
  const antwort = await pbWebsite(`/api/anmeldung/${id}/status`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, stand }) });
  revalidatePath("/admin", "layout");
  return antwort.ok ? { ok: true, meldung: status === "storniert" ? "Storniert" : "Wieder angemeldet, jetzt noch bestätigen" }
    : { ok: false, meldung: "Diese Anmeldung wurde inzwischen geändert. Bitte die Seite neu laden." };
}
