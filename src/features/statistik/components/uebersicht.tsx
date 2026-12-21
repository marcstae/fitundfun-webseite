import { Aktivitaet } from "./diagramme";
import { SaisonVergleich } from "./saisonvergleich";
import { Heatmap } from "./heatmap";
import { Kasten } from "./kasten";
import { DokumenteLager } from "./dokumente";
import { GeraeteBalken, Rangliste, herkunftSymbol } from "./ranglisten";
import { Kachel } from "./kennzahlen";
import { type Dokument } from "../queries";
import type { LagerRecord } from "@/lib/pb-types";
import { heatmap, saisonKurven } from "../auswertung";
import { LAENDER, pbZeit, regionName, seitenName } from "../formatierung";
import { type Auswertung, type KurzAuswertung } from "../typen";
import { kurzDatum, saisonJahr, saisonName, stundenFenster, ZEITRAEUME, type Zeitraum } from "../zeitraum";

export function Uebersicht({
  daten,
  vorher,
  vergleich,
  gewaehlt,
  heute,
  jetzt,
  dokumente,
  alleLager,
}: {
  daten: Auswertung;
  vorher: KurzAuswertung | null;
  vergleich: Zeitraum & { label: string };
  gewaehlt: Zeitraum;
  heute: string;
  jetzt: number;
  dokumente: Dokument[];
  alleLager: LagerRecord[];
}) {
  const { summen } = daten;
  // Tages- und Stundenwerte bleiben beim Wechsel zum Saison-Salz vergleichbar, die Summe nicht.
  const vergleichbar = daten.eindeutigAb && vergleich.von >= daten.eindeutigAb;
  const messwerte = ({ tage, stunden, fein }: KurzAuswertung) => ({ tage, stunden, fein });

  // Lager der Saison, in der der Zeitraum endet; sonst das veröffentlichte (Dokumentliste).
  const lagerTag = (l: LagerRecord) => (l.datum_von || "").slice(0, 10);
  const lager =
    alleLager.find((l) => lagerTag(l) && saisonJahr(lagerTag(l)) === saisonJahr(gewaehlt.bis)) ??
    alleLager.find((l) => l.status === "veroeffentlicht") ??
    null;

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
      <dl className="mt-5 grid grid-cols-2 gap-3 @2xl/statistik:grid-cols-4">
        <Kachel titel="Besucher" wert={summen.besucher} vorher={vergleichbar ? vorher?.summen.besucher : undefined} vergleich={vergleich.label} href="/admin/statistik/besucher" />
        <Kachel titel="Seitenaufrufe" wert={summen.seitenaufrufe} vorher={vorher?.summen.seitenaufrufe} vergleich={vergleich.label} />
        <Kachel titel="Downloads" wert={summen.downloads} vorher={vorher?.summen.downloads} vergleich={vergleich.label} />
        <Kachel titel="Freischaltungen" wert={summen.freischaltungen} vorher={vorher?.summen.freischaltungen} vergleich={vergleich.label} />
      </dl>
      {daten.eindeutigAb && (gewaehlt.von < daten.eindeutigAb || (vorher && !vergleichbar)) ? (
        <p className="mt-2 text-xs text-muted">Vor dem {kurzDatum(daten.eindeutigAb)} {daten.eindeutigAb.slice(0, 4)} zählte dieselbe Person an jedem Tag neu. Die Besuchersummen sind deshalb nur eingeschränkt vergleichbar.</p>
      ) : null}

      <Aktivitaet
        key={gewaehlt.key}
        titel={titelAktuell}
        zeitraum={gewaehlt}
        jetzt={jetzt}
        daten={messwerte(daten)}
        vorher={vorher ? { zeitraum: vergleich, daten: messwerte(vorher) } : undefined}
        aenderungen={dokumente.filter((d) => d.updated).map((d) => ({ name: d.name, zeit: pbZeit(d.updated).getTime() }))}
      />

      <div className="grid gap-x-5 @3xl/statistik:grid-cols-2">
        <DokumenteLager daten={daten} lager={lager} dokumente={dokumente.filter((d) => d.lager === lager?.id)} />
        <Aktivitaet
          kompakt
          titel="Letzte 48 Stunden"
          zeitraum={stundenFenster("48h", jetzt)}
          jetzt={jetzt}
          daten={{ tage: [], stunden: [], fein: daten.letzte48 }}
        />
        <Kasten titel="Saisonvergleich" text="Downloads seit dem 1. Oktober, ausgerichtet auf den Lagerbeginn.">
          <SaisonVergleich kurven={kurven} einheit="Downloads" />
        </Kasten>
        <Kasten titel="Besuchszeiten" text="Besucher nach Wochentag und Stunde, Schweizer Zeit.">
          <Heatmap raster={heatmap(daten.stunden)} />
        </Kasten>
        <div className="mt-5">
          <Rangliste titel="Herkunft" text="Besucher" zeilen={daten.herkunft} symbol={herkunftSymbol} />
        </div>
        <div>
          <Kasten titel="Geräte" text="Besucher nach Gerät">
            <GeraeteBalken geraete={daten.geraete} />
          </Kasten>
          <div className="mt-5">
            <Rangliste titel="Seiten" text="Aufrufe" zeilen={daten.seiten.map((z) => ({ ...z, name: seitenName(z.name) }))} />
          </div>
        </div>
      </div>

      <details className="mt-5">
        <summary className="cursor-pointer rounded-[1.5rem] border border-ink/10 bg-white p-5 font-display text-xl text-ink">Weitere Statistiken</summary>
        <div className="mt-3 grid gap-5 @2xl/statistik:grid-cols-2 @5xl/statistik:grid-cols-3">
          <Rangliste titel="Systeme" text="Besucher" zeilen={daten.systeme} />
          <Rangliste titel="Länder" text="Besucher" zeilen={daten.laender.map((z) => ({ ...z, name: LAENDER.of(z.name) ?? z.name }))} />
          {daten.regionen.length ? (
            <Rangliste titel="Regionen" text="Besucher nach Kanton oder Bundesland" zeilen={daten.regionen.map((z) => ({ ...z, name: regionName(z.name) }))} />
          ) : null}
        </div>
      </details>
    </>
  );
}
