"use client";

import * as React from "react";
import { ChevronDown, MountainSnow, Ticket, TriangleAlert, Users, Utensils, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Zusammenzug } from "./zahlen";

type Bereich = "personen" | "skipaesse" | "gruppen" | "kueche";

/** Vier Zahlen, sonst nichts. Einzelheiten erst auf Tippen und immer nur zu einem Thema. */
export function Uebersicht({ z, offen }: { z: Zusammenzug; offen: number }) {
  const [auf, setAuf] = React.useState<Bereich | null>(null);
  const skipaesse = z.skipaesse.reduce((s, x) => s + x.anzahl, 0), je = z.gruppen.map((g) => ({ sport: g.sport, n: g.niveaus.reduce((s, x) => s + x.anzahl, 0) }));
  const kacheln: { id: Bereich; icon: LucideIcon; zahl: number; titel: string; unter: string; warnen?: boolean }[] = [
    { id: "personen", icon: Users, zahl: z.personen, titel: z.personen === 1 ? "Person" : "Personen", unter: offen ? `davon ${offen} noch offen` : "alle bestätigt" },
    { id: "skipaesse", icon: Ticket, zahl: skipaesse, titel: skipaesse === 1 ? "Skipass" : "Skipässe", unter: "Bestellliste" },
    { id: "gruppen", icon: MountainSnow, zahl: je[0].n + je[1].n, titel: "auf der Piste", unter: `${je[0].n} Ski, ${je[1].n} Board` },
    z.allergien.length
      ? { id: "kueche", icon: TriangleAlert, zahl: z.allergien.length, titel: z.allergien.length === 1 ? "Allergie" : "Allergien", unter: `${z.vegetarisch.length} vegetarisch`, warnen: true }
      : { id: "kueche", icon: Utensils, zahl: z.vegetarisch.length, titel: "vegetarisch", unter: "keine Allergien" },
  ];
  return (
    <section aria-label="Zahlen fürs Lager" className="mt-5">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {kacheln.map(({ id, icon: Icon, zahl, titel, unter, warnen }) => (
          <button key={id} type="button" aria-expanded={auf === id} aria-controls="zahlen-einzelheiten" onClick={() => setAuf(auf === id ? null : id)}
            className={cn("group rounded-2xl border bg-white p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5", auf === id ? "border-accent ring-1 ring-accent" : "border-ink/10 hover:border-ink/30")}>
            <span className="flex items-center justify-between">
              <Icon className={cn("size-5", warnen ? "text-orange-700" : "text-accent")} aria-hidden />
              <ChevronDown className={cn("size-4 text-muted transition-transform", auf === id && "rotate-180")} aria-hidden />
            </span>
            <span className="mt-3 flex flex-wrap items-baseline gap-x-2"><span className="font-display text-3xl leading-none text-ink">{zahl}</span><span className="font-bold text-ink">{titel}</span></span>
            <span className="mt-1 block text-sm text-muted">{unter}</span>
          </button>
        ))}
      </div>
      <div id="zahlen-einzelheiten">
        {auf ? <div className="mt-3 rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">{{ personen: <Naechte z={z} />, skipaesse: <Skipaesse z={z} />, gruppen: <Gruppen z={z} />, kueche: <Kueche z={z} /> }[auf]}</div> : null}
      </div>
    </section>
  );
}

const Titel = ({ children }: { children: React.ReactNode }) => <h3 className="mb-4 font-bold text-ink">{children}</h3>;

/** Betten und Essen je Nacht. Gleich hohe Balken heissen: alle bleiben die ganze Woche. */
function Naechte({ z }: { z: Zusammenzug }) {
  const max = Math.max(1, ...z.naechte.map((n) => n.anzahl));
  return (
    <>
      <Titel>Personen pro Nacht</Titel>
      <ol className="flex max-w-lg items-end gap-1.5 sm:gap-3">
        {z.naechte.map((n, i) => (
          <li key={i} className="flex min-w-0 flex-1 flex-col items-center">
            <span className="font-bold tabular-nums text-ink">{n.anzahl}</span>
            <span className="mt-1 flex h-28 w-full max-w-9 items-end" aria-hidden><span className="w-full rounded-t bg-accent" style={{ height: `${(n.anzahl / max) * 100}%` }} /></span>
            <span className="mt-1.5 w-full border-t border-ink/20 pt-1 text-center text-sm text-muted">{n.tag}</span>
          </li>
        ))}
      </ol>
      {z.tagesgaeste.length ? <p className="mt-4 font-semibold text-ink">Dazu nur tagsüber: {z.tagesgaeste.map((t) => `${t.tag}: ${t.anzahl}`).join(", ")}</p> : null}
    </>
  );
}

