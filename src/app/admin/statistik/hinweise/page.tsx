import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Check, ChevronRight, Clock, Compass, KeyRound, Link2, Lock, RotateCcw, Users, Wifi, X } from "lucide-react";
import { ladeHinweise, StatistikKopf } from "@/components/admin/statistik-kopf";
import {
  Beleg,
  BesuchVerlauf,
  Einordnung,
  GeraetIcon,
  IconKachel,
  JahreStreifen,
  JahreVerteilung,
  Kennzahl,
  MeterListe,
  PasswortTage,
  SegmentBalken,
  StufePill,
  WochenSaeulen,
} from "@/components/admin/statistik-hinweise";
import { pbRequest } from "@/lib/pb";
import {
  anbieter,
  browser,
  dafuer,
  einschaetzung,
  gruende,
  jahreText,
  jePerson,
  kurzDatum,
  passwortText,
  pbZeit,
  ratenText,
  personTitel,
  saisonJahr,
  saisonName,
  seitenName,
  STUFE_TEXT,
  tagPlus,
  wochenReihe,
  wochenText,
  zeitspanne,
  zuerichTag,
  type Auswertung,
  type BesucherDetail,
  type Hinweis,
  type Person,
  type Stufe,
  type Woche,
} from "@/lib/statistik";
import { alsGesehen, wiederOeffnen } from "./aktionen";

export const metadata = { title: "Hinweise" };

const GESEHEN = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

/**
 * Unterseite der Statistik: was vom Üblichen abweicht, so dargestellt, dass man es ohne Vorwissen versteht.
 * Oben Kennzahlen und zwei Übersichten, dann je Hinweis eine Karte mit Einschätzung, Belegen (Grafiken) und
 * Einordnung, darunter alle Personen mit Lagerpasswort (?dokument=: wer dieses Dokument geladen hat).
 */
