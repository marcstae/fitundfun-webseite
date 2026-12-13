"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/** Nächste runde Achsengrenze (1, 2, 5, 10 …) über dem Höchstwert. */
export function achse(max: number) {
  const stufe = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return [1, 2, 5, 10].map((f) => f * stufe).find((g) => g >= max) ?? max;
}

/** Tooltip über einer Stelle (Anteil 0–1 der Breite), am Rand nach innen geklappt. */
export function Tooltip({ links, children }: { links: number; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg",
        links < 0.2 ? "translate-x-0" : links > 0.8 ? "-translate-x-full" : "-translate-x-1/2"
      )}
      style={{ left: `${links * 100}%` }}
    >
      {children}
    </div>
  );
}

/** Eine Stunde mit fertigen Texten vom Server. */
export type StundenSaeule = { stunde: number; label: string; besucher: number; downloads: number; link?: string };

/**
 * Letzte 48 Stunden, eine Säule je Stunde (Besucher). Tagesgrenzen beschriftet, rechts «jetzt».
 * Tooltip per Maus und Pfeiltasten mit Besuchern und Downloads; Klick oder Enter öffnet die Besuche der Stunde.
 */
export function StundenDiagramm({
  stunden,
  beschriftung,
}: {
  stunden: StundenSaeule[];
  beschriftung: { namen: { name: string; von: number; rechts: boolean }[]; jetzt: boolean };
}) {
  const [aktiv, setAktiv] = React.useState<number | null>(null);
  const router = useRouter();
  const n = stunden.length;
  const oben = achse(Math.max(0, ...stunden.map((s) => s.besucher)));
  const gewaehlt = aktiv === null ? null : stunden[aktiv];
  const text = gewaehlt ? `${gewaehlt.label}: ${gewaehlt.besucher} Besucher, ${gewaehlt.downloads} Downloads` : "";
  const taste = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && aktiv !== null && stunden[aktiv].link) return router.push(stunden[aktiv].link!);
    const schritt = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (schritt === undefined) return;
    e.preventDefault();
    setAktiv((i) => Math.min(n - 1, Math.max(0, (i ?? (schritt > 0 ? -1 : n)) + schritt)));
  };
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2">
      <div className="relative h-40 w-6 text-right text-xs tabular-nums text-muted" aria-hidden>
        <span className="absolute right-0 top-0 -translate-y-1/2">{oben}</span>
        {Number.isInteger(oben / 2) ? <span className="absolute right-0 top-1/2 -translate-y-1/2">{oben / 2}</span> : null}
        <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
      </div>
      <div
        tabIndex={0}
        role="group"
        aria-label="Letzte 48 Stunden: Pfeiltasten zeigen die Werte je Stunde"
        onKeyDown={taste}
        onBlur={() => setAktiv(null)}
        onPointerLeave={() => setAktiv(null)}
        className="relative h-40 rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="absolute inset-x-0 top-0 border-t border-ink/10" aria-hidden />
        <div className="absolute inset-x-0 top-1/2 border-t border-ink/10" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 border-t border-ink/20" aria-hidden />
        {/* Tagesgrenze: Mitternacht */}
        {stunden.map((s, i) => (s.stunde === 0 && i > 0 ? <div key={`t${i}`} className="absolute inset-y-0 border-l border-ink/15" style={{ left: `${(i / n) * 100}%` }} aria-hidden /> : null))}
        <div className="absolute inset-0 flex items-end gap-px">
          {stunden.map((s, i) => (
            <div key={i} onPointerEnter={() => setAktiv(i)} onClick={() => s.link && router.push(s.link)} className={cn("flex h-full min-w-0 flex-1 items-end justify-center", s.link && "cursor-pointer")}>
              <div className={cn("w-full rounded-t-[2px] bg-accent transition-opacity", aktiv === i && "opacity-70")} style={{ height: `${(s.besucher / oben) * 100}%` }} />
            </div>
          ))}
        </div>
        {gewaehlt && aktiv !== null ? (
          <Tooltip links={(aktiv + 0.5) / n}>
            <p className="whitespace-nowrap text-white/75">{gewaehlt.label}</p>
            <p className="whitespace-nowrap">
              <strong className="text-sm">{gewaehlt.besucher}</strong> Besucher · <strong className="text-sm">{gewaehlt.downloads}</strong> Downloads
            </p>
            {gewaehlt.link && gewaehlt.besucher ? <p className="whitespace-nowrap text-white/75">Klicken: wer und was</p> : null}
          </Tooltip>
        ) : null}
        <p className="sr-only" aria-live="polite">{text}</p>
      </div>
      <div />
      <div className="relative mt-2 h-4 text-xs text-muted" aria-hidden>
        {beschriftung.namen.map((t) => (
          <span key={t.name} className={cn("absolute whitespace-nowrap font-semibold", t.rechts && "right-0")} style={t.rechts ? undefined : { left: `${(t.von / n) * 100}%` }}>
            {t.name}
          </span>
        ))}
        {beschriftung.jetzt ? <span className="absolute right-0 whitespace-nowrap">jetzt</span> : null}
      </div>
    </div>
  );
}

/** Ein Punkt der Langzeit mit fertigen Texten vom Server. */
export type LangzeitPunkt = { zeitraum: string; datum: string; wert: number; vorher: number | null; vorherZeitraum: string; link?: string };

