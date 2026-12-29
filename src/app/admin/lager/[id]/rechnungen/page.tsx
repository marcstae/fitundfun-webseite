import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { anmeldungenListe, offenePost } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import { hindernis, kennungAnmeldung, rechnungenListe, type Rechnung } from "@/features/rechnung/queries";
import { AlleSenden, BezahltHaken, EntwuerfeErstellen } from "@/features/rechnung/knoepfe";
import { franken } from "@/features/rechnung/rechnen";
import { formatTag, zuerichTag } from "@/lib/datum";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { cn } from "@/lib/utils";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";

export const generateMetadata = lagerTitel("Rechnungen");

export default async function RechnungenPage({ params }: { params: Promise<{ id: string }> }) {
  const daten = await planungLaden((await params).id);
  if (!daten) notFound();
  const { lager, planung } = daten;
  const [rechnungen, anmeldungen] = await Promise.all([rechnungenListe(lager.id), anmeldungenListe(lager.id)]);
  const post = await offenePost("rechnungen", rechnungen);
  const gueltig = rechnungen.filter((r) => r.status !== "storniert");
  const ohne = anmeldungen.filter((a) => a.status === "angemeldet" && !gueltig.some((r) => r.anmeldung === a.id)).length;
  const heute = zuerichTag();
  const fehltNoch = !planung?.tarife ? ["preise", "Zuerst braucht es Preise."] : !planung.zahlbar_bis ? ["konto", "Zuerst braucht es ein Datum «zahlbar bis»."] : null;
  const zeilen = rechnungen.map((r) => {
    const a = anmeldungen.find((x) => x.id === r.anmeldung);
    const fehlt = r.status === "entwurf" ? hindernis(r, planung, a?.status) : "";
    const geaendert = !!a && kennungAnmeldung(a) !== r.stand_anmeldung;
    return { r, bereit: r.status === "entwurf" && !fehlt && !geaendert, hinweise: r.status === "storniert" ? [] : [
      fehlt,
      geaendert ? "Anmeldung seither geändert" : "",
      r.status !== "entwurf" && a?.status === "storniert" ? "Anmeldung storniert" : "",
      r.status === "gesendet" && r.total > 0 && r.frist < heute ? `Überfällig seit ${formatTag(r.frist)}` : "",
      post.some((m) => m.bezug === r.id) ? "Mail nicht angekommen" : "",
    ].filter(Boolean) };
  });
  const gruppen = ([["Entwürfe", ["entwurf"]], ["Offen", ["gesendet"]], ["Bezahlt", ["bezahlt"]], ["Storniert", ["storniert"]]] as const)
    .map(([titel, status]) => ({ titel, zeilen: zeilen.filter(({ r }) => (status as readonly string[]).includes(r.status)) })).filter((g) => g.zeilen.length);
  const bereit = zeilen.filter((z) => z.bereit).length;

  return (
    <LagerRahmen id={lager.id} bereich="rechnungen">
      <div className="flex flex-wrap gap-2 empty:hidden">
        {ohne && !fehltNoch ? <EntwuerfeErstellen lagerId={lager.id} anzahl={ohne} /> : null}
        {bereit ? <AlleSenden lagerId={lager.id} anzahl={bereit} /> : null}
      </div>
      {fehltNoch && ohne ? (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 font-bold text-amber-950">{fehltNoch[1]} <Link href={schrittPfad(lager.id, fehltNoch[0])} className="text-accent hover:underline">Eintragen</Link></p>
      ) : null}
      {gruppen.map((g) => (
        <section key={g.titel} className="mt-7">
          <h2 className="flex items-baseline justify-between gap-3 px-1 font-display text-2xl text-ink">
            <span>{g.titel} <span className="text-muted">{g.zeilen.length}</span></span>
            {g.titel === "Storniert" ? null : <span className="font-sans text-base font-bold tabular-nums">CHF {franken(g.zeilen.reduce((s, { r }) => s + r.total, 0))}</span>}
          </h2>
          <ul className="mt-3 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
            {g.zeilen.map(({ r, hinweise }) => <Reihe key={r.id} r={r} hinweise={hinweise} />)}
          </ul>
        </section>
      ))}
      {rechnungen.length ? null : (
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">
          {ohne ? `${ohne === 1 ? "1 Anmeldung" : `${ohne} Anmeldungen`} ohne Rechnung.` : `Noch keine Anmeldungen für das Lager ${lager.jahr}.`}
        </p>
      )}
    </LagerRahmen>
  );
}

function Reihe({ r, hinweise }: { r: Rechnung; hinweise: string[] }) {
  const storniert = r.status === "storniert";
  return (
    <li className="flex items-center">
      {r.status === "gesendet" || r.status === "bezahlt" ? <BezahltHaken id={r.id} bezahlt={r.status === "bezahlt"} name={r.an.name} /> : null}
      <Link href={lagerPfad(r.lager, "rechnungen", r.id)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-4 transition hover:bg-accent/5">
        <span className="min-w-0 flex-1">
          <span className={cn("block wrap-anywhere font-bold", storniert ? "text-muted line-through" : "text-ink")}>{r.an.name}</span>
          <span className="block text-sm text-muted">{[r.nummer, r.status === "gesendet" && r.total > 0 ? `zahlbar bis ${formatTag(r.frist)}` : r.bezahlt ? `bezahlt am ${formatTag(r.bezahlt)}` : ""].filter(Boolean).join(", ") || `${r.zeilen.length} ${r.zeilen.length === 1 ? "Person" : "Personen"}`}</span>
          {hinweise.map((h) => <span key={h} className="mr-3 mt-1 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4 shrink-0" aria-hidden /> {h}</span>)}
        </span>
        <span className={cn("shrink-0 font-bold tabular-nums", storniert ? "text-muted line-through" : "text-ink")}>{franken(r.total)}</span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
