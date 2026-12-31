import { notFound } from "next/navigation";
import { EditableDokumentList } from "@/features/dokumente/dokument-editor";
import { lagerBearbeiten } from "@/features/lager/queries";
import { BEREICHE } from "../../../bereiche";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";

export const generateMetadata = lagerTitel(BEREICHE.dokumente.titel);

export default async function DokumentePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, daten = await lagerBearbeiten(id);
  if (!daten) notFound();
  return (
    <LagerRahmen id={id} bereich="dokumente"><section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7">
      <h2 className="font-display text-2xl text-ink">Dokumente</h2>
      <p className="mb-6 mt-2 max-w-3xl text-sm font-semibold leading-relaxed text-muted">Hochladen, ersetzen und sortieren wird sofort gespeichert. «Link kopieren» liefert einen Link für Mails, der auch nach einer neuen Fassung gültig bleibt.</p>
      <EditableDokumentList lagerId={daten.lager.id} existing={daten.dokumente} />
    </section></LagerRahmen>
  );
}
