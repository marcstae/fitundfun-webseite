import Link from "next/link";
import { ChevronRight, Download, Plus, TriangleAlert } from "lucide-react";
import { Seitenkopf } from "@/components/edit/seitenkopf";
import { Button } from "@/components/ui/button";
import { AlleBestaetigen } from "@/features/anmeldung/alle-bestaetigen";
import { besonderes } from "@/features/anmeldung/besonderes";
import { anmeldungenListe, offenePost, type Anmeldung } from "@/features/anmeldung/queries";
import { fensterText, zusammenzug } from "@/features/anmeldung/zahlen";
import { planungLaden } from "@/features/planung/queries";
import { zuerichTag } from "@/lib/datum";
import { cn } from "@/lib/utils";

export const metadata = { title: "Anmeldungen" };

const ZEIT = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function AnmeldungenPage({ searchParams }: { searchParams: Promise<{ lager?: string }> }) {
  const { lager, planung, auswahl } = await planungLaden((await searchParams).lager);
  if (!lager) return <Seitenkopf titel="Anmeldungen" pfad="/admin/anmeldungen" />;
  const [alle, post] = await Promise.all([anmeldungenListe(lager.id), offenePost("anmeldungen")]);
  const aktiv = alle.filter((a) => a.status === "angemeldet");
  const zeitraum = { von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) };
  const z = zusammenzug(aktiv.flatMap((a) => a.personen), zeitraum, planung?.tarife ?? null);
  // Dieselbe Adresse zweimal: vermutlich hat sich eine Familie doppelt angemeldet.
  const doppelt = new Set(aktiv.map((a) => a.kontakt.email.toLowerCase()).filter((e, i, l) => l.indexOf(e) !== i));
  const offen = aktiv.filter((a) => !a.bestaetigt).length;
  const heute = zuerichTag();
  const fenster = planung && { ab: planung.anmeldung_ab, bis: planung.anmeldung_bis };
  const stand = fensterText(fenster, lager.status, heute);

  return (
    <div>
      <Seitenkopf titel="Anmeldungen" pfad="/admin/anmeldungen" auswahl={auswahl} aktiv={lager.id}>
        {offen ? <AlleBestaetigen lagerId={lager.id} anzahl={offen} doppelt={aktiv.filter((a) => !a.bestaetigt && doppelt.has(a.kontakt.email.toLowerCase())).length} /> : null}
        {aktiv.length ? <Button asChild variant="outline" className="bg-white"><a href={`/api/anmeldung/export?lager=${lager.id}`}><Download /> Excel</a></Button> : null}
        <Button asChild><Link href={`/admin/anmeldungen/neu?lager=${lager.id}`}><Plus /> Erfassen</Link></Button>
      </Seitenkopf>
      <p className="mt-3 text-sm font-semibold text-muted">
        {stand}{fenster?.ab ? "" : <> <Link href={`/admin/einstellungen?lager=${lager.id}`} className="text-accent hover:underline">Einrichten</Link></>}
      </p>

      {aktiv.length ? (
        <dl className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Zahl titel="Personen" wert={z.personen} liste={[`${aktiv.length} ${aktiv.length === 1 ? "Anmeldung" : "Anmeldungen"}`, `Pro Nacht: ${z.naechte.map(([t, n]) => `${t} ${n}`).join(", ")}`]} />
          <Zahl titel="Skipässe" wert={z.skipaesse.reduce((s, [, n]) => s + n, 0)} liste={z.skipaesse.map(([t, n]) => `${n} × ${t}`)} />
          <Zahl titel="Gruppen" wert={z.gruppen.reduce((s, [, n]) => s + n, 0)} liste={[...z.gruppen.map(([t, n]) => `${n} × ${t}`), ...(z.leiter.length ? [`Könnten leiten: ${z.leiter.join(", ")}`] : [])]} />
          <Zahl titel="Küche" wert={z.vegetarisch} einheit="vegetarisch" liste={z.allergien} />
        </dl>
      ) : null}

      {alle.length ? (
        <ul className="mt-6 divide-y divide-ink/[0.07] overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
          {alle.map((a) => <Reihe key={a.id} a={a} zeitraum={zeitraum} doppelt={a.status === "angemeldet" && doppelt.has(a.kontakt.email.toLowerCase())} mailProblem={post.some((m) => m.bezug === a.id)} />)}
        </ul>
      ) : (
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine Anmeldungen für das Lager {lager.jahr}.</p>
      )}
    </div>
  );
}

function Zahl({ titel, wert, einheit, liste }: { titel: string; wert: number; einheit?: string; liste: string[] }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5">
      <dt className="text-sm font-semibold text-muted">{titel}</dt>
      <dd>
        <span className="camp-display text-3xl text-ink">{wert}</span>{einheit ? <span className="ml-2 font-semibold text-ink">{einheit}</span> : null}
        <ul className="mt-2 space-y-0.5 text-sm leading-snug text-ink">{liste.map((t) => <li key={t} className="wrap-anywhere">{t}</li>)}</ul>
      </dd>
    </div>
  );
}

function Reihe({ a, zeitraum, doppelt, mailProblem }: { a: Anmeldung; zeitraum: { von: string; bis: string }; doppelt: boolean; mailProblem: boolean }) {
  const storniert = a.status === "storniert";
  const hinweise = [doppelt ? "Vielleicht doppelt" : "", mailProblem ? "Mail nicht angekommen" : ""].filter(Boolean);
  return (
    <li>
      <Link href={`/admin/anmeldungen/${a.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-accent/5">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl font-display text-lg", storniert ? "bg-ink/5 text-muted" : "bg-accent/10 text-ink")} aria-hidden>{a.personen.length}</span>
        <span className="min-w-0 flex-1">
          <span className={cn("block wrap-anywhere font-bold", storniert ? "text-muted line-through" : "text-ink")}>{a.kontakt.vorname} {a.kontakt.nachname}</span>
          <span className="block wrap-anywhere text-sm text-muted">{a.personen.length} {a.personen.length === 1 ? "Person" : "Personen"}: {a.personen.map((p) => p.vorname).join(", ")}</span>
          {storniert ? null : <span className="block text-sm text-ink">{besonderes(a.personen, zeitraum).join(", ")}</span>}
          {hinweise.map((h) => <span key={h} className="mt-1 mr-2 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4" aria-hidden /> {h}</span>)}
        </span>
        <span className="shrink-0 text-right text-sm text-muted">{storniert ? "Storniert" : <>{ZEIT.format(new Date(a.created))}<span className={cn("block font-semibold", a.bestaetigt ? "text-emerald-800" : "text-amber-900")}>{a.bestaetigt ? "bestätigt" : "noch offen"}</span></>}{a.quelle === "cockpit" && !storniert ? <span className="block">von Hand</span> : null}</span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
