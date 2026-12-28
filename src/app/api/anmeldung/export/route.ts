import { alterAm, naechte, NIVEAU, SPORT } from "@/features/anmeldung/personen";
import { anmeldungenListe, lagerLaden } from "@/features/anmeldung/queries";
import { csvZeile } from "@/features/anmeldung/zahlen";
import { formatTagKurz } from "@/lib/datum";

/** Eine Zeile je Person für Excel. Sitzung prüfen die Abfragen (editorPB). */
export async function GET(req: Request) {
  const lager = await lagerLaden(new URL(req.url).searchParams.get("lager") ?? "").catch(() => null);
  if (!lager) return new Response(null, { status: 404 });
  const von = lager.datum_von.slice(0, 10);
  const zeilen = (await anmeldungenListe(lager.id)).filter((a) => a.status === "angemeldet").reverse().flatMap((a) => a.personen.map((p) => [
    p.nachname, p.vorname, formatTagKurz(p.geburtsdatum), alterAm(p.geburtsdatum, von), formatTagKurz(p.anreise), formatTagKurz(p.abreise), naechte(p),
    p.sport ? SPORT[p.sport] : "", p.niveau ? NIVEAU[p.niveau] : "", p.skipass_von ? formatTagKurz(p.skipass_von) : "", p.skipass_bis ? formatTagKurz(p.skipass_bis) : "",
    p.ausweis, p.vegetarisch, p.allergien, p.leiter, `${a.kontakt.vorname} ${a.kontakt.nachname}`, a.kontakt.strasse, a.kontakt.plz, a.kontakt.ort, a.kontakt.email, a.kontakt.telefon, a.bemerkung, !!a.bestaetigt,
  ]));
  const kopf = ["Nachname", "Vorname", "Geboren", "Alter", "Anreise", "Abreise", "Nächte", "Sport", "Niveau", "Skipass von", "Skipass bis", "Ausweis", "Vegetarisch", "Allergien", "Leiter", "Kontakt", "Strasse", "PLZ", "Ort", "E-Mail", "Telefon", "Bemerkung", "Bestätigt"];
  // Ohne die Markierung am Anfang liest Excel Umlaute falsch.
  return new Response("\uFEFF" + [kopf, ...zeilen].map(csvZeile).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="Anmeldungen-${lager.jahr}.csv"`, "Cache-Control": "private, no-store" },
  });
}
