import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { pbRequest } from "./pb";

// Auch dynamische Seiten brauchen bei kurzen Ausfällen den letzten öffentlichen Stand.
// Keine Sitzung, Freischaltung oder geschützten Felder in diesen Cache aufnehmen.
const tag = "oeffentliche-listen";

export function publicList<T>(collection: string, sort = "") {
  const laden = () => pbRequest().collection(collection).getFullList<T>({ sort });
  // Next speichert die Listen auf Disk, eine spätere Tag-Invalidierung aber nur im Prozess.
  // Nach Neustart zuerst den aktuellen Datenstand lesen. Alle Routen teilen denselben Prozessstart.
  const lesen = unstable_cache(laden, [tag, collection, sort, String(performance.timeOrigin)], { tags: [tag], revalidate: 300 });
  // Nur die Daten cachen. Eine vorgerenderte Seite könnte nach einem Neustart älter sein.
  return cache(async () => {
    await connection();
    return lesen();
  });
}

export function websiteErneuern() {
  revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
}
