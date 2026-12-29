import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, TriangleAlert } from "lucide-react";
import { AnmeldungEditor } from "@/features/anmeldung/anmeldung-editor";
import { KontaktAnsicht, PersonenAnsicht } from "@/features/anmeldung/ansicht";
import { Entscheid } from "@/features/anmeldung/entscheid";
import { werKommt } from "@/features/anmeldung/personen";
import { PostStatus } from "@/features/anmeldung/post-status";
import { anmeldungenListe, anmeldungLaden, moeglicheDoppel, zuPruefen } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { lagerTitel } from "../../../../titel";

export const generateMetadata = lagerTitel("Anmeldung");

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", dateStyle: "long", timeStyle: "short" });
const KARTE = "rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6";

export default async function AnmeldungPage({ params, searchParams }: { params: Promise<{ id: string; anmeldung: string }>; searchParams: Promise<{ aendern?: string }> }) {
  const { id, anmeldung } = await params, suche = await searchParams;
  const daten = anmeldung === "neu" ? null : await anmeldungLaden(anmeldung);
  const lager = anmeldung === "neu" ? (await planungLaden(id))?.lager : daten?.lager;
  // Eine Anmeldung gibt es nur unter ihrem eigenen Lager.
  if (lager?.id !== id) notFound();
  const a = daten?.anmeldung, liste = lagerPfad(id, "anmeldungen"), seite = (eintrag: string) => lagerPfad(id, "anmeldungen", eintrag);
  const zeitraum = { von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) };
  const zurueck = (href: string, text: string) => <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {text}</Link>;

  if (!zeitraum.von || !zeitraum.bis) return (
    <div>{zurueck(liste, `Anmeldungen ${lager.jahr}`)}<p className="mt-6 rounded-2xl bg-white p-5">Das Lager {lager.jahr} hat noch kein Datum. <Link href={schrittPfad(id, "datum")} className="font-bold text-accent">Datum eintragen</Link></p></div>
  );
  if (!a || suche.aendern) return (
    <div className="pb-4">
      {a ? zurueck(seite(a.id), "Zurück ohne Ändern") : zurueck(liste, `Anmeldungen ${lager.jahr}`)}
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{a ? `${werKommt(a.kontakt, a.personen)} ändern` : "Anmeldung erfassen"}</h1>
      <div className="mt-6 max-w-4xl"><AnmeldungEditor key={a?.updated ?? "neu"} lager={{ id: lager.id, ...zeitraum }} anmeldung={a ?? null} /></div>
    </div>
  );

  const alle = await anmeldungenListe(lager.id), offen = zuPruefen(alle), wartet = a.status === "angemeldet" && !a.bestaetigt;
  const doppelt = moeglicheDoppel(alle).has(a.id) ? alle.filter((x) => x.id !== a.id && x.status === "angemeldet" && x.kontakt.email.toLowerCase() === a.kontakt.email.toLowerCase()) : [];
  // Nach dieser die nächste in der Reihe, am Schluss wieder von vorn mit den übersprungenen.
  const platz = offen.findIndex((x) => x.id === a.id), naechste = [...offen.slice(platz + 1), ...offen.slice(0, Math.max(0, platz))][0]?.id ?? null;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {zurueck(liste, `Anmeldungen ${lager.jahr}`)}
        {wartet && offen.length > 1 ? (
          <nav aria-label="Zu prüfende Anmeldungen" className="flex items-center gap-3 text-sm font-bold text-muted">
            <span className="flex gap-1" aria-hidden>{offen.slice(0, 12).map((x) => <span key={x.id} className={`h-2 w-4 rounded-full sm:w-5 ${x.id === a.id ? "bg-amber-500" : "bg-ink/15"}`} />)}</span>
            <span className="whitespace-nowrap">{platz + 1} von {offen.length}</span>
            {naechste ? <Link href={seite(naechste)} className="text-accent hover:underline">Überspringen</Link> : null}
          </nav>
        ) : null}
      </div>
      <h1 className="camp-display mt-2 wrap-anywhere text-3xl text-ink sm:text-5xl">{werKommt(a.kontakt, a.personen)}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-muted">
        <span className={`rounded-full px-3 py-1 font-bold ${wartet ? "bg-amber-200 text-amber-950" : a.status === "storniert" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>{wartet ? "Wartet auf Bestätigung" : a.status === "storniert" ? "Storniert" : `Bestätigt am ${ZEIT.format(new Date(a.bestaetigt))}`}</span>
        {a.quelle === "cockpit" ? "Von Hand erfasst" : "Eingegangen"} am {ZEIT.format(new Date(a.created))}
      </p>
      {doppelt.length ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 font-semibold text-red-900"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>Vielleicht doppelt: {doppelt.map((x) => <Link key={x.id} href={seite(x.id)} className="mr-2 underline">{werKommt(x.kontakt, x.personen)}, {ZEIT.format(new Date(x.created))}</Link>)}</span></p>
      ) : null}
      <div className="mt-6 grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-3">
          <PersonenAnsicht personen={a.personen} lager={zeitraum} />
          {([["Bemerkung der Familie", a.bemerkung], ["Notiz der Lagerleitung", a.notiz]] as const).map(([titel, text]) => text ? <section key={titel} className={KARTE}><h2 className="font-display text-xl text-ink">{titel}</h2><p className="mt-2 whitespace-pre-line wrap-anywhere text-ink">{text}</p></section> : null)}
        </div>
        <aside className="space-y-3">
          <KontaktAnsicht a={a} />
          <section className={KARTE}>
            <h2 className="font-display text-xl text-ink">PDF</h2>
            <ul className="mt-1">
              {a.pdf.map((name, i) => ({ name, i })).reverse().map(({ name, i }) => (
                <li key={name}><a href={`/api/pdf/anmeldungen/${a.id}?fassung=${i}`} target="_blank" className="flex min-h-11 items-center gap-2 font-semibold text-accent"><FileText className="size-5" aria-hidden /> {a.pdf.length === 1 ? "Anmeldung öffnen" : i === a.pdf.length - 1 ? "Neueste Fassung" : i ? `Fassung ${i + 1}` : "Original"}</a></li>
              ))}
            </ul>
          </section>
          {daten.post.length ? <section className={KARTE}><h2 className="mb-3 font-display text-xl text-ink">E-Mails</h2><PostStatus post={daten.post} /></section> : null}
        </aside>
      </div>
      <Entscheid id={a.id} stand={a.updated} status={a.status} bestaetigt={!!a.bestaetigt} email={a.kontakt.email} weiter={naechste ? seite(naechste) : liste} />
    </div>
  );
}
