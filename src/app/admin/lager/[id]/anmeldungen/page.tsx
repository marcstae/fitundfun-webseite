import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, ChevronRight, ClipboardCheck, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { besonderes } from "@/features/anmeldung/besonderes";
import { ExcelKnopf } from "@/features/anmeldung/excel-knopf";
import { excelListe, naechsteVersion } from "@/features/anmeldung/export";
import { werKommt } from "@/features/anmeldung/personen";
import { anmeldungenListe, moeglicheDoppel, offenePost, zuPruefen, type Anmeldung } from "@/features/anmeldung/queries";
import { Uebersicht } from "@/features/anmeldung/uebersicht";
import { zusammenzug } from "@/features/anmeldung/zahlen";
import { lageLaden } from "@/features/planung/queries";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { cn } from "@/lib/utils";
import { Anmeldesatz } from "../../../anmeldesatz";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";

export const generateMetadata = lagerTitel("Anmeldungen");

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function AnmeldungenPage({ params }: { params: Promise<{ id: string }> }) {
  const daten = await lageLaden((await params).id);
  if (!daten) notFound();
  const { lager, planung, stand } = daten;
  const alle = await anmeldungenListe(lager.id), post = await offenePost("anmeldungen", alle);
  const aktiv = alle.filter((a) => a.status === "angemeldet"), offen = zuPruefen(alle), doppelt = moeglicheDoppel(alle);
  const zeitraum = { von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) };
  const excel = aktiv.length ? await naechsteVersion(lager.id, excelListe(lager, alle).stand) : null;
  const personen = (l: Anmeldung[]) => l.reduce((s, a) => s + a.personen.length, 0);
  const reihen = (l: Anmeldung[]) => l.map((a) => <Reihe key={a.id} a={a} zeitraum={zeitraum} doppelt={doppelt.has(a.id)} mailProblem={post.some((m) => m.bezug === a.id)} />);

  return (
    <LagerRahmen id={lager.id} bereich="anmeldungen">
      <Anmeldesatz stand={stand}><Link href={schrittPfad(lager.id, "anmeldung")} aria-label={`${planung?.anmeldung_ab ? "Ändern" : "Einrichten"}: Anmeldezeitraum`} className="-my-2 inline-flex min-h-11 items-center text-sm text-accent hover:underline">{planung?.anmeldung_ab ? "Ändern" : "Einrichten"}</Link></Anmeldesatz>
      <div className="flex flex-wrap gap-2">
        {excel ? <ExcelKnopf lagerId={lager.id} {...excel} /> : null}
        <Button asChild variant="outline" className="bg-white"><Link href={lagerPfad(lager.id, "anmeldungen", "neu")}><Plus /> Von Hand erfassen</Link></Button>
      </div>

      {offen.length ? (
        <section className="mt-5 overflow-hidden rounded-[1.5rem] border-2 border-amber-400 bg-amber-50">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
            <ClipboardCheck className="size-8 shrink-0 text-amber-800" aria-hidden />
            <h2 className="min-w-0 flex-1 basis-48 font-display text-xl leading-tight text-ink sm:text-2xl">{offen.length === 1 ? "1 Anmeldung wartet" : `${offen.length} Anmeldungen warten`} auf deine Bestätigung</h2>
            <Button asChild variant="success" className="w-full sm:w-auto"><Link href={lagerPfad(lager.id, "anmeldungen", offen[0].id)}>Jetzt prüfen <ArrowRight /></Link></Button>
          </div>
          <ul className="divide-y divide-ink/[0.07] border-t border-amber-300 bg-white">{reihen(offen)}</ul>
        </section>
      ) : aktiv.length ? (
        <p className="mt-6 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 font-bold text-emerald-900"><CheckCircle2 className="size-5 shrink-0" aria-hidden /> Alle Anmeldungen sind bestätigt</p>
      ) : null}

      {aktiv.length && zeitraum.von ? <Uebersicht z={zusammenzug(aktiv.flatMap((a) => a.personen), zeitraum, planung?.tarife ?? null)} offen={personen(offen)} /> : null}

      {([["Bestätigt", aktiv.filter((a) => a.bestaetigt)], ["Storniert", alle.filter((a) => a.status === "storniert")]] as const).map(([titel, liste]) => liste.length ? (
        <section key={titel} className="mt-8">
          <h2 className="px-1 font-display text-2xl text-ink">{titel} <span className="text-muted">{liste.length}</span></h2>
          <ul className="mt-3 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">{reihen(liste)}</ul>
        </section>
      ) : null)}
      {alle.length ? null : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine Anmeldungen für das Lager {lager.jahr}.</p>}
    </LagerRahmen>
  );
}

function Reihe({ a, zeitraum, doppelt, mailProblem }: { a: Anmeldung; zeitraum: { von: string; bis: string }; doppelt: boolean; mailProblem: boolean }) {
  const storniert = a.status === "storniert", wartet = !storniert && !a.bestaetigt;
  const hinweise = [doppelt ? "Vielleicht doppelt" : "", mailProblem ? "Mail nicht angekommen" : ""].filter(Boolean);
  return (
    <li>
      <Link href={lagerPfad(a.lager, "anmeldungen", a.id)} className="flex items-center gap-4 px-5 py-4 transition hover:bg-accent/5 sm:px-6">
        <span className="min-w-0 flex-1">
          <span className={cn("block wrap-anywhere font-bold", storniert ? "text-muted line-through" : "text-ink")}>{werKommt(a.kontakt, a.personen)}</span>
          {a.personen.length > 1 ? <span className="block wrap-anywhere text-sm text-muted">{a.personen.length} Personen: {a.personen.map((p) => p.vorname).join(", ")}</span> : null}
          {storniert ? null : <span className="block text-sm text-ink">{besonderes(a.personen, zeitraum).join(", ")}</span>}
          {hinweise.map((h) => <span key={h} className="mr-3 mt-1 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4 shrink-0" aria-hidden /> {h}</span>)}
        </span>
        <span className="hidden shrink-0 text-right text-sm text-muted sm:block">{ZEIT.format(new Date(a.created))}{a.quelle === "cockpit" ? <span className="block">von Hand</span> : null}</span>
        {wartet ? <span className="shrink-0 rounded-full border border-emerald-700 px-3 py-1 text-sm font-bold text-emerald-800">Prüfen</span> : <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />}
      </Link>
    </li>
  );
}
