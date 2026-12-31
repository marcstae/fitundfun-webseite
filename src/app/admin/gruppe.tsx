import { Ban, CheckCircle2, ChevronDown, ClipboardCheck, Hourglass, Send, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Eine Farbe, eine Bedeutung, für Anmeldungen und Rechnungen gleich. */
const ART = {
  tun: { icon: ClipboardCheck, rahmen: "border-amber-400", kopf: "bg-amber-50 text-amber-950" },
  problem: { icon: TriangleAlert, rahmen: "border-red-300", kopf: "bg-red-50 text-red-900" },
  bereit: { icon: Send, rahmen: "border-accent/40", kopf: "bg-accent/5 text-ink" },
  warten: { icon: Hourglass, rahmen: "border-ink/15", kopf: "bg-white text-ink" },
  fertig: { icon: CheckCircle2, rahmen: "border-emerald-300", kopf: "bg-emerald-50 text-emerald-900" },
  weg: { icon: Ban, rahmen: "border-ink/15", kopf: "bg-white text-muted" },
} as const;

/** Einträge im selben Stand. Jeder steht in genau einer Gruppe, und oben steht, was zu tun ist. */
export function Gruppe({ art, titel, text, anzahl, aktion, children }: { art: keyof typeof ART; titel: string; text: string; anzahl: number; aktion?: React.ReactNode; children: React.ReactNode }) {
  if (!anzahl) return null;
  const { icon: Icon, rahmen, kopf } = ART[art], zeile = cn("flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6", kopf);
  const titelzeile = <>
    <Icon className="size-7 shrink-0" aria-hidden />
    <div className="min-w-0 flex-1 basis-48">
      <h2 className="font-display text-xl leading-tight sm:text-2xl">{titel} <span className="ml-1 opacity-60">{anzahl}</span></h2>
      <p className="text-sm font-semibold opacity-80">{text}</p>
    </div>
  </>;
  const liste = <ul className={cn("divide-y divide-ink/[0.07] border-t bg-white", rahmen)}>{children}</ul>, karte = cn("mt-5 overflow-hidden rounded-[1.5rem] border-2", rahmen);
  return art === "weg" ? (
    <details className={cn("group", karte)}><summary className={cn(zeile, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>{titelzeile}<ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary>{liste}</details>
  ) : <section className={karte}><div className={zeile}>{titelzeile}{aktion}</div>{liste}</section>;
}

/** Hinweis statt einer leeren ersten Gruppe. */
export const Erledigt = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 font-bold text-emerald-900"><CheckCircle2 className="size-5 shrink-0" aria-hidden /> {children}</p>
);

/** Welcher Eintrag von wie vielen, mit Weg zum nächsten: beim Bestätigen und beim Prüfen gleich. */
export const Fortschritt = ({ was, platz, anzahl, children }: { was: string; platz: number; anzahl: number; children: React.ReactNode }) => (
  <nav aria-label={was} className="flex items-center gap-3 text-sm font-bold text-muted">
    <span className="hidden gap-1 sm:flex" aria-hidden>{Array.from({ length: Math.min(anzahl, 12) }, (_, i) => <span key={i} className={`h-2 w-4 rounded-full sm:w-5 ${i === platz ? "bg-amber-500" : "bg-ink/15"}`} />)}</span>
    <span className="whitespace-nowrap">{platz + 1} von {anzahl}</span>
    {children}
  </nav>
);
