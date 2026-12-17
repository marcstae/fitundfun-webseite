import type PocketBase from "pocketbase";
import type { RecordModel } from "pocketbase";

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
