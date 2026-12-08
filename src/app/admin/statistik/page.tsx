import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowDown, ArrowUp, CircleAlert, Lock, Mail, MousePointerClick } from "lucide-react";
import { AufbewahrungWahl, Favicon, Heatmap, SaisonVergleich, Verlauf, type Ereignis } from "@/components/admin/statistik";
import { getEinstellungen } from "@/lib/data";
import { pbRequest } from "@/lib/pb";
import type { DokumentRecord, LagerRecord } from "@/lib/pb-types";
import {
  aeltesteSaison,
  anteile,
  DIREKT,
  heatmap,
  herkunftIcon,
  kurzDatum,
  regionName,
  saisonJahr,
  saisonKurven,
  saisonName,
  saisons,
  seitenName,
  vergleichsZeitraum,
  veraenderung,
  verlauf,
  ZEITRAEUME,
  zeitraum,
  zeitraumText,
  zuerichTag,
  type Auswertung,
  type Balken,
  type Zeitraum,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Statistik" };

const LAND = new Intl.DisplayNames(["de-CH"], { type: "region" });
const MIT_JAHR = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const mitJahr = (tag: string) => MIT_JAHR.format(new Date(`${tag}T00:00:00Z`));
const ZULETZT = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
/** PocketBase-Zeitstempel («2026-11-20 10:00:00.000Z») als Schweizer Tag; leer bleibt leer. */
const pbTag = (zeit: string | undefined) => (zeit ? zuerichTag(new Date(zeit.replace(" ", "T"))) : "");

type Dokument = Pick<DokumentRecord, "id" | "name" | "lager" | "created" | "updated" | "sort"> & { collectionName: string };

export default async function AdminStatistikPage({
  searchParams,
}: {
  searchParams: Promise<{ zeitraum?: string; von?: string; bis?: string }>;
}) {
  const { zeitraum: param, von, bis } = await searchParams;
  const heute = zuerichTag();
  const gewaehlt = zeitraum(param, heute, von, bis);
  const vergleich = vergleichsZeitraum(gewaehlt);

  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  const auswerten = (z: Zeitraum) =>
    pb.send<Auswertung>("/api/statistik", { query: { von: z.von, bis: z.bis } }).catch((e) => {
      console.error("fitundfun: Statistik nicht lesbar", e);
      return null;
    });
  const dokumente = (sammlung: "dokumente" | "dokumente_intern") =>
    pb
      .collection(sammlung)
      .getFullList<Dokument>({ fields: "id,name,lager,created,updated,sort,collectionName", sort: "sort" })
      .catch(() => [] as Dokument[]);
  const [daten, vorher, oeffentlich, intern, alleLager, einstellungen] = pb.authStore.isValid
    ? await Promise.all([
        auswerten(gewaehlt),
        auswerten(vergleich),
        dokumente("dokumente"),
        dokumente("dokumente_intern"),
        // Mit der Anmeldung lesen: Entwürfe (Lager in Vorbereitung) sind öffentlich nicht sichtbar.
        pb.collection("lager").getFullList<LagerRecord>({ sort: "-jahr" }).catch(() => [] as LagerRecord[]),
        getEinstellungen().catch(() => null),
      ])
    : [null, null, [], [], [], null];

  const aeltester = daten?.aeltester ?? "";
  // Rückfrage vor dem Verkleinern: Welche Saisons verschwinden mit dieser Wahl heute Nacht?
  const warnungen = Object.fromEntries(
    ["1", "2", "5"].map((wert) => {
      const bleibt = aeltesteSaison(wert, heute);
      return [wert, aeltester && bleibt !== null && saisonJahr(aeltester) < bleibt ? `Saisons vor ${saisonName(bleibt)} werden heute Nacht endgültig gelöscht.` : ""];
    })
  );

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Auswertung</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Statistik</h1>

      {/* Eine Auswahl über beide Gruppen; Saisons nur mit Daten, neueste zuerst (Aufbewahrung begrenzt die Zahl). */}
      <nav aria-label="Zeitraum" className="mt-6 space-y-3">
        <Filtergruppe titel="Zeitraum" aktiv={gewaehlt.key} punkte={ZEITRAEUME.map((z) => ({ key: z.key, label: z.label }))} />
        <Filtergruppe titel="Saison" aktiv={gewaehlt.key} punkte={saisons(aeltester, heute).map((j) => ({ key: `saison-${j}`, label: saisonName(j) }))} />
      </nav>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-muted">
        <span>
          {mitJahr(gewaehlt.von)}
          {gewaehlt.bis !== gewaehlt.von ? ` – ${gewaehlt.bis === heute ? "heute" : mitJahr(gewaehlt.bis)}` : ""}
        </span>
        {gewaehlt.key === "auswahl" ? (
          <Link href="/admin/statistik" className="inline-flex min-h-11 items-center text-accent hover:underline">
            Auswahl aufheben
          </Link>
        ) : null}
      </p>

      {!daten ? (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      ) : (
        <Inhalt
          daten={daten}
          // Veränderung nur, wenn es für den ganzen Vergleichszeitraum Daten gibt (sonst irreführend hoch).
          vorher={aeltester && aeltester <= vergleich.von ? vorher : null}
          vergleichLabel={vergleich.label}
          gewaehlt={gewaehlt}
          heute={heute}
          dokumente={[...oeffentlich, ...intern]}
          alleLager={alleLager}
        />
      )}

      <Kasten
        titel="Aufbewahrung"
        text="Die laufende Saison bleibt immer, dazu so viele abgeschlossene Saisons (1. Oktober bis 30. September). Ältere löscht der Server nachts."
      >
        <label htmlFor="statistik-aufbewahrung" className="sr-only">Abgeschlossene Saisons behalten</label>
        <AufbewahrungWahl initial={einstellungen} warnungen={warnungen} />
      </Kasten>
    </div>
  );
}

