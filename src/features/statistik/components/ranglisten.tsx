import { ChevronDown, Globe, Mail, MessagesSquare, MousePointerClick, Search, Share2, Smartphone } from "lucide-react";
import { anteile } from "../auswertung";
import { herkunftGruppen } from "../herkunft";
import type { Auswertung } from "../typen";
import { Kasten } from "./kasten";

// Feste Farbe je Gerät (Farbe folgt dem Gerät, nicht dem Rang): Slots 1–3 der geprüften Palette
// (dataviz-Validator: alle Paare bestanden; Orange und Aqua unter 3:1, darum Beschriftung und Legende).
const GERAETE = [
  { name: "handy", label: "Handy", farbe: "#257de0" },
  { name: "computer", label: "Computer", farbe: "#f47230" },
  { name: "tablet", label: "Tablet", farbe: "#00b894" },
];

/** Ein Ganzes in Teilen: ein Balken mit Anteilen, Legende mit Zahl und Anteil darunter. */
export function GeraeteBalken({ geraete }: { geraete: { name: string; anzahl: number }[] }) {
  const werte = GERAETE.map((g) => geraete.find((x) => x.name === g.name)?.anzahl ?? 0);
  const prozent = anteile(werte);
  if (!werte.some(Boolean)) return <Leer />;
  return (
    <div>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={GERAETE.map((g, i) => `${g.label} ${prozent[i]} %`).join(", ")}>
        {GERAETE.map((g, i) =>
          werte[i] ? (
            <div key={g.name} className="flex min-w-0 items-center justify-center text-xs font-bold text-white" style={{ width: `${prozent[i]}%`, background: g.farbe }}>
              {prozent[i] >= 16 ? `${prozent[i]} %` : ""}
            </div>
          ) : null
        )}
      </div>
      <ul className="mt-4 grid gap-3 text-sm text-muted">
        {GERAETE.map((g, i) => (
          <li key={g.name} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: g.farbe }} aria-hidden />
            <span className="mr-auto font-semibold text-ink">{g.label}</span> {werte[i]} ({prozent[i]} %)
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Balkenzeile({ anzahl, max }: { anzahl: number; max: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1">
        <div className="h-full rounded-r-[4px] bg-accent" style={{ width: `${(anzahl / Math.max(1, max)) * 100}%` }} />
      </div>
      <span className="w-10 text-right text-sm font-bold tabular-nums text-ink">{anzahl}</span>
    </div>
  );
}

const SYMBOLE = {
  "E-Mail": Mail,
  Messenger: MessagesSquare,
  Suchmaschinen: Search,
  "Social Media": Share2,
  Websites: Globe,
  Apps: Smartphone,
  "Direkt / unbekannt": MousePointerClick,
};

export function Herkunft({ daten }: { daten: Auswertung["herkunft"] }) {
  const gruppen = herkunftGruppen(daten);
  return (
    <Kasten titel="Herkunft" text="Besucher je Kategorie · Mehrfachnennungen möglich">
      {gruppen.length ? (
        <ul className="divide-y divide-ink/10 text-sm">
          {gruppen.map(({ name, anzahl, dienste }) => {
            const Icon = SYMBOLE[name];
            const aufklappbar = name !== "Direkt / unbekannt";
            const zeile = (
              <span className="flex min-h-12 items-center gap-2 font-semibold text-ink">
                <Icon className="size-4 shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">{name}</span>
                <span className="font-bold tabular-nums">{anzahl}</span>
                {aufklappbar
                  ? <ChevronDown className="size-4 shrink-0 text-muted group-open:rotate-180" aria-hidden />
                  : <span className="w-4" />}
              </span>
            );
            return (
              <li key={name}>
                {aufklappbar ? (
                  <details className="group" open={name === "E-Mail"}>
                    <summary className="cursor-pointer list-none rounded-lg hover:bg-ink/[0.03] [&::-webkit-details-marker]:hidden">
                      {zeile}
                    </summary>
                    <ul className="space-y-2.5 pb-4 pl-6 pr-6">
                      {dienste.slice(0, 10).map((d) => (
                        <li key={d.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                          <span className="break-words text-muted">{d.name === "E-Mail" ? "Anbieter unbekannt" : d.name}</span>
                          <span className="row-span-2 font-semibold tabular-nums">{d.anzahl}</span>
                          <span className="h-1.5 rounded-full bg-accent/10">
                            <span className="block h-full rounded-full bg-accent" style={{ width: `${d.anzahl / anzahl * 100}%` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                    {dienste.length > 10 && <p className="pb-3 pl-6 text-xs text-muted">Die 10 häufigsten von {dienste.length} Quellen</p>}
                  </details>
                ) : zeile}
              </li>
            );
          })}
        </ul>
      ) : <Leer />}
    </Kasten>
  );
}

type Zeile = { name: string; anzahl: number };
export function Rangliste({ titel, text, zeilen }: { titel: string; text: string; zeilen: Zeile[] }) {
  const max = Math.max(1, ...zeilen.map((z) => z.anzahl));
  return (
    <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-xs font-semibold text-muted">{text}</p>
      {zeilen.length ? (
        <ul className="mt-4 space-y-3">
          {zeilen.map((z) => (
            <li key={z.name}>
              <p className="break-words text-sm font-semibold text-ink">{z.name}</p>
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

export const Leer = () => <p className="mt-4 text-sm text-muted">Im Zeitraum noch keine Daten.</p>;
