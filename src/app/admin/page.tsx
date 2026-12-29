import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { anmeldungenListe, offenePost } from "@/features/anmeldung/queries";
import { naechstesJahr } from "@/features/lager/auswahl";
import { NeuesLagerButton } from "@/features/lager/neues-lager-wizard";
import { lageLaden, lagerMitPlanung } from "@/features/planung/queries";
import { schritte } from "@/features/planung/stand";
import { rechnungenListe } from "@/features/rechnung/queries";
import { rundmailsListe } from "@/features/rundmail/queries";
import { formatZeitraum } from "@/lib/datum";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { LagerMarke } from "./marke";

/** Je Lager, an dem gerade gearbeitet wird, was als Nächstes zu tun ist. Jede Zeile führt genau dorthin. */
export default async function AdminDashboard() {
  const alle = await lagerMitPlanung();
  // Ein Lager im Archiv zeigt sich nur noch, solange etwas offen ist, etwa eine unbezahlte Rechnung.
  const inArbeit = alle.filter((e) => e.lager.status !== "archiviert" || e.planung).map((e) => e.lager)
    .sort((a, b) => Number(b.status === "veroeffentlicht") - Number(a.status === "veroeffentlicht") || a.jahr - b.jahr);
  return (
    <div>
      <h1 className="camp-display text-4xl text-ink sm:text-5xl">Übersicht</h1>
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-2">{inArbeit.map((l) => <Lagerkarte key={l.id} id={l.id} />)}</div>
      {inArbeit.some((l) => l.status === "entwurf") ? null : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[1.5rem] border border-dashed border-ink/15 bg-white px-5 py-4 sm:px-7">
          <p className="font-semibold text-muted">Zurzeit ist kein Lager in Vorbereitung.</p>
          <NeuesLagerButton nextJahr={naechstesJahr(alle.map((e) => e.lager))} />
        </div>
      )}
    </div>
  );
}

async function Lagerkarte({ id }: { id: string }) {
  const [daten, anmeldungen, rechnungen, rundmails] = await Promise.all([lageLaden(id), anmeldungenListe(id), rechnungenListe(id), rundmailsListe(id)]);
  if (!daten) return null;
  const { lager, planung, stand, lage } = daten, { heute } = lage;
  const post = await Promise.all([offenePost("anmeldungen", anmeldungen), offenePost("rechnungen", rechnungen), offenePost("rundmails", rundmails)]);
  const aktiv = anmeldungen.filter((a) => a.status === "angemeldet"), personen = aktiv.reduce((s, a) => s + a.personen.length, 0);
  // Erst nach dem Anmeldeschluss: Vorher kämen laufend neue dazu.
  const ohneRechnung = !planung?.anmeldung_bis || heute > planung.anmeldung_bis ? aktiv.filter((a) => !rechnungen.some((r) => r.anmeldung === a.id && r.status !== "storniert")).length : 0;
  const offeneSchritte = schritte({ ...lage, lager, angemeldet: aktiv.length, fotos: "", dokumente: 0 }).filter((s) => s.art === "offen");
  const zeitraum = lager.datum_von && lager.datum_bis ? formatZeitraum(lager.datum_von, lager.datum_bis) : "Noch ohne Datum";
  const reiter = (teil: string) => lagerPfad(id, teil);
  const nurRechnungen = lager.status === "archiviert"; // Alles andere lässt sich nach dem Lager nicht mehr sinnvoll erledigen.
  const aufgaben: [string, string][] = [
    ...([
      [nurRechnungen ? 0 : post[0].length, "Mail zu einer Anmeldung nicht angekommen", "Mails zu Anmeldungen nicht angekommen", reiter("anmeldungen")],
      [nurRechnungen ? 0 : aktiv.filter((a) => !a.bestaetigt).length, "Anmeldung noch nicht bestätigt", "Anmeldungen noch nicht bestätigt", reiter("anmeldungen")],
      [post[1].length, "Rechnung nicht angekommen", "Rechnungen nicht angekommen", reiter("rechnungen")],
      [nurRechnungen ? 0 : post[2].length, "Rundmail-Adresse nicht erreicht", "Rundmail-Adressen nicht erreicht", reiter("emails")],
      [rechnungen.filter((r) => r.status === "gesendet" && r.total > 0 && r.frist < heute).length, "Rechnung überfällig", "Rechnungen überfällig", reiter("rechnungen")],
      [rechnungen.filter((r) => r.status === "entwurf").length, "Rechnung noch nicht verschickt", "Rechnungen noch nicht verschickt", reiter("rechnungen")],
      [nurRechnungen ? 0 : ohneRechnung, "Anmeldung ohne Rechnung", "Anmeldungen ohne Rechnung", reiter("rechnungen")],
    ] as const).filter(([n]) => n).map(([n, eins, viele, href]): [string, string] => [`${n} ${n === 1 ? eins : viele}`, href]),
    ...(nurRechnungen ? [] : offeneSchritte).map((s): [string, string] => [s.aufgabe, schrittPfad(id, s.id)]),
  ];
  if (lager.status === "archiviert" && !aufgaben.length) return null;
  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
      {/* Gibt es Anmeldungen, stehen hier ihre Zahlen, und der Tipp darauf führt zu ihnen. */}
      <Link href={aktiv.length ? reiter("anmeldungen") : lagerPfad(id)} className="flex items-start justify-between gap-4 px-5 py-4 transition hover:bg-accent/5 sm:px-7">
        <div className="min-w-0">
          <h2 className="font-display text-2xl text-ink">Lager {lager.jahr}</h2>
          {aktiv.length ? <span className="block text-sm font-semibold text-ink">{aktiv.length} {aktiv.length === 1 ? "Anmeldung" : "Anmeldungen"}, {personen} {personen === 1 ? "Person" : "Personen"}</span> : null}
          <span className="block text-sm font-semibold text-muted">{stand.art === "fehlt" ? "Noch nicht fertig eingerichtet" : stand.art === "aus" ? zeitraum : stand.text}</span>
        </div>
        <LagerMarke status={lager.status} className="mt-1 shrink-0" />
      </Link>
      {aufgaben.map(([text, href]) => (
        <Link key={text} href={href} className="flex min-h-12 items-center justify-between gap-4 border-t border-ink/[0.07] px-5 font-semibold text-ink transition hover:bg-accent/5 sm:px-7">
          <span>{text}</span><ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
        </Link>
      ))}
    </section>
  );
}