function Inhalt({
  daten,
  vorher,
  vergleichLabel,
  gewaehlt,
  heute,
  dokumente,
  alleLager,
}: {
  daten: Auswertung;
  vorher: Auswertung | null;
  vergleichLabel: string;
  gewaehlt: Zeitraum;
  heute: string;
  dokumente: Dokument[];
  alleLager: LagerRecord[];
}) {
  const { summen } = daten;
  const balken = verlauf(daten.tage, gewaehlt.von, gewaehlt.bis);
  const proWoche = balken.length > 0 && balken[0].von !== balken[0].bis;
  const index = (tag: string) => balken.findIndex((b) => b.von <= tag && tag <= b.bis);

  // Lager der Saison, in der der Zeitraum endet; sonst das veröffentlichte (Dokumente und Band).
  const lagerTag = (l: LagerRecord) => (l.datum_von || "").slice(0, 10);
  const lager =
    alleLager.find((l) => lagerTag(l) && saisonJahr(lagerTag(l)) === saisonJahr(gewaehlt.bis)) ??
    alleLager.find((l) => l.status === "veroeffentlicht") ??
    null;
  const band = (() => {
    if (!lager?.datum_von || !lager.datum_bis) return null;
    const von = balken.findIndex((b) => b.bis >= lagerTag(lager));
    const bis = balken.findLastIndex((b) => b.von <= lager.datum_bis.slice(0, 10));
    return von >= 0 && bis >= von ? { von, bis } : null;
  })();
  const ereignisse: Ereignis[] = dokumente.flatMap((d) => {
    const hoch = pbTag(d.created);
    if (!hoch) return [];
    const geaendert = pbTag(d.updated);
    return [
      { index: index(hoch), text: `«${d.name}» hochgeladen` },
      ...(geaendert !== hoch ? [{ index: index(geaendert), text: `«${d.name}» geändert` }] : []),
    ].filter((e) => e.index >= 0);
  });

  const lagerbeginne = Object.fromEntries(alleLager.filter((l) => lagerTag(l)).map((l) => [saisonJahr(lagerTag(l)), lagerTag(l)]));
  const saison = /^saison-(\d{4})$/.exec(gewaehlt.key);
  const hervorgehoben = saison ? Number(saison[1]) : saisonJahr(heute);
  const kurven = saisonKurven(daten.alleTage, lagerbeginne, "downloads", heute).map((k) => ({
    jahr: k.jahr,
    label: saisonName(k.jahr),
    aktuell: k.jahr === hervorgehoben,
    punkte: k.punkte,
  }));

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kachel titel="Besucher" wert={summen.besucher} hinweis="pro Tag gezählt" reihe={balken.map((b) => b.besucher)} vorher={vorher?.summen.besucher} vergleich={vergleichLabel} />
        <Kachel titel="Seitenaufrufe" wert={summen.seitenaufrufe} reihe={balken.map((b) => b.seitenaufrufe)} vorher={vorher?.summen.seitenaufrufe} vergleich={vergleichLabel} />
        <Kachel titel="Downloads" wert={summen.downloads} hinweis="pro Person und Tag" reihe={balken.map((b) => b.downloads)} vorher={vorher?.summen.downloads} vergleich={vergleichLabel} />
        <Kachel titel="Lagerpasswort" wert={summen.freischaltungen} hinweis="richtig eingegeben" reihe={balken.map((b) => b.freischaltungen)} vorher={vorher?.summen.freischaltungen} vergleich={vergleichLabel} />
        <Kachel
          titel="Mit dem Handy"
          wert={summen.besucher ? `${Math.round((summen.handy / summen.besucher) * 100)} %` : "–"}
          reihe={balken.map((b) => (b.besucher ? (b.handy / b.besucher) * 100 : 0))}
        />
      </dl>

      <Kasten titel="Verlauf" text={`${summen.besucher} Besucher und ${summen.downloads} Downloads, ${proWoche ? "pro Woche" : "pro Tag"}.`}>
        <Verlauf
          saeulen={balken.map((b) => ({
            zeitraum: zeitraumText(b),
            datum: kurzDatum(b.von),
            href: `/admin/statistik?von=${b.von}&bis=${b.bis}`,
            besucher: b.besucher,
            downloads: b.downloads,
          }))}
          ereignisse={ereignisse}
          lager={band}
        />
        <Tabelle balken={balken} proWoche={proWoche} />
      </Kasten>

      <div className="grid gap-5 lg:grid-cols-2">
        <Kasten titel="Saisonvergleich" text="Downloads seit dem 1. Oktober, aufsummiert und auf den Lagerbeginn der Saison ausgerichtet.">
          <SaisonVergleich kurven={kurven} einheit="Downloads" />
        </Kasten>
        <Kasten titel="Wann und womit" text="Besucher nach Wochentag und Stunde, Schweizer Zeit. Die aus Umami übernommenen Besuche fehlen hier, ihnen fehlt die Uhrzeit.">
          <Heatmap raster={heatmap(daten.stunden)} />
          <GeraeteBalken geraete={daten.geraete} />
        </Kasten>
      </div>

      <DokumenteLager daten={daten} balken={balken} lager={lager} dokumente={dokumente.filter((d) => d.lager === lager?.id)} />

      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Rangliste titel="Seiten" text="Aufrufe" zeilen={daten.seiten.map((z) => ({ ...z, name: seitenName(z.name) }))} />
        <Rangliste
          titel="Herkunft"
          text="Besucher; «Direkt» heisst ohne Herkunft, etwa aus einer Mail-App, einem Lesezeichen oder eingetippt"
          zeilen={daten.herkunft}
          symbol={herkunftSymbol}
        />
        <Rangliste titel="Systeme" text="Besucher" zeilen={daten.systeme} />
        <Rangliste titel="Länder" text="Besucher" zeilen={daten.laender.map((z) => ({ ...z, name: LAND.of(z.name) ?? z.name }))} />
        {/* Nur mit Daten: Cloudflare schickt die Region erst mit «Add visitor location headers». */}
        {daten.regionen.length ? (
          <Rangliste titel="Regionen" text="Besucher; Kanton oder Bundesland laut Cloudflare" zeilen={daten.regionen.map((z) => ({ ...z, name: regionName(z.name) }))} />
        ) : null}
      </div>
    </>
  );
}

