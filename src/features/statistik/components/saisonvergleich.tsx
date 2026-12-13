"use client";

import { achse, Tooltip } from "./diagramme";
import * as React from "react";
import { cn } from "@/lib/utils";

export type Kurve = { jahr: number; label: string; aktuell: boolean; punkte: { x: number; y: number; tag: string }[] };

/**
 * Kumulierte Downloads je Saison, ausgerichtet auf den Lagerbeginn (x = Tage davor/danach).
 * Laufende Saison in der Akzentfarbe, Vorsaisons grau (Hervorhebung statt Farbenvielfalt), Namen am Ende.
 * Fadenkreuz: alle Saisons am gleichen Tag im Tooltip.
 */
export function SaisonVergleich({ kurven, einheit }: { kurven: Kurve[]; einheit: string }) {
  const [x, setX] = React.useState<number | null>(null);
  const alle = kurven.flatMap((k) => k.punkte);
  if (!alle.length) return <p className="text-sm text-muted">Noch keine Daten.</p>;
  const minX = Math.min(...alle.map((p) => p.x));
  const maxX = Math.max(...alle.map((p) => p.x));
  const oben = achse(Math.max(1, ...alle.map((p) => p.y)));
  const breite = Math.max(1, maxX - minX);
  const px = (wert: number) => ((wert - minX) / breite) * 100;
  const py = (wert: number) => 100 - (wert / oben) * 100;
  const geordnet = [...kurven].sort((a, b) => Number(a.aktuell) - Number(b.aktuell));
  const anX = (k: Kurve) => (x === null ? undefined : k.punkte.find((p) => p.x === x));

  const bewegen = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setX(Math.round(minX + ((e.clientX - r.left) / r.width) * breite));
  };
  const taste = (e: React.KeyboardEvent) => {
    const schritt = { ArrowRight: 7, ArrowLeft: -7 }[e.key];
    if (schritt === undefined) return;
    e.preventDefault();
    setX((v) => Math.min(maxX, Math.max(minX, (v ?? (schritt > 0 ? minX : maxX)) + schritt)));
  };
  // Namen am Linienende: gleich hohe Enden auseinanderschieben (9 % der Höhe ≈ eine Zeile), notfalls alle hoch.
  // ponytail: bei mehr als ~11 Saisons (Aufbewahrung «unbegrenzt») reicht die Höhe nicht mehr.
  const enden = kurven.flatMap((k) => (k.punkte.length ? [{ k, top: py(k.punkte.at(-1)!.y) }] : [])).sort((a, b) => a.top - b.top);
  enden.forEach((e, i) => i > 0 && (e.top = Math.max(e.top, enden[i - 1].top + 9)));
  const ueber = Math.max(0, (enden.at(-1)?.top ?? 0) - 104);
  const tageText = (wert: number) => (wert === 0 ? "Lagerbeginn" : wert < 0 ? `${-wert} Tage vor Lagerbeginn` : `${wert} Tage nach Lagerbeginn`);

  return (
    <div>
      <div className="grid grid-cols-[auto_1fr_auto] gap-x-2">
        <div className="relative h-48 w-8 text-right text-xs tabular-nums text-muted" aria-hidden>
          <span className="absolute right-0 top-0 -translate-y-1/2">{oben}</span>
          {Number.isInteger(oben / 2) ? <span className="absolute right-0 top-1/2 -translate-y-1/2">{oben / 2}</span> : null}
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div
          tabIndex={0}
          role="group"
          aria-label={`${einheit} je Saison: Pfeiltasten wandern wochenweise`}
          onPointerMove={bewegen}
          onPointerLeave={() => setX(null)}
          onKeyDown={taste}
          onBlur={() => setX(null)}
          className="relative h-48 touch-none rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <div className="absolute inset-x-0 top-0 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 top-1/2 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 border-t border-ink/20" aria-hidden />
          {minX < 0 && maxX > 0 ? (
            <div className="absolute inset-y-0 border-l border-ink/25" style={{ left: `${px(0)}%` }} aria-hidden>
              <span className="absolute -top-5 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold text-muted">Lagerbeginn</span>
            </div>
          ) : null}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {geordnet.map((k) => (
              <polyline
                key={k.jahr}
                points={k.punkte.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeWidth={k.aktuell ? 2.5 : 1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                className={k.aktuell ? "stroke-accent" : "stroke-ink/30"}
              />
            ))}
          </svg>
          {x !== null ? (
            <>
              <div className="absolute inset-y-0 border-l border-ink/40" style={{ left: `${px(x)}%` }} aria-hidden />
              {geordnet.map((k) => {
                const p = anX(k);
                return p ? (
                  <span
                    key={k.jahr}
                    className={cn("absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white", k.aktuell ? "bg-accent" : "bg-ink/40")}
                    style={{ left: `${px(p.x)}%`, top: `${py(p.y)}%` }}
                    aria-hidden
                  />
                ) : null;
              })}
              <Tooltip links={(x - minX) / breite}>
                <p className="whitespace-nowrap text-white/75">{tageText(x)}</p>
                {kurven.map((k) => {
                  const p = anX(k);
                  return p ? (
                    <p key={k.jahr} className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className={cn("h-0.5 w-3", k.aktuell ? "bg-accent" : "bg-white/50")} aria-hidden />
                      <strong className="text-sm">{p.y}</strong> {k.label}
                    </p>
                  ) : null;
                })}
              </Tooltip>
            </>
          ) : null}
          <p className="sr-only" aria-live="polite">
            {x !== null ? `${tageText(x)}: ${kurven.map((k) => (anX(k) ? `${k.label} ${anX(k)!.y}` : "")).filter(Boolean).join(", ")}` : ""}
          </p>
        </div>
        {/* Namen am Linienende statt Legende: weniger Suchen. */}
        <div className="relative h-48 w-16 text-xs" aria-hidden>
          {enden.map(({ k, top }) => (
            <span
              key={k.jahr}
              className={cn("absolute -translate-y-1/2 whitespace-nowrap font-bold", k.aktuell ? "text-ink" : "text-muted")}
              style={{ top: `${top - ueber}%` }}
            >
              {k.label}
            </span>
          ))}
        </div>
        <div />
        <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden>
          <span>{minX < 0 ? `${-minX} Tage davor` : `Tag ${minX}`}</span>
          <span>{maxX > 0 ? `${maxX} Tage danach` : `Tag ${maxX}`}</span>
        </div>
      </div>
    </div>
  );
}
