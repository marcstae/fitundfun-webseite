import { CalendarDays, Mail, MapPin, MountainSnow, Phone, Ticket, TriangleAlert, X } from "lucide-react";
import { formatDateRangeWithDays, formatTagKurz } from "@/lib/datum";
import { telefonAnzeige } from "@/lib/telefon";
import { cn } from "@/lib/utils";
import { alterAm, NIVEAU, skitage, SPORT, tage, type Person } from "./personen";
import type { Anmeldung } from "./queries";

const KARTE = "rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6";
const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** Anmeldung zum Lesen und Prüfen, mit denselben Zeichen wie auf dem PDF. */
export function PersonenAnsicht({ personen, lager }: { personen: Person[]; lager: { von: string; bis: string } }) {
  const woche = tage(lager.von, lager.bis);
  return (
    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {personen.map((p, i) => {
        const n = skitage(p), ganz = p.anreise === lager.von && p.abreise === lager.bis;
        const marken = [p.vegetarisch && "Vegetarisch", p.ausweis && "Mit Ausweis", p.leiter && "Könnte leiten"].filter(Boolean);
        return (
          <li key={i} className={KARTE}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="wrap-anywhere text-lg font-bold text-ink">{p.vorname} {p.nachname}</h3>
              <span className="shrink-0 text-sm text-muted" title={formatTagKurz(p.geburtsdatum)}>{alterAm(p.geburtsdatum, lager.von)} Jahre</span>
            </div>
            <ol className="mt-3 flex gap-1" aria-hidden>
              {woche.map((tag) => {
                const da = tag >= p.anreise && tag <= p.abreise, piste = !!p.skipass_von && tag >= p.skipass_von && tag <= p.skipass_bis;
                return (
                  <li key={tag} className="w-8 text-center text-xs text-muted">
                    {WOCHENTAG[new Date(tag).getUTCDay()]}
                    <span className={cn("mt-1 grid h-7 place-items-center rounded-md", piste ? "bg-ink text-white" : da ? "border-[1.5px] border-ink bg-accent/50" : "text-muted")}>{piste ? <X className="size-4" strokeWidth={3} /> : da ? null : "–"}</span>
                  </li>
                );
              })}
            </ol>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 font-bold text-ink">
              {([[CalendarDays, "Im Lager", ganz ? "Ganze Woche" : formatDateRangeWithDays(p.anreise, p.abreise)], [MountainSnow, "Auf der Piste", p.sport ? `${SPORT[p.sport]}${p.niveau ? `, ${NIVEAU[p.niveau].toLowerCase()}` : ""}` : "Nicht auf der Piste"], [Ticket, "Skipass", n ? `${n} ${n === 1 ? "Tag" : "Tage"} Skipass` : "Kein Skipass"]] as const).map(([Icon, was, wert]) => (
                <li key={was} className={cn("flex items-center gap-1.5", was === "Im Lager" && !ganz && "text-orange-800")}><Icon className="size-4 shrink-0 text-accent" aria-hidden /> {wert}</li>
              ))}
            </ul>
            {marken.length ? <ul className="mt-3 flex flex-wrap gap-1.5">{marken.map((m) => <li key={String(m)} className="rounded-full border border-ink/20 px-2.5 py-0.5 text-sm font-semibold text-ink">{m}</li>)}</ul> : null}
            {p.allergien ? <p className="mt-3 flex items-start gap-2 rounded-xl border-2 border-orange-600 px-3 py-2 font-bold text-orange-900"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">Allergie: {p.allergien}</span></p> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function KontaktAnsicht({ a }: { a: Anmeldung }) {
  const k = a.kontakt, telefon = telefonAnzeige(k.telefon);
  return (
    <section className={KARTE}>
      <h2 className="font-display text-xl text-ink">Kontakt</h2>
      <p className="mt-2 wrap-anywhere font-bold text-ink">{k.vorname} {k.nachname}</p>
      <ul className="mt-1 text-ink">
        <li><a href={`tel:${telefon.replace(/\s/g, "")}`} className="flex min-h-10 items-center gap-2.5 font-semibold text-accent"><Phone className="size-4 shrink-0" aria-hidden /> {telefon}</a></li>
        <li><a href={`mailto:${k.email}`} className="flex min-h-10 items-center gap-2.5 font-semibold text-accent"><Mail className="size-4 shrink-0" aria-hidden /> <span className="min-w-0 wrap-anywhere">{k.email}</span></a></li>
        <li className="flex min-h-10 items-start gap-2.5 pt-2"><MapPin className="mt-1 size-4 shrink-0 text-accent" aria-hidden /> <span className="min-w-0 wrap-anywhere">{k.strasse}<br />{k.plz} {k.ort}</span></li>
      </ul>
    </section>
  );
}
