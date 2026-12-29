import "server-only";
import { cache } from "react";
import { editorPB, lagerpasswortStatus } from "@/features/auth/admin-auth";
import { zuerichTag } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";
import { anmeldestand, kontoFehlt, preisFehlt, wartetAuf } from "./stand";
import type { Lagerplanung } from "./tarife";

/** Alle Lager, das neueste zuerst. Das Menü, die Reiter und die Seite selbst fragen im selben Aufruf danach. */
export const lagerMitPlanung = cache(async () => {
  const pb = await editorPB();
  const [lager, planungen] = await Promise.all([
    pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" }),
    pb.collection("lagerplanung").getFullList<Lagerplanung>(),
  ]);
  return lager.map((l) => ({ lager: l, planung: planungen.find((p) => p.lager === l.id) ?? null }));
});

/**
 * Ein bestimmtes Lager. Bewusst ohne Vorauswahl: Wer das nächste Lager vorbereitet, darf nie aus Versehen im laufenden landen.
 * `vorschlag`: Preise, Konto und Adresse je vom letzten früheren Lager, das sie hat. Nie die Daten des Zeitraums.
 */
export async function planungLaden(lagerId: string) {
  const alle = await lagerMitPlanung(), eintrag = alle.find((e) => e.lager.id === lagerId);
  if (!eintrag) return null;
  const letzte = (hat: (p: Lagerplanung) => unknown) => alle.find((e) => e.lager.jahr < eintrag.lager.jahr && e.planung && hat(e.planung));
  const preise = letzte((p) => p.tarife && !preisFehlt(p.tarife)), konto = letzte((p) => !kontoFehlt(p.konto)), mail = letzte((p) => p.mail_an);
  return {
    ...eintrag,
    vorschlag: { preise: preise && { jahr: preise.lager.jahr, wert: preise.planung!.tarife! }, konto: konto && { jahr: konto.lager.jahr, wert: konto.planung!.konto! }, mail_an: mail?.planung!.mail_an ?? "" },
    /** Das andere Lager, das gerade auf der Website steht. */
    aktuelles: alle.find((e) => e.lager.status === "veroeffentlicht" && e.lager.id !== lagerId)?.lager ?? null,
  };
}

/** Dazu, was es für den Satz zur Anmeldung und die Schritte braucht (stand.ts). */
export async function lageLaden(lagerId: string) {
  const [daten, alle, passwort] = await Promise.all([planungLaden(lagerId), lagerMitPlanung(), lagerpasswortStatus()]);
  if (!daten) return null;
  const { lager, planung, vorschlag } = daten, heute = zuerichTag();
  const lage = { lager, planung, wartetAuf: wartetAuf(lager.jahr, alle.map((e) => e.lager), heute), lagerpasswort: passwort.gesetzt, heute };
  return { ...daten, stand: anmeldestand(lage), lage: { ...lage, vorschlag: { preise: vorschlag.preise?.jahr, konto: vorschlag.konto?.jahr } } };
}
export type Vorschlag = NonNullable<Awaited<ReturnType<typeof planungLaden>>>["vorschlag"];
