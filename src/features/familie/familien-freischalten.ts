"use server";

import { cookies, headers } from "next/headers";
import { clientIp, netz } from "@/lib/ip";
import { after } from "next/server";
import {
  FAMILY_ACCESS_COOKIE,
  familyCookieOptionen,
  freischaltCookie,
  recordUnlockFailure,
  releaseUnlockAttempt,
  unlockAttemptAllowed,
  unlockIpBlocked,
} from "@/features/auth/family-access";
import { erfassen } from "@/features/statistik/erfassung";

export type UnlockState = { ok?: boolean; fehler?: "falsch" | "blockiert" | "technisch" };

/**
 * Lagerpasswort prüfen und den Zugang per Cookie auf dem Gerät speichern
 * (geschützte Dokumente, Fotoalbum, Kontaktangaben).
 */
export async function unlockFamilyAccess(_state: UnlockState, formData: FormData): Promise<UnlockState> {
  const headerStore = await headers();
  const ip = netz(clientIp(headerStore));
  // Auf welcher Seite das Passwort eingegeben wurde (Statistik).
  const pfad = (() => {
    try {
      return new URL(headerStore.get("referer") ?? "").pathname;
    } catch {
      return "";
    }
  })();
  if (!unlockAttemptAllowed(ip)) {
    // Nach dem eigenen Limit der IP zählen weitere Versuche als falsch (Statistik), sonst sähe man nur 10. Sperrt nur
    // das globale Limit, kann es eine Familie mit richtigem Passwort sein: nicht zählen.
    if (unlockIpBlocked(ip)) after(() => erfassen(headerStore, { typ: "fehlversuch", pfad }));
    return { fehler: "blockiert" };
  }
  // Den Versuch vor der asynchronen Prüfung zählen: Sonst kämen gleichzeitige Anfragen alle durch,
  // bevor der erste Fehlversuch gezählt ist. Freigegeben wird er auf jedem Weg ausser «falsch».
  recordUnlockFailure(ip);

  const password = formData.get("password");
  let cookieWert: string | null;
  try {
    cookieWert = typeof password === "string" ? await freischaltCookie(password) : null;
  } catch (e) {
    releaseUnlockAttempt(ip);
    console.error("fitundfun: Lagerpasswort konnte nicht geprüft werden", e);
    return { fehler: "technisch" };
  }
  if (!cookieWert) {
    // Im Cockpit je Person sichtbar (Statistik): wer das Lagerpasswort durchprobiert.
    after(() => erfassen(headerStore, { typ: "fehlversuch", pfad }));
    return { fehler: "falsch" };
  }
  releaseUnlockAttempt(ip);

  (await cookies()).set(FAMILY_ACCESS_COOKIE, cookieWert, familyCookieOptionen(headerStore.get("x-forwarded-proto")));
  after(() => erfassen(headerStore, { typ: "freischaltung", pfad }));
  return { ok: true };
}
