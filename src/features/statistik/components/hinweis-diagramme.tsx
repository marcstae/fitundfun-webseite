import { ART } from "./hinweise";
import { BLAU, GUT, ACHTUNG, HERKUNFT_FARBEN, Legende } from "./legende";
import Link from "next/link";
import { anteile } from "../auswertung";
import { type PasswortTag, type Woche } from "../typen";
import { kurzDatum } from "../zeitraum";
import { cn } from "@/lib/utils";

/** Seitenaufrufe der letzten Wochen; die gemeldete Woche hervorgehoben, gestrichelt das Übliche. */
export function WochenSaeulen({ wochen, markiert, ueblich }: { wochen: Woche[]; markiert: string; ueblich: number }) {
  const i = wochen.findIndex((w) => w.montag === markiert);
  const reihe = wochen.slice(Math.max(0, i - 7), i + 3);
  const max = Math.max(1, ...reihe.map((w) => w.seitenaufrufe), ueblich);
  return (
    <div role="img" aria-label={`Seitenaufrufe je Woche; Woche ab ${kurzDatum(markiert)}: ${wochen[i]?.seitenaufrufe}, üblich etwa ${ueblich}`}>
      <div className="relative flex h-32 items-end gap-1.5">
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/30" style={{ bottom: `${(ueblich / max) * 100}%` }}>
          <span className="absolute -top-5 right-0 rounded bg-white px-1 text-[11px] font-semibold text-muted">üblich ≈ {ueblich}</span>
        </div>
        {reihe.map((w) => (
          <div key={w.montag} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`Woche ab ${kurzDatum(w.montag)}: ${w.seitenaufrufe} Seitenaufrufe`}>
            {w.montag === markiert ? <span className="mb-1 text-center text-xs font-bold tabular-nums text-ink">{w.seitenaufrufe}</span> : null}
            <div className="rounded-t-[4px]" style={{ height: `${Math.max(2, (w.seitenaufrufe / max) * 100)}%`, background: w.montag === markiert ? BLAU : "rgb(15 23 42 / 0.12)" }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between border-t border-ink/10 pt-1 text-[11px] font-semibold text-muted">
        <span>{kurzDatum(reihe[0].montag)}</span>
        <span>Wochen</span>
        <span>{kurzDatum(reihe.at(-1)!.montag)}</span>
      </div>
    </div>
  );
}

/** Ein Ganzes in Teilen (höchstens 3 Farben + «Andere» grau), mit Zahlen in der Legende. */
export function SegmentBalken({ teile }: { teile: { name: string; anzahl: number }[] }) {
  const oben = teile.slice(0, 3);
  const rest = teile.slice(3).reduce((s, t) => s + t.anzahl, 0);
  const alle = rest ? [...oben, { name: "Andere", anzahl: rest }] : oben;
  const summe = alle.reduce((s, t) => s + t.anzahl, 0) || 1;
  // Gerundet, aber zusammen genau 100 %.
  const prozent = anteile(alle.map((t) => t.anzahl));
  const farbe = (i: number) => (i < 3 ? HERKUNFT_FARBEN[i] : "rgb(15 23 42 / 0.25)");
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={alle.map((t) => `${t.name} ${t.anzahl}`).join(", ")}>
        {alle.map((t, i) => (
          <div key={t.name} title={`${t.name}: ${t.anzahl}`} style={{ width: `${(t.anzahl / summe) * 100}%`, background: farbe(i) }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {alle.map((t, i) => (
          <li key={t.name} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: farbe(i) }} aria-hidden />
            <span className="font-semibold text-ink">{t.name}</span> {t.anzahl} ({prozent[i]} %)
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Eine Zeile je Eintrag: Name, Balken, Zahl. */
export function MeterListe({ zeilen }: { zeilen: { name: string; anzahl: number }[] }) {
  const max = Math.max(1, ...zeilen.map((z) => z.anzahl));
  return (
    <ul className="space-y-1.5 text-xs">
      {zeilen.map((z) => (
        <li key={z.name} className="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-2">
          <span className="truncate font-semibold text-ink">{z.name}</span>
          <span className="h-2 rounded-r-[4px]" style={{ width: `${(z.anzahl / max) * 100}%`, background: BLAU }} />
          <span className="text-right font-bold tabular-nums text-ink">{z.anzahl}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Die letzten 30 Tage: Besucher je Tag (blau; davon über die alte Adresse orange) und darunter, an welchem Tag ein
 * Hinweis entstand (Symbol der Art). Klick auf einen Tag öffnet ihn im Reiter «Besucher».
 */
export function DreissigTage({ tage, marker }: { tage: { tag: string; besucher: number; alt: number }[]; marker: Map<string, (keyof typeof ART)[]> }) {
  const max = Math.max(1, ...tage.map((t) => t.besucher));
  const arten = [...new Set([...marker.values()].flat())];
  return (
    <div>
      <div className="flex h-36 items-end gap-[3px]">
        {tage.map((t) => (
          <Link
            key={t.tag}
            href={`/admin/statistik/besucher?tag=${t.tag}`}
            title={`${kurzDatum(t.tag)}: ${t.besucher} Besucher${t.alt ? `, ${t.alt} über die alte Adresse` : ""}${marker.get(t.tag)?.length ? ", mit Hinweis" : ""}`}
            className="group flex h-full min-w-0 flex-1 flex-col justify-end gap-[2px] rounded-t-[4px] hover:bg-ink/5"
          >
            {t.besucher - t.alt > 0 ? <span className={cn("block rounded-t-[3px] group-hover:opacity-80", t.alt && "rounded-t-none")} style={{ height: `${((t.besucher - t.alt) / max) * 100}%`, background: BLAU }} /> : null}
            {t.alt ? <span className="block rounded-t-[3px] group-hover:opacity-80" style={{ height: `${(t.alt / max) * 100}%`, background: HERKUNFT_FARBEN[1] }} /> : null}
            {!t.besucher ? <span className="block" style={{ height: "2px", background: "rgb(15 23 42 / 0.08)" }} /> : null}
          </Link>
        ))}
      </div>
      <div className="mt-1 flex gap-[3px] border-t border-ink/10 pt-1" aria-hidden>
        {tage.map((t) => {
          const m = marker.get(t.tag) ?? [];
          const Icon = m[0] ? ART[m[0]].icon : null;
          return (
            <span key={t.tag} className="flex min-w-0 flex-1 justify-center">
              {Icon ? (
                <span className={cn("grid size-4 place-items-center rounded-full", ART[m[0]].kachel)}>
                  <Icon className="size-2.5" />
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-semibold text-muted">
        <span>{kurzDatum(tage[0].tag)}</span>
        <span>heute</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe={BLAU} text="Besucher" eckig />
        <Legende farbe={HERKUNFT_FARBEN[1]} text="davon über die alte Adresse" eckig />
        {arten.length ? (
          <li className="inline-flex items-center gap-1.5">
            {arten.map((a) => {
              const Icon = ART[a].icon;
              return (
                <span key={a} className={cn("grid size-4 place-items-center rounded-full", ART[a].kachel)}>
                  <Icon className="size-2.5" aria-hidden />
                </span>
              );
            })}
            Hinweis an diesem Tag
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Lagerpasswort je Tag: richtig (unten, grün) und falsch (oben, gelb), mit 2px Abstand; «markiert» umrandet einen Tag. */
export function PasswortTage({ tage, markiert }: { tage: Pick<PasswortTag, "tag" | "richtig" | "falsch">[]; markiert?: string }) {
  const max = Math.max(1, ...tage.map((t) => t.richtig + t.falsch));
  const summe = tage.reduce((s, t) => ({ richtig: s.richtig + t.richtig, falsch: s.falsch + t.falsch }), { richtig: 0, falsch: 0 });
  return (
    <div>
      <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`Letzte 30 Tage: ${summe.richtig} richtig, ${summe.falsch} falsch`}>
        {tage.map((t) => (
          <div key={t.tag} className={cn("flex h-full min-w-0 flex-1 flex-col justify-end gap-[2px]", t.tag === markiert && "rounded-[4px] bg-ink/5 ring-1 ring-ink/30")} title={`${kurzDatum(t.tag)}: ${t.richtig} richtig, ${t.falsch} falsch`}>
            {t.falsch ? <div className="rounded-t-[3px]" style={{ height: `${(t.falsch / max) * 100}%`, background: ACHTUNG }} /> : null}
            {t.richtig ? <div className={t.falsch ? "" : "rounded-t-[3px]"} style={{ height: `${(t.richtig / max) * 100}%`, background: GUT }} /> : null}
            {!t.richtig && !t.falsch ? <div style={{ height: "2px", background: "rgb(15 23 42 / 0.08)" }} /> : null}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between border-t border-ink/10 pt-1 text-[11px] font-semibold text-muted">
        <span>{kurzDatum(tage[0].tag)}</span>
        <span>heute</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe={GUT} text={`richtig (${summe.richtig})`} eckig />
        <Legende farbe={ACHTUNG} text={`falsch (${summe.falsch})`} eckig />
      </ul>
    </div>
  );
}
