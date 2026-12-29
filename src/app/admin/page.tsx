import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { anmeldungenListe, offenePost } from "@/features/anmeldung/queries";
import { fensterText } from "@/features/anmeldung/zahlen";
import { uebersicht } from "@/features/lager/queries";
import { planungLaden } from "@/features/planung/queries";
import { rechnungenListe } from "@/features/rechnung/queries";
import { rundmailsListe } from "@/features/rundmail/queries";
import { zuerichTag } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";
import { fokusLager } from "@/features/lager/auswahl";
import { FokusKarte } from "@/features/lager/fokus-karte";

export default async function AdminDashboard() {
  const data = await uebersicht();
  const anzahl = (status: LagerRecord["status"]) => data.lager.filter((l) => l.status === status).length;
  const fokus = fokusLager(data.lager, new Date().getFullYear());

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Cockpit</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Übersicht</h1>
      <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-muted">
        Welches Lager in Vorbereitung ist, welches auf der Website aktiv ist und was noch fehlt.
      </p>

      {!data.lagerpasswortGesetzt ? (
        <Link
          href="/admin/konto"
          className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900"
        >
          <span>Noch kein Lagerpasswort gesetzt – geschützte Dokumente sind für Teilnehmende noch nicht erreichbar.</span>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
      ) : null}

      <Lagerbetrieb />

      <div className="mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-4">
        <Stat label="Lager im Entwurf" value={anzahl("entwurf")} />
        <Stat label="Aktuelle aktive Lager" value={anzahl("veroeffentlicht")} />
        <Stat label="Vergangene archivierte Lager" value={anzahl("archiviert")} />
      </div>

      <h2 className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-muted">Im Fokus</h2>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <FokusKarte
          art="Im Entwurf"
          farbe="bg-amber-100 text-amber-900"
          lager={fokus.entwurf}
          weitere={fokus.weitereEntwuerfe}
          data={data}
          leer={
            <>
              Zurzeit ist kein Lager in Vorbereitung. Neue Lager legst du im Tab{" "}
              <Link href="/admin/lager" className="font-bold text-accent hover:underline">Lager</Link> an.
            </>
          }
        />
        <FokusKarte
          art="Aktiv auf der Website"
          farbe="bg-emerald-100 text-emerald-800"
          lager={fokus.aktiv}
          data={data}
          hinweis="Es ist immer nur ein Lager aktiv. Wird ein Entwurf veröffentlicht, wird dieses Lager automatisch archiviert."
          leer="Kein Lager veröffentlicht. Startseite und Menü zeigen deshalb kein aktuelles Lager."
        />
      </div>
    </div>
  );
}

/** Anmeldungen, Rechnungen und Mails des aktuellen Lagers: der Stand und was zu tun ist. Ohne Planung bleibt es still. */
async function Lagerbetrieb() {
  const { lager, planung } = await planungLaden();
  if (!lager || !planung?.anmeldung_ab) return null;
  const [anmeldungen, rechnungen, rundmails] = await Promise.all([anmeldungenListe(lager.id), rechnungenListe(lager.id), rundmailsListe(lager.id)]);
  const post = await Promise.all([offenePost("anmeldungen", anmeldungen), offenePost("rechnungen", rechnungen), offenePost("rundmails", rundmails)]);
  const heute = zuerichTag(), aktiv = anmeldungen.filter((a) => a.status === "angemeldet");
  const ohneRechnung = heute > planung.anmeldung_bis ? aktiv.filter((a) => !rechnungen.some((r) => r.anmeldung === a.id && r.status !== "storniert")).length : 0;
  const aufgaben = ([
    [post[0].length, "Mail zu einer Anmeldung nicht angekommen", "Mails zu Anmeldungen nicht angekommen", "/admin/anmeldungen"],
    [aktiv.filter((a) => !a.bestaetigt).length, "Anmeldung noch nicht bestätigt", "Anmeldungen noch nicht bestätigt", "/admin/anmeldungen"],
    [post[1].length, "Rechnung nicht angekommen", "Rechnungen nicht angekommen", "/admin/rechnungen"],
    [post[2].length, "Rundmail-Adresse nicht erreicht", "Rundmail-Adressen nicht erreicht", "/admin/emails"],
    [rechnungen.filter((r) => r.status === "gesendet" && r.total > 0 && r.frist < heute).length, "Rechnung überfällig", "Rechnungen überfällig", "/admin/rechnungen"],
    [rechnungen.filter((r) => r.status === "entwurf").length, "Rechnung noch nicht verschickt", "Rechnungen noch nicht verschickt", "/admin/rechnungen"],
    [ohneRechnung, "Anmeldung ohne Rechnung", "Anmeldungen ohne Rechnung", "/admin/rechnungen"],
  ] as const).filter(([n]) => n);
  const personen = aktiv.reduce((s, a) => s + a.personen.length, 0);
  return (
    <section className="mt-6 overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
      <Link href="/admin/anmeldungen" className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-accent/5 sm:px-7">
        <span>
          <span className="block font-display text-xl text-ink">Lager {lager.jahr}: {aktiv.length} {aktiv.length === 1 ? "Anmeldung" : "Anmeldungen"}, {personen} {personen === 1 ? "Person" : "Personen"}</span>
          <span className="block text-sm font-semibold text-muted">{fensterText({ ab: planung.anmeldung_ab, bis: planung.anmeldung_bis }, lager.status, heute)}</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
      {aufgaben.map(([n, eins, viele, href]) => (
        <Link key={viele} href={href} className="flex min-h-12 items-center justify-between gap-4 border-t border-ink/[0.07] px-5 font-semibold text-ink transition hover:bg-accent/5 sm:px-7">
          <span>{n} {n === 1 ? eins : viele}</span><ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
        </Link>
      ))}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-2xl border border-ink/10 bg-white p-3 sm:p-5">
      <span className="camp-display text-2xl text-ink sm:text-3xl">{value}</span>
      <span className="mt-1 block text-xs font-bold leading-snug text-muted sm:text-sm">{label}</span>
    </div>
  );
}