function Skipaesse({ z }: { z: Zusammenzug }) {
  if (!z.skipaesse.length) return <p className="text-muted">Noch niemand braucht einen Skipass.</p>;
  const max = Math.max(...z.skipaesse.map((s) => s.anzahl));
  return (
    <>
      <Titel>Skipässe zum Bestellen</Titel>
      <table className="w-full max-w-2xl text-left">
        <thead><tr className="text-sm text-muted"><th scope="col" className="pb-1 font-semibold">Stufe</th><th scope="col" className="pb-1 pl-3 font-semibold">Tage</th><th scope="col" className="pb-1 pl-3 font-semibold" colSpan={2}>Anzahl</th></tr></thead>
        <tbody>
          {z.skipaesse.map((s, i) => (
            <tr key={i} className="border-t border-ink/[0.07]">
              <td className="py-2.5 font-semibold text-ink">{s.stufe}</td>
              <td className="whitespace-nowrap py-2.5 pl-3 text-ink">{s.tage} <span className="text-sm text-muted">{s.zeitraum}</span></td>
              <td className="w-10 py-2.5 pl-3 text-right font-bold tabular-nums text-ink">{s.anzahl}</td>
              <td className="hidden w-2/5 py-2.5 pl-3 sm:table-cell" aria-hidden><span className="block h-3 rounded-r bg-accent" style={{ width: `${(s.anzahl / max) * 100}%` }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Ski und Board nach Niveau: Je mehr Personen, desto kräftiger das Feld. So sieht man die Gruppengrössen. */
function Gruppen({ z }: { z: Zusammenzug }) {
  const max = Math.max(1, ...z.gruppen.flatMap((g) => g.niveaus.map((n) => n.anzahl)));
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div>
        <Titel>Gruppen</Titel>
        <table className="w-full max-w-xl table-fixed border-separate border-spacing-1 text-center">
          <thead><tr><td className="w-[4.75rem] sm:w-28" />{z.gruppen[0].niveaus.map((n) => <th key={n.name} scope="col" className="wrap-anywhere pb-1 text-xs font-semibold text-muted sm:text-sm">{n.name}</th>)}</tr></thead>
          <tbody>
            {z.gruppen.map((g) => (
              <tr key={g.sport}>
                <th scope="row" className="pr-1 text-left text-sm font-semibold text-ink sm:text-base">{g.sport}</th>
                {g.niveaus.map((n) => (
                  <td key={n.name} className={cn("h-14 rounded-lg font-display text-xl", n.anzahl ? "text-ink" : "text-muted")} style={{ background: n.anzahl ? `color-mix(in srgb, var(--color-accent) ${12 + Math.round((n.anzahl / max) * 26)}%, white)` : "#f2f5f8" }}>{n.anzahl || "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Titel>Potenzielle Leiter</Titel>
        {z.leiter.length ? <ul className="space-y-1.5">{z.leiter.map((l) => <li key={l.name} className="wrap-anywhere text-ink">{l.name} <span className="text-sm text-muted">{l.sport}</span></li>)}</ul> : <p className="text-muted">Noch niemand.</p>}
      </div>
    </div>
  );
}

function Kueche({ z }: { z: Zusammenzug }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <Titel>Allergien</Titel>
        {z.allergien.length ? (
          <ul className="space-y-2">{z.allergien.map((a, i) => <li key={i} className="rounded-xl border-2 border-orange-600 px-4 py-2.5"><span className="block wrap-anywhere font-bold text-orange-900">{a.text}</span><span className="block wrap-anywhere text-sm text-ink">{a.name}</span></li>)}</ul>
        ) : <p className="text-muted">Keine.</p>}
      </div>
      <div>
        <Titel>Vegetarisch</Titel>
        {z.vegetarisch.length ? <ul className="space-y-1.5">{z.vegetarisch.map((v, i) => <li key={i} className="wrap-anywhere text-ink">{v}</li>)}</ul> : <p className="text-muted">Niemand.</p>}
      </div>
    </div>
  );
}
