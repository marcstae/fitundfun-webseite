import Link from "next/link";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import { veraenderung } from "../zeitraum";
import { cn } from "@/lib/utils";

/** Kennzahl mit Symbol in einer farbigen Kachel. */
export function Kennzahl({ icon: Icon, titel, wert, unter, kachel }: { icon: LucideIcon; titel: string; wert: React.ReactNode; unter?: string; kachel: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", kachel)} aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <dt className="text-sm font-semibold text-muted">{titel}</dt>
        <dd className="text-2xl font-bold tabular-nums text-ink">{wert}</dd>
        {unter ? <dd className="text-xs text-muted [overflow-wrap:anywhere]">{unter}</dd> : null}
      </div>
    </div>
  );
}

/** Mini-Verlauf: eine Linie mit leichter Fläche, ohne Achsen (die Werte stehen im grossen Verlauf). */
export function Sparkline({ werte, hoehe = 28 }: { werte: number[]; hoehe?: number }) {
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

export function Kachel({
  titel,
  wert,
  reihe,
  vorher,
  vergleich,
  href,
}: {
  titel: string;
  wert: number | string;
  reihe: number[];
  vorher?: number;
  vergleich?: string;
  /** Ganze Kachel als Link (Besucher: Zeitstrahl der Besuche). */
  href?: string;
}) {
  const delta = typeof wert === "number" && vorher !== undefined ? veraenderung(wert, vorher) : null;
  return (
    <div className={cn("relative flex flex-col rounded-[1.25rem] border border-ink/10 bg-white p-4", href && "transition hover:border-ink/25 hover:bg-ink/[0.02]")}>
      <dt className="text-sm font-semibold text-muted">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0 after:rounded-[1.25rem] hover:text-ink">
            {titel}
          </Link>
        ) : (
          titel
        )}
      </dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{wert}</dd>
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
