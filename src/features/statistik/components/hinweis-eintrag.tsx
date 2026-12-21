import { IconKachel, StufePill, GeraetIcon, Einordnung, Beleg, JahreStreifen } from "./hinweise";
import { EreignisListe } from "./ereignisse";
import { WochenSaeulen, MeterListe, PasswortTage } from "./hinweis-diagramme";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { hinweisTitel } from "./kopf";
import { passwortText, pbZeit, personTitel, seitenName, zeitspanne } from "../formatierung";
import { einstiegText, ALTE_ADRESSE, browser, herkunftGruppen, herkunftName } from "../herkunft";
import { anbieter, dafuer, einschaetzung, ratenText, wochenText, type Hinweis } from "../hinweise";
import { type WochenBeleg, type BesucherDetail, type Gesehen, type Person, type Woche } from "../typen";
import { kurzDatum, tagPlus, zuerichTag } from "../zeitraum";
import { alsGesehen, wiederOeffnen } from "../actions";

const GESEHEN = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

const unterzeile = (h: Hinweis) =>
  h.art === "person"
    ? [personTitel(h.person), h.person.asn ? anbieter(h.person.asn) : "", zeitspanne(h.person.erster, h.person.letzter)].filter(Boolean).join(" · ")
    : h.art === "woche"
      ? `Woche vom ${kurzDatum(h.woche.montag)} bis ${kurzDatum(tagPlus(h.woche.montag, 6))}`
      : `${h.tag.richtig} richtige Eingaben am selben Tag`;

