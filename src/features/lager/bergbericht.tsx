"use client";

import { startTransition, useLayoutEffect, useOptimistic } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CableCar, MountainSnow, Snowflake } from "lucide-react";
import type { Pistenbericht } from "./pisten";
import type { Schneestand } from "./schnee";
import styles from "./lager-kopf.module.css";

const BERICHT = "https://www.surselva.info/de/wintersportbericht/berichte/winterbericht";
const UHR = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", timeStyle: "short" });
let letzteServerzeit = 0;
let zeitversatz = 0;

export function Bergbericht({ schnee, pisten }: { schnee: Schneestand; pisten: Pistenbericht | null }) {
  const { messung, serverzeit } = schnee;
  const aktualisierenAb = Math.min(schnee.aktualisierenAb, pisten?.aktualisierenAb ?? Infinity);
  const router = useRouter();
  // Beim Nachladen nur die abgelaufenen Angaben ausblenden. Der Schnee gilt länger.
  const [ladeSeit, setLadeSeit] = useOptimistic(0);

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
      const jetzt = Date.now() - zeitversatz;
      if (jetzt < aktualisierenAb) timer = window.setTimeout(pruefen, aktualisierenAb - jetzt);
      else startTransition(() => {
        setLadeSeit(jetzt);
        router.refresh();
      });
    };
    pruefen();
    document.addEventListener("visibilitychange", pruefen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pruefen);
    };
  }, [serverzeit, aktualisierenAb, router, setLadeSeit]);

  const zahlen = pisten?.zahlen;
  const veraltet = pisten && ladeSeit >= pisten.aktualisierenAb ? "invisible" : undefined;
  const quelle = zahlen ? `Surselva Tourismus · Abruf ${UHR.format(pisten.abgerufen)} Uhr` : "Betriebsbericht von Surselva Tourismus";
  return (
    <>
      {pisten && (
        <>
          <a href={`${BERICHT}?tab=slopes#slopes-breil-brigels`} title={quelle} target="_blank" rel="noopener noreferrer">
            <span className={styles.wert}>
              <MountainSnow aria-hidden />
              <span className={veraltet}>{zahlen ? `${zahlen.pistenOffen} von ${zahlen.pisten}` : "Pisten"}</span>
            </span>
            <span className={styles.detail}>{zahlen ? "Pisten offen" : "Zum Bericht"} <ArrowUpRight aria-hidden /></span>
          </a>
          <a href={`${BERICHT}#lift-breil-brigels`} title={quelle} target="_blank" rel="noopener noreferrer">
            <span className={styles.wert}>
              <CableCar aria-hidden />
              <span className={veraltet}>{zahlen ? `${zahlen.anlagenOffen} von ${zahlen.anlagen}` : "Anlagen"}</span>
            </span>
            <span className={styles.detail}>{zahlen ? "Anlagen offen" : "Zum Bericht"} <ArrowUpRight aria-hidden /></span>
          </a>
        </>
      )}
      {messung && (
        <a
          href="https://www.slf.ch"
          target="_blank"
          rel="noopener noreferrer"
          className={ladeSeit >= schnee.aktualisierenAb ? "invisible" : undefined}
          title="Naturschnee in Val Miez auf 2191 m · WSL-Institut für Schnee- und Lawinenforschung SLF"
        >
          <span className={styles.wert}>
            <Snowflake aria-hidden />{messung.cm} cm<span className={pisten ? "sr-only" : styles.wort}> Naturschnee</span>
            <span className="text-xs text-muted underline underline-offset-2">SLF</span>
          </span>
          <span className={styles.detail}>
            Val Miez<span className={pisten ? styles.hoehe : undefined}>, 2191 m</span> · <span className="sr-only">Stand </span>
            <time dateTime={new Date(messung.zeit).toISOString()}>{UHR.format(messung.zeit)}</time>
          </span>
        </a>
      )}
    </>
  );
}
