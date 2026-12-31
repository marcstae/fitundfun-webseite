import { notFound } from "next/navigation";
import { anmeldungenListe } from "@/features/anmeldung/queries";
import { hatFotoarchiv } from "@/features/lager/auswahl";
import { lagerBearbeiten } from "@/features/lager/queries";
import { lageLaden } from "@/features/planung/queries";
import { schritte } from "@/features/planung/stand";
import { lagerTitel } from "../../titel";
import { Einrichten } from "./einrichten";
import { LagerRahmen } from "./rahmen";

export const generateMetadata = lagerTitel("Lager");

export default async function EinrichtenPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ schritt?: string }> }) {
  const { id } = await params, { schritt = "" } = await searchParams;
  const [daten, inhalt, anmeldungen] = await Promise.all([lageLaden(id), lagerBearbeiten(id), anmeldungenListe(id)]);
  if (!daten || !inhalt) notFound();
  const { lager, planung, vorschlag, aktuelles, stand, lage } = daten, { fotos, dokumente } = inhalt, fotoUrl = inhalt.fotoalbum?.url ?? "";
  const liste = schritte({
    ...lage, lager, dokumente: dokumente.length, angemeldet: anmeldungen.filter((a) => a.status === "angemeldet").length,
    fotos: [fotoUrl && "Fotoalbum", lager.youtube_url && "Video", fotos.length && "Archivfotos"].filter(Boolean).join(", "),
  });
  // `key`: Ein Link aus der Übersicht öffnet seinen Abschnitt auch dann, wenn die Seite schon offen ist.
  return (
    <LagerRahmen id={id} bereich="">
      <Einrichten key={schritt} lager={lager} planung={planung} vorschlag={vorschlag} aktuelles={aktuelles} fotoUrl={fotoUrl} heute={lage.heute} ohneDokumente={!dokumente.length}
        archivfotos={hatFotoarchiv(lager) && (!fotoUrl || fotos.length > 0) ? fotos : null} mitFotos={fotos.length > 0}
        stand={stand} schritte={liste} start={schritt} />
    </LagerRahmen>
  );
}
