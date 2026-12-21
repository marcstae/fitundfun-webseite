import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, CircleAlert, Eye, FileText, Images, Video } from "lucide-react";
import { uebersicht } from "./queries";
import type { LagerRecord } from "@/lib/pb-types";
import { richTextToPlainText } from "@/lib/sanitize";
import { formatDateRange } from "@/lib/datum";

type Daten = Awaited<ReturnType<typeof uebersicht>>;

export function FokusKarte({
  art,
  farbe,
  lager,
  weitere = [],
  data,
  hinweis,
  leer,
}: {
  art: string;
  farbe: string;
  lager: LagerRecord | null;
  /** Weitere Entwürfe ausser dem im Fokus (aktiv ist immer nur eines). */
  weitere?: LagerRecord[];
  data: Daten;
  hinweis?: string;
  leer: React.ReactNode;
}) {
  if (!lager) {
    return (
      <section className="rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-5 sm:p-6">
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${farbe}`}>{art}</span>
        <p className="mt-4 text-sm font-semibold leading-relaxed text-muted">{leer}</p>
      </section>
    );
  }

  const checks = [
    { label: "Zeitraum", ok: !!lager.datum_von && !!lager.datum_bis, icon: CalendarDays },
    { label: "Beschreibung", ok: !!richTextToPlainText(lager.beschreibung), icon: FileText },
    { label: "Dokumente", ok: data.dokumente.some((d) => d.lager === lager.id), icon: FileText },
    { label: "Fotoalbum", ok: data.fotoalben.some((f) => f.lager === lager.id), icon: Images },
    { label: "Video", ok: !!lager.youtube_url, icon: Video },
  ];
  const vorhanden = checks.filter((check) => check.ok).length;

  return (
    <section className="flex flex-col rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <span className={`self-start rounded-full px-2.5 py-1 text-xs font-bold ${farbe}`}>{art}</span>
      {/* Jahr statt Titel: Alle Lager heissen gleich, unterscheiden sich nur im Jahr. */}
      <h3 className="camp-display mt-3 text-3xl text-ink">Lager {lager.jahr}</h3>
      <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-muted">
        <CalendarDays className="size-4 shrink-0" />
        {lager.datum_von && lager.datum_bis
          ? formatDateRange(lager.datum_von, lager.datum_bis)
          : "Zeitraum noch nicht erfasst"}
      </p>

      <p className="mt-5 text-sm font-bold text-ink">{vorhanden} von {checks.length} Angaben vorhanden</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {checks.map((check) => (
          <li key={check.label} className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1.5 text-sm font-bold text-ink">
            {check.ok ? (
              <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
            ) : (
              <CircleAlert className="size-4 text-amber-600" aria-hidden />
            )}
            {check.label}
            <span className="sr-only">{check.ok ? "vorhanden" : "fehlt noch"}</span>
          </li>
        ))}
      </ul>

      {weitere.length > 0 ? (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">
            {weitere.length === 1 ? "1 weiterer Entwurf" : `${weitere.length} weitere Entwürfe`}
          </p>
          <p className="mt-1 leading-relaxed">Im Fokus steht der nächste anstehende Entwurf.</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {weitere.map((l) => (
              <li key={l.id}>
                <Link href={`/admin/lager/${l.id}`} className="inline-flex min-h-8 items-center gap-1 font-bold underline-offset-2 hover:underline">
                  Lager {l.jahr} <ArrowRight className="size-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {hinweis ? <p className="mt-5 text-sm leading-relaxed text-muted">{hinweis}</p> : null}

      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        <Link
          href={`/admin/lager/${lager.id}`}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:bg-accent"
        >
          Bearbeiten <ArrowRight className="size-4" />
        </Link>
        <Link
          href={`/lager/${lager.jahr}${lager.status === "entwurf" ? "?vorschau=1" : ""}`}
          target="_blank"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink/10 px-4 text-sm font-bold text-ink hover:bg-sand"
        >
          <Eye className="size-4" /> {lager.status === "entwurf" ? "Vorschau" : "Ansehen"}
        </Link>
      </div>
    </section>
  );
}
