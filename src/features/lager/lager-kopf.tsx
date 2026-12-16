import { ArrowUpRight, CalendarDays, MoonStar, Snowflake, UsersRound } from "lucide-react";
import { formatDateRangeWithDays, tageBis } from "@/lib/datum";
import type { LagerRecord } from "@/lib/pb-types";
import styles from "./lager-kopf.module.css";

export function LagerKopf({ lager, schnee }: { lager: LagerRecord; schnee: number | null }) {
  const hinweis = countdown(lager);
  return (
    <div className={`${styles.rahmen} mx-auto max-w-2xl px-3 pt-3 sm:px-6 sm:pt-6`}>
      <header className={styles.pass}>
        <div className={styles.bild}>
          <p className={styles.status}>Brigels · {statusLabel(lager)}</p>
          <h1 className="camp-display">Lager {lager.jahr}</h1>
          {lager.datum_von && lager.datum_bis ? (
            <p className={styles.datum}>
              <CalendarDays className="size-[1.1em] shrink-0" aria-hidden />
              <span>{formatDateRangeWithDays(lager.datum_von, lager.datum_bis)}</span>
            </p>
          ) : null}
        </div>
        {hinweis || lager.teilnehmer || schnee !== null ? (
          <div className={styles.leiste}>
            {hinweis ? (
              <span>
                <span className={styles.nacht}><MoonStar className="size-[1.22em]" aria-hidden /></span>
                {hinweis}
              </span>
            ) : null}
            {lager.teilnehmer ? (
              <span>
                <UsersRound aria-hidden />
                {lager.teilnehmer} Teilnehmende
              </span>
            ) : null}
            {schnee !== null ? (
              // CC BY 4.0: Quelle SLF muss sichtbar und verlinkt sein.
              <a
                href="https://www.slf.ch"
                target="_blank"
                rel="noopener noreferrer"
                title="Schneehöhe an der SLF-Messstation Val Miez (2191 m) im Skigebiet Brigels"
              >
                <Snowflake aria-hidden />
                <span>{schnee} cm<span className="sr-only"> Schnee</span></span>
                <span className={styles.quelle}>· SLF <ArrowUpRight className="size-[1em]" aria-hidden /></span>
              </a>
            ) : null}
          </div>
        ) : null}
      </header>
    </div>
  );
}

function statusLabel(lager: LagerRecord) {
  if (lager.status === "entwurf") return "Entwurf";
  if (lager.status === "archiviert") return "Archiv";
  if (lager.datum_bis && tageBis(lager.datum_bis) < 0) return "Letztes Lager";
  return "Nächstes Lager";
}

function countdown(lager: LagerRecord) {
  if (lager.status === "archiviert" || !lager.datum_von || !lager.datum_bis) return "";
  const bisStart = tageBis(lager.datum_von);
  // Kalendertage bis zum Start = Nächte bis zum Start.
  if (bisStart > 1) return `Noch ${bisStart}-mal schlafen`;
  if (bisStart === 1) return "Morgen geht's los";
  if (tageBis(lager.datum_bis) >= 0) return "Das Lager läuft";
  return "";
}
