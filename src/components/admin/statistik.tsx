"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { toast } from "sonner";
import { pbBrowser } from "@/lib/pb";
import type { EinstellungenRecord } from "@/lib/pb-types";
import { cn } from "@/lib/utils";

/** Nächste runde Achsengrenze (1, 2, 5, 10 …) über dem Höchstwert. */
function achse(max: number) {
  const stufe = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return [1, 2, 5, 10].map((f) => f * stufe).find((g) => g >= max) ?? max;
}

/** Tooltip über einer Stelle (Anteil 0–1 der Breite), am Rand nach innen geklappt. */
function Tooltip({ links, children }: { links: number; children: React.ReactNode }) {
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

/** Eine Stunde mit fertigen Texten vom Server (lib/statistik gehört nicht in den Browser). */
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
        onPointerLeave={() => setZelle(null)}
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

// Abgeschlossene Saisons zusätzlich zur laufenden; der Standard zeigt immer zwei vollständige.
const AUFBEWAHRUNG = [
  { wert: "1", text: "1 Saison zurück" },
  { wert: "2", text: "2 Saisons zurück (Standard)" },
  { wert: "5", text: "5 Saisons zurück" },
  { wert: "unbegrenzt", text: "Unbegrenzt" },
];

/**
 * Wie viele abgeschlossene Saisons bleiben; PocketBase löscht nachts ganze Saisons (statistik.js).
 * Leer = 2. warnungen: je Wahl, was sie heute Nacht löschen würde (vom Server berechnet).
 */
export function AufbewahrungWahl({ initial, warnungen }: { initial: EinstellungenRecord | null; warnungen: Record<string, string> }) {
  const [wert, setWert] = React.useState(initial?.statistik_aufbewahrung || "2");
  const [speichert, setSpeichert] = React.useState(false);

  const aendern = async (neu: string) => {
    const vorher = wert;
    // Löschen lässt sich nicht rückgängig machen: vorher nachfragen.
    if (warnungen[neu] && !window.confirm(`${warnungen[neu]} Weiter?`)) return;
    setWert(neu);
    setSpeichert(true);
    try {
      const pb = pbBrowser();
      const record = initial ?? (await pb.collection("einstellungen").getList<EinstellungenRecord>(1, 1)).items[0];
      await pb.collection("einstellungen").update(record.id, { statistik_aufbewahrung: neu === "2" ? "" : neu });
      toast.success("Aufbewahrung gespeichert.");
    } catch {
      setWert(vorher);
      toast.error("Nicht gespeichert. Bitte nochmals versuchen.");
    } finally {
      setSpeichert(false);
    }
  };

  return (
    <select
      id="statistik-aufbewahrung"
      value={wert}
      disabled={speichert}
      onChange={(e) => aendern(e.target.value)}
      className="h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm font-semibold text-ink sm:w-auto"
    >
      {AUFBEWAHRUNG.map((a) => (
        <option key={a.wert} value={a.wert}>
          {a.text}
        </option>
      ))}
    </select>
  );
}

/**
 * Favicon einer Herkunft (Icon-Dienst von DuckDuckGo oder eigenes Icon), nur im Cockpit, ohne Referrer.
 * Kein Favicon (404): neutrales Symbol.
 */
export function Favicon({ src }: { src: string }) {
  const [fehlt, setFehlt] = React.useState(false);
  if (fehlt) return <Globe className="size-4 shrink-0 text-muted" aria-hidden />;
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      referrerPolicy="no-referrer"
      onError={() => setFehlt(true)}
      className="size-4 shrink-0 rounded-sm"
    />
  );
}

/** Öffnet die Zeile zum Anker (#e-…) im Verlauf, auch bei Klick auf eine Marke im Zeitstrahl, und scrollt hin. */
export function AnkerOeffnen() {
  React.useEffect(() => {
    const oeffnen = () => {
      const ziel = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      // Anker eines Ereignisses liegt in seiner Zeile (li) neben dem aufklappbaren Teil.
      const zeile = ziel?.closest("li");
      const details = zeile?.querySelector("details");
      if (!details) return;
      details.open = true;
      zeile!.scrollIntoView({ block: "center" });
    };
    oeffnen();
    window.addEventListener("hashchange", oeffnen);
    return () => window.removeEventListener("hashchange", oeffnen);
  }, []);
  return null;
}
