import { BLAU } from "./legende";
import { CircleCheck, Eye, Files, Info, Globe, KeyRound, Monitor, Server, Smartphone, Tablet, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { STUFE_TEXT, type GrundArt, type Stufe } from "../hinweise";
import { cn } from "@/lib/utils";

/** Art eines Hinweises: Symbol und Kachelfarbe (Farbe immer mit Symbol und Titel, nie allein). */
export const ART: Record<GrundArt | "woche" | "raten", { icon: LucideIcon; kachel: string }> = {
  jahre: { icon: Files, kachel: "bg-amber-100 text-amber-800" },
  passwort: { icon: KeyRound, kachel: "bg-orange-100 text-orange-800" },
  tempo: { icon: Zap, kachel: "bg-violet-100 text-violet-800" },
  rechenzentrum: { icon: Server, kachel: "bg-indigo-100 text-indigo-800" },
  ausland: { icon: Globe, kachel: "bg-sky-100 text-sky-800" },
  woche: { icon: TrendingUp, kachel: "bg-teal-100 text-teal-800" },
  raten: { icon: KeyRound, kachel: "bg-orange-100 text-orange-800" },
};

export function IconKachel({ art, gross }: { art: keyof typeof ART; gross?: boolean }) {
  const { icon: Icon, kachel } = ART[art];
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-2xl", kachel, gross ? "size-12" : "size-8 rounded-xl")} aria-hidden>
      <Icon className={gross ? "size-6" : "size-4"} />
    </span>
  );
}

const STUFE_STIL: Record<Stufe, { icon: LucideIcon; klasse: string }> = {
  familie: { icon: CircleCheck, klasse: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  anschauen: { icon: Eye, klasse: "bg-amber-50 text-amber-900 ring-amber-300" },
  offen: { icon: Info, klasse: "bg-slate-100 text-slate-700 ring-slate-200" },
};

/** Einschätzung als Abzeichen; «text» ersetzt den Standardtext (Wochen-Hinweis). */
export function StufePill({ stufe, text, klein }: { stufe: Stufe; text?: string; klein?: boolean }) {
  const { icon: Icon, klasse } = STUFE_STIL[stufe];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full font-bold ring-1", klasse, klein ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm")}>
      <Icon className={klein ? "size-3" : "size-4"} aria-hidden /> {text ?? STUFE_TEXT[stufe]}
    </span>
  );
}

/** Symbol des Geräts; «mini»: inline im Text, mit Titel (Haushalt: welches Gerät). */
export function GeraetIcon({ geraet, klein, mini, titel }: { geraet: string; klein?: boolean; mini?: boolean; titel?: string }) {
  const Icon = geraet === "handy" ? Smartphone : geraet === "tablet" ? Tablet : Monitor;
  if (mini)
    return (
      <span className="mr-1.5 inline-grid size-5 place-items-center rounded-full bg-ink/5 align-[-4px] text-ink" title={titel}>
        <Icon className="size-3" aria-hidden />
        {titel ? <span className="sr-only">{titel}:</span> : null}
      </span>
    );
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-ink/5 text-ink", klein ? "size-6" : "size-10")} aria-hidden>
      <Icon className={klein ? "size-3.5" : "size-5"} />
    </span>
  );
}

/**
 * Links, was auffällt (mit Erklärung), rechts, was dafür spricht, dass alles in Ordnung ist. «ersterIstTitel»: Der
 * erste Grund steht schon als Titel der Karte, hier nur noch seine Erklärung.
 */
export function Einordnung({
  gruende,
  dafuer,
  dafuerTitel = "Was für eine Lagerfamilie spricht",
  ersterIstTitel,
}: {
  gruende: { art: keyof typeof ART; titel: string; text: string }[];
  dafuer: string[];
  dafuerTitel?: string;
  ersterIstTitel?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl bg-amber-50/70 p-4 ring-1 ring-amber-200/70">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Was auffällt</p>
        {gruende.length ? (
          <ul className="mt-3 space-y-3">
            {gruende.map((g, i) => (
              <li key={g.titel} className="flex gap-3">
                <IconKachel art={g.art} />
                <span className="min-w-0 text-sm">
                  {ersterIstTitel && i === 0 ? null : <span className="block font-bold text-ink">{g.titel}</span>}
                  <span className={cn("block leading-relaxed", ersterIstTitel && i === 0 ? "text-ink" : "mt-0.5 text-ink/75")}>{g.text}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink/70">Nichts Ungewöhnliches.</p>
        )}
      </div>
      <div className="rounded-2xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200/70">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">{dafuerTitel}</p>
        {dafuer.length ? (
          <ul className="mt-3 space-y-2.5">
            {dafuer.map((d) => (
              <li key={d} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                {d}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink/70">Keine Angaben, die eindeutig dafür sprechen.</p>
        )}
      </div>
    </div>
  );
}

/** Überschrift und Inhalt eines Belegs (Grafik) in einer Karte. */
export function Beleg({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{titel}</p>
      {children}
    </div>
  );
}

/** Alle Lagerjahre als Streifen; blau, was die Person geöffnet hat. «klein»: ohne Beschriftung (Listen). */
export function JahreStreifen({ alle, geoeffnet, klein }: { alle: number[]; geoeffnet: number[]; klein?: boolean }) {
  const offen = new Set(geoeffnet);
  const anzahl = alle.filter((j) => offen.has(j)).length;
  if (klein)
    return (
      <div className="flex gap-px" role="img" aria-label={`${anzahl} von ${alle.length} Lagerjahren geöffnet`}>
        {alle.map((j) => (
          <div key={j} title={`Lager ${j}`} className="h-3 min-w-0 flex-1 rounded-[2px]" style={{ background: offen.has(j) ? BLAU : "rgb(15 23 42 / 0.08)" }} />
        ))}
      </div>
    );
  return (
    <div>
      <div className="flex gap-[2px]" role="img" aria-label={`${anzahl} von ${alle.length} Lagerjahren geöffnet`}>
        {alle.map((j) => (
          <div key={j} title={`Lager ${j}: ${offen.has(j) ? "geöffnet" : "nicht geöffnet"}`} className="h-7 min-w-0 flex-1 rounded-[4px]" style={{ background: offen.has(j) ? BLAU : "rgb(15 23 42 / 0.08)" }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-semibold tabular-nums text-muted">
        <span>{alle[0]}</span>
        <span>
          <strong className="text-ink">{anzahl}</strong> von {alle.length} Lagerjahren
        </span>
        <span>{alle.at(-1)}</span>
      </div>
    </div>
  );
}
