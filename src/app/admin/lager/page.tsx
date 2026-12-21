import type { LagerRecord } from "@/lib/pb-types";
import Link from "next/link";
import { ArrowRight, CalendarDays, Eye } from "lucide-react";
import { lagerListe } from "@/features/lager/queries";
import { formatDateRange } from "@/lib/datum";
import { NeuesLagerButton } from "@/features/lager/neues-lager-wizard";

export default async function AdminLagerPage() {
  const lager = await lagerListe();
  const jahre = new Set(lager.map((eintrag) => eintrag.jahr));
  let nextJahr = new Date().getFullYear() + 1;
  while (jahre.has(nextJahr) && nextJahr < 2100) nextJahr++;
  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Verwaltung</p>
          <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Lager</h1>
          <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-muted">
            Entwürfe vorbereiten, Lager veröffentlichen und abgeschlossene Jahre archivieren.
          </p>
        </div>
        <NeuesLagerButton nextJahr={nextJahr} />
      </div>

      {lager.length === 0 ? (
        <div className="mt-8 rounded-[1.75rem] border border-dashed border-ink/15 bg-white p-8 text-center">
          <h2 className="camp-display wrap-anywhere text-2xl text-ink">Noch kein Lager vorhanden</h2>
          <p className="mt-2 text-sm text-muted">Lege das erste Lager als Entwurf an.</p>
        </div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white">
          <ul className="divide-y divide-ink/8">
            {lager.map((eintrag) => (
              <li key={eintrag.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="camp-display text-2xl text-ink">{eintrag.titel || `Lager ${eintrag.jahr}`}</span>
                    <StatusBadge status={eintrag.status} />
                  </div>
                  <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-muted">
                    <CalendarDays className="size-4" />
                    {eintrag.datum_von && eintrag.datum_bis
                      ? formatDateRange(eintrag.datum_von, eintrag.datum_bis)
                      : "Zeitraum noch nicht erfasst"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    href={`/lager/${eintrag.jahr}${eintrag.status === "entwurf" ? "?vorschau=1" : ""}`}
                    target="_blank"
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink/10 px-4 text-sm font-bold text-ink hover:bg-sand"
                  >
                    <Eye className="size-4" /> Vorschau
                  </Link>
                  <Link
                    href={`/admin/lager/${eintrag.id}`}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:bg-accent"
                  >
                    Bearbeiten <ArrowRight className="size-4" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: LagerRecord["status"] }) {
  const label =
    status === "entwurf" ? "Entwurf" : status === "archiviert" ? "Archiviert" : "Veröffentlicht";
  const style =
    status === "entwurf"
      ? "bg-amber-100 text-amber-900"
      : status === "archiviert"
        ? "bg-ink/8 text-ink/70"
        : "bg-emerald-100 text-emerald-800";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{label}</span>;
}
