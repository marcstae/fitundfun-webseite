import { Mail, MapPin, MountainSnow, Phone, TriangleAlert, X } from "lucide-react";
import { franken } from "@/features/planung/tarife";
import { formatTagKurz } from "@/lib/datum";
import { telefonAnzeige } from "@/lib/telefon";
import { cn } from "@/lib/utils";
import { alterAm, aufenthaltText, aufPiste, ganzeWoche, istDa, NIVEAU, PREISART, skitage, SPORT, tage, type Person, type Preisart } from "./personen";
import type { Anmeldung } from "./queries";

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const FELD = { piste: "bg-ink text-white", da: "border-[1.5px] border-ink bg-accent/50", weg: "text-muted" };
const Feld = ({ art, className }: { art: keyof typeof FELD; className?: string }) => <span className={cn("grid place-items-center rounded-md", FELD[art], className)}>{art === "piste" ? <X className="size-4" strokeWidth={3} /> : art === "da" ? null : "–"}</span>;

/** Personen zum Lesen und Prüfen: links wer, rechts die Woche, mit denselben Zeichen wie auf dem PDF. */
export function PersonenAnsicht({ personen, lager }: { personen: Person[]; lager: { von: string; bis: string } }) {
  const woche = tage(lager.von, lager.bis);
  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white">
      <h2 className="px-5 pt-5 font-display text-xl text-ink sm:px-7 sm:pt-6">{personen.length === 1 ? "1 Person" : `${personen.length} Personen`}</h2>
      <ul className="mt-3 divide-y divide-ink/[0.07]">
        {personen.map((p, i) => {
          const n = skitage(p), eigene = Object.entries(p.preis ?? {}).map(([art, r]) => `${PREISART[art as Preisart]} ${franken(r)}`);
          const marken = [p.vegetarisch && "Vegetarisch", p.ausweis && "Mit Ausweis", p.leiter && "Könnte leiten"].filter(Boolean);
          return (
            <li key={i} className="grid grid-cols-1 gap-x-8 gap-y-4 px-5 py-5 sm:px-7 md:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0">
                <h3 className="wrap-anywhere text-lg font-bold text-ink">{p.vorname} {p.nachname} <span className="ml-1 whitespace-nowrap text-sm font-normal text-muted" title={formatTagKurz(p.geburtsdatum)}>{alterAm(p.geburtsdatum, lager.von)} Jahre</span></h3>
                <p className="mt-1 flex items-center gap-2 text-ink"><MountainSnow className="size-4 shrink-0 text-accent" aria-hidden /> {p.sport ? `${SPORT[p.sport]}${p.niveau ? `, ${NIVEAU[p.niveau].toLowerCase()}` : ""}` : "Nicht auf der Piste"}</p>
                {marken.length ? <ul className="mt-2.5 flex flex-wrap gap-1.5">{marken.map((m) => <li key={String(m)} className="rounded-full border border-ink/20 px-2.5 py-0.5 text-sm font-semibold text-ink">{m}</li>)}</ul> : null}
                {eigene.length ? <p className="mt-2.5 text-sm font-semibold text-orange-800">Eigener Preis: {eigene.join(", ")}</p> : null}
              </div>
              <div>
                <p className="flex flex-wrap items-baseline gap-x-2 font-bold text-ink"><span className={ganzeWoche(p, lager) ? "" : "text-orange-800"}>{aufenthaltText(p, lager)}</span> <span className="text-sm font-semibold text-muted">{n ? `${n} ${n === 1 ? "Tag" : "Tage"} Skipass` : "ohne Skipass"}</span></p>
                <ol className="mt-2 flex gap-1" aria-hidden>
                  {woche.map((tag) => <li key={tag} className="w-8 text-center text-xs text-muted sm:w-9">{WOCHENTAG[new Date(tag).getUTCDay()]}<Feld art={aufPiste(p, tag) ? "piste" : istDa(p, tag) ? "da" : "weg"} className="mt-1 h-7" /></li>)}
                </ol>
              </div>
              {p.allergien ? <p className="flex items-start gap-2 rounded-xl border-2 border-orange-600 px-3 py-2 font-bold text-orange-900 md:col-span-2"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">Allergie: {p.allergien}</span></p> : null}
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-5 gap-y-2 border-t border-ink/[0.07] px-5 py-3.5 text-sm text-muted sm:px-7" aria-hidden>
        {([["piste", "da, mit Skipass"], ["da", "da, ohne Skipass"], ["weg", "nicht da"]] as const).map(([art, text]) => <span key={art} className="flex items-center gap-2"><Feld art={art} className="h-5 w-6 [&_svg]:size-3" /> {text}</span>)}
      </p>
    </section>
  );
}

export function KontaktAnsicht({ a }: { a: Anmeldung }) {
  const k = a.kontakt, telefon = telefonAnzeige(k.telefon);
  return (
    <section>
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
