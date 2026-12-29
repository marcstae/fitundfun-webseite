import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { zuPruefen } from "@/features/anmeldung/queries";
import { rechnungenLaden } from "@/features/rechnung/queries";
import { rundmailsListe } from "@/features/rundmail/queries";
import { formatZeitraum } from "@/lib/datum";
import type { Bereich } from "../../bereiche";
import { LagerMarke } from "../../marke";
import { Reiter } from "./reiter";

/**
 * Rahmen für alles zu einem Lager: gross das Jahr, damit niemand im falschen arbeitet, darunter die Reiter.
 * Kein layout.tsx: Das bliebe beim Wechsel des Reiters stehen und zeigte eine alte Zahl neben einer frischen Liste.
 */
export async function LagerRahmen({ id, bereich, children }: { id: string; bereich: Bereich; children: React.ReactNode }) {
  const daten = await rechnungenLaden(id);
  if (!daten) notFound();
  const { lager, planung, anmeldungen, zuPruefen: rechnungen } = daten, archiv = lager.status === "archiviert";
  // Alte Lager aus der Zeit vor der Online-Anmeldung haben weder Anmeldungen noch Rechnungen oder E-Mails.
  const betrieb = !archiv || !!planung || !!anmeldungen.length || !!(await rundmailsListe(id)).length;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="camp-display text-4xl text-ink sm:text-5xl">Lager {lager.jahr}</h1>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-muted">
            <LagerMarke status={lager.status} /> {lager.datum_von && lager.datum_bis ? formatZeitraum(lager.datum_von, lager.datum_bis) : "Noch ohne Datum"}
          </p>
        </div>
        <Button asChild variant="outline" className="bg-white"><Link href={`/lager/${lager.jahr}${lager.status === "entwurf" ? "?vorschau=1" : ""}`} target="_blank"><Eye /> {lager.status === "entwurf" ? "Vorschau" : "Ansehen"}</Link></Button>
      </div>
      <Reiter lager={id} bereich={bereich} betrieb={betrieb} offen={{ anmeldungen: archiv ? 0 : zuPruefen(anmeldungen).length, rechnungen }} />
      {children}
    </div>
  );
}
