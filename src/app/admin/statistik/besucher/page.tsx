import { AnkerOeffnen } from "@/features/statistik/components/anker-oeffnen";
import { StatistikFehler } from "@/features/statistik/components/kasten";
import { Besuchertag, DokumentPersonen } from "@/features/statistik/components/besuchertag";
import { besucherUebersicht } from "@/features/statistik/queries";
import { StatistikKopf } from "@/features/statistik/components/kopf";
import { zuerichTag } from "@/features/statistik/zeitraum";

export const metadata = { title: "Besucher" };

/**
 * Reiter «Besucher»: ein Tag als Zeitstrahl, Geräte mit derselben IP als Haushalt gebündelt. Jede Marke führt zum
 * Ereignis in der Liste darunter (neueste zuoberst), dort klappt es mit allen Angaben auf.
 * ?tag=YYYY-MM-DD (Standard heute), ?stunde=0–23 (Klick im 48-Stunden-Diagramm), ?dokument=: wer es geladen hat.
 */
export default async function BesucherPage({ searchParams }: { searchParams: Promise<{ tag?: string; stunde?: string; dokument?: string }> }) {
  const { tag: tagParam = "", stunde: stundeParam = "", dokument: dokParam = "" } = await searchParams;
  const heute = zuerichTag();
  const tag = /^\d{4}-\d{2}-\d{2}$/.test(tagParam) && tagParam <= heute ? tagParam : heute;
  const stunde = /^\d{1,2}$/.test(stundeParam) && Number(stundeParam) < 24 ? Number(stundeParam) : null;
  const dokument = /^[a-z0-9]{15}$/.test(dokParam) ? dokParam : "";
  const { daten, hinweise, name, mitHinweis } = await besucherUebersicht(tag, dokument);

  return (
    <div>
      <StatistikKopf aktiv="besucher" offen={hinweise?.offen.length} />
      <AnkerOeffnen />
      {dokument ? (
        hinweise && <DokumentPersonen personen={hinweise.dokument ?? []} gekuerzt={!!hinweise.dokumentGekuerzt} name={name} />
      ) : !daten ? (
        <StatistikFehler />
      ) : (
        <Besuchertag daten={daten} heute={heute} stunde={stunde} mitHinweis={mitHinweis} />
      )}
    </div>
  );
}
