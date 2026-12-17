import { AufbewahrungWahl } from "@/features/statistik/components/aufbewahrung";
import { Kasten, StatistikFehler } from "@/features/statistik/components/kasten";
import { Uebersicht } from "@/features/statistik/components/uebersicht";
import { Filtergruppe } from "@/features/statistik/components/filtergruppe";
import { statistikUebersicht } from "@/features/statistik/queries";
import { HinweisZeile, StatistikKopf } from "@/features/statistik/components/kopf";
import { saisonName, saisons, ZEITRAEUME } from "@/features/statistik/zeitraum";

export const metadata = { title: "Statistik" };

const MIT_JAHR = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const mitJahr = (tag: string) => MIT_JAHR.format(new Date(`${tag}T00:00:00Z`));

export default async function AdminStatistikPage({
  searchParams,
}: {
  searchParams: Promise<{ zeitraum?: string }>;
}) {
  const { zeitraum: param } = await searchParams;
  const {
    daten, vorher, dokumente, alleLager, einstellungen, hinweise, aeltester, gewaehlt, heute, vergleich,
  } = await statistikUebersicht(param);

  return (
    <div>
      <StatistikKopf aktiv="uebersicht" offen={hinweise?.offen.length ?? 0} />
      <HinweisZeile offen={hinweise?.offen ?? []} />

      {/* Eine Auswahl über beide Gruppen; Saisons nur mit Daten, neueste zuerst (Aufbewahrung begrenzt die Zahl). */}
      <nav aria-label="Zeitraum" className="mt-6 space-y-3">
        <Filtergruppe titel="Zeitraum" aktiv={gewaehlt.key} punkte={ZEITRAEUME} />
        <Filtergruppe titel="Saison" aktiv={gewaehlt.key} punkte={saisons(aeltester, heute).map((j) => ({ key: `saison-${j}`, label: saisonName(j) }))} />
      </nav>
      <p className="mt-3 text-sm font-semibold text-muted">
        {mitJahr(gewaehlt.von)} – {gewaehlt.bis === heute ? "heute" : mitJahr(gewaehlt.bis)}
      </p>

      {!daten ? (
        <StatistikFehler />
      ) : (
        <Uebersicht
          daten={daten}
          vorher={vorher}
          vergleich={vergleich}
          gewaehlt={gewaehlt}
          heute={heute}
          dokumente={dokumente}
          alleLager={alleLager}
        />
      )}

      <Kasten
        titel="Aufbewahrung"
        text="Die laufende Saison bleibt immer, dazu so viele abgeschlossene Saisons (1. Oktober bis 30. September). Ältere löscht der Server nachts."
      >
        {/* Ohne den ältesten Eintrag fehlte beim Verkleinern die Warnung vor dem endgültigen Löschen. */}
        {daten && einstellungen !== undefined ? (
          <>
            <label htmlFor="statistik-aufbewahrung" className="sr-only">Abgeschlossene Saisons behalten</label>
            <AufbewahrungWahl initial={einstellungen} aeltester={aeltester} heute={heute} />
          </>
        ) : (
          <p className="text-sm font-semibold text-muted">Lässt sich gerade nicht ändern. Bitte die Seite neu laden.</p>
        )}
      </Kasten>
    </div>
  );
}
