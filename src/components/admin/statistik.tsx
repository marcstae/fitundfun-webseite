"use client";

import * as React from "react";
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

/** Ein Balken mit fertigen Texten vom Server (lib/statistik gehört nicht in den Browser). */
export type Saeule = { wert: number; zeitraum: string; datum: string };

/** Säulen für eine Reihe (Besucher oder Downloads); Tooltip per Maus, Fokus und Pfeiltasten. */
export function SaeulenDiagramm({ titel, balken }: { titel: string; balken: Saeule[] }) {
  const [aktiv, setAktiv] = React.useState<number | null>(null);
  const oben = achse(Math.max(0, ...balken.map((b) => b.wert)));
  const n = balken.length;
  const gewaehlt = aktiv === null ? null : balken[aktiv];
  const beschreibung = gewaehlt ? `${gewaehlt.zeitraum}: ${gewaehlt.wert} ${titel}` : "";

  const taste = (e: React.KeyboardEvent) => {
    const schritt = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (schritt === undefined) return;
    e.preventDefault();
    setAktiv((i) => Math.min(n - 1, Math.max(0, (i ?? (schritt > 0 ? -1 : n)) + schritt)));
  };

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
          aria-label={`${titel}: Pfeiltasten links und rechts zeigen die Werte`}
          onKeyDown={taste}
          onBlur={() => setAktiv(null)}
          onPointerLeave={() => setAktiv(null)}
          className="relative h-40 rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <div className="absolute inset-x-0 top-0 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 top-1/2 border-t border-ink/10" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 border-t border-ink/20" aria-hidden />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {balken.map((b, i) => (
              <div key={b.zeitraum} onPointerEnter={() => setAktiv(i)} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <div
                  className={cn("w-full max-w-6 rounded-t-[4px] bg-accent transition-opacity", aktiv === i && "opacity-70")}
                  style={{ height: `${(b.wert / oben) * 100}%` }}
                />
              </div>
            ))}
          </div>
          {gewaehlt && aktiv !== null ? (
            <div
              className={cn(
                "pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg",
                aktiv < n * 0.2 ? "translate-x-0" : aktiv > n * 0.8 ? "-translate-x-full" : "-translate-x-1/2"
              )}
              style={{ left: `${((aktiv + 0.5) / n) * 100}%` }}
            >
              <strong className="text-sm">{gewaehlt.wert}</strong> <span className="text-white/75">{gewaehlt.zeitraum}</span>
            </div>
          ) : null}
          <p className="sr-only" aria-live="polite">{beschreibung}</p>
        </div>
        <div />
        <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden>
          <span>{balken[0].datum}</span>
          {n > 2 ? <span>{balken[Math.floor(n / 2)].datum}</span> : null}
          <span>{balken[n - 1].datum}</span>
        </div>
      </div>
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
