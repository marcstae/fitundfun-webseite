import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { offenePost } from "@/features/anmeldung/queries";
import { naechstesJahr } from "@/features/lager/auswahl";
import { NeuesLagerButton } from "@/features/lager/neues-lager-wizard";
import { lagerBearbeiten } from "@/features/lager/queries";
import { lageLaden, lagerMitPlanung } from "@/features/planung/queries";
import { schritte } from "@/features/planung/stand";
import { rechnungenLaden } from "@/features/rechnung/queries";
import { rundmailsListe } from "@/features/rundmail/queries";
import { franken } from "@/features/planung/tarife";
import { formatTag, formatZeitraum, tageBis } from "@/lib/datum";
import { lagerPfad } from "@/lib/pfade";
import { BEREICHE, type Bereich } from "./bereiche";
import { LagerMarke } from "./marke";

/** Je Lager, an dem gerade gearbeitet wird, immer dieselben Zeilen: eine je Bereich, mit Stand und dem, was offen ist. */
export default async function AdminDashboard() {
  const alle = await lagerMitPlanung();
  // Ein Lager im Archiv zeigt sich nur noch, solange bei den Rechnungen etwas offen ist.
  const inArbeit = alle.filter((e) => e.lager.status !== "archiviert" || e.planung).map((e) => e.lager)
    .sort((a, b) => Number(b.status === "veroeffentlicht") - Number(a.status === "veroeffentlicht") || a.jahr - b.jahr);
  return (
    <div>
      <h1 className="camp-display text-4xl text-ink sm:text-5xl">Übersicht</h1>
      <div className="mt-6 grid grid-cols-1 items-start gap-5 xl:has-[>:nth-child(2)]:grid-cols-2">{inArbeit.map((l) => <Lagerkarte key={l.id} id={l.id} />)}</div>
      {inArbeit.some((l) => l.status === "entwurf") ? null : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[1.5rem] border border-dashed border-ink/15 bg-white px-5 py-4 sm:px-7">
          <p className="font-semibold text-muted">Zurzeit ist kein Lager in Vorbereitung.</p>
          <NeuesLagerButton nextJahr={naechstesJahr(alle.map((e) => e.lager))} />
        </div>
      )}
    </div>
  );
}

const zahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

async function Lagerkarte({ id }: { id: string }) {
  const [daten, inhalt, rechnungsdaten, rundmails] = await Promise.all([lageLaden(id), lagerBearbeiten(id), rechnungenLaden(id), rundmailsListe(id)]);
  if (!daten || !inhalt || !rechnungsdaten) return null;
  const { lager, stand, lage } = daten, { anmeldungen, rechnungen, eintraege, zuPruefen } = rechnungsdaten, archiv = lager.status === "archiviert";
  const post = await Promise.all([offenePost("anmeldungen", anmeldungen), offenePost("rechnungen", rechnungen), offenePost("rundmails", rundmails)]);
  const verschieden = (l: { bezug: string }[]) => new Set(l.map((m) => m.bezug)).size;
  const aktiv = anmeldungen.filter((a) => a.status === "angemeldet"), personen = aktiv.reduce((s, a) => s + a.personen.length, 0);
  const offen = schritte({ ...lage, lager, angemeldet: aktiv.length, fotos: "", dokumente: inhalt.dokumente.length }).filter((s) => s.art === "offen");
  const verschickt = rechnungen.filter((r) => r.status === "gesendet" || r.status === "bezahlt"), summe = (l: typeof rechnungen) => franken(l.reduce((s, r) => s + r.total, 0));
  const bereit = eintraege.filter((e) => e.geprueft).length, ueberfaellig = verschickt.filter((r) => r.status === "gesendet" && r.total > 0 && r.frist < lage.heute && !post[1].some((m) => m.bezug === r.id)).length;
  const letzte = rundmails.find((m) => m.status !== "entwurf"), entwuerfe = rundmails.filter((m) => m.status === "entwurf").length;
  /** Je Bereich sein Stand und was zu tun ist, mit denselben Worten wie auf der Seite dahinter. */
  const zeilen: Record<Bereich, { text: string; offen: [number, string][] }> = {
    "": { text: offen.length ? offen.map((s) => s.titel).join(", ") : "Alles Nötige ist eingetragen", offen: [[offen.length, "offen"]] },
    dokumente: { text: inhalt.dokumente.length ? zahl(inhalt.dokumente.length, "Dokument", "Dokumente") : "Noch keine Dokumente", offen: [] },
    anmeldungen: {
      text: [aktiv.length && `${zahl(aktiv.length, "Anmeldung", "Anmeldungen")}, ${zahl(personen, "Person", "Personen")}.`, stand.art === "fehlt" ? !aktiv.length && "Noch nicht möglich" : stand.text].filter(Boolean).join(" "),
      offen: [[aktiv.filter((a) => !a.bestaetigt).length, "zu bestätigen"], [verschieden(post[0]), "Mail nicht angekommen"]],
    },
    rechnungen: {
      text: verschickt.length ? `CHF ${summe(verschickt.filter((r) => r.status === "bezahlt"))} von ${summe(verschickt)} bezahlt` : "Noch keine verschickt",
      offen: [[zuPruefen, "zu prüfen"], [bereit, "bereit zum Senden"], [verschieden(post[1]), "Mail nicht angekommen"], [ueberfaellig, "überfällig"]],
    },
    emails: {
      text: [letzte ? `Zuletzt «${letzte.betreff}» am ${formatTag(letzte.gesendet)}` : "Noch keine verschickt", entwuerfe && zahl(entwuerfe, "Entwurf", "Entwürfe")].filter(Boolean).join(", "),
      offen: [[post[2].length, "nicht angekommen"]],
    },
  };
  const sichtbar = (Object.keys(BEREICHE) as Bereich[]).filter((b) => !archiv || (b === "rechnungen" && zeilen[b].offen.some(([n]) => n)));
  if (!sichtbar.length) return null;
  const tage = lager.datum_von ? tageBis(lager.datum_von) : 0;
  return (
    <section aria-label={`Lager ${lager.jahr}`} className="overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
      <div className="flex items-start justify-between gap-4 px-5 py-4 sm:px-7">
        <div className="min-w-0">
          <h2 className="font-display text-2xl text-ink">Lager {lager.jahr}</h2>
          <p className="text-sm font-semibold text-muted">{lager.datum_von && lager.datum_bis ? `${formatZeitraum(lager.datum_von, lager.datum_bis)}${tage > 0 ? `, in ${zahl(tage, "Tag", "Tagen")}` : ""}` : "Noch ohne Datum"}</p>
        </div>
        <LagerMarke status={lager.status} className="mt-1 shrink-0" />
      </div>
      {sichtbar.map((b) => {
        const { titel, icon: Icon } = BEREICHE[b];
        return (
          <Link key={b} href={b ? lagerPfad(id, b) : lagerPfad(id)} className="flex min-h-16 items-center gap-4 border-t border-ink/[0.07] px-5 py-3 transition hover:bg-accent/5 sm:px-7">
            <Icon className="size-5 shrink-0 text-accent" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-ink">{titel}</span>
              <span className="block wrap-anywhere text-sm text-muted">{zeilen[b].text}</span>
              <span className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden">{zeilen[b].offen.filter(([n]) => n).map(([n, was]) => <span key={was} className="rounded-full bg-amber-200 px-2.5 py-1 text-xs font-bold text-amber-950">{n} {was}</span>)}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        );
      })}
    </section>
  );
}
