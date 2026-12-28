import { ArrowUpRight, CalendarDays, MapPin, MoonStar, UsersRound } from "lucide-react";
import { formatDateRangeWithDays, formatTag, tageBis } from "@/lib/datum";
import { cn } from "@/lib/utils";
import type { LagerRecord } from "@/lib/pb-types";
import type { Schneestand } from "./schnee";
import type { Pistenbericht } from "./pisten";
import { Bergbericht } from "./bergbericht";
import styles from "./lager-kopf.module.css";

export function LagerKopf({ lager, haus, schnee, pisten, aktion }: {
  lager: LagerRecord;
  haus: { name: string; url: string };
  schnee: Schneestand | null;
  pisten: Pistenbericht | null;
  aktion?: React.ReactNode;
}) {
  const hinweis = pisten ? "" : countdown(lager);
  const archiv = lager.status === "archiviert";
  const angaben = hinweis || lager.teilnehmer || schnee?.messung || pisten;
  return (
    <div className={`${styles.rahmen} mx-auto max-w-2xl px-3 pt-3 sm:px-6 sm:pt-6 lg:max-w-6xl lg:px-8`}>
      <header className={styles.pass}>
        <div className={styles.bild}>
          <p className={styles.status}>Brigels · {statusLabel(lager, !!pisten)}</p>
          <h1 className="camp-display">Lager {lager.jahr}</h1>
          {lager.datum_von && lager.datum_bis ? (
            <p className={styles.datum}>
              <CalendarDays className="size-[1.1em] shrink-0" aria-hidden />
              <span>{formatDateRangeWithDays(lager.datum_von, lager.datum_bis)}</span>
            </p>
          ) : null}
          {!pisten && lager.teilnehmer ? (
            <p className={cn(styles.datum, styles.breit)}>
              <UsersRound className="size-[1.1em] shrink-0" aria-hidden />
              {lager.teilnehmer} Teilnehmende
            </p>
          ) : null}
        </div>
        <div className={angaben || !archiv ? cn(styles.leiste, archiv && styles.schmal, !angaben && styles.breit) : undefined}>
          {hinweis ? (
            <span>
              <span className={styles.nacht}><MoonStar className="size-[1.22em]" aria-hidden /></span>
              {hinweis}
              {tageBis(lager.datum_von) > 0 && (
                <span className={cn(styles.detail, styles.breit)}>bis {formatTag(lager.datum_von)}</span>
              )}
            </span>
          ) : null}
          {!pisten && lager.teilnehmer ? (
            <span className={styles.schmal}>
              <UsersRound aria-hidden />
              {lager.teilnehmer} Teilnehmende
            </span>
          ) : null}
          {schnee && <Bergbericht schnee={schnee} pisten={pisten} />}
          {!archiv ? (
            <a href={haus.url} target="_blank" rel="noopener noreferrer" className={styles.breit}>
              <span className={styles.wert}><MapPin aria-hidden />{haus.name}</span>
              <span className={styles.detail}>Weg in Google Maps <ArrowUpRight aria-hidden /></span>
            </a>
          ) : null}
        </div>
        {aktion ? <div className={styles.aktion}>{aktion}</div> : null}
      </header>
      {lager.titel && lager.titel !== `Lager ${lager.jahr}` ? (
        <p className="mt-4 wrap-anywhere px-1 font-display text-xl text-ink sm:text-2xl">{lager.titel}</p>
      ) : null}
    </div>
  );
}

function statusLabel(lager: LagerRecord, laeuft: boolean) {
  if (laeuft) return lager.teilnehmer ? `${lager.teilnehmer} Teilnehmende` : "Das Lager läuft";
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
