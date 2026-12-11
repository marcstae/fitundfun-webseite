import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Check, ChevronDown, ChevronRight, KeyRound, LogIn, RotateCcw, Users } from "lucide-react";
import { ladeHinweise, StatistikKopf } from "@/components/admin/statistik-kopf";
import {
  Beleg,
  DreissigTage,
  Einordnung,
  EreignisListe,
  GeraetIcon,
  IconKachel,
  JahreStreifen,
  Kennzahl,
  MeterListe,
  PasswortTage,
  SegmentBalken,
  StufePill,
  WochenSaeulen,
  type ART,
} from "@/components/admin/statistik-hinweise";
import { pbRequest } from "@/lib/pb";
import {
  einstiegText,
  ALTE_ADRESSE,
  anbieter,
  browser,
  dafuer,
  einschaetzung,
  gruende,
  kurzDatum,
  passwortText,
  pbZeit,
  personTitel,
  ratenText,
  seitenName,
  tagPlus,
  wochenReihe,
  wochenText,
  zeitspanne,
  zuerichTag,
  type KurzAuswertung,
  type BesucherDetail,
  type Gesehen,
  type Hinweis,
  type Person,
  type Woche,
} from "@/lib/statistik";
import { alsGesehen, wiederOeffnen } from "./aktionen";

export const metadata = { title: "Hinweise" };

const GESEHEN = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

/**
 * Reiter «Hinweise»: was auf der ganzen Website wichtig war. Oben Kennzahlen der letzten 30 Tage, Besucher je Tag mit
 * den Tagen der Hinweise und das Lagerpasswort je Tag; darunter jeder Hinweis als Zeile, die zur Detailansicht
 * aufklappt (Einschätzung, Einordnung, Belege, «Gesehen»).
 */
