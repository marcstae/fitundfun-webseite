"use client";

import { useTransition } from "react";
import { toast } from "sonner";

/** Aktion mit Rückfrage und Meldung. Während sie läuft, ist der Knopf gesperrt: kein Doppelklick. */
export function useAktion() {
  const [laeuft, start] = useTransition();
  const los = (aktion: () => Promise<{ ok: boolean; meldung: string }>, frage?: string, danach?: () => void) => {
    if (frage && !window.confirm(frage)) return;
    start(async () => {
      try {
        const { ok, meldung } = await aktion();
        if (ok) { toast.success(meldung); danach?.(); } else toast.error(meldung, { duration: 12000 });
      } catch {
        toast.error("Keine Verbindung. Bitte die Seite neu laden und den Stand prüfen.");
      }
    });
  };
  return { laeuft, los };
}
