import { vorschlaege } from "@/features/anmeldung/adressen";
import { jsonLesen } from "@/lib/anfrage";
import { clientIp } from "@/lib/ip";
import { siteUrl } from "@/lib/site";
import { zuViele } from "@/lib/zaehler";

const DIENST = "https://api3.geo.admin.ch/rest/services/ech";
const GEBAEUDE = "ch.swisstopo.amtliches-gebaeudeadressverzeichnis";
const STRASSEN = "ch.swisstopo.amtliches-strassenverzeichnis";

/**
 * Adressvorschläge aus dem amtlichen Verzeichnis (swisstopo). Über unseren Server: So sieht der Dienst weder Gerät
 * noch Person. Als POST, damit die Eingabe in keinem Zugriffsprotokoll steht. Fällt er aus, tippt man einfach weiter.
 */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== siteUrl()) return new Response(null, { status: 403 });
  const { q, plz } = ((await jsonLesen(req, 2048)) ?? {}) as { q?: unknown; plz?: unknown };
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 100 || zuViele("adresse", clientIp(req.headers), 400)) return Response.json([]);
  const kanton = /^[A-Z]{2}$/.test(req.headers.get("cf-region-code") ?? "") ? req.headers.get("cf-region-code")! : "";
  const ort = typeof plz === "string" && /^\d{4}$/.test(plz) ? plz : "";
  const signal = AbortSignal.timeout(2500);
  const abfrage = async (pfad: string, parameter: Record<string, string>) => {
    const suche = new URLSearchParams({ ...parameter, returnGeometry: "false" });
    try {
      const antwort = await fetch(`${DIENST}/${pfad}?${suche}`, { cache: "no-store", signal });
      const daten = antwort.ok ? await antwort.json() : null;
      return Array.isArray(daten?.results) ? daten.results : [];
    } catch { return []; }
  };
  const suchen = (searchText: string) => abfrage("SearchServer", { type: "locations", origins: "address", searchText });
  const text = q.trim();
  // Bei häufigen Namen liefert die Textsuche nur Strassen ohne Nummer. Die PLZ ist nur im Strassenverzeichnis suchbar.
  const eingaenge = async () => {
    const name = { searchField: "stn_label", searchText: text[0].toUpperCase() + text.slice(1), contains: "false" };
    if (!ort) return abfrage("MapServer/find", { layer: GEBAEUDE, ...name });
    const layerDefs = JSON.stringify({ [STRASSEN]: `zip_label like '%${ort}%'` });
    const strassen = await abfrage("MapServer/find", { layer: STRASSEN, ...name, layerDefs });
    const id = strassen[0]?.attributes?.str_esid;
    return Number.isInteger(id) ? abfrage("MapServer/find", { layer: GEBAEUDE, searchField: "str_esid", searchText: String(id), contains: "false" }) : [];
  };
  const nah = kanton && !ort && !/\d{4}/.test(q) ? suchen(`${text} ch ${kanton.toLowerCase()}`) : [];
  const nummern = /\s$/.test(q) ? await eingaenge() : [];
  const alle = nummern.length ? nummern : await suchen(ort ? `${text} ${ort}` : text);
  const liste = vorschlaege({ results: [...await nah, ...alle] }, q, kanton);
  return Response.json(ort ? liste.filter((v) => v.plz === ort) : liste, { headers: { "Cache-Control": "no-store" } });
}
