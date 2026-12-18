"use client";

import { useLayoutEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Snowflake } from "lucide-react";
import type { Schneestand } from "./schnee";
import styles from "./lager-kopf.module.css";

let letzteServerzeit = 0;
let zeitversatz = 0;

export function Schneeanzeige({ messung, serverzeit, aktualisierenAb }: Schneestand) {
  const router = useRouter();
  const [laedt, aktualisieren] = useTransition();

  // Beim Zurückgehen stellt Next den alten Lagerpass wieder her. Vor dem ersten Zeichnen prüfen.
  useLayoutEffect(() => {
    // Die Geräteuhr nur bei neuen Antworten abgleichen, nie mit einem Pass aus dem Verlauf.
    if (serverzeit > letzteServerzeit) {
      zeitversatz = Date.now() - serverzeit;
      letzteServerzeit = serverzeit;
    }
    let timer: number;
    const pruefen = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const rest = aktualisierenAb + zeitversatz - Date.now();
      if (rest > 0) timer = window.setTimeout(pruefen, rest);
      else aktualisieren(() => router.refresh());
    };
    pruefen();
    document.addEventListener("visibilitychange", pruefen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pruefen);
    };
  }, [serverzeit, aktualisierenAb, router]);

  if (!messung) return null;
  const zeit = new Date(messung.zeit);
  return (
    <a
      className={laedt ? "invisible" : undefined}
      href="https://www.slf.ch"
      target="_blank"
      rel="noopener noreferrer"
      title="Naturschnee an der SLF-Messstation Val Miez auf 2191 m"
    >
      <span>
        <span className="flex items-center gap-1">
          <Snowflake className="size-[1.34em] text-[#13499a]" aria-hidden />
          {messung.cm} cm<span className="sr-only"> Naturschnee</span>
          <span className={styles.quelle}>· SLF <ArrowUpRight className="size-[1em]" aria-hidden /></span>
        </span>
        <span className="block text-[.82em] font-medium text-muted">
          Val Miez, 2191 m · <span className="sr-only">Stand </span>
          <time dateTime={zeit.toISOString()}>
            {zeit.toLocaleTimeString("de-CH", { timeZone: "Europe/Zurich", timeStyle: "short" })}
          </time>
        </span>
      </span>
    </a>
  );
}
