import Link from "next/link";
import { ArrowUpRight, CalendarDays, Play, UsersRound } from "lucide-react";
import { getLager } from "@/features/lager/oeffentlich";
import { archivTexte } from "@/features/inhalte/inhaltsseiten";
import { getSeite } from "@/features/inhalte/oeffentlich";
import { formatDateRange } from "@/lib/datum";
import { richTextToPlainText } from "@/lib/sanitize";
import type { LagerRecord } from "@/lib/pb-types";

export async function generateMetadata() {
  const seite = await getSeite("archiv");
  return {
    title: seite?.titel.trim() || "Lager-Archiv",
    description: seite?.inhalt.trim().slice(0, 160) || "Alle fit&fun Familienlager in Brigels seit 2007.",
  };
}

export default async function ArchivPage() {
  const [lager, seite] = await Promise.all([getLager(), getSeite("archiv")]);
  const texte = archivTexte(seite);
  const aktuelleLager = lager.filter((eintrag) => eintrag.status === "veroeffentlicht");
  const vergangeneLager = lager.filter((eintrag) => eintrag.status === "archiviert");
  const erstesJahr = lager.at(-1)?.jahr;
  const letztesJahr = lager[0]?.jahr;

  return (
    <div className="wrap-anywhere bg-sand">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            {erstesJahr && letztesJahr ? `${erstesJahr} – ${letztesJahr}` : "Archiv"}
          </p>
          <h1 className="camp-display mt-4 text-4xl leading-none text-ink sm:text-6xl">
            {texte.titel}
          </h1>
          {texte.inhalt && (
            <p className="mt-5 max-w-2xl whitespace-pre-line text-base font-semibold leading-relaxed text-muted">
              {texte.inhalt}
            </p>
          )}
        </header>

        {aktuelleLager.length > 0 ? (
          <section className="mt-12 sm:mt-16">
            <div className="mb-5 flex items-end justify-between gap-4">
              <h2 className="font-display text-xl uppercase text-ink">{texte.aktuell}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {aktuelleLager.map((eintrag) => (
                <CurrentCampCard key={eintrag.id} lager={eintrag} text={texte.aktuellText} />
              ))}
            </div>
          </section>
        ) : null}

        {vergangeneLager.length > 0 ? (
          <section className="mt-16 sm:mt-20">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                {texte.rueckblick && <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">{texte.rueckblick}</p>}
                <h2 className="camp-display mt-2 text-3xl text-ink sm:text-4xl">
                  {texte.vergangen}
                </h2>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {vergangeneLager.map((eintrag) => (
                <ArchivedCampCard key={eintrag.id} lager={eintrag} ersatztext={texte.ersatztext} />
              ))}
            </div>
          </section>
        ) : null}

        {aktuelleLager.length === 0 && vergangeneLager.length === 0 ? (
          <p className="mt-12 text-sm text-muted">
            Noch keine Lager veröffentlicht.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function CurrentCampCard({ lager, text }: { lager: LagerRecord; text: string }) {
  return (
    <Link
      href={`/lager/${lager.jahr}`}
      className="group flex min-h-52 flex-col justify-between rounded-[1.75rem] bg-ink p-6 text-white transition-transform hover:-translate-y-1 sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="camp-display text-5xl leading-none">{lager.jahr}</span>
        <ArrowUpRight className="size-5 text-accent-light transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
      <div>
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-white/75">
          <CalendarDays className="size-4 text-accent-light" />
          {formatDateRange(lager.datum_von, lager.datum_bis)}
        </span>
        {text && <p className="mt-3 text-sm leading-relaxed text-white/60">{text}</p>}
      </div>
    </Link>
  );
}

function ArchivedCampCard({ lager, ersatztext }: { lager: LagerRecord; ersatztext: string }) {
  const beschreibung = richTextToPlainText(lager.beschreibung || "") || ersatztext;
  const zeitraum =
    lager.datum_von && lager.datum_bis
      ? formatDateRange(lager.datum_von, lager.datum_bis)
      : null;

  return (
    <Link
      href={`/lager/${lager.jahr}`}
      className="group flex flex-col rounded-[1.5rem] border border-ink/10 bg-white p-5 transition md:min-h-64 hover:-translate-y-1 hover:border-ink/20 hover:shadow-[0_18px_45px_rgba(14,28,48,0.08)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <span className="camp-display text-4xl leading-none text-ink">{lager.jahr}</span>
        <ArrowUpRight className="size-5 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-bold uppercase tracking-[0.12em] text-muted sm:mt-6">
        {zeitraum ? (
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" /> {zeitraum}
          </span>
        ) : null}
        {lager.teilnehmer ? (
          <span className="inline-flex items-center gap-1.5">
            <UsersRound className="size-3.5" aria-hidden /> {lager.teilnehmer}
            <span className="sr-only"> Teilnehmende</span>
          </span>
        ) : null}
      </div>

      {beschreibung && (
        <p className="mt-3 line-clamp-2 text-sm font-semibold leading-relaxed text-muted sm:mt-5 sm:line-clamp-3">
          {beschreibung}
        </p>
      )}

      <div className="mt-auto flex items-center gap-3 pt-3 text-xs font-bold text-ink/60 sm:pt-6">
        {lager.youtube_url ? (
          <span className="inline-flex items-center gap-1.5">
            <Play className="size-3.5" /> Video
          </span>
        ) : null}
        <span className="ml-auto text-accent">Details</span>
      </div>
    </Link>
  );
}
