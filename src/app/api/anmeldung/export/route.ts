import { excelListe } from "@/features/anmeldung/export";
import { anmeldungenListe, lagerLaden } from "@/features/anmeldung/queries";
import { pbWebsite } from "@/lib/pb";

/** Liste für Excel. Sitzung prüfen die Abfragen (editorPB). Die Version steht im Dateinamen. */
export async function GET(req: Request) {
  const lager = await lagerLaden(new URL(req.url).searchParams.get("lager") ?? "").catch((e) => {
    // Ohne Sitzung wirft die Abfrage den Wechsel zum Login: weiterreichen.
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  });
  if (!lager) return new Response(null, { status: 404 });
  const { csv, stand } = excelListe(lager, await anmeldungenListe(lager.id));
  const antwort = await pbWebsite(`/api/export/${lager.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stand }) });
  if (!antwort.ok) return new Response(null, { status: 503 });
  const { version } = (await antwort.json()) as { version: number };
  // Ohne die Markierung am Anfang liest Excel Umlaute falsch.
  return new Response("\uFEFF" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="Anmeldungen-${lager.jahr}-Version-${version}.csv"`, "Cache-Control": "private, no-store" },
  });
}
