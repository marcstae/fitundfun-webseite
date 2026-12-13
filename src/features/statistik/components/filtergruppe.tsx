import Link from "next/link";
import { cn } from "@/lib/utils";

export function Filtergruppe({ titel, punkte, aktiv }: { titel: string; punkte: readonly { key: string; label: string }[]; aktiv: string }) {
  return (
    <div role="group" aria-label={titel} className="flex flex-wrap items-center gap-2">
      <span aria-hidden className="w-full text-[11px] font-bold uppercase tracking-[0.18em] text-muted sm:w-20">
        {titel}
      </span>
      {punkte.map((p) => (
        <Link
          key={p.key}
          href={`/admin/statistik?zeitraum=${p.key}`}
          aria-current={p.key === aktiv ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center rounded-xl px-4 text-sm font-bold transition",
            p.key === aktiv ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/5"
          )}
        >
          {p.label}
        </Link>
      ))}
    </div>
  );
}
