import { AnkerOeffnen } from "@/features/statistik/components/anker-oeffnen";
import { StatistikFehler } from "@/features/statistik/components/kasten";
import { PersonDetail } from "@/features/statistik/components/person-detail";
import Link from "next/link";
import { besucherDetail } from "@/features/statistik/queries";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { pbZeit } from "@/features/statistik/formatierung";
import { zuerichTag } from "@/features/statistik/zeitraum";

export const metadata = { title: "Person" };

/** Alles zu einer Person (Besucher-Hash): Einschätzung, Besuche nach Tag, Dokumente, Gerät, Haushalt, Verlauf. */
export default async function BesucherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{16}$/.test(id)) notFound();
  const { daten, jahreAlle } = await besucherDetail(id);
  if (daten === undefined) notFound();
  const zurueck = daten ? `/admin/statistik/besucher?tag=${zuerichTag(pbZeit(daten.person.letzter))}#b-${id}` : "/admin/statistik/besucher";

  return (
    <div>
      <AnkerOeffnen />
      <Link
        href={zurueck}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Besucher
      </Link>
      {daten ? (
        <PersonDetail daten={daten} jahreAlle={jahreAlle} />
      ) : (
        <StatistikFehler />
      )}
    </div>
  );
}
