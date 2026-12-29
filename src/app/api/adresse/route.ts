import { vorschlaege } from "@/features/anmeldung/adressen";
import { jsonLesen } from "@/lib/anfrage";
import { clientIp } from "@/lib/ip";
import { siteUrl } from "@/lib/site";
import { zuViele } from "@/lib/zaehler";

const DIENST = "https://api3.geo.admin.ch/rest/services/api/SearchServer";

/**
 * Adressvorschläge aus dem amtlichen Verzeichnis (swisstopo). Über unseren Server: So sieht der Dienst weder Gerät
 * noch Person. Als POST, damit die Eingabe in keinem Zugriffsprotokoll steht. Fällt er aus, tippt man einfach weiter.
 */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== siteUrl()) return new Response(null, { status: 403 });
  const { q } = ((await jsonLesen(req, 2048)) ?? {}) as { q?: unknown };
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 100 || zuViele("adresse", clientIp(req.headers), 400)) return Response.json([]);
  const kanton = /^[A-Z]{2}$/.test(req.headers.get("cf-region-code") ?? "") ? req.headers.get("cf-region-code")! : "";
  const suchen = async (text: string) => {
    const suche = new URLSearchParams({ type: "locations", origins: "address", limit: "50", searchText: text });
    const antwort = await fetch(`${DIENST}?${suche}`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    return antwort.ok ? (((await antwort.json()) as { results?: object[] }).results ?? []) : [];
  };
  try {
    // Der Dienst liefert höchstens 50 beliebige Treffer. Darum den eigenen Kanton zusätzlich gezielt suchen,
    // ausser der Ort steht mit der Postleitzahl schon fest.
    const nah = kanton && !/\d{4}/.test(q) ? suchen(`${q.trim()} ch ${kanton.toLowerCase()}`) : [];
    const results = (await Promise.all([nah, suchen(q.trim())])).flat();
    return Response.json(vorschlaege({ results }, q, kanton), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json([]);
  }
}
