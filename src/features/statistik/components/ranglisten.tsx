import { Favicon } from "./favicon";
import { Mail, MousePointerClick } from "lucide-react";
import { anteile } from "../auswertung";
import { DIREKT, herkunftIcon } from "../herkunft";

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

export function herkunftSymbol({ name, dienste }: { name: string; dienste?: string }) {
  if (name === DIREKT) return <MousePointerClick className="size-4 shrink-0 text-muted" aria-hidden />;
  // «E-Mail»: die Favicons der Webmail-Dienste, über die jemand kam; ohne bekannten Dienst das Mail-Symbol.
  const liste = name === "E-Mail" && dienste ? dienste.split(",").sort() : [];
  if (liste.length)
    return (
      <span className="flex shrink-0 items-center gap-1" title={liste.join(", ")}>
        {liste.map((d) => {
          const icon = herkunftIcon(d);
          return icon ? <Favicon key={d} src={icon} /> : null;
        })}
        <span className="sr-only">{liste.join(", ")}:</span>
      </span>
    );
  const icon = herkunftIcon(name);
  return icon ? <Favicon src={icon} /> : <Mail className="size-4 shrink-0 text-muted" aria-hidden />;
}

type Zeile = { name: string; anzahl: number; dienste?: string };
export function Rangliste({ titel, text, zeilen, symbol }: { titel: string; text: string; zeilen: Zeile[]; symbol?: (z: Zeile) => React.ReactNode }) {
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
                {symbol?.(z)}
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

export const Leer = () => <p className="mt-4 text-sm text-muted">Im Zeitraum noch keine Daten.</p>;