/** Dokumente des Lagers, auch nie geöffnete: Downloads im Zeitraum, Verlauf, seit der letzten Änderung. */
function DokumenteLager({ daten, balken, lager, dokumente }: { daten: Auswertung; balken: Balken[]; lager: LagerRecord | null; dokumente: Dokument[] }) {
  const index = (tag: string) => balken.findIndex((b) => b.von <= tag && tag <= b.bis);
  const seit = new Map(daten.dokumentSeit.map((d) => [d.dokument, d.downloads]));
  const zeilen = dokumente.map((d) => {
    const reihe = balken.map(() => 0);
    for (const t of daten.dokumentTage) {
      const i = t.dokument === d.id ? index(t.tag) : -1;
      if (i >= 0) reihe[i] += t.downloads;
    }
    return { ...d, reihe, imZeitraum: reihe.reduce((s, w) => s + w, 0) };
  });
  const max = Math.max(1, ...zeilen.map((z) => z.imZeitraum));
  const eigene = new Set(dokumente.map((d) => d.id));
  const andere = daten.dokumente.filter((d) => !eigene.has(d.dokument));
  return (
    <Kasten
      titel={lager ? `Dokumente Lager ${lager.jahr}` : "Dokumente"}
      text="Downloads im Zeitraum (eine Person pro Dokument und Tag), Verlauf und Downloads seit der letzten Änderung des Dokuments. Nicht geöffnete sind markiert."
    >
      {zeilen.length ? (
        <ul className="divide-y divide-ink/5">
          {zeilen.map((d) => (
            <li key={d.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_6rem_10rem] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="break-words font-semibold text-ink">{d.name}</p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  {d.collectionName === "dokumente_intern" ? (
                    <span className="inline-flex items-center gap-1">
                      <Lock className="size-3" aria-hidden /> geschützt
                    </span>
                  ) : null}
                  {d.updated ? (
                    <span>
                      seit Änderung am {kurzDatum(pbTag(d.updated))}: {seit.get(d.id) ?? 0}
                    </span>
                  ) : null}
                  {d.imZeitraum === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                      <CircleAlert className="size-3.5" aria-hidden /> im Zeitraum nicht geöffnet
                    </span>
                  ) : null}
                </p>
              </div>
              <Sparkline werte={d.reihe} hoehe={24} />
              <Balkenzeile anzahl={d.imZeitraum} max={max} />
            </li>
          ))}
        </ul>
      ) : (
        <Leer />
      )}
      {andere.length ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer py-1 font-bold text-ink">Andere Lager ({andere.length} Dokumente mit Downloads)</summary>
          <ul className="mt-2 divide-y divide-ink/5">
            {andere.map((d) => (
              <li key={`${d.sammlung}-${d.dokument}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 break-words">
                  {d.name || "Gelöschtes Dokument"}{" "}
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    {d.jahr ? `Lager ${d.jahr}` : ""}
                    {d.sammlung === "dokumente_intern" ? (
                      <>
                        {" · "}
                        <Lock className="size-3" aria-hidden /> geschützt
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  <strong className="text-sm text-ink">{d.downloads}</strong> · zuletzt {ZULETZT.format(new Date(d.zuletzt.replace(" ", "T")))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Kasten>
  );
}

// Feste Farbe je Gerät (Farbe folgt dem Gerät, nicht dem Rang): Slots 1–3 der geprüften Palette
// (dataviz-Validator: alle Paare bestanden; Orange und Aqua unter 3:1, darum Beschriftung und Legende).
const GERAETE = [
  { name: "handy", label: "Handy", farbe: "#257de0" },
  { name: "computer", label: "Computer", farbe: "#f47230" },
  { name: "tablet", label: "Tablet", farbe: "#00b894" },
];

/** Ein Ganzes in Teilen: ein Balken mit Anteilen, Legende mit Zahl und Anteil darunter. */
function GeraeteBalken({ geraete }: { geraete: { name: string; anzahl: number }[] }) {
  const werte = GERAETE.map((g) => geraete.find((x) => x.name === g.name)?.anzahl ?? 0);
  const prozent = anteile(werte);
  if (!werte.some(Boolean)) return null;
  return (
    <div className="mt-6">
      <p className="mb-2 text-sm font-bold text-ink">Geräte</p>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={GERAETE.map((g, i) => `${g.label} ${prozent[i]} %`).join(", ")}>
        {GERAETE.map((g, i) =>
          werte[i] ? (
            <div key={g.name} className="flex items-center pl-2 text-xs font-bold text-white" style={{ width: `${prozent[i]}%`, background: g.farbe }}>
              {prozent[i] >= 12 ? `${prozent[i]} %` : ""}
            </div>
          ) : null
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {GERAETE.map((g, i) => (
          <li key={g.name} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: g.farbe }} aria-hidden />
            <span className="font-semibold text-ink">{g.label}</span> {werte[i]} ({prozent[i]} %)
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tabelle({ balken, proWoche }: { balken: Balken[]; proWoche: boolean }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer py-1 font-bold text-ink">Verlauf als Tabelle</summary>
      <table className="mt-2 w-full text-left tabular-nums">
        <thead className="text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="py-1 font-bold">{proWoche ? "Woche" : "Tag"}</th>
            <th className="py-1 text-right font-bold">Besucher</th>
            <th className="py-1 text-right font-bold">Aufrufe</th>
            <th className="py-1 text-right font-bold">Downloads</th>
          </tr>
        </thead>
        <tbody>
          {balken.map((b) => (
            <tr key={b.von} className="border-t border-ink/5">
              <td className="py-1">{zeitraumText(b)}</td>
              <td className="py-1 text-right">{b.besucher}</td>
              <td className="py-1 text-right">{b.seitenaufrufe}</td>
              <td className="py-1 text-right">{b.downloads}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Filtergruppe({ titel, punkte, aktiv }: { titel: string; punkte: { key: string; label: string }[]; aktiv: string }) {
  return (
    <div role="group" aria-label={titel} className="flex flex-wrap items-center gap-2">
      <span aria-hidden className="w-full text-[11px] font-bold uppercase tracking-[0.18em] text-muted sm:w-20">
        {titel}
      </span>
      {punkte.map((p) => (
        <Link
          key={p.key}
          href={`/admin/statistik?zeitraum=${p.key}`}
          aria-current={p.key === aktiv ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center rounded-xl px-4 text-sm font-bold transition",
            p.key === aktiv ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/5"
          )}
        >
          {p.label}
        </Link>
      ))}
    </div>
  );
}

/** Mini-Verlauf: eine Linie mit leichter Fläche, ohne Achsen (die Werte stehen im grossen Verlauf). */
function Sparkline({ werte, hoehe = 28 }: { werte: number[]; hoehe?: number }) {
  if (werte.length < 2) return <span />;
  // Nichts gezählt: dezente Grundlinie statt einer Linie in der Datenfarbe.
  if (!werte.some(Boolean)) return <div className="border-b border-ink/15" style={{ height: hoehe }} aria-hidden />;
  const max = Math.max(1, ...werte);
  const punkte = werte.map((w, i) => `${(i / (werte.length - 1)) * 100},${100 - (w / max) * 100}`).join(" ");
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full overflow-visible" style={{ height: hoehe }} aria-hidden>
      <polygon points={`0,100 ${punkte} 100,100`} className="fill-accent/10" />
      <polyline points={punkte} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-accent" />
    </svg>
  );
}

function Kachel({
  titel,
  wert,
  hinweis,
  reihe,
  vorher,
  vergleich,
}: {
  titel: string;
  wert: number | string;
  hinweis?: string;
  reihe: number[];
  vorher?: number;
  vergleich?: string;
}) {
  const delta = typeof wert === "number" && vorher !== undefined ? veraenderung(wert, vorher) : null;
  return (
    <div className="flex flex-col rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <dt className="text-sm font-semibold text-muted">{titel}</dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{wert}</dd>
      {hinweis ? <dd className="text-xs text-muted">{hinweis}</dd> : null}
      {delta !== null ? (
        <dd className={cn("mt-1 inline-flex flex-wrap items-center gap-x-1 text-xs font-bold", delta >= 0 ? "text-emerald-700" : "text-rose-700")}>
          {delta >= 0 ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />}
          {delta > 0 ? "+" : ""}
          {delta} % <span className="font-semibold text-muted">ggü. {vergleich}</span>
        </dd>
      ) : null}
      <dd className="mt-auto pt-3">
        <Sparkline werte={reihe} />
      </dd>
    </div>
  );
}

function Balkenzeile({ anzahl, max }: { anzahl: number; max: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1">
        <div className="h-full rounded-r-[4px] bg-accent" style={{ width: `${(anzahl / Math.max(1, max)) * 100}%` }} />
      </div>
      <span className="w-10 text-right text-sm font-bold tabular-nums text-ink">{anzahl}</span>
    </div>
  );
}

function herkunftSymbol(name: string) {
  if (name === DIREKT) return <MousePointerClick className="size-4 shrink-0 text-muted" aria-hidden />;
  const icon = herkunftIcon(name);
  return icon ? <Favicon src={icon} /> : <Mail className="size-4 shrink-0 text-muted" aria-hidden />;
}

function Rangliste({
  titel,
  text,
  zeilen,
  symbol,
}: {
  titel: string;
  text: string;
  zeilen: { name: string; anzahl: number }[];
  symbol?: (name: string) => React.ReactNode;
}) {
  const max = Math.max(1, ...zeilen.map((z) => z.anzahl));
  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-xs font-semibold text-muted">{text}</p>
      {zeilen.length ? (
        <ul className="mt-4 space-y-3">
          {zeilen.map((z) => (
            <li key={z.name}>
              <p className="flex items-center gap-2 break-words text-sm font-semibold text-ink">
                {symbol?.(z.name)}
                <span className="min-w-0 break-words">{z.name}</span>
              </p>
              <Balkenzeile anzahl={z.anzahl} max={max} />
            </li>
          ))}
        </ul>
      ) : (
        <Leer />
      )}
    </section>
  );
}

function Kasten({ titel, text, children }: { titel: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-sm font-semibold leading-relaxed text-muted">{text}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const Leer = () => <p className="mt-4 text-sm text-muted">Im Zeitraum noch keine Daten.</p>;
