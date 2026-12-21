import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import { personTitel } from "../formatierung";
import { ratenText, wochenText, type Hinweis } from "../hinweise";
import { cn } from "@/lib/utils";

/** Kopf der Statistik: Titel und die Unterseiten «Übersicht», «Besucher» und «Hinweise» (mit der Zahl der offenen). */
export function StatistikKopf({ aktiv, offen }: { aktiv: "uebersicht" | "besucher" | "hinweise"; offen?: number }) {
  const seiten = [
    { key: "uebersicht", href: "/admin/statistik", label: "Übersicht" },
    { key: "besucher", href: "/admin/statistik/besucher", label: "Besucher" },
    { key: "hinweise", href: "/admin/statistik/hinweise", label: "Hinweise" },
  ];
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Auswertung</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">Statistik</h1>
      <nav aria-label="Statistik-Bereiche" className="mt-5 flex gap-1 border-b border-ink/10">
        {seiten.map((s) => (
          <Link
            key={s.key}
            href={s.href}
            aria-current={aktiv === s.key ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-11 items-center gap-1 border-b-2 px-2 text-sm font-bold transition min-[390px]:gap-2 min-[390px]:px-4",
              aktiv === s.key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            )}
          >
            {s.label}
            {s.key === "hinweise" && offen ? (
              <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-white">
                {offen}
                <span className="sr-only"> neu</span>
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
      {offen === undefined && (
        <p role="alert" className="mt-4 text-sm font-semibold text-ink">
          Der Stand der Hinweise ist momentan nicht verfügbar. Bitte die Seite nochmals laden.
        </p>
      )}
    </>
  );
}

export function hinweisTitel(h: Hinweis) {
  if (h.art === "person") return h.gruende[0].titel;
  if (h.art === "woche") return wochenText(h.woche, h.ueblich).titel;
  return ratenText(h.tag).titel;
}

/** Eine Zeile oben in der Übersicht, nur wenn es neue Hinweise gibt; führt zur Unterseite. */
export function HinweisZeile({ offen }: { offen: Hinweis[] }) {
  const erster = offen[0];
  if (!erster) return null;
  return (
    <Link
      href="/admin/statistik/hinweise"
      className="mt-4 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-ink/10 transition hover:bg-ink/[0.03]"
    >
      <Info className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1">
        <strong className="text-ink">{offen.length === 1 ? "1 neuer Hinweis" : `${offen.length} neue Hinweise`}</strong>
        <span className="text-muted">
          {" · "}
          {hinweisTitel(erster)}{erster.art === "person" ? ` (${personTitel(erster.person)})` : ""}
          {offen.length > 1 ? " und weitere" : ""}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
