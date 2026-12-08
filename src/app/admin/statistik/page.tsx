import Link from "next/link";
import { cookies } from "next/headers";
import { Lock, Mail, MousePointerClick } from "lucide-react";
import { AufbewahrungWahl, Favicon, SaeulenDiagramm } from "@/components/admin/statistik";
import { getEinstellungen } from "@/lib/data";
import { pbRequest } from "@/lib/pb";
import {
  aeltesteSaison,
  DIREKT,
  herkunftIcon,
  kurzDatum,
  regionName,
  saisonJahr,
  saisonName,
  saisons,
  seitenName,
  verlauf,
  ZEITRAEUME,
  zeitraum,
  zeitraumText,
  zuerichTag,
  type Auswertung,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Statistik" };

const LAND = new Intl.DisplayNames(["de-CH"], { type: "region" });
const GERAET: Record<string, string> = { handy: "Handy", tablet: "Tablet", computer: "Computer" };
const MIT_JAHR = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const mitJahr = (tag: string) => MIT_JAHR.format(new Date(`${tag}T00:00:00Z`));
const ZULETZT = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

export default async function AdminStatistikPage({ searchParams }: { searchParams: Promise<{ zeitraum?: string }> }) {
  const { zeitraum: param } = await searchParams;
  const heute = zuerichTag();
  const gewaehlt = zeitraum(param, heute);

  let daten: Auswertung | null = null;
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (pb.authStore.isValid) {
    try {
      daten = await pb.send<Auswertung>("/api/statistik", { query: { von: gewaehlt.von, bis: gewaehlt.bis } });
    } catch (e) {
      console.error("fitundfun: Statistik nicht lesbar", e);
    }
  }
  const einstellungen = await getEinstellungen().catch(() => null);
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
      <p className="mt-3 text-sm font-semibold text-muted">
        {mitJahr(gewaehlt.von)} – {gewaehlt.bis === heute ? "heute" : mitJahr(gewaehlt.bis)}
      </p>

      {!daten ? (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      ) : (
        <Inhalt daten={daten} von={gewaehlt.von} bis={gewaehlt.bis} />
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

function Inhalt({ daten, von, bis }: { daten: Auswertung; von: string; bis: string }) {
  const { summen } = daten;
  const balken = verlauf(daten.tage, von, bis);
  const proWoche = balken.length > 0 && balken[0].von !== balken[0].bis;
  const einheit = proWoche ? "pro Woche" : "pro Tag";
  const saeulen = (feld: "besucher" | "downloads") =>
    balken.map((b) => ({ wert: b[feld], zeitraum: zeitraumText(b), datum: kurzDatum(b.von) }));

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kachel titel="Besucher" wert={summen.besucher} hinweis="pro Tag gezählt" />
        <Kachel titel="Seitenaufrufe" wert={summen.seitenaufrufe} />
        <Kachel titel="Downloads" wert={summen.downloads} hinweis="pro Person und Tag" />
        <Kachel titel="Lagerpasswort" wert={summen.freischaltungen} hinweis="richtig eingegeben" />
        <Kachel
          titel="Mit dem Handy"
          wert={summen.besucher ? `${Math.round((summen.handy / summen.besucher) * 100)} %` : "–"}
        />
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Kasten titel="Besucher" text={`${summen.besucher} im Zeitraum, ${einheit}.`}>
          <SaeulenDiagramm titel="Besucher" balken={saeulen("besucher")} />
        </Kasten>
        <Kasten titel="Downloads" text={`${summen.downloads} im Zeitraum, ${einheit}.`}>
          <SaeulenDiagramm titel="Downloads" balken={saeulen("downloads")} />
        </Kasten>
      </div>
      <details className="mt-3 rounded-xl bg-white/60 px-4 py-2 text-sm">
        <summary className="cursor-pointer py-1 font-bold text-ink">Verlauf als Tabelle</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="py-1 font-bold">{proWoche ? "Woche" : "Tag"}</th>
              <th className="py-1 text-right font-bold">Besucher</th>
              <th className="py-1 text-right font-bold">Downloads</th>
            </tr>
          </thead>
          <tbody>
            {balken.map((b) => (
              <tr key={b.von} className="border-t border-ink/5">
                <td className="py-1">{zeitraumText(b)}</td>
                <td className="py-1 text-right">{b.besucher}</td>
                <td className="py-1 text-right">{b.downloads}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <Kasten titel="Downloads pro Dokument" text="Eine Person zählt pro Dokument und Tag einmal. Neueste Lager zuerst.">
        {daten.dokumente.length ? (
          <ul className="divide-y divide-ink/5">
            {daten.dokumente.map((d) => (
              <li key={`${d.sammlung}-${d.dokument}`} className="grid gap-1 py-3 sm:grid-cols-[1fr_12rem_8rem] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-ink">{d.name || "Gelöschtes Dokument"}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    {d.jahr ? `Lager ${d.jahr}` : "ohne Lager"}
                    {d.sammlung === "dokumente_intern" ? (
                      <>
                        {" · "}
                        <Lock className="size-3" aria-hidden /> geschützt
                      </>
                    ) : null}
                  </p>
                </div>
                <Balkenzeile anzahl={d.downloads} max={Math.max(...daten.dokumente.map((x) => x.downloads))} />
                <p className="text-xs text-muted sm:text-right">zuletzt {ZULETZT.format(new Date(d.zuletzt.replace(" ", "T")))}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Leer />
        )}
      </Kasten>

      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Rangliste titel="Seiten" text="Aufrufe" zeilen={daten.seiten.map((z) => ({ ...z, name: seitenName(z.name) }))} />
        <Rangliste
          titel="Herkunft"
          text="Besucher; «Direkt» heisst ohne Herkunft, etwa aus einer Mail-App, einem Lesezeichen oder eingetippt"
          zeilen={daten.herkunft}
          symbol={herkunftSymbol}
        />
        <Rangliste titel="Geräte" text="Besucher" zeilen={daten.geraete.map((z) => ({ ...z, name: GERAET[z.name] ?? z.name }))} />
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

function Kachel({ titel, wert, hinweis }: { titel: string; wert: number | string; hinweis?: string }) {
  return (
    <div className="rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <dt className="text-sm font-semibold text-muted">{titel}</dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{wert}</dd>
      {hinweis ? <dd className="text-xs text-muted">{hinweis}</dd> : null}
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
