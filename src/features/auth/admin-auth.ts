import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isTokenExpired } from "pocketbase";
import { pbRequest } from "@/lib/pb";
import { istEditor, sitzungskonto } from "./sitzung";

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

/**
 * Zuerst aufrufen, wenn eine Aktion ein ausgefülltes Formular speichert: `requireEditor` führte ohne Sitzung zum Login,
 * und alles Getippte wäre weg. Leer heisst angemeldet, sonst der Grund.
 */
export async function abgemeldet(): Promise<string> {
  return istEditor(await sitzungskonto(pbRequest((await cookies()).toString()))) ? ""
    : "Du bist nicht mehr angemeldet. Deine Eingaben sind noch da: Melde dich in einem neuen Tab an und speichere dann nochmals.";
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