export default async function HinweisePage({ searchParams }: { searchParams: Promise<{ dokument?: string }> }) {
  const { dokument: param } = await searchParams;
  const dokument = /^[a-z0-9]{15}$/.test(param ?? "") ? param! : "";
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (!pb.authStore.isValid) return null;
  const heute = zuerichTag();
  const [daten, lager] = await Promise.all([
    ladeHinweise(pb, dokument),
    pb.collection("lager").getFullList<{ jahr: number }>({ fields: "jahr", sort: "jahr" }).catch(() => [] as { jahr: number }[]),
  ]);
  const offen = daten?.offen ?? [];
  const [details, wochen, dokumentName] = await Promise.all([
    Promise.all(offen.map((h) => (h.art === "person" ? pb.send<BesucherDetail>(`/api/statistik/besucher/${h.person.besucher}`, {}).catch(() => null) : null))),
    Promise.all(offen.map((h) => (h.art === "woche" ? pb.send<Auswertung>("/api/statistik", { query: { von: h.woche.montag, bis: tagPlus(h.woche.montag, 6) } }).catch(() => null) : null))),
    dokument ? dokumentNamen(pb, dokument) : "",
  ]);
  // Nur Jahre mit einem Lager in der Datenbank, keine Lücken auffüllen.
  const jahreAlle = [...new Set(lager.map((l) => l.jahr))];

  if (!daten)
    return (
      <div>
        <StatistikKopf aktiv="hinweise" offen={0} />
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      </div>
    );

  // Diese Saison: Kennzahlen und Übersichten (Personen sind je Saison eindeutig).
  const saison = saisonJahr(heute);
  const inSaison = daten.personen.filter((p) => p.letzter >= `${saison}-10-01`);
  const tage = Array.from({ length: 30 }, (_, i) => {
    const tag = tagPlus(heute, i - 29);
    return daten.passwortTage.find((t) => t.tag === tag) ?? { tag, richtig: 0, falsch: 0 };
  });
  const alleWochen = wochenReihe(daten.wochen, heute);

  return (
    <div>
      <StatistikKopf aktiv="hinweise" offen={offen.length} />
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
        Hier erscheint, was vom Üblichen abweicht, mit allem zur Einordnung. Meist steckt eine Lagerfamilie dahinter. «Gesehen» blendet einen Hinweis aus, bis bei der Person ein Grund dazukommt oder grösser wird.
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl icon={Bell} titel="Neue Hinweise" wert={offen.length} unter={offen.length ? "unten zum Ansehen" : "alles angeschaut"} kachel={offen.length ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"} />
        <Kennzahl icon={Users} titel="Personen mit Lagerpasswort" wert={inSaison.length} unter={`Saison ${saisonName(saison)}`} kachel="bg-sky-100 text-sky-800" />
        <Kennzahl icon={Lock} titel="Geschützte Downloads" wert={inSaison.reduce((s, p) => s + p.downloads, 0)} unter={`Saison ${saisonName(saison)}`} kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={KeyRound} titel="Falsche Lagerpasswörter" wert={tage.reduce((s, t) => s + t.falsch, 0)} unter="letzte 30 Tage" kachel="bg-orange-100 text-orange-800" />
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Kasten titel="Wie viele Lagerjahre öffnen die Personen?" text="Je Person die Zahl der Lager, aus denen sie geschützte Dokumente geöffnet hat. Familien bleiben meist beim aktuellen Lager.">
          <JahreVerteilung anzahlen={inSaison.filter((p) => p.jahre).map((p) => new Set(p.jahre.split(",")).size)} />
        </Kasten>
        <Kasten titel="Lagerpasswort, letzte 30 Tage" text="Eingaben pro Tag. Viele falsche auf einmal würden heissen, dass jemand rät.">
          <PasswortTage tage={tage} />
        </Kasten>
      </div>

      <section aria-labelledby="hinweise-titel" className="mt-8">
        <h2 id="hinweise-titel" className="font-display text-2xl text-ink">
          Neue Hinweise {offen.length ? <span className="ml-1 rounded-full bg-ink px-2.5 py-0.5 align-middle font-sans text-sm font-bold text-white">{offen.length}</span> : null}
        </h2>
        {offen.length ? (
          <ul className="mt-4 space-y-5">
            {offen.map((h, i) => (
              <li key={h.schluessel}>
                {h.art === "person" ? (
                  <PersonKarte h={h} detail={details[i]} jahreAlle={jahreAlle} />
                ) : h.art === "woche" ? (
                  <WochenKarte h={h} woche={wochen[i]} alleWochen={alleWochen} />
                ) : (
                  <RatenKarte h={h} tage={tage} personen={daten.personen} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-3 rounded-[1.25rem] border border-emerald-200 bg-emerald-50/60 p-5 text-sm font-semibold text-emerald-900">
            <Check className="size-5" aria-hidden /> Keine neuen Hinweise. Alles Ungewöhnliche ist angeschaut.
          </p>
        )}
        {daten.gesehen.length ? (
          <details className="mt-4 rounded-[1.25rem] border border-ink/10 bg-white px-5 py-3 text-sm">
            <summary className="cursor-pointer py-1 font-bold text-ink">Bereits gesehen ({daten.gesehen.length})</summary>
            <ul className="mt-2 divide-y divide-ink/5">
              {daten.gesehen.map((h) => (
                <li key={h.schluessel} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <IconKachel art={h.art === "person" ? (gruende(h.person)[0]?.art ?? "jahre") : h.art} />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-ink">{titel(h)}</span>
                    <span className="block text-xs text-muted">
                      {h.art === "person" ? personTitel(h.person) : h.art === "woche" ? `${h.woche.seitenaufrufe} Seitenaufrufe` : `${h.tag.geraete} Geräte`} · gesehen {GESEHEN.format(pbZeit(h.gesehen.updated))}
                      {h.gesehen.wer ? ` von ${h.gesehen.wer}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {h.art === "person" ? <Knopf href={`/admin/statistik/besucher/${h.person.besucher}`}>Einzelheiten</Knopf> : null}
                    <form action={wiederOeffnen}>
                      <input type="hidden" name="schluessel" value={h.schluessel} />
                      <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
                        <RotateCcw className="size-3.5" aria-hidden /> Wieder als neu
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <Personen personen={daten.dokument ?? daten.personen} dokument={dokumentName} jahreAlle={jahreAlle} gekuerzt={!daten.dokument && daten.gekuerzt} />
    </div>
  );
}

async function dokumentNamen(pb: ReturnType<typeof pbRequest>, id: string) {
  for (const sammlung of ["dokumente", "dokumente_intern"]) {
    const d = await pb.collection(sammlung).getOne<{ name: string }>(id, { fields: "name" }).catch(() => null);
    if (d) return d.name;
  }
  return "Gelöschtes Dokument";
}

const titel = (h: Hinweis) => (h.art === "person" ? (gruende(h.person)[0]?.titel ?? h.gruende[0]) : h.art === "woche" ? wochenText(h.woche, h.ueblich).titel : ratenText(h.tag).titel);

/** Wer: Gerät und Ort, Anbieter, Browser, Zeit, je mit Symbol. */
function Wer({ p }: { p: Person }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
        <GeraetIcon geraet={p.geraet} klein /> {personTitel(p)}
      </span>
      {p.asn ? (
        <span className="inline-flex items-center gap-1.5">
          <Wifi className="size-4" aria-hidden /> {anbieter(p.asn)}
        </span>
      ) : null}
      {browser(p.ua) ? (
        <span className="inline-flex items-center gap-1.5">
          <Compass className="size-4" aria-hidden /> {browser(p.ua)}
        </span>
      ) : null}
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-4" aria-hidden /> {zeitspanne(p.erster, p.letzter)}
      </span>
    </p>
  );
}

function PersonKarte({ h, detail, jahreAlle }: { h: Extract<Hinweis, { art: "person" }>; detail: BesucherDetail | null; jahreAlle: number[] }) {
  const p = h.person;
  const g = gruende(p);
  const verwandt = jePerson([
    ...(detail?.zeitnah ?? []).map((z) => ({ id: z.besucher, wer: personTitel(z), was: `hat innert einer Stunde ${z.dokumente === 1 ? "dasselbe Dokument" : `${z.dokumente} derselben Dokumente`} geladen` })),
    ...(detail?.gleicheIp ?? []).map((z) => ({ id: z.besucher, wer: `${personTitel({ ...p, geraet: z.geraet, system: z.system })}`, was: "nutzt dieselbe IP-Adresse (anderes Gerät oder anderer Browser)" })),
  ]);
  return (
    <Karte
      art={g[0]?.art ?? "jahre"}
      stufe={<StufePill stufe={einschaetzung(p)} />}
      titel={g[0]?.titel ?? h.gruende[0]}
      wer={<Wer p={p} />}
      belege={
        <>
          {p.jahre && jahreAlle.length ? (
            <Beleg titel="Aus welchen Lagern geschützte Dokumente geöffnet wurden">
              <JahreStreifen alle={jahreAlle} geoeffnet={p.jahre.split(",").map(Number)} />
            </Beleg>
          ) : null}
          {detail ? (
            <Beleg titel="Ablauf des Besuchs">
              <BesuchVerlauf ereignisse={detail.ereignisse} />
            </Beleg>
          ) : null}
          {verwandt.length ? (
            <Beleg titel="Passende andere Besuche">
              <ul className="space-y-1.5">
                {verwandt.map((v) => (
                  <li key={v.id}>
                    <Link href={`/admin/statistik/besucher/${v.id}`} className="inline-flex items-start gap-2 text-sm hover:underline">
                      <Link2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                      <span>
                        <strong className="text-ink">{v.wer}</strong> <span className="text-muted">{v.was}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Beleg>
          ) : null}
        </>
      }
      einordnung={<Einordnung gruende={g} dafuer={dafuer(p)} ersterIstTitel />}
      schluessel={h.schluessel}
      stand={h.stand}
      mehr={`/admin/statistik/besucher/${p.besucher}`}
    />
  );
}

function WochenKarte({ h, woche, alleWochen }: { h: Extract<Hinweis, { art: "woche" }>; woche: Auswertung | null; alleWochen: Woche[] }) {
  const text = wochenText(h.woche, h.ueblich);
  const herkunft = woche?.herkunft ?? [];
  const summe = herkunft.reduce((s, x) => s + x.anzahl, 0);
  const mail = herkunft.find((x) => x.name === "E-Mail")?.anzahl ?? 0;
  const anteil = summe ? Math.round((mail / summe) * 100) : 0;
  const top = woche?.seiten[0];
  const dafuerListe = [
    anteil >= 40 ? `${anteil} % kamen über einen Link in einer E-Mail, wie nach einer Mail an die Familien` : "",
    top && /^\/lager\/\d{4}$/.test(top.name) ? `Am meisten angeschaut: «${seitenName(top.name)}»` : "",
    h.woche.besucher ? `${h.woche.besucher} verschiedene Besucher, im Schnitt ${(h.woche.seitenaufrufe / h.woche.besucher).toFixed(1)} Seiten pro Person` : "",
  ].filter(Boolean);
  return (
    <Karte
      art="woche"
      stufe={<StufePill stufe={anteil >= 40 ? "familie" : "offen"} text={anteil >= 40 ? "Passt zu einer Mail an die Familien" : "Nicht eindeutig"} />}
      titel={text.titel}
      wer={<p className="mt-2 text-sm text-muted">Woche vom {kurzDatum(h.woche.montag)} bis {kurzDatum(tagPlus(h.woche.montag, 6))}</p>}
      belege={
        <>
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
        </>
      }
      einordnung={<Einordnung gruende={[{ art: "woche", titel: text.titel, text: text.text }]} dafuer={dafuerListe} dafuerTitel="Was für einen gewöhnlichen Anlass spricht" ersterIstTitel />}
      schluessel={h.schluessel}
      stand={h.stand}
    />
  );
}

/** Viele falsche Lagerpasswörter an einem Tag, von mehreren Geräten: Tippfehler (die Geräte kannten es auch) oder Raten. */
function RatenKarte({ h, tage, personen }: { h: Extract<Hinweis, { art: "raten" }>; tage: Parameters<typeof PasswortTage>[0]["tage"]; personen: Person[] }) {
  const t = h.tag;
  const text = ratenText(t);
  const tippfehler = t.geraete > 0 && t.mitRichtig / t.geraete >= 0.5;
  // Wer an diesem Tag falsch eingab (aus der Datenbank, je Tag).
  const falschVon = new Set(t.falschVon.split(","));
  const beteiligte = personen.filter((p) => falschVon.has(p.besucher));
  return (
    <Karte
      art="raten"
      stufe={<StufePill stufe={tippfehler ? "familie" : "anschauen"} text={tippfehler ? "Wahrscheinlich Tippfehler" : undefined} />}
      titel={text.titel}
      wer={<p className="mt-2 text-sm text-muted">{t.richtig} richtige Eingaben am selben Tag</p>}
      belege={
        <>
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
        </>
      }
      einordnung={
        <Einordnung
          gruende={[{ art: "raten", titel: text.titel, text: text.text }]}
          dafuer={[
            t.mitRichtig ? `${t.mitRichtig} der ${t.geraete} Geräte haben das Passwort auch richtig eingegeben, also eher vertippt` : "",
            t.richtig ? `${t.richtig} richtige Eingaben am selben Tag, wie nach einer Mail an die Familien` : "",
          ].filter(Boolean)}
          dafuerTitel="Was für Tippfehler spricht"
          ersterIstTitel
        />
      }
      schluessel={h.schluessel}
      stand={h.stand}
    />
  );
}

function Karte(props: {
  art: Parameters<typeof IconKachel>[0]["art"];
  stufe: React.ReactNode;
  titel: string;
  wer: React.ReactNode;
  belege: React.ReactNode;
  einordnung: React.ReactNode;
  schluessel: string;
  stand: string;
  mehr?: string;
}) {
  return (
    <article className="overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
      <div className="flex gap-4 p-5 sm:p-6">
        <IconKachel art={props.art} gross />
        <div className="min-w-0 flex-1">
          {props.stufe}
          <h3 className="mt-2 font-display text-xl leading-snug text-ink">{props.titel}</h3>
          {props.wer}
        </div>
      </div>
      <div className="space-y-6 border-t border-ink/5 bg-ink/[0.015] p-5 sm:p-6">
        {props.einordnung}
        <div className="grid gap-6 lg:grid-cols-2">{props.belege}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-ink/5 px-5 py-4 sm:px-6">
        <form action={alsGesehen}>
          <input type="hidden" name="schluessel" value={props.schluessel} />
          <input type="hidden" name="stand" value={props.stand} />
          <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:bg-ink/90">
            <Check className="size-4" aria-hidden /> Gesehen
          </button>
        </form>
        {props.mehr ? <Knopf href={props.mehr}>Alle Einzelheiten</Knopf> : null}
      </div>
    </article>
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

const STUFEN: { stufe: Stufe; farbe: string }[] = [
  { stufe: "familie", farbe: "#0aac23" },
  { stufe: "offen", farbe: "rgb(15 23 42 / 0.25)" },
  { stufe: "anschauen", farbe: "#fbb315" },
];

/** Alle Personen mit Lagerpasswort (mit «dokument»: wer es geladen hat), mit Einschätzung, neueste zuerst. */
function Personen({ personen, dokument, jahreAlle, gekuerzt }: { personen: Person[]; dokument: string; jahreAlle: number[]; gekuerzt: boolean }) {
  const sichtbar = 15;
  const stufen = personen.map((p) => einschaetzung(p));
  const zaehlung = STUFEN.map((s) => ({ ...s, anzahl: stufen.filter((x) => x === s.stufe).length }));
  const zeile = (p: Person, i: number) => (
    <li key={p.besucher}>
      <Link href={`/admin/statistik/besucher/${p.besucher}`} className="-mx-3 grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-ink/[0.03] md:grid-cols-[auto_1fr_10rem_auto]">
        <GeraetIcon geraet={p.geraet} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
            {personTitel(p)} <StufePill stufe={stufen[i]} klein />
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
            {p.asn ? <span>{anbieter(p.asn)}</span> : null}
            {browser(p.ua) ? <span>{browser(p.ua)}</span> : null}
            {p.ip ? <span className="font-mono">{p.ip}</span> : null}
            <span>{zeitspanne(p.erster, p.letzter)}</span>
          </p>
          <p className="mt-1 text-sm text-ink">
            {p.dokumente ? (
              <>
                <strong>{p.dokumente}</strong> {p.dokumente === 1 ? "geschütztes Dokument" : "geschützte Dokumente"} aus {jahreText(p.jahre) || "gelöschten Lagern"}
                {" · "}
              </>
            ) : null}
            Lagerpasswort {passwortText(p)}
          </p>
        </div>
        <div className="hidden md:block">{p.jahre && jahreAlle.length ? <JahreStreifen alle={jahreAlle} geoeffnet={p.jahre.split(",").map(Number)} klein /> : null}</div>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
  return (
    <section id="personen" className="mt-8 scroll-mt-6 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{dokument ? `Wer hat «${dokument}» geladen` : "Personen mit Lagerpasswort"}</h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {dokument ? "Neueste zuerst." : "Alle, die das Lagerpasswort eingegeben oder geschützte Dokumente geladen haben, neueste zuerst. Der Streifen rechts zeigt die geöffneten Lagerjahre."}
        {gekuerzt ? ` Es sind nur die ${personen.length} zuletzt aktiven Personen berücksichtigt, auch bei den Hinweisen.` : ""}
        {dokument ? (
          <Link href="/admin/statistik/hinweise#personen" className="inline-flex items-center gap-1 font-bold text-ink underline decoration-ink/20 underline-offset-4">
            <X className="size-3.5" aria-hidden /> Alle Personen
          </Link>
        ) : null}
      </p>
      {personen.length ? (
        <>
          <div className="mt-4">
            <div className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={zaehlung.map((z) => `${STUFE_TEXT[z.stufe]}: ${z.anzahl}`).join(", ")}>
              {zaehlung.map((z) => (z.anzahl ? <div key={z.stufe} style={{ width: `${(z.anzahl / personen.length) * 100}%`, background: z.farbe }} /> : null))}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {zaehlung.map((z) => (
                <li key={z.stufe} className="inline-flex items-center gap-2 text-sm">
                  <StufePill stufe={z.stufe} klein /> <strong className="tabular-nums text-ink">{z.anzahl}</strong>
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 divide-y divide-ink/5">{personen.slice(0, sichtbar).map(zeile)}</ul>
          {personen.length > sichtbar ? (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer py-1 font-bold text-ink">Weitere {personen.length - sichtbar} Personen</summary>
              <ul className="mt-1 divide-y divide-ink/5">{personen.slice(sichtbar).map((p, i) => zeile(p, i + sichtbar))}</ul>
            </details>
          ) : null}
        </>
      ) : (
        <p className="mt-4 text-sm text-muted">Noch niemand.</p>
      )}
    </section>
  );
}
