"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { rappenText } from "@/features/planung/tarife";
import { cn } from "@/lib/utils";
import type { Eingabe } from "./person-felder";
import { aufenthaltText, ausRaster, PREISART, rasterAus, rasterUmschalten, skitage, tage, type Fehler, type Preisart, type Raster } from "./personen";

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const REIHEN = { da: "Tagsüber da", nacht: "Schläft im Haus", piste: "Skipass" } as const;

/**
 * Aufenthalt im Cockpit: jeder Tag, jede Nacht und jeder Skipass-Tag einzeln. So geht auch, was das Formular der Familien
 * nicht kennt: nur auf Besuch, auswärts schlafen, zwischendurch weg, einzelne Tage auf der Piste.
 */
export function TageRaster({ pfad, person: p, setze, lager, fehler }: { pfad: string; person: Eingabe; setze: (neu: Partial<Eingabe>) => void; lager: { von: string; bis: string }; fehler: Fehler }) {
  const woche = tage(lager.von, lager.bis), raster = rasterAus(p, lager), n = skitage(p), meldung = fehler[`${pfad}.anreise`] || fehler[`${pfad}.skipass_von`];
  const moeglich = (art: keyof Raster, tag: string, i: number) => art === "da" || (raster.da.includes(tag) && (art === "piste" || raster.da.includes(woche[i + 1])));
  return (
    <fieldset className="min-w-0" aria-describedby={meldung ? `${pfad}.tage-fehler` : undefined}>
      <legend className="sr-only">Tage im Lager</legend>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-bold text-ink">{raster.da.length ? aufenthaltText(p, lager) : "Kein Tag gewählt"}{n ? `, Skipass ${n} ${n === 1 ? "Tag" : "Tage"}` : ""}</p>
        <button type="button" className="inline-flex min-h-11 items-center text-sm font-bold text-accent hover:underline"
          onClick={() => setze(ausRaster({ da: woche, nacht: woche.slice(0, -1), piste: n ? woche.slice(1, -1) : [] }))}>Ganze Woche</button>
      </div>
      {(Object.keys(REIHEN) as (keyof Raster)[]).map((art) => (
        <div key={art} className="mt-3 first-of-type:mt-1">
          <p className="text-sm font-semibold text-ink" aria-hidden>{REIHEN[art]}</p>
          <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${woche.length}, minmax(0, 1fr))` }}>
            {woche.map((tag, i) => {
              const an = raster[art].includes(tag), wochentag = new Date(tag).getUTCDay(), geht = moeglich(art, tag, i);
              // Die letzte Nacht gibt es nicht: Dort ist Abreise.
              if (art === "nacht" && i === woche.length - 1) return <span key={tag} />;
              return (
                <label key={tag} className="min-w-0">
                  <input type="checkbox" id={art === "da" && !i ? `${pfad}.anreise` : undefined} className="peer sr-only" checked={an} disabled={!geht}
                    aria-label={`${REIHEN[art]}, ${LANG[wochentag]}${art === "nacht" ? ` auf ${LANG[(wochentag + 1) % 7]}` : ""}`} onChange={() => setze(ausRaster(rasterUmschalten(raster, art, tag)))} />
                  <span className={cn("flex h-12 cursor-pointer flex-col items-center justify-center rounded-lg border text-xs font-bold transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-disabled:cursor-default peer-disabled:border-transparent peer-disabled:text-muted/50",
                    an ? "border-accent bg-accent text-white" : "border-ink/15 bg-white text-muted")}>
                    {WOCHENTAG[wochentag]}{an ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <span aria-hidden>–</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      {meldung ? <p id={`${pfad}.tage-fehler`} className="mt-1.5 text-sm font-semibold text-red-700">{raster.da.length ? meldung : "Mindestens einen Tag wählen"}</p> : null}
    </fieldset>
  );
}

/** Eigene Preise für Abmachungen. Leer heisst: wie unter «Preise» eingetragen. */
export function EigenePreise({ pfad, person: p, setze, fehler }: { pfad: string; person: Eingabe; setze: (neu: Partial<Eingabe>) => void; fehler: Fehler }) {
  const text = (wert: string | number | undefined) => (typeof wert === "number" ? rappenText(wert) : wert ?? "");
  const arten = Object.keys(PREISART) as Preisart[], [start] = React.useState(() => arten.some((art) => text(p.preis?.[art]))), falsch = arten.find((art) => fehler[`${pfad}.preis.${art}`]);
  return (
    <div>
    {/* Nur der Anfangszustand: Sonst klappte der Bereich beim Löschen des letzten Zeichens zu. */}
    <details open={start} className="rounded-xl border border-ink/12 px-4">
      <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-ink">Eigener Preis für diese Person</summary>
      <div className="pb-4">
        <p className="text-sm leading-relaxed text-muted">Nur für Abmachungen. Leer heisst: wie unter «Preise» berechnet. 0 heisst: gratis.</p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {arten.map((art) => {
            const id = `${pfad}.preis.${art}`;
            return (
              <label key={art} htmlFor={id} className="block min-w-0 text-sm font-semibold text-ink">{PREISART[art]}
                <Input id={id} inputMode="decimal" autoComplete="off" placeholder="berechnet" value={text(p.preis?.[art])} aria-invalid={fehler[id] ? true : undefined} aria-describedby={fehler[id] ? `${pfad}.preis-fehler` : undefined}
                  onChange={(e) => setze({ preis: { ...p.preis, [art]: e.target.value } })} className={cn("mt-1 px-3 text-right tabular-nums", fehler[id] && "border-red-600")} />
              </label>
            );
          })}
        </div>
      </div>
    </details>
    {/* Ausserhalb, damit die Meldung auch zugeklappt zu sehen ist. */}
    {falsch ? <p id={`${pfad}.preis-fehler`} className="mt-1.5 text-sm font-semibold text-red-700">{PREISART[falsch]}: {fehler[`${pfad}.preis.${falsch}`]}</p> : null}
    </div>
  );
}
