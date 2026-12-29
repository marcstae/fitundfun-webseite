import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { besonderes } from "@/features/anmeldung/besonderes";
import { ExcelKnopf } from "@/features/anmeldung/excel-knopf";
import { excelListe, naechsteVersion } from "@/features/anmeldung/export";
import { ausserhalb, werKommt } from "@/features/anmeldung/personen";
import { anmeldungenListe, moeglicheDoppel, offenePost, zuPruefen, type Anmeldung } from "@/features/anmeldung/queries";
import { Uebersicht } from "@/features/anmeldung/uebersicht";
import { zusammenzug } from "@/features/anmeldung/zahlen";
import { lageLaden } from "@/features/planung/queries";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { cn } from "@/lib/utils";
import { Anmeldesatz } from "../../../anmeldesatz";
import { BEREICHE } from "../../../bereiche";
import { Erledigt, Gruppe } from "../../../gruppe";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";

export const generateMetadata = lagerTitel(BEREICHE.anmeldungen.titel);

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function AnmeldungenPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ansicht?: string }> }) {
  const daten = await lageLaden((await params).id), zahlen = (await searchParams).ansicht === "zahlen";
  if (!daten) notFound();
  const { lager, planung, stand } = daten, pfad = lagerPfad(lager.id, "anmeldungen");
  const alle = await anmeldungenListe(lager.id), post = await offenePost("anmeldungen", alle);
  const aktiv = alle.filter((a) => a.status === "angemeldet"), offen = zuPruefen(alle), doppelt = moeglicheDoppel(alle), mailFehlt = new Set(post.map((m) => m.bezug));
  const bestaetigt = aktiv.filter((a) => a.bestaetigt).sort((a, b) => a.kontakt.nachname.localeCompare(b.kontakt.nachname, "de-CH"));
  const zeitraum = { von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) };
  const excel = aktiv.length ? await naechsteVersion(lager.id, excelListe(lager, alle).stand) : null;
  const reihen = (l: Anmeldung[]) => l.map((a) => <Reihe key={a.id} a={a} zeitraum={zeitraum} doppelt={doppelt.has(a.id)} mailProblem={mailFehlt.has(a.id)} />);
  const ohneMail = bestaetigt.filter((a) => mailFehlt.has(a.id)), fertig = bestaetigt.filter((a) => !mailFehlt.has(a.id)), storniert = alle.filter((a) => a.status === "storniert");

  return (
    <LagerRahmen id={lager.id} bereich="anmeldungen">
      <Anmeldesatz stand={stand}><Link href={schrittPfad(lager.id, "anmeldung")} aria-label={`${planung?.anmeldung_ab ? "Ändern" : "Einrichten"}: Anmeldezeitraum`} className="-my-2 inline-flex min-h-11 items-center text-sm text-accent hover:underline">{planung?.anmeldung_ab ? "Ändern" : "Einrichten"}</Link></Anmeldesatz>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Zwei Aufgaben, zwei Ansichten: Anmeldungen abarbeiten oder das Lager planen. */}
        {aktiv.length && zeitraum.von ? (
          <nav aria-label="Ansicht" className="flex w-full rounded-full border border-ink/10 bg-white p-1 sm:w-auto">
            {([["Liste", pfad, !zahlen], ["Zahlen fürs Lager", `${pfad}?ansicht=zahlen`, zahlen]] as const).map(([titel, href, an]) => (
              <Link key={titel} href={href} aria-current={an ? "page" : undefined} className={cn("inline-flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-bold", an ? "bg-ink text-white" : "text-muted hover:text-ink")}>{titel}</Link>
            ))}
          </nav>
        ) : <span />}
        <div className="flex flex-wrap gap-2">
          {excel ? <ExcelKnopf lagerId={lager.id} {...excel} /> : null}
          <Button asChild variant="outline" className="bg-white"><Link href={`${pfad}/neu`}><Plus /> Von Hand erfassen</Link></Button>
        </div>
      </div>

      {zahlen && aktiv.length && zeitraum.von ? (
        <Uebersicht z={zusammenzug(aktiv.flatMap((a) => a.personen), zeitraum, planung?.tarife ?? null)} offen={offen.reduce((s, a) => s + a.personen.length, 0)} />
      ) : (
        <>
          {aktiv.length && !offen.length ? <Erledigt>Nichts zu bestätigen</Erledigt> : null}
          <Gruppe art="tun" titel="Zu bestätigen" text="Noch ohne Zusage, die älteste zuerst" anzahl={offen.length}
            aktion={offen.length ? <Button asChild variant="success" className="w-full sm:w-auto"><Link href={`${pfad}/${offen[0].id}`}>Jetzt prüfen <ArrowRight /></Link></Button> : null}>{reihen(offen)}</Gruppe>
          <Gruppe art="problem" titel="Mail nicht angekommen" text="Bestätigt, aber eine Mail kam nicht an. Antippen und nochmals senden" anzahl={ohneMail.length}>{reihen(ohneMail)}</Gruppe>
          <Gruppe art="fertig" titel="Bestätigt" text="Zusage verschickt, nach Nachname" anzahl={fertig.length}>{reihen(fertig)}</Gruppe>
          <Gruppe art="weg" titel="Storniert" text="Zählen nirgends mit" anzahl={storniert.length}>{reihen(storniert)}</Gruppe>
        </>
      )}
      {alle.length ? null : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine Anmeldungen für das Lager {lager.jahr}.</p>}
    </LagerRahmen>
  );
}

function Reihe({ a, zeitraum, doppelt, mailProblem }: { a: Anmeldung; zeitraum: { von: string; bis: string }; doppelt: boolean; mailProblem: boolean }) {
  const storniert = a.status === "storniert", wartet = !storniert && !a.bestaetigt;
  const hinweise = [doppelt ? "Vielleicht doppelt" : "", mailProblem ? "Mail nicht angekommen" : "", !storniert && a.personen.some((p) => ausserhalb(p, zeitraum)) ? "Tage passen nicht mehr zum Lager" : ""].filter(Boolean);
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
