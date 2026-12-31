import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Receipt, TriangleAlert } from "lucide-react";
import { AnmeldungEditor } from "@/features/anmeldung/anmeldung-editor";
import { KontaktAnsicht, PersonenAnsicht } from "@/features/anmeldung/ansicht";
import { Entscheid } from "@/features/anmeldung/entscheid";
import { ausserhalb, werKommt } from "@/features/anmeldung/personen";
import { PostStatus } from "@/features/anmeldung/post-status";
import { anmeldungenListe, anmeldungLaden, moeglicheDoppel, zuPruefen } from "@/features/anmeldung/queries";
import { planungLaden } from "@/features/planung/queries";
import { rechnungenLaden } from "@/features/rechnung/queries";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { Fortschritt } from "../../../../gruppe";
import { lagerTitel } from "../../../../titel";

export const generateMetadata = lagerTitel("Anmeldung");

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", dateStyle: "long", timeStyle: "short" });
const VERWEIS = "flex min-h-10 items-center gap-2.5 font-semibold text-accent";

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
  const rechnung = (await rechnungenLaden(id))?.rechnungen.find((r) => r.anmeldung === a.id && r.status !== "storniert");
  const passt = !a.personen.some((p) => ausserhalb(p, zeitraum));
  const entscheid = <Entscheid id={a.id} stand={a.updated} zeitraum={passt ? lager.datum_von + lager.datum_bis : ""} status={a.status} bestaetigt={!!a.bestaetigt} email={a.kontakt.email} weiter={naechste ? seite(naechste) : liste} />;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {zurueck(liste, `Anmeldungen ${lager.jahr}`)}
        {wartet && offen.length > 1 ? (
          <Fortschritt was="Zu prüfende Anmeldungen" platz={platz} anzahl={offen.length}>{naechste ? <Link href={seite(naechste)} className="text-accent hover:underline">Überspringen</Link> : null}</Fortschritt>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="camp-display wrap-anywhere text-3xl text-ink sm:text-5xl">{werKommt(a.kontakt, a.personen)}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-muted">
            <span className={`rounded-full px-3 py-1 font-bold ${wartet ? "bg-amber-200 text-amber-950" : a.status === "storniert" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>{wartet ? "Wartet auf Bestätigung" : a.status === "storniert" ? "Storniert" : `Bestätigt am ${ZEIT.format(new Date(a.bestaetigt))}`}</span>
            {a.quelle === "cockpit" ? "Von Hand erfasst" : "Eingegangen"} am {ZEIT.format(new Date(a.created))}
          </p>
        </div>
        {wartet ? null : entscheid}
      </div>
      {doppelt.length ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 font-semibold text-red-900"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>Vielleicht doppelt: {doppelt.map((x) => <Link key={x.id} href={seite(x.id)} className="mr-2 underline">{werKommt(x.kontakt, x.personen)}, {ZEIT.format(new Date(x.created))}</Link>)}</span></p>
      ) : null}
      {a.status === "angemeldet" && !passt ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 font-semibold text-red-900"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>Der Lagerzeitraum wurde seit der Anmeldung geändert, die Tage passen nicht mehr. <Link href={`${seite(a.id)}?aendern=1`} className="underline">Tage prüfen</Link></span></p>
      ) : null}
      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <PersonenAnsicht personen={a.personen} lager={zeitraum} />
          {([["Bemerkung der Familie", a.bemerkung], ["Notiz der Lagerleitung", a.notiz]] as const).map(([titel, text]) => text ? <section key={titel} className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:px-7 sm:py-6"><h2 className="font-display text-xl text-ink">{titel}</h2><p className="mt-2 whitespace-pre-line wrap-anywhere text-ink">{text}</p></section> : null)}
        </div>
        {/* Alles rund um die Anmeldung in einer Karte statt in lauter kleinen. */}
        <aside className="divide-y divide-ink/[0.07] rounded-[1.5rem] border border-ink/10 bg-white px-5 *:py-5 sm:px-6">
          <KontaktAnsicht a={a} />
          <section>
            <h2 className="font-display text-xl text-ink">Unterlagen</h2>
            <ul className="mt-1">
              {a.pdf.map((name, i) => ({ name, i })).reverse().map(({ name, i }) => (
                <li key={name}><a href={`/api/pdf/anmeldungen/${a.id}?fassung=${i}`} target="_blank" className={VERWEIS}><FileText className="size-4 shrink-0" aria-hidden /> {a.pdf.length === 1 ? "Anmeldung als PDF" : i === a.pdf.length - 1 ? "PDF, neueste Fassung" : i ? `PDF, Fassung ${i + 1}` : "PDF, Original"}</a></li>
              ))}
              {rechnung ? <li><Link href={lagerPfad(id, "rechnungen", rechnung.id)} className={VERWEIS}><Receipt className="size-4 shrink-0" aria-hidden /> Rechnung{rechnung.nummer ? ` ${rechnung.nummer}` : ", Entwurf"}</Link></li> : null}
            </ul>
          </section>
          {daten.post.length ? <section><h2 className="mb-3 font-display text-xl text-ink">E-Mails</h2><PostStatus post={daten.post} /></section> : null}
        </aside>
      </div>
      {wartet ? entscheid : null}
    </div>
  );
}
