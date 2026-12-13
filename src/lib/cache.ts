import "server-only";
import { cache } from "react";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { pbRequest } from "./pb";

// Auch dynamische Seiten brauchen bei kurzen Ausfällen den letzten öffentlichen Stand.
// Keine Sitzung, Freischaltung oder geschützten Felder in diesen Cache aufnehmen.
const tag = "oeffentliche-listen";

export function publicList<T>(collection: string, sort = "") {
  const laden = () => pbRequest().collection(collection).getFullList<T>({ sort });
  const lesen = unstable_cache(laden, [tag, collection, sort], { tags: [tag], revalidate: 300 });
  // Beim Docker-Build ohne PocketBase keine leeren Listen in den Datencache schreiben.
  return cache(() => process.env.NEXT_PHASE === "phase-production-build" ? laden().catch(() => []) : lesen());
}

export function websiteErneuern() {
  revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
}
