import Link from "next/link";
import { cn } from "@/lib/utils";

export function Filtergruppe({ titel, punkte, aktiv }: { titel: string; punkte: readonly { key: string; label: string }[]; aktiv: string }) {
  return (
    <div role="group" aria-label={titel} className={cn("flex flex-wrap items-center gap-2", titel === "Zeitraum" && "max-sm:grid max-sm:w-full max-sm:grid-cols-3")}>
      <span aria-hidden className={cn("mr-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted", titel === "Zeitraum" && "max-sm:hidden")}>
        {titel}
      </span>
      {punkte.map((p) => (
        <Link
          key={p.key}
          href={`/admin/statistik?zeitraum=${p.key}`}
          aria-current={p.key === aktiv ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center justify-center rounded-xl px-2 text-sm font-bold transition sm:px-3",
            p.key === aktiv ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/5"
          )}
        >
          {p.label}
        </Link>
      ))}
    </div>
  );
}
