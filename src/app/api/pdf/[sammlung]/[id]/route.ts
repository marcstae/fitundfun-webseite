import { editorPB } from "@/features/auth/admin-auth";
import { hindernis, pdfErzeugen, rechnungLaden } from "@/features/rechnung/queries";

type Kontext = { params: Promise<{ sammlung: string; id: string }> };

const kopf = (name: string) => ({ "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" });

/** PDF einer Anmeldung oder Rechnung, nur fürs Cockpit. `?fassung=0` liefert das Original, ein Entwurf seine Vorschau. */
export async function GET(req: Request, { params }: Kontext) {
  const { sammlung, id } = await params;
  if (!["anmeldungen", "rechnungen"].includes(sammlung) || !/^[a-z0-9]{15}$/.test(id)) return new Response(null, { status: 404 });
  const pb = await editorPB();
  const eintrag = await pb.collection(sammlung).getOne<{ id: string; collectionId: string; pdf: string[] }>(id).catch(() => null);
  const dateien = eintrag ? [eintrag.pdf].flat().filter(Boolean) : [];
  if (sammlung === "rechnungen" && eintrag && !dateien.length) {
    const daten = await rechnungLaden(id);
    const fehlt = daten ? hindernis(daten.rechnung, daten.planung, daten.anmeldung?.status) : "Diese Rechnung gibt es nicht mehr.";
    if (!daten || fehlt) return new Response(fehlt, { status: 409, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return new Response(new Uint8Array(await pdfErzeugen(daten, daten.rechnung.nummer || "Entwurf")), { headers: kopf("Rechnung-Entwurf.pdf") });
  }
  const fassung = new URL(req.url).searchParams.get("fassung");
  const datei = fassung === null ? dateien.at(-1) : dateien[Number(fassung)];
  if (!eintrag || !datei) return new Response(null, { status: 404 });
  const antwort = await fetch(pb.files.getURL(eintrag, datei, { token: await pb.files.getToken() }), { cache: "no-store" });
  if (!antwort.ok) return new Response(null, { status: 502 });
  return new Response(antwort.body, { headers: kopf(datei.replace(/_[a-z0-9]{10}(?=\.pdf$)/, "")) });
}