/**
 * Langzeit: aktuelle Periode kräftig in der Akzentfarbe (Linie und leichte Fläche), Vorperiode als graue
 * Linie auf denselben Daten (Hervorhebung statt Farbenvielfalt). Fadenkreuz mit beiden Werten; Klick oder Enter öffnet
 * die Besuche des Tages (Zeitstrahl).
 */
export function LangzeitDiagramm({ punkte, titelAktuell, titelVorher }: { punkte: LangzeitPunkt[]; titelAktuell: string; titelVorher: string | null }) {
  const [aktiv, setAktiv] = React.useState<number | null>(null);
  const router = useRouter();
  const n = punkte.length;
  const oben = achse(Math.max(1, ...punkte.flatMap((p) => [p.wert, p.vorher ?? 0])));
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (w: number) => 100 - (w / oben) * 100;
  const linie = punkte.map((p, i) => `${x(i)},${y(p.wert)}`).join(" ");
  // Vorperiode nach Position ausgerichtet; ist sie kürzer (eine Woche weniger), endet die graue Linie früher.
  const vorher = punkte.flatMap((p, i) => (p.vorher === null ? [] : [`${x(i)},${y(p.vorher)}`])).join(" ");
  const gewaehlt = aktiv === null ? null : punkte[aktiv];
  const stelle = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
  };
  const bewegen = (e: React.PointerEvent<HTMLDivElement>) => setAktiv(stelle(e));
  // Auch auf dem Handy: Ein Tipp hat vorher keine Mausbewegung, darum die Stelle aus dem Klick.
  const klick = (e: React.MouseEvent<HTMLDivElement>) => {
    const link = punkte[stelle(e)]?.link;
    if (link) router.push(link);
  };
  const taste = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && aktiv !== null && punkte[aktiv].link) return router.push(punkte[aktiv].link!);
    const schritt = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (schritt === undefined) return;
    e.preventDefault();
    setAktiv((i) => Math.min(n - 1, Math.max(0, (i ?? (schritt > 0 ? -1 : n)) + schritt)));
  };
  const text = gewaehlt
    ? `${gewaehlt.zeitraum}: ${gewaehlt.wert} Besucher${gewaehlt.vorher !== null ? `; ${titelVorher} ${gewaehlt.vorherZeitraum}: ${gewaehlt.vorher}` : ""}`
    : "";
  return (
    <div>
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="relative h-40 w-6 text-right text-xs tabular-nums text-muted" aria-hidden>
          <span className="absolute right-0 top-0 -translate-y-1/2">{oben}</span>
          {Number.isInteger(oben / 2) ? <span className="absolute right-0 top-1/2 -translate-y-1/2">{oben / 2}</span> : null}
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div
          tabIndex={0}
          role="group"
          aria-label={`${titelAktuell}: Pfeiltasten zeigen die Werte, Enter öffnet die Besuche`}
          onPointerMove={bewegen}
          onPointerLeave={() => setAktiv(null)}
          onClick={klick}
          onKeyDown={taste}
          onBlur={() => setAktiv(null)}
          className={cn("relative h-40 touch-none rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent", punkte.some((p) => p.link) && "cursor-pointer")}
        >
          <div className="absolute inset-x-0 top-0 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 top-1/2 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 border-t border-ink/20" aria-hidden />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {vorher ? <polyline points={vorher} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={1.5} strokeLinejoin="round" className="stroke-ink/30" /> : null}
            {n > 1 ? <polygon points={`0,100 ${linie} 100,100`} className="fill-accent/10" /> : null}
            <polyline points={linie} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-accent" />
          </svg>
          {gewaehlt && aktiv !== null ? (
            <>
              <div className="absolute inset-y-0 border-l border-ink/40" style={{ left: `${x(aktiv)}%` }} aria-hidden />
              <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-white" style={{ left: `${x(aktiv)}%`, top: `${y(gewaehlt.wert)}%` }} aria-hidden />
              <Tooltip links={x(aktiv) / 100}>
                <p className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-0.5 w-3 bg-accent" aria-hidden />
                  <strong className="text-sm">{gewaehlt.wert}</strong> <span className="text-white/75">{gewaehlt.zeitraum}</span>
                </p>
                {gewaehlt.vorher !== null ? (
                  <p className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-0.5 w-3 bg-white/50" aria-hidden />
                    <strong className="text-sm">{gewaehlt.vorher}</strong> <span className="text-white/75">{gewaehlt.vorherZeitraum}</span>
                  </p>
                ) : null}
                {gewaehlt.link && gewaehlt.wert ? <p className="whitespace-nowrap text-white/75">Klicken: wer und was</p> : null}
              </Tooltip>
            </>
          ) : null}
          <p className="sr-only" aria-live="polite">{text}</p>
        </div>
        <div />
        <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden>
          <span>{punkte[0]?.datum}</span>
          {n > 2 ? <span>{punkte[Math.floor((n - 1) / 2)].datum}</span> : null}
          <span>{punkte[n - 1]?.datum}</span>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-accent" aria-hidden /> <span className="font-semibold text-ink">{titelAktuell}</span></span>
        {vorher && titelVorher ? <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-ink/30" aria-hidden /> {titelVorher}</span> : null}
      </p>
    </div>
  );
}
