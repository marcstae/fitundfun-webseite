"use client";

import { useActionState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { hinweisMarkieren } from "../actions";

export function HinweisMarkierung({ schluessel, stand, gesehen }: { schluessel: string; stand: string; gesehen: boolean }) {
  const [fehler, speichern, laeuft] = useActionState(hinweisMarkieren, "");
  const Icon = gesehen ? RotateCcw : Check;
  return (
    <form action={speichern}>
      <input type="hidden" name="schluessel" value={schluessel} />
      <input type="hidden" name="stand" value={stand} />
      <input type="hidden" name="aktion" value={gesehen ? "oeffnen" : "gesehen"} />
      <button
        type="submit"
        disabled={laeuft}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold disabled:opacity-60 ${gesehen ? "text-ink ring-1 ring-ink/10 hover:bg-ink/5" : "bg-ink text-white hover:bg-ink/90"}`}
      >
        <Icon className="size-4" aria-hidden /> {laeuft ? "Speichert…" : gesehen ? "Wieder als neu" : "Gesehen"}
      </button>
      {fehler && !laeuft && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{fehler}</p>}
    </form>
  );
}
