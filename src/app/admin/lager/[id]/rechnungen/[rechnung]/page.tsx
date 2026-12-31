import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, TriangleAlert } from "lucide-react";
import { PostStatus } from "@/features/anmeldung/post-status";
import { EntwuerfeNachfuehren, EntwurfLeiste, NeuBerechnen, Schritte } from "@/features/rechnung/knoepfe";
import { standVon } from "@/features/rechnung/lage";
import { rechnungenLaden, rechnungLaden } from "@/features/rechnung/queries";
import { RechnungEditor } from "@/features/rechnung/rechnung-editor";
import { formatZeitpunkt } from "@/lib/datum";
import { lagerPfad } from "@/lib/pfade";
import { Fortschritt } from "../../../../gruppe";
import { lagerTitel } from "../../../../titel";
import { franken } from "@/features/planung/tarife";

export const generateMetadata = lagerTitel("Rechnung");

const STATUS = { entwurf: ["Zu prüfen", "bg-amber-200 text-amber-950"], gesendet: ["Verschickt", "bg-ink/8 text-ink"], bezahlt: ["Bezahlt", "bg-emerald-100 text-emerald-900"], storniert: ["Storniert", "bg-red-100 text-red-900"] } as const;

export default async function RechnungPage({ params }: { params: Promise<{ id: string; rechnung: string }> }) {
  const { id, rechnung } = await params, [daten, alle] = await Promise.all([rechnungLaden(rechnung), rechnungenLaden(id)]);
  if (daten?.lager.id !== id || !alle) notFound();
  const { rechnung: r, lager, planung, post, anmeldung, fehlt, geaendert, unberuehrt, geprueft, neu, fuer } = daten, liste = lagerPfad(id, "rechnungen");
  // Nach dieser die nächste in der Reihe, am Schluss wieder von vorn mit den übersprungenen.
  const offen = alle.eintraege.filter((e) => e.r.status === "entwurf" && !e.geprueft).reverse(), platz = offen.findIndex((e) => e.r.id === r.id);
  const naechste = [...offen.slice(platz + 1), ...offen.slice(0, Math.max(0, platz))][0]?.r.id, weiter = naechste ? lagerPfad(id, "rechnungen", naechste) : liste;
  const [marke, farbe] = geprueft ? ["Geprüft", "bg-emerald-100 text-emerald-900"] : STATUS[r.status];
  const gueltige = alle.rechnungen.find((x) => x.anmeldung === r.anmeldung && x.status !== "storniert" && r.anmeldung);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={liste} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Rechnungen {lager.jahr}</Link>
        {platz >= 0 && offen.length > 1 ? <Fortschritt was="Zu prüfende Rechnungen" platz={platz} anzahl={offen.length}><Link href={weiter} className="text-accent hover:underline">Überspringen</Link></Fortschritt> : null}
      </div>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{r.an.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-muted">
        <span className={`rounded-full px-3 py-1 font-bold ${farbe}`}>{marke}</span>
        {[r.nummer && `Nr. ${r.nummer}`, r.gesendet && `verschickt am ${formatZeitpunkt(r.gesendet)}`, r.bezahlt && `bezahlt am ${formatZeitpunkt(r.bezahlt)}`].filter(Boolean).join(", ")}
        {anmeldung ? <Link href={lagerPfad(id, "anmeldungen", anmeldung.id)} className="text-accent hover:underline">Zur Anmeldung</Link> : null}
      </p>
      {r.status === "entwurf" && unberuehrt && geaendert ? <div className="mt-4"><EntwuerfeNachfuehren lagerId={id} anzahl={1} /></div> : geaendert && r.status !== "storniert" ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          <TriangleAlert className="size-5 shrink-0" aria-hidden /> <span>Anmeldung oder Preise wurden seither geändert. {r.status === "entwurf" ? "Du hast diese Rechnung von Hand angepasst, darum bleibt sie so stehen, bis du sie prüfst oder neu berechnest." : "Stimmt der Betrag nicht mehr: stornieren und eine neue Rechnung erstellen."}</span>
        </p>
      ) : null}
      {r.status === "entwurf" ? (
        <div className="mt-6 max-w-4xl">
          <RechnungEditor key={r.updated} rechnung={r} gesperrt={alle.veraltet.some((e) => e.r.id === r.id)} berechnet={neu?.zeilen ?? []} depot={planung?.tarife?.kartendepot ?? null}
            leiter={anmeldung?.personen.filter((p) => p.leiter).map((p) => `${p.vorname} ${p.nachname}`) ?? []}>
            {unberuehrt || !neu ? null : <p className="flex flex-wrap items-center gap-x-3 px-1 text-sm font-semibold text-muted">Von Hand angepasst. <NeuBerechnen id={r.id} stand={r.updated} /></p>}
            <EntwurfLeiste id={r.id} stand={r.updated} gesehen={neu ? standVon(neu) : ""} fuer={fuer} nummer={r.nummer} fehlt={fehlt} geprueft={geprueft} email={anmeldung?.kontakt.email ?? r.email} weiter={weiter} />
          </RechnungEditor>
        </div>
      ) : (
        <div className="mt-6 max-w-2xl space-y-5">
          <Schritte id={r.id} status={r.status} ersetzbar={!gueltige && anmeldung?.status === "angemeldet" && !!anmeldung.bestaetigt} />
          {r.status === "storniert" && gueltige ? <p className="font-semibold text-muted">Es gibt eine neuere: <Link href={lagerPfad(id, "rechnungen", gueltige.id)} className="font-bold text-accent hover:underline">{gueltige.nummer ? `Rechnung ${gueltige.nummer}` : "zum Entwurf"}</Link></p> : null}
          <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7">
            <p className="flex items-baseline justify-between text-lg font-bold text-ink"><span>Total</span><span className="tabular-nums">CHF {franken(r.total)}</span></p>
            {r.pdf ? <a href={`/api/pdf/rechnungen/${r.id}`} target="_blank" className="mt-2 flex min-h-11 items-center gap-2 font-semibold text-accent"><FileText className="size-5" aria-hidden /> Rechnung öffnen</a> : null}
          </section>
          {post.length ? <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7"><h2 className="mb-3 font-display text-xl text-ink">E-Mails</h2><PostStatus post={post} /></section> : null}
        </div>
      )}
    </div>
  );
}
