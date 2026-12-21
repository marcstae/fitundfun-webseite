import { StufePill, GeraetIcon } from "./hinweise";
import { Kennzahl } from "./kennzahlen";
import { Kasten } from "./kasten";
import { Zeitstrahl, Haushalt } from "./haushalte";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Eye, KeyRound, LogIn, Users, X } from "lucide-react";
import { besucheGruppieren, haushalte } from "../besucher";
import { STUNDE, TAG_LANG, passwortText, pbZeit, personTitel, zeitspanne } from "../formatierung";
import { einstiegText, ALTE_ADRESSE, browser, herkunftName } from "../herkunft";
import { anbieter, einschaetzung } from "../hinweise";
import { type BesuchTag, type Person, type Spur } from "../typen";
import { kurzDatum } from "../zeitraum";

export function Besuchertag({ daten, heute, stunde, mitHinweis }: { daten: BesuchTag; heute: string; stunde: number | null; mitHinweis: Set<string> }) {
  const info = new Map(daten.besucher.map((b) => [b.besucher, b]));
  const inStunde = (e: Spur) => stunde === null || Number(STUNDE.format(pbZeit(e.created))) === stunde;
  const gruppen = besucheGruppieren(daten.ereignisse.filter(inStunde));
  const haeuser = haushalte(gruppen, info);
  // Wie die Übersicht: Wer nur ein falsches Lagerpasswort eingab, zählt nicht als Besucher (bleibt aber im Zeitstrahl).
  const besucher = gruppen.filter((g) => g.ereignisse.some((e) => e.typ !== "fehlversuch"));
  const besucherHaeuser = haushalte(besucher, info).length;
  const alle = gruppen.flatMap((g) => g.ereignisse);
  const link = (t: string) => `/admin/statistik/besucher?tag=${t}`;
  const alt = new Set(alle.filter((e) => e.host === ALTE_ADRESSE).map((e) => e.besucher)).size;

  return (
    <>
      <nav aria-label="Tag" className="mt-6 flex flex-wrap items-center gap-2">
        {daten.vorher ? (
          <Link href={link(daten.vorher)} className="inline-flex h-10 items-center gap-1 rounded-xl bg-white px-3 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
            <ChevronLeft className="size-4" aria-hidden /> {kurzDatum(daten.vorher)}
          </Link>
        ) : null}
        <h2 className="px-1 font-display text-xl text-ink sm:text-2xl">{TAG_LANG.format(new Date(`${daten.tag}T12:00:00Z`))}</h2>
        {daten.nachher ? (
          <Link href={link(daten.nachher)} className="inline-flex h-10 items-center gap-1 rounded-xl bg-white px-3 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
            {kurzDatum(daten.nachher)} <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
        {daten.tag !== heute ? (
          <Link href={link(heute)} className="inline-flex h-10 items-center rounded-xl px-2 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4">
            Heute
          </Link>
        ) : null}
        {stunde !== null ? (
          <Link href={link(daten.tag)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-sm font-bold text-white">
            {stunde}–{stunde + 1} Uhr <X className="size-3.5" aria-label="ganzer Tag" />
          </Link>
        ) : null}
      </nav>

      <dl className="mt-5 grid gap-3 min-[28rem]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <Kennzahl icon={Users} titel="Besucher" wert={besucher.length} unter={besucherHaeuser < besucher.length ? `in ${besucherHaeuser} Haushalten` : undefined} kachel="bg-sky-100 text-sky-800" />
        <Kennzahl icon={Eye} titel="Seitenaufrufe" wert={alle.filter((e) => e.typ === "seite").length} kachel="bg-slate-100 text-slate-700" />
        <Kennzahl icon={Download} titel="Downloads" wert={new Set(alle.filter((e) => e.typ === "download").map((e) => `${e.besucher}|${e.dokument}`)).size} unter="je Person und Dokument" kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={KeyRound} titel="Lagerpasswort" wert={`${alle.filter((e) => e.typ === "freischaltung").length} / ${alle.filter((e) => e.typ === "fehlversuch").length}`} unter="richtig / falsch" kachel="bg-orange-100 text-orange-800" />
        <Kennzahl icon={LogIn} titel="Über alte Adresse" wert={alt} unter={ALTE_ADRESSE} kachel="bg-orange-50 text-orange-800" />
      </dl>

      {daten.ereignisse.length >= 5000 ? (
        <p className="mt-5 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">An diesem Tag gab es mehr als 5000 Ereignisse; gezeigt werden die ersten 5000.</p>
      ) : null}
      {haeuser.length ? (
        <>
          <Kasten ansicht="besucher" titel="Zeitstrahl" text="Eine Zeile je Haushalt (gleiche Internetverbindung), neueste zuoberst. Jede Marke öffnet das Ereignis.">
            <Zeitstrahl haeuser={haeuser} info={info} stunde={stunde} tag={daten.tag} />
          </Kasten>
          <Kasten ansicht="besucher" titel="Was die Besucher gemacht haben" text="Je Haushalt, neueste zuoberst. Jede Zeile klappt auf: Uhrzeit, ganze Adresse, Herkunft.">
            <ul className="space-y-4">
              {haeuser.map((h) => (
                <li key={h.schluessel}>
                  {/* Ein Anker je Gerät für Links von Person und Tag; div, weil span:target eine Ereigniszeile markiert. */}
                  {h.mitglieder.map((m) => (
                    <div key={m.besucher} id={`b-${m.besucher}`} className="scroll-mt-24" />
                  ))}
                  <Haushalt haus={h} info={info} hinweis={h.mitglieder.some((m) => mitHinweis.has(m.besucher))} />
                </li>
              ))}
            </ul>
          </Kasten>
        </>
      ) : (
        <p className="mt-5 rounded-[1.25rem] border border-ink/10 bg-white p-5 text-sm text-muted">{stunde === null ? "An diesem Tag gab es keine Besuche." : "In dieser Stunde gab es keine Besuche."}</p>
      )}
    </>
  );
}

/** Wer ein Dokument geladen hat (Klick auf ein Dokument in der Übersicht), neueste zuerst. */
export function DokumentPersonen({ personen, gekuerzt, name }: { personen: Person[]; gekuerzt: boolean; name: string }) {
  return (
    <section className="mt-6 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">Wer hat «{name}» geladen</h2>
      <p className="mt-1 text-sm text-muted">
        Neueste zuerst.{gekuerzt ? ` Nur die ${personen.length} zuletzt aktiven Personen.` : ""}{" "}
        <Link href="/admin/statistik/besucher" className="font-bold text-ink underline decoration-ink/20 underline-offset-4">
          Zu den Besuchern von heute
        </Link>
      </p>
      {personen.length ? (
        <ul className="mt-4 divide-y divide-ink/5">
          {personen.map((p) => (
            <li key={p.besucher}>
              <Link href={`/admin/statistik/besucher/${p.besucher}`} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-ink/[0.03]">
                <GeraetIcon geraet={p.geraet} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    {personTitel(p)} {p.dokumente || p.freischaltungen || p.fehlversuche ? <StufePill stufe={einschaetzung(p)} klein /> : null}
                  </span>
                  <span className="block break-words text-xs text-muted">
                    {[zeitspanne(p.erster, p.letzter), p.asn ? anbieter(p.asn) : "", browser(p.ua), `Lagerpasswort ${passwortText(p)}`, p.einstieg ? `Einstieg ${einstiegText(p.einstiegHost, p.einstiegPfad, p.einstieg)}` : "", herkunftName(p.einstiegHerkunft)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">Noch niemand.</p>
      )}
    </section>
  );
}
