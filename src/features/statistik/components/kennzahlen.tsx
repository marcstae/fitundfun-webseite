import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { veraenderung } from "../zeitraum";
import { cn } from "@/lib/utils";

/** Kennzahl mit Symbol in einer farbigen Kachel. */
export function Kennzahl({ icon: Icon, titel, wert, unter, kachel }: { icon: LucideIcon; titel: string; wert: React.ReactNode; unter?: string; kachel: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", kachel)} aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 wrap-anywhere hyphens-auto">
        <dt className="text-sm font-semibold text-muted">{titel}</dt>
        <dd className="text-2xl font-bold tabular-nums text-ink">{wert}</dd>
        {unter ? <dd className="text-xs text-muted">{unter}</dd> : null}
      </div>
    </div>
  );
}

export function Kachel({ titel, wert, vorher, vergleich, href }: {
  titel: string;
  wert: number;
  vorher?: number;
  vergleich: string;
  href?: string;
}) {
  const delta = vorher === undefined ? null : veraenderung(wert, vorher);
  return (
    <div className={cn("relative wrap-anywhere rounded-[1.25rem] border border-ink/10 bg-white p-3.5 tabular-nums sm:p-5", href && "transition hover:border-ink/25")}>
      <dt className="text-sm font-semibold text-muted">
        {href ? (
          <Link href={href} className="flex items-center justify-between after:absolute after:inset-0 after:rounded-[1.25rem] hover:text-ink">
            {titel}<ArrowUpRight className="size-4" aria-hidden />
          </Link>
        ) : titel}
      </dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{wert}</dd>
      {vorher !== undefined ? (
        <dd className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {delta !== null ? (
            <span className={cn("rounded-lg px-1.5 py-0.5 font-bold", delta > 0 ? "bg-emerald-50 text-emerald-800" : delta < 0 ? "bg-rose-50 text-rose-800" : "bg-sand text-muted")}>
              {delta > 0 ? "+" : ""}{delta} %
            </span>
          ) : null}
          <span>{vergleich} · <strong>{vorher}</strong></span>
        </dd>
      ) : null}
    </div>
  );
}
