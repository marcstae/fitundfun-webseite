import "server-only";
import { editorPB } from "@/features/auth/admin-auth";
import type { LagerRecord } from "@/lib/pb-types";
import type { Lagerplanung } from "./tarife";

/** Lager, mit denen gerade gearbeitet wird: Entwurf und aktuelles, sonst das neueste. `?lager=` wählt ein anderes. */
export async function planungLaden(wahl?: string) {
  const pb = await editorPB();
  const [lager, planungen] = await Promise.all([
    pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" }),
    pb.collection("lagerplanung").getFullList<Lagerplanung>(),
  ]);
  const geplant = lager.filter((l) => l.status !== "archiviert" || planungen.some((p) => p.lager === l.id));
  const aktuell = lager.find((l) => l.id === wahl) ?? lager.find((l) => l.status === "veroeffentlicht") ?? lager[0] ?? null;
  const planung = planungen.find((p) => p.lager === aktuell?.id) ?? null;
  // Vorlage für ein neues Lager: Tarife, Konto und Adresse vom letzten Lager, das welche hat.
  const vorlage = lager.filter((l) => aktuell && l.jahr < aktuell.jahr).map((l) => planungen.find((p) => p.lager === l.id)).find(Boolean) ?? null;
  return { lager: aktuell, planung, vorlage, auswahl: geplant.length ? geplant : lager.slice(0, 1) };
}
