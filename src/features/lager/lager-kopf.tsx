import { CalendarDays, Snowflake, UsersRound } from "lucide-react";
import { formatDateRangeWithDays, tageBis } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";

export function LagerKopf({ lager, schnee, kopfbild }: { lager: LagerRecord; schnee: number | null; kopfbild: string }) {
  const zeitraum =
    lager.datum_von && lager.datum_bis
      ? formatDateRangeWithDays(lager.datum_von, lager.datum_bis)
      : "";
  const hinweis = countdown(lager);
  return (
    <div className="mx-auto max-w-2xl px-3 pt-3 sm:px-6 sm:pt-6">
      <header className="relative isolate overflow-hidden rounded-[1.75rem] bg-navy-900 text-white">
        <img
          src={kopfbild}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-20 size-full object-cover object-[50%_40%]"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950 via-navy-950/75 to-navy-950/10" />
        <div className="px-5 pb-5 pt-24 sm:px-8 sm:pb-8 sm:pt-36">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-light">
            {statusLabel(lager)}
          </p>
          <h1 className="camp-display mt-1.5 text-[2.75rem] leading-none sm:text-6xl">Lager {lager.jahr}</h1>
          {zeitraum ? (
            <p className="mt-3 flex items-center gap-2 text-[0.95rem] font-semibold text-white/90">
              <CalendarDays className="size-4 shrink-0 text-accent-light" aria-hidden />
              {zeitraum}
            </p>
          ) : null}
          {hinweis || lager.teilnehmer || schnee !== null ? (
            <p className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
              {hinweis ? (
                <span className="rounded-full bg-accent-light px-3.5 py-1.5 text-ink">{hinweis}</span>
              ) : null}
              {lager.teilnehmer ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 backdrop-blur-sm">
                  <UsersRound className="size-4" aria-hidden />
                  {lager.teilnehmer} Teilnehmende
                </span>
              ) : null}
              {schnee !== null ? (
                // CC BY 4.0: Quelle SLF muss sichtbar und verlinkt sein.
                <a
                  href="https://www.slf.ch"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Schneehöhe an der SLF-Messstation Val Miez (2191 m) im Skigebiet Brigels"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 backdrop-blur-sm"
                >
                  <Snowflake className="size-4" aria-hidden />
                  {/* «Schnee» nur für Screenreader: so passt der Badge ab 375 px neben «Teilnehmende». */}
                  {schnee} cm<span className="sr-only"> Schnee</span>
                  <span className="font-semibold text-white/60">· SLF</span>
                </a>
              ) : null}
            </p>
          ) : null}
        </div>
      </header>
    </div>
  );
}

function statusLabel(lager: LagerRecord) {
  if (lager.status === "entwurf") return "Entwurf";
  if (lager.status === "archiviert") return "Früheres Lager";
  if (lager.datum_bis && tageBis(lager.datum_bis) < 0) return "Letztes Lager";
  return "Nächstes Lager";
}

function countdown(lager: LagerRecord) {
  if (lager.status === "archiviert" || !lager.datum_von || !lager.datum_bis) return "";
  const bisStart = tageBis(lager.datum_von);
  // Kalendertage bis zum Start = Nächte bis zum Start.
  if (bisStart > 1) return `Noch ${bisStart}-mal schlafen`;
  if (bisStart === 1) return "Morgen geht's los";
  if (tageBis(lager.datum_bis) >= 0) return "Das Lager läuft";
  return "";
}
