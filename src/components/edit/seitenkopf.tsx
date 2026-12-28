import Link from "next/link";
import { cn } from "@/lib/utils";

/** Kopf der Cockpit-Seiten im Lagerbetrieb: Titel, Lagerjahr zum Umschalten, rechts die Knöpfe. */
export function Seitenkopf({ titel, pfad, auswahl = [], aktiv, children }: {
  titel: string; pfad: string; auswahl?: { id: string; jahr: number }[]; aktiv?: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="camp-display text-4xl text-ink sm:text-5xl">{titel}</h1>
        {auswahl.length ? (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Lager wählen">
            {auswahl.map((l) => (
              <Link key={l.id} href={`${pfad}?lager=${l.id}`} aria-current={l.id === aktiv ? "true" : undefined}
                className={cn("inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold", l.id === aktiv ? "bg-ink text-white" : "bg-white text-ink hover:bg-ink/5")}>
                Lager {l.jahr}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}
