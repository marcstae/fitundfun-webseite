import { after, type NextRequest } from "next/server";
import { erfassen } from "@/features/statistik/erfassung";
import { jsonLesen } from "@/lib/anfrage";
import { clientIp } from "@/lib/ip";
import { zuViele } from "@/lib/zaehler";

const leer = (status = 204) => new Response(null, { status });

/** Seitenaufrufe vom Beacon (features/statistik/statistik-beacon). Antwortet immer sofort, gezählt wird danach. */
export async function POST(req: NextRequest) {
  const daten = await jsonLesen(req, 2048);
  if (daten === undefined) return leer(413);
  if (daten === null) return leer(400);
  const { pfad, referrer, alt } = daten as { pfad?: unknown; referrer?: unknown; alt?: unknown };
  if (typeof pfad !== "string" || !/^\/[^?#\s]{0,299}$/.test(pfad) || /^\/(admin|login|api|e2e)(\/|$)/.test(pfad)) {
    return leer();
  }
  // Ein Lagerhaus voller Familien teilt sich einen Anschluss, ein Skript füllt sonst die Datenbank.
  if (zuViele("statistik", clientIp(req.headers), 2000)) return leer();
  after(() => erfassen(req.headers, { typ: "seite", pfad, referrer: typeof referrer === "string" ? referrer : "", alt: alt === true }));
  return leer();
}