/** Ein Hinweis als Zeile; aufgeklappt die Detailansicht mit Einordnung, Belegen und Knöpfen. */
export function Eintrag({
  h,
  offen,
  gesehen,
  detail,
  woche,
  jahreAlle,
  alleWochen,
  tage,
  personen,
}: {
  h: Hinweis;
  offen?: boolean;
  gesehen?: Gesehen;
  detail?: BesucherDetail | null;
  woche?: WochenBeleg | null;
  jahreAlle: number[];
  alleWochen: Woche[];
  tage: Parameters<typeof PasswortTage>[0]["tage"];
  personen: Person[];
}) {
  const art = h.art === "person" ? h.gruende[0].art : h.art;
  const tippfehler = h.art === "raten" && h.tag.mitRichtig / Math.max(1, h.tag.geraete) >= 0.5;
  const stufe = h.art === "person" ? (
    <StufePill stufe={einschaetzung(h.person)} klein />
  ) : h.art === "raten" ? (
    <StufePill stufe={tippfehler ? "familie" : "anschauen"} text={tippfehler ? "Wahrscheinlich Tippfehler" : undefined} klein />
  ) : null;
  return (
    <details open={offen} className="group/h overflow-hidden rounded-[1.25rem] border border-ink/10 bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-ink/[0.02] [&::-webkit-details-marker]:hidden">
        <IconKachel art={art} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-ink">{hinweisTitel(h)}</span>
          <span className="block text-xs text-muted">
            {unterzeile(h)}
            {gesehen ? ` · gesehen ${GESEHEN.format(pbZeit(gesehen.updated))}${gesehen.wer ? ` von ${gesehen.wer}` : ""}` : ""}
          </span>
        </span>
        <span className="hidden sm:block">{stufe}</span>
        <ChevronDown className="size-5 shrink-0 text-muted transition group-open/h:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-5 border-t border-ink/5 bg-ink/[0.015] p-4 sm:p-5">
        <div className="sm:hidden">{stufe}</div>
        {h.art === "person" ? <PersonInhalt h={h} detail={detail ?? null} jahreAlle={jahreAlle} /> : h.art === "woche" ? <WochenInhalt h={h} woche={woche ?? null} alleWochen={alleWochen} /> : <RatenInhalt h={h} tage={tage} personen={personen} />}
        <div className="flex flex-wrap items-center gap-2">
          {gesehen ? (
            <form action={wiederOeffnen}>
              <input type="hidden" name="schluessel" value={h.schluessel} />
              <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
                <RotateCcw className="size-4" aria-hidden /> Wieder als neu
              </button>
            </form>
          ) : (
            <form action={alsGesehen}>
              <input type="hidden" name="schluessel" value={h.schluessel} />
              <input type="hidden" name="stand" value={h.stand} />
              <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:bg-ink/90">
                <Check className="size-4" aria-hidden /> Gesehen
              </button>
            </form>
          )}
          {h.art === "person" ? <Knopf href={`/admin/statistik/besucher/${h.person.besucher}`}>Alle Einzelheiten</Knopf> : null}
          <Knopf href={`/admin/statistik/besucher?tag=${h.art === "person" ? zuerichTag(pbZeit(h.person.letzter)) : h.art === "woche" ? h.woche.montag : h.tag.tag}${h.art === "person" ? `#b-${h.person.besucher}` : ""}`}>Am Tag ansehen</Knopf>
        </div>
      </div>
    </details>
  );
}

function PersonInhalt({ h, detail, jahreAlle }: { h: Extract<Hinweis, { art: "person" }>; detail: BesucherDetail | null; jahreAlle: number[] }) {
  const p = h.person;
  const g = h.gruende;
  return (
    <>
      <Einordnung gruende={g} dafuer={dafuer(p)} ersterIstTitel />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Beleg titel="Wer">
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
              <GeraetIcon geraet={p.geraet} klein /> <strong>{personTitel(p)}</strong>
              <span className="text-muted">{[p.asn ? anbieter(p.asn) : "", browser(p.ua), p.ip].filter(Boolean).join(" · ")}</span>
            </p>
            {p.einstieg ? (
              <p className="mt-1.5 text-xs text-muted">
                Einstieg <span className="break-all font-mono text-ink">{einstiegText(p.einstiegHost, p.einstiegPfad, p.einstieg)}</span>
                {p.einstiegHerkunft && <span className="ml-1.5 break-all">{herkunftName(p.einstiegHerkunft)}</span>}
                {p.einstiegHost === ALTE_ADRESSE ? <span className="ml-1.5 rounded-md bg-orange-50 px-1.5 py-0.5 font-bold text-orange-800 ring-1 ring-orange-200">alte Adresse</span> : null}
              </p>
            ) : null}
            <p className="mt-1.5 text-xs text-muted">Lagerpasswort {passwortText(p)}</p>
          </Beleg>
          {g.some((x) => x.art === "jahre") && jahreAlle.length ? (
            <Beleg titel="Aus welchen Lagern geschützte Dokumente geöffnet wurden">
              <JahreStreifen alle={jahreAlle} geoeffnet={p.jahre.split(",").map(Number)} />
            </Beleg>
          ) : null}
        </div>
        {detail ? (
          <Beleg titel="Letzte Schritte">
            <EreignisListe ereignisse={detail.ereignisse} mitTagen max={8} />
          </Beleg>
        ) : null}
      </div>
    </>
  );
}

function WochenInhalt({ h, woche, alleWochen }: { h: Extract<Hinweis, { art: "woche" }>; woche: WochenBeleg | null; alleWochen: Woche[] }) {
  const text = wochenText(h.woche, h.ueblich);
  const herkunft = herkunftGruppen(woche?.herkunft ?? []);
  const summe = woche?.summen.besucher ?? 0;
  const anteil = summe ? Math.round(((herkunft.find((x) => x.name === "E-Mail")?.anzahl ?? 0) / summe) * 100) : 0;
  const top = woche?.seiten[0];
  return (
    <>
      <Einordnung
        gruende={[{ art: "woche", titel: text.titel, text: text.text }]}
        dafuer={[
          anteil >= 40 ? `${anteil} % der Besucher kamen über E-Mail` : "",
          top && /^\/lager\/\d{4}$/.test(top.name) ? `Am meisten angeschaut: «${seitenName(top.name)}»` : "",
        ].filter(Boolean)}
        dafuerTitel="Was für einen gewöhnlichen Anlass spricht"
        ersterIstTitel
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Beleg titel="Seitenaufrufe pro Woche">
          <WochenSaeulen wochen={alleWochen} markiert={h.woche.montag} ueblich={h.ueblich} />
        </Beleg>
        <div className="space-y-5">
          {herkunft.length ? (
            <Beleg titel="Woher die Besucher kamen">
              <MeterListe zeilen={herkunft} />
            </Beleg>
          ) : null}
          {woche?.seiten.length ? (
            <Beleg titel="Meist aufgerufen">
              <MeterListe zeilen={woche.seiten.slice(0, 5).map((s) => ({ name: seitenName(s.name), anzahl: s.anzahl }))} />
            </Beleg>
          ) : null}
        </div>
      </div>
    </>
  );
}

function RatenInhalt({ h, tage, personen }: { h: Extract<Hinweis, { art: "raten" }>; tage: Parameters<typeof PasswortTage>[0]["tage"]; personen: Person[] }) {
  const t = h.tag;
  const text = ratenText(t);
  // Wer an diesem Tag falsch eingab (aus der Datenbank, je Tag).
  const falschVon = new Set(t.falschVon.split(","));
  const beteiligte = personen.filter((p) => falschVon.has(p.besucher));
  return (
    <>
      <Einordnung
        gruende={[{ art: "raten", titel: text.titel, text: text.text }]}
        dafuer={[
          t.mitRichtig ? `${t.mitRichtig} der ${t.geraete} Geräte haben das Passwort auch richtig eingegeben, also eher vertippt` : "",
          t.richtig ? `${t.richtig} richtige Eingaben am selben Tag, wie nach einer Mail an die Familien` : "",
        ].filter(Boolean)}
        dafuerTitel="Was für Tippfehler spricht"
        ersterIstTitel
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Beleg titel="Lagerpasswort, letzte 30 Tage">
          <PasswortTage tage={tage} markiert={t.tag} />
        </Beleg>
        {beteiligte.length ? (
          <Beleg titel="Geräte mit falschen Eingaben">
            <ul className="space-y-1.5">
              {beteiligte.slice(0, 8).map((p) => (
                <li key={p.besucher}>
                  <Link href={`/admin/statistik/besucher/${p.besucher}`} className="inline-flex items-center gap-2 text-sm hover:underline">
                    <GeraetIcon geraet={p.geraet} klein />
                    <strong className="text-ink">{personTitel(p)}</strong>
                    <span className="text-muted">Lagerpasswort {passwortText(p)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Beleg>
        ) : null}
      </div>
    </>
  );
}

function Knopf({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-10 items-center gap-1 rounded-xl px-4 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
      {children} <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}
