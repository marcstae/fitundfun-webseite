"use client";

import { Tooltip } from "./diagramme";
import * as React from "react";
import { cn } from "@/lib/utils";

const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** Wochentag × Stunde (Schweizer Zeit), ein Farbton von hell nach dunkel; Tooltip per Maus und Pfeiltasten. */
export function Heatmap({ raster }: { raster: number[][] }) {
  const [zelle, setZelle] = React.useState<[number, number] | null>(null);
  const max = Math.max(1, ...raster.flat());
  const taste = (e: React.KeyboardEvent) => {
    const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    setZelle((z) => {
      const [t, h] = z ?? [0, -1];
      return [Math.min(6, Math.max(0, t + d[0])), Math.min(23, Math.max(0, h + d[1]))];
    });
  };
  const text = zelle ? `${WOCHENTAGE[zelle[0]]} ${zelle[1]}–${zelle[1] + 1} Uhr: ${raster[zelle[0]][zelle[1]]} Besucher` : "";
  return (
    <div>
      <div
        tabIndex={0}
        role="group"
        aria-label="Besucher nach Wochentag und Stunde: Pfeiltasten wählen eine Zelle"
        onKeyDown={taste}
        onBlur={() => setZelle(null)}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") setZelle(null); }}
        onPointerCancel={() => setZelle(null)}
        className="relative rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="grid grid-cols-[1.75rem_repeat(24,minmax(0,1fr))] gap-[2px]">
          {raster.map((zeile, t) => (
            <React.Fragment key={t}>
              <span className="pr-1 text-right text-[11px] leading-5 text-muted" aria-hidden>{WOCHENTAGE[t]}</span>
              {zeile.map((wert, h) => (
                <span
                  key={h}
                  onPointerEnter={() => setZelle([t, h])}
                  className={cn("h-5 rounded-[3px]", wert ? "bg-accent" : "bg-ink/5", zelle?.[0] === t && zelle?.[1] === h && "ring-2 ring-ink")}
                  style={wert ? { opacity: 0.15 + 0.85 * (wert / max) } : undefined}
                  aria-hidden
                />
              ))}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-[1.75rem_repeat(8,minmax(0,1fr))] text-[11px] text-muted" aria-hidden>
          <span />
          {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => <span key={h}>{h}</span>)}
        </div>
        {zelle ? <Tooltip links={(zelle[1] + 0.5) / 24}>{text}</Tooltip> : null}
        <p className="sr-only" aria-live="polite">{text}</p>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted">
        wenig
        <span className="h-2 w-24 rounded-full bg-gradient-to-r from-accent/15 to-accent" aria-hidden />
        viel
      </p>
    </div>
  );
}