export default async function HinweisePage() {
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (!pb.authStore.isValid) return null;
  const heute = zuerichTag();
  const [daten, lager] = await Promise.all([
    ladeHinweise(pb),
    pb.collection("lager").getFullList<{ jahr: number }>({ fields: "jahr", sort: "jahr" }).catch(() => [] as { jahr: number }[]),
  ]);
  if (!daten)
    return (
      <div>
        <StatistikKopf aktiv="hinweise" offen={0} />
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      </div>
    );

  const offen = daten.offen;
  // Belege: Verlauf der offenen Personen, Seiten und Herkunft der Wochen.
  const mitVerlauf = offen.filter((h) => h.art === "person").slice(0, 5);
  const [details, wochen] = await Promise.all([
    // Verlauf nur für die ersten 5 Personen (je eine Abfrage); die übrigen über «Alle Einzelheiten».
    Promise.all(offen.map((h) => (h.art === "person" && mitVerlauf.includes(h) ? pb.send<BesucherDetail>(`/api/statistik/besucher/${h.person.besucher}`, {}).catch(() => null) : null))),
    Promise.all(offen.map((h) => (h.art === "woche" ? pb.send<KurzAuswertung>("/api/statistik", { query: { von: h.woche.montag, bis: tagPlus(h.woche.montag, 6), teil: "kurz" } }).catch(() => null) : null))),
  ]);
  // Nur Jahre mit einem Lager in der Datenbank, keine Lücken auffüllen.
  const jahreAlle = [...new Set(lager.map((l) => l.jahr))];
  const tage30 = Array.from({ length: 30 }, (_, i) => {
    const tag = tagPlus(heute, i - 29);
    return daten.tage30.find((t) => t.tag === tag) ?? { tag, besucher: 0, alt: 0 };
  });
  const passwort30 = Array.from({ length: 30 }, (_, i) => {
    const tag = tagPlus(heute, i - 29);
    return daten.passwortTage.find((t) => t.tag === tag) ?? { tag, richtig: 0, falsch: 0, geraete: 0, mitRichtig: 0, falschVon: "" };
  });
  const besuche = tage30.reduce((s, t) => s + t.besucher, 0);
  const alt = tage30.reduce((s, t) => s + t.alt, 0);
  const marker = new Map<string, (keyof typeof ART)[]>();
  for (const h of [...offen, ...daten.gesehen]) {
    const tag = h.art === "person" ? zuerichTag(pbZeit(h.person.letzter)) : h.art === "woche" ? h.woche.montag : h.tag.tag;
    const art = h.art === "person" ? (gruende(h.person)[0]?.art ?? "jahre") : h.art;
    marker.set(tag, [...(marker.get(tag) ?? []), art]);
  }
  const alleWochen = wochenReihe(daten.wochen, heute);

  return (
    <div>
      <StatistikKopf aktiv="hinweise" offen={offen.length} />
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
        Was auf der Website vom Üblichen abweicht, mit allem zur Einordnung. Meist steckt eine Lagerfamilie oder eine Mail an die Familien dahinter. «Gesehen» blendet einen Hinweis aus, bis sich daran etwas ändert.
        {daten.gekuerzt ? ` Es sind nur die ${daten.personen.length} zuletzt aktiven Personen mit Lagerpasswort berücksichtigt.` : ""}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl icon={Bell} titel="Neue Hinweise" wert={offen.length} unter={offen.length ? "unten zum Ansehen" : "alles angeschaut"} kachel={offen.length ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"} />
        <Kennzahl icon={Users} titel="Besuche" wert={besuche} unter="letzte 30 Tage, je Person und Tag" kachel="bg-sky-100 text-sky-800" />
        <Kennzahl
          icon={LogIn}
          titel="Über die alte Adresse"
          wert={!besuche ? "–" : alt && alt / besuche < 0.005 ? "< 1 %" : `${Math.round((alt / besuche) * 100)} %`}
          unter={`${alt} ${alt === 1 ? "Besuch" : "Besuche"} über ${ALTE_ADRESSE}`}
          kachel="bg-orange-100 text-orange-800"
        />
        <Kennzahl icon={KeyRound} titel="Falsche Lagerpasswörter" wert={passwort30.reduce((s, t) => s + t.falsch, 0)} unter="letzte 30 Tage" kachel="bg-orange-100 text-orange-800" />
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Kasten titel="Die letzten 30 Tage" text="Besucher je Tag, darunter die Tage mit einem Hinweis. Klick auf einen Tag zeigt, wer was gemacht hat.">
          <DreissigTage tage={tage30} marker={marker} />
        </Kasten>
        <Kasten titel="Lagerpasswort, letzte 30 Tage" text="Eingaben pro Tag. Viele falsche auf einmal würden heissen, dass jemand rät.">
          <PasswortTage tage={passwort30} />
        </Kasten>
      </div>

      <section aria-labelledby="hinweise-titel" className="mt-8">
        <h2 id="hinweise-titel" className="flex items-center gap-2 font-display text-2xl text-ink">
          Hinweise {offen.length ? <span className="rounded-full bg-ink px-2.5 py-0.5 font-sans text-sm font-bold text-white">{offen.length} neu</span> : null}
        </h2>
        {offen.length ? (
          <ul className="mt-4 space-y-3">
            {offen.map((h, i) => (
              <li key={h.schluessel}>
                <Eintrag h={h} offen={i === 0} detail={details[i]} woche={wochen[i]} jahreAlle={jahreAlle} alleWochen={alleWochen} tage={passwort30} personen={daten.personen} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-3 rounded-[1.25rem] border border-emerald-200 bg-emerald-50/60 p-5 text-sm font-semibold text-emerald-900">
            <Check className="size-5" aria-hidden /> Keine neuen Hinweise. Alles Ungewöhnliche ist angeschaut.
          </p>
        )}
        {daten.gesehen.length ? (
          <>
            <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-muted">Bereits gesehen ({daten.gesehen.length})</h3>
            <ul className="mt-2 space-y-2">
              {daten.gesehen.map((h) => (
                <li key={h.schluessel}>
                  <Eintrag h={h} gesehen={h.gesehen} jahreAlle={jahreAlle} alleWochen={alleWochen} tage={passwort30} personen={daten.personen} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}

const titel = (h: Hinweis) => (h.art === "person" ? (gruende(h.person)[0]?.titel ?? h.gruende[0]) : h.art === "woche" ? wochenText(h.woche, h.ueblich).titel : ratenText(h.tag).titel);
const unterzeile = (h: Hinweis) =>
  h.art === "person"
    ? [personTitel(h.person), h.person.asn ? anbieter(h.person.asn) : "", zeitspanne(h.person.erster, h.person.letzter)].filter(Boolean).join(" · ")
    : h.art === "woche"
      ? `Woche vom ${kurzDatum(h.woche.montag)} bis ${kurzDatum(tagPlus(h.woche.montag, 6))}`
      : `${h.tag.richtig} richtige Eingaben am selben Tag`;

/** Ein Hinweis als Zeile; aufgeklappt die Detailansicht mit Einordnung, Belegen und Knöpfen. */
function Eintrag({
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
  woche?: KurzAuswertung | null;
  jahreAlle: number[];
  alleWochen: Woche[];
  tage: Parameters<typeof PasswortTage>[0]["tage"];
  personen: Person[];
}) {
  const art = h.art === "person" ? (gruende(h.person)[0]?.art ?? "jahre") : h.art;
  const stufe = h.art === "person" ? <StufePill stufe={einschaetzung(h.person)} klein /> : h.art === "raten" ? <StufePill stufe={h.tag.mitRichtig / Math.max(1, h.tag.geraete) >= 0.5 ? "familie" : "anschauen"} text={h.tag.mitRichtig / Math.max(1, h.tag.geraete) >= 0.5 ? "Wahrscheinlich Tippfehler" : undefined} klein /> : null;
  return (
    <details open={offen} className="group/h overflow-hidden rounded-[1.25rem] border border-ink/10 bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-ink/[0.02] [&::-webkit-details-marker]:hidden">
        <IconKachel art={art} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-ink">{titel(h)}</span>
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
  const g = gruende(p);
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

function WochenInhalt({ h, woche, alleWochen }: { h: Extract<Hinweis, { art: "woche" }>; woche: KurzAuswertung | null; alleWochen: Woche[] }) {
  const text = wochenText(h.woche, h.ueblich);
  const herkunft = woche?.herkunft ?? [];
  const summe = herkunft.reduce((s, x) => s + x.anzahl, 0);
  const anteil = summe ? Math.round(((herkunft.find((x) => x.name === "E-Mail")?.anzahl ?? 0) / summe) * 100) : 0;
  const top = woche?.seiten[0];
  return (
    <>
      <Einordnung
        gruende={[{ art: "woche", titel: text.titel, text: text.text }]}
        dafuer={[
          anteil >= 40 ? `${anteil} % kamen über einen Link in einer E-Mail, wie nach einer Mail an die Familien` : "",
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
              <SegmentBalken teile={herkunft} />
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

function Kasten({ titel, text, children }: { titel: string; text: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}
