import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { offenePost, zuPruefen } from "@/features/anmeldung/queries";
import { kontoFehlt } from "@/features/planung/stand";
import { AlleSenden, BezahltHaken, EntwuerfeNachfuehren } from "@/features/rechnung/knoepfe";
import { rechnungenLaden } from "@/features/rechnung/queries";
import { formatTag, formatZeitpunkt, zuerichTag } from "@/lib/datum";
import { lagerPfad, schrittPfad } from "@/lib/pfade";
import { cn } from "@/lib/utils";
import { BEREICHE } from "../../../bereiche";
import { Erledigt, Gruppe } from "../../../gruppe";
import { lagerTitel } from "../../../titel";
import { LagerRahmen } from "../rahmen";
import { franken } from "@/features/planung/tarife";

export const generateMetadata = lagerTitel(BEREICHE.rechnungen.titel);

type Eintrag = NonNullable<Awaited<ReturnType<typeof rechnungenLaden>>>["eintraege"][number];

export default async function RechnungenPage({ params }: { params: Promise<{ id: string }> }) {
  const daten = await rechnungenLaden((await params).id);
  if (!daten) notFound();
  const { lager, planung, anmeldungen, rechnungen, eintraege, nachzufuehren } = daten, heute = zuerichTag();
  const post = new Set((await offenePost("rechnungen", rechnungen)).map((m) => m.bezug)), unbestaetigt = zuPruefen(anmeldungen).length;
  const zugesagt = anmeldungen.some((a) => a.status === "angemeldet" && a.bestaetigt);
  const fehltNoch = !zugesagt ? null : !planung?.tarife ? ["preise", "Zuerst braucht es Preise."] : !planung.zahlbar_bis || kontoFehlt(planung.konto) ? ["konto", "Vor dem Senden braucht es ein Konto und ein Datum «zahlbar bis»."] : null;

  const mit = (wahl: (e: Eintrag) => boolean) => eintraege.filter(wahl), mailFehlt = (e: Eintrag) => post.has(e.r.id), ueberfaellig = (e: Eintrag) => e.r.total > 0 && e.r.frist < heute;
  // Über 0 Franken, etwa für einen Leiter: Mit dem Versand ist sie erledigt.
  const nichts = (e: Eintrag) => e.r.status === "gesendet" && e.r.total === 0;
  const verschickt = mit((e) => e.r.status === "gesendet" && !mailFehlt(e) && !nichts(e)), bezahlt = mit((e) => e.r.status === "bezahlt" || (nichts(e) && !mailFehlt(e))), wartet = verschickt.filter((e) => !ueberfaellig(e));
  // Das Älteste zuerst, wie bei den Anmeldungen.
  const pruefen = mit((e) => e.r.status === "entwurf" && !e.geprueft).reverse(), bereit = mit((e) => e.geprueft).reverse(), ohneMail = mit((e) => e.r.status === "gesendet" && mailFehlt(e));
  const summe = (l: Eintrag[]) => `CHF ${franken(l.reduce((s, { r }) => s + r.total, 0))}`;
  const reihen = (l: Eintrag[]) => l.map((e) => <Reihe key={e.r.id} e={e} ersetzt={rechnungen.some((x) => x.anmeldung === e.r.anmeldung && x.status !== "storniert")} />);
  const alles = !pruefen.length && !nachzufuehren;

  return (
    <LagerRahmen id={lager.id} bereich="rechnungen">
      {fehltNoch ? <p className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 font-bold text-amber-950">{fehltNoch[1]} <Link href={schrittPfad(lager.id, fehltNoch[0])} className="text-accent hover:underline">Eintragen</Link></p> : null}
      <EntwuerfeNachfuehren lagerId={lager.id} anzahl={nachzufuehren} />
      {unbestaetigt ? (
        <p className="rounded-2xl border border-ink/10 bg-white px-5 py-3.5 font-semibold text-muted">
          {unbestaetigt === 1 ? "1 Anmeldung ist" : `${unbestaetigt} Anmeldungen sind`} noch nicht bestätigt. Die Rechnung entsteht von selbst mit der Bestätigung. <Link href={lagerPfad(lager.id, "anmeldungen")} className="font-bold text-accent hover:underline">Zu den Anmeldungen</Link>
        </p>
      ) : null}
      {eintraege.length && alles ? <Erledigt>Nichts zu prüfen</Erledigt> : null}
      <Gruppe art="tun" titel="Zu prüfen" text="Von selbst berechnet. Jede einzeln anschauen, erst dann lässt sie sich senden" anzahl={pruefen.length}
        aktion={pruefen.length ? <Button asChild variant="success" className="w-full sm:w-auto"><Link href={lagerPfad(lager.id, "rechnungen", pruefen[0].r.id)}>Jetzt prüfen <ArrowRight /></Link></Button> : null}>{reihen(pruefen)}</Gruppe>
      <Gruppe art="bereit" titel="Bereit zum Senden" text={alles ? `Geprüft, ${summe(bereit)}` : "Alle zusammen senden geht, sobald oben jede geprüft ist"} anzahl={bereit.length}
        aktion={<AlleSenden lagerId={lager.id} rechnungen={bereit.map((e) => [e.r.id, e.r.updated])} gesperrt={!alles} />}>{reihen(bereit)}</Gruppe>
      <Gruppe art="problem" titel="Mail nicht angekommen" text="Antippen und nochmals senden" anzahl={ohneMail.length}>{reihen(ohneMail)}</Gruppe>
      <Gruppe art="problem" titel="Überfällig" text={`Zahlungsfrist vorbei, ${summe(verschickt.filter(ueberfaellig))}`} anzahl={verschickt.filter(ueberfaellig).length}>{reihen(verschickt.filter(ueberfaellig))}</Gruppe>
      <Gruppe art="warten" titel="Warten auf Zahlung" text={`Haken setzen, sobald das Geld da ist, ${summe(wartet.filter((e) => e.r.total > 0))}`} anzahl={wartet.length}>{reihen(wartet)}</Gruppe>
      <Gruppe art="fertig" titel="Bezahlt" text={summe(bezahlt)} anzahl={bezahlt.length}>{reihen(bezahlt)}</Gruppe>
      <Gruppe art="weg" titel="Storniert" text="Oder ohne Rechnung. Antippen, um eine neue zu erstellen" anzahl={mit((e) => e.r.status === "storniert").length}>{reihen(mit((e) => e.r.status === "storniert"))}</Gruppe>
      {eintraege.length || zugesagt || unbestaetigt ? null : <p className="mt-6 rounded-[1.5rem] border border-dashed border-ink/15 bg-white p-8 text-center text-muted">Noch keine bestätigten Anmeldungen für das Lager {lager.jahr}.</p>}
    </LagerRahmen>
  );
}

/** `ersetzt`: Für dieselbe Anmeldung gibt es eine gültige Rechnung. */
function Reihe({ e: { r, a, fehlt, geaendert }, ersetzt }: { e: Eintrag; ersetzt: boolean }) {
  const storniert = r.status === "storniert", verschickt = r.status === "gesendet" || r.status === "bezahlt";
  const hinweise = storniert ? [] : [fehlt, geaendert ? "Anmeldung oder Preise seither geändert" : "", verschickt && a?.status === "storniert" ? "Anmeldung storniert" : ""].filter(Boolean);
  const text = r.status === "gesendet" ? (r.total > 0 ? `zahlbar bis ${formatTag(r.frist)}` : r.total ? "Guthaben" : "nichts zu bezahlen") : r.bezahlt ? `bezahlt am ${formatZeitpunkt(r.bezahlt)}` : storniert && !ersetzt ? "keine gültige Rechnung" : "";
  const gratis = r.zeilen.filter((z) => z.gratis).map((z) => `${z.name} gratis (${z.gratis})`);
  return (
    <li className="flex items-center">
      {verschickt && r.total ? <BezahltHaken id={r.id} bezahlt={r.status === "bezahlt"} name={r.an.name} /> : null}
      <Link href={lagerPfad(r.lager, "rechnungen", r.id)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-4 transition hover:bg-accent/5 sm:px-6">
        <span className="min-w-0 flex-1">
          <span className={cn("block wrap-anywhere font-bold", storniert ? "text-muted line-through" : "text-ink")}>{r.an.name}</span>
          <span className="block text-sm text-muted">{[r.nummer, text].filter(Boolean).join(", ") || `${r.zeilen.length} ${r.zeilen.length === 1 ? "Person" : "Personen"}`}</span>
          {gratis.length ? <span className="block wrap-anywhere text-sm font-semibold text-emerald-800">{gratis.join(", ")}</span> : null}
          {hinweise.map((h) => <span key={h} className="mr-3 mt-1 inline-flex items-center gap-1 text-sm font-semibold text-red-800"><TriangleAlert className="size-4 shrink-0" aria-hidden /> {h}</span>)}
        </span>
        <span className={cn("shrink-0 font-bold tabular-nums", storniert ? "text-muted line-through" : "text-ink")}>{franken(r.total)}</span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
