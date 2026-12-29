"use client";

import * as React from "react";
import Link from "next/link";
import { lagerPfad } from "@/lib/pfade";
import { cn } from "@/lib/utils";

const REITER = { "": "Einrichten", dokumente: "Dokumente", anmeldungen: "Anmeldungen", rechnungen: "Rechnungen", emails: "E-Mails" } as const;
export type Bereich = keyof typeof REITER;

export function Reiter({ lager, bereich, betrieb, offen }: { lager: string; bereich: Bereich; betrieb: boolean; offen: number }) {
  const aktiv = React.useRef<HTMLAnchorElement>(null), leiste = React.useRef<HTMLElement>(null);
  // Auf dem Handy passen nicht alle nebeneinander: Der gewählte rückt ins Bild.
  React.useLayoutEffect(() => {
    const a = aktiv.current, l = leiste.current;
    if (a && l) l.scrollLeft = a.offsetLeft - (l.clientWidth - a.offsetWidth) / 2;
  }, [bereich]);
  return (
    // Rechts läuft die Leiste aus, solange es weitergeht. Der Rand am Schluss hält den letzten Reiter lesbar.
    <nav ref={leiste} aria-label="Bereiche des Lagers" className="relative -mx-4 my-5 flex overflow-x-auto border-b border-ink/12 pl-2 pr-10 [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] [scrollbar-width:none] sm:mx-0 sm:px-0 sm:[mask-image:none]">
      {(Object.entries(REITER) as [Bereich, string][]).filter(([teil]) => betrieb || !teil || teil === "dokumente").map(([teil, titel]) => (
        <Link key={teil} ref={teil === bereich ? aktiv : undefined} href={teil ? lagerPfad(lager, teil) : lagerPfad(lager)} aria-current={teil === bereich ? "page" : undefined}
          className={cn("-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-[3px] px-2.5 text-sm font-bold sm:px-4 sm:text-base", teil === bereich ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}>
          {titel}{teil === "anmeldungen" && offen ? <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs text-amber-950">{offen}<span className="sr-only"> zu prüfen</span></span> : null}
        </Link>
      ))}
    </nav>
  );
}
