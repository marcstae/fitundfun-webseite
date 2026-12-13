import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type PocketBase from "pocketbase";
import { isTokenExpired, type RecordModel } from "pocketbase";
import { pbRequest } from "@/lib/pb";

/** Nur die von PocketBase bestätigte Sitzung zählt, nie die Angaben aus dem Cookie. */
export async function sitzungskonto(pb: PocketBase): Promise<RecordModel | null> {
  if (!pb.authStore.isValid) return null;
  try {
    return (await pb.collection("users").authRefresh()).record;
  } catch (error) {
    // Eine nicht erreichbare Datenbank beim Restore ist keine abgelaufene Sitzung.
    const status = (error as { status?: number }).status;
    if (status !== 401 && status !== 403) throw error;
    return null;
  }
}

/** Lagerleitung mit geändertem Startpasswort: darf ins Cockpit und speichern. */
export function istEditor(konto: RecordModel | null): boolean {
  return konto?.rolle === "editor" && konto.muss_passwort_aendern !== true;
}

const editorSitzung = cache(async () => {
  const pb = pbRequest((await cookies()).toString());
  // Alte SDK-Cookies enthalten zusätzlich ein Modell. Beim ersten Besuch ersetzen.
  const erneuern = !!pb.authStore.record || isTokenExpired(pb.authStore.token, 86400);
  const konto = await sitzungskonto(pb);
  if (!konto) redirect("/login?redirect=/admin");
  if (konto.rolle !== "editor") redirect("/");
  if (konto.muss_passwort_aendern === true) redirect("/admin-einrichtung");

  return { pb, email: String(konto.email), erneuern };
});

export async function editorPB() {
  return (await editorSitzung()).pb;
}

export async function requireEditor() {
  const { email, erneuern } = await editorSitzung();
  return { email, erneuern };
}

export async function lagerpasswortStatus() {
  const pb = await editorPB();
  return pb.send<{ gesetzt: boolean; passwort: string }>("/api/cockpit/lagerpasswort", { cache: "no-store" });
}

export async function pruefeEinrichtung() {
  const konto = await sitzungskonto(pbRequest((await cookies()).toString()));
  if (konto?.rolle !== "editor") redirect("/login");
  if (!konto.muss_passwort_aendern) redirect("/admin");
}
