import type { LagerRecord } from "@/lib/pb-types";
import { cn } from "@/lib/utils";

const MARKE = {
  entwurf: ["Entwurf", "bg-amber-100 text-amber-900"], veroeffentlicht: ["Aktuell", "bg-emerald-100 text-emerald-800"], archiviert: ["Archiv", "bg-ink/8 text-ink/70"],
} as const;

/** Überall dasselbe Wort und dieselbe Farbe für den Stand eines Lagers. */
export const LagerMarke = ({ status, className }: { status: LagerRecord["status"]; className?: string }) => (
  <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", MARKE[status][1], className)}>{MARKE[status][0]}</span>
);
