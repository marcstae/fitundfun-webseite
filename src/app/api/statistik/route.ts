import { after, type NextRequest } from "next/server";
import { erfassen } from "@/features/statistik/erfassung";

const leer = (status = 204) => new Response(null, { status });

/** Seitenaufrufe vom Beacon (features/statistik/statistik-beacon). Antwortet immer sofort, gezählt wird danach. */
export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") || 0) > 2048) return leer(413);
  let daten: unknown;
  try {
    daten = JSON.parse(await req.text());
  } catch {
    return leer(400);
  }
  const { pfad, referrer, alt } = (daten ?? {}) as { pfad?: unknown; referrer?: unknown; alt?: unknown };
  if (typeof pfad !== "string" || !/^\/[^?#\s]{0,299}$/.test(pfad) || /^\/(admin|login|api|e2e)(\/|$)/.test(pfad)) {
    return leer();
  }
  after(() => erfassen(req.headers, { typ: "seite", pfad, referrer: typeof referrer === "string" ? referrer : "", alt: alt === true }));
  return leer();
}
