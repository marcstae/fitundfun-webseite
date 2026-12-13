import { StundenDiagramm, type LangzeitPunkt, LangzeitDiagramm } from "./diagramme";
import { SaisonVergleich } from "./saisonvergleich";
import { Heatmap } from "./heatmap";
import { Kasten } from "./kasten";
import { DokumenteLager } from "./dokumente";
import { GeraeteBalken, Rangliste, herkunftSymbol } from "./ranglisten";
import { Kachel } from "./kennzahlen";
import { type Dokument } from "../queries";
import type { LagerRecord } from "@/lib/pb-types";
import { heatmap, langzeit, letzte48, saisonKurven, tagesnamen, verlauf } from "../auswertung";
import { LAENDER, regionName, seitenName, zeitraumText } from "../formatierung";
import { type Auswertung, type KurzAuswertung } from "../typen";
import { kurzDatum, saisonJahr, saisonName, vergleichbarkeit, ZEITRAEUME, type Zeitraum } from "../zeitraum";

export function Uebersicht({
  daten,
  vorher,
  vergleich,
  gewaehlt,
  heute,
  dokumente,
  alleLager,
}: {
  daten: Auswertung;
  vorher: KurzAuswertung | null;
  vergleich: Zeitraum & { label: string };
  gewaehlt: Zeitraum;
  heute: string;
  dokumente: Dokument[];
  alleLager: LagerRecord[];
}) {
  const { summen } = daten;
  const balken = verlauf(daten.tage, gewaehlt.von, gewaehlt.bis);
  const proWoche = balken.length > 0 && balken[0].von !== balken[0].bis;

  // Lager der Saison, in der der Zeitraum endet; sonst das veröffentlichte (Dokumentliste).
  const lagerTag = (l: LagerRecord) => (l.datum_von || "").slice(0, 10);
  const lager =
    alleLager.find((l) => lagerTag(l) && saisonJahr(lagerTag(l)) === saisonJahr(gewaehlt.bis)) ??
    alleLager.find((l) => l.status === "veroeffentlicht") ??
    null;

  // Langzeit: Besucher je Tag bzw. Woche, die Vorperiode auf denselben Positionen (graue Linie), soweit
  // vergleichbar (Umstellung aufs Saison-Salz, siehe vergleichbarkeit).
  const v = vergleichbarkeit(daten.eindeutigAb, gewaehlt, vergleich, proWoche, !!vorher);
  const jetzt = langzeit(daten, gewaehlt.von, gewaehlt.bis);
  const davor = vorher && v.linie ? langzeit(vorher, vergleich.von, vergleich.bis) : [];
  const punkte = jetzt.map((p, i) => ({
    zeitraum: zeitraumText(p),
    datum: kurzDatum(p.von),
    wert: p.besucher,
    vorher: davor[i]?.besucher ?? null,
    vorherZeitraum: davor[i] ? zeitraumText(davor[i]) : "",
    // Klick: Zeitstrahl dieses Tages (bei Wochen der Montag; dort blättert man weiter).
    link: `/admin/statistik/besucher?tag=${p.von}`,
  }));
  const stunden = letzte48(daten.letzte48).map((s) => ({ ...s, link: `/admin/statistik/besucher?tag=${s.tag}&stunde=${s.stunde}` }));

  const lagerbeginne = Object.fromEntries(alleLager.filter((l) => lagerTag(l)).map((l) => [saisonJahr(lagerTag(l)), lagerTag(l)]));
  const saison = /^saison-(\d{4})$/.exec(gewaehlt.key);
  const hervorgehoben = saison ? Number(saison[1]) : saisonJahr(heute);
  const titelAktuell = saison
    ? `Saison ${saisonName(hervorgehoben)}`
    : (ZEITRAEUME.find((z) => z.key === gewaehlt.key)?.label ?? "");
  const kurven = saisonKurven(daten.alleTage, lagerbeginne, "downloads", heute).map((k) => ({
    jahr: k.jahr,
    label: saisonName(k.jahr),
    aktuell: k.jahr === hervorgehoben,
    punkte: k.punkte,
  }));

  return (
    <>
      {/* Status zuerst (umgekehrte Pyramide): Zahl, Veränderung, Mini-Verlauf. */}
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kachel titel="Besucher" wert={summen.besucher} reihe={jetzt.map((p) => p.besucher)} vorher={v.besucher ? vorher?.summen.besucher : undefined} vergleich={vergleich.label} href="/admin/statistik/besucher" />
        <Kachel titel="Seitenaufrufe" wert={summen.seitenaufrufe} reihe={balken.map((b) => b.seitenaufrufe)} vorher={vorher?.summen.seitenaufrufe} vergleich={vergleich.label} />
        <Kachel titel="Downloads" wert={summen.downloads} reihe={balken.map((b) => b.downloads)} vorher={vorher?.summen.downloads} vergleich={vergleich.label} />
        <Kachel titel="Freischaltungen" wert={summen.freischaltungen} reihe={balken.map((b) => b.freischaltungen)} vorher={vorher?.summen.freischaltungen} vergleich={vergleich.label} />
        <Kachel
          titel="Mit dem Handy"
          wert={summen.besucher ? `${Math.round((summen.handy / summen.besucher) * 100)} %` : "–"}
          reihe={balken.map((b) => (b.besucher ? (b.handy / b.besucher) * 100 : 0))}
        />
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Kasten titel="Letzte 48 Stunden" text="Besucher pro Stunde, Schweizer Zeit.">
          <StundenDiagramm stunden={stunden} beschriftung={tagesnamen(stunden)} />
        </Kasten>
        <Kasten titel={`Besucher pro ${proWoche ? "Woche" : "Tag"}`} text={`${davor.length ? `Im gewählten Zeitraum; grau zum Vergleich ${vergleich.label}.` : "Im gewählten Zeitraum."}${v.hinweis}`}>
          <LangzeitDiagramm punkte={punkte} titelAktuell={titelAktuell} titelVorher={davor.length ? vergleich.label : null} />
          <Tabelle punkte={punkte} proWoche={proWoche} titelVorher={davor.length ? vergleich.label : null} />
        </Kasten>
      </div>

      <DokumenteLager daten={daten} balken={balken} lager={lager} dokumente={dokumente.filter((d) => d.lager === lager?.id)} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Kasten titel="Saisonvergleich" text="Downloads seit dem 1. Oktober, aufsummiert und auf den Lagerbeginn der Saison ausgerichtet.">
          <SaisonVergleich kurven={kurven} einheit="Downloads" />
        </Kasten>
        <Kasten titel="Wann und womit" text="Besucher nach Wochentag und Stunde, Schweizer Zeit.">
          <Heatmap raster={heatmap(daten.stunden)} />
          <GeraeteBalken geraete={daten.geraete} />
        </Kasten>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Rangliste titel="Seiten" text="Aufrufe" zeilen={daten.seiten.map((z) => ({ ...z, name: seitenName(z.name) }))} />
        <Rangliste
          titel="Herkunft"
          text="Besucher"
          zeilen={daten.herkunft}
          symbol={herkunftSymbol}
        />
        <Rangliste titel="Systeme" text="Besucher" zeilen={daten.systeme} />
        <Rangliste titel="Länder" text="Besucher" zeilen={daten.laender.map((z) => ({ ...z, name: LAENDER.of(z.name) ?? z.name }))} />
        {/* Nur mit Daten: Cloudflare schickt die Region erst mit «Add visitor location headers». */}
        {daten.regionen.length ? (
          <Rangliste titel="Regionen" text="Besucher; Kanton oder Bundesland laut Cloudflare" zeilen={daten.regionen.map((z) => ({ ...z, name: regionName(z.name) }))} />
        ) : null}
      </div>

    </>
  );
}

function Tabelle({ punkte, proWoche, titelVorher }: { punkte: LangzeitPunkt[]; proWoche: boolean; titelVorher: string | null }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer py-1 font-bold text-ink">Als Tabelle</summary>
      <table className="mt-2 w-full text-left tabular-nums">
        <thead className="text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="py-1 font-bold">{proWoche ? "Woche" : "Tag"}</th>
            <th className="py-1 text-right font-bold">Besucher</th>
            {titelVorher ? <th className="py-1 text-right font-bold">{titelVorher}</th> : null}
          </tr>
        </thead>
        <tbody>
          {punkte.map((p) => (
            <tr key={p.zeitraum} className="border-t border-ink/5">
              <td className="py-1">{p.zeitraum}</td>
              <td className="py-1 text-right">{p.wert}</td>
              {titelVorher ? <td className="py-1 text-right text-muted">{p.vorher ?? "–"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
