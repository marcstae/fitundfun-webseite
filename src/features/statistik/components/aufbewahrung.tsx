"use client";

import * as React from "react";
import { aufbewahrungsWarnung } from "../zeitraum";
import { toast } from "sonner";
import { CockpitFehler, speichern as eintragSpeichern } from "@/lib/cockpit";
import type { Aufbewahrung } from "../queries";

// Abgeschlossene Saisons zusätzlich zur laufenden; der Standard zeigt immer zwei vollständige.
const AUFBEWAHRUNG = [
  { wert: "1", text: "1 Saison zurück" },
  { wert: "2", text: "2 Saisons zurück (Standard)" },
  { wert: "5", text: "5 Saisons zurück" },
  { wert: "unbegrenzt", text: "Unbegrenzt" },
];

export function AufbewahrungWahl({ initial, aeltester, heute }: {
  initial: Aufbewahrung | null;
  aeltester: string;
  heute: string;
}) {
  const [record, setRecord] = React.useState(initial);
  const [wert, setWert] = React.useState(initial?.statistik_aufbewahrung || "2");
  const [speichert, setSpeichert] = React.useState(false);

  const aendern = async (neu: string) => {
    const vorher = wert;
    // Löschen lässt sich nicht rückgängig machen: vorher nachfragen.
    const warnung = aufbewahrungsWarnung(neu, aeltester, heute);
    if (warnung && !window.confirm(`${warnung} Weiter?`)) return;
    setWert(neu);
    setSpeichert(true);
    try {
      const saved = await eintragSpeichern<Aufbewahrung>("einstellungen", record?.id, {
        statistik_aufbewahrung: neu === "2" ? "" : neu,
        vorher: JSON.stringify(record ?? {}),
      });
      setRecord(saved);
      toast.success("Aufbewahrung gespeichert.");
    } catch (e) {
      setWert(vorher);
      toast.error(e instanceof CockpitFehler && e.status === 409 ? e.message : "Nicht gespeichert. Bitte nochmals versuchen.");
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
