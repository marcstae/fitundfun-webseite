import { GeraetIcon } from "./hinweise";
import { spurMarke, VerlaufLegende } from "./legende";
import Link from "next/link";
import { ChevronDown, Download, Eye, KeyRound, Lock, ShieldX, type LucideIcon } from "lucide-react";
import { ereignisZeilen, type Zeile } from "../besucher";
import { TAG_LANG, UHR, pbZeit, seitenName } from "../formatierung";
import { adresse, ALTE_ADRESSE, DIREKT } from "../herkunft";
import { type Spur } from "../typen";
import { kurzDatum, zuerichTag } from "../zeitraum";
import { cn } from "@/lib/utils";

const SEKUNDEN = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Zurich" });
const STUNDE_MINUTE = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Zurich" });

/** «17 Min.», «5 Std. 24 Min.», «2 Tage». */
const dauer = (minuten: number) =>
  minuten < 60 ? `${minuten} Min.` : minuten < 1440 ? `${Math.floor(minuten / 60)} Std.${minuten % 60 ? ` ${minuten % 60} Min.` : ""}` : `${Math.round(minuten / 1440)} Tage`;

const ZEILE_ART: Record<Exclude<Zeile["art"], "pause">, { icon: LucideIcon; farbe: string }> = {
  seite: { icon: Eye, farbe: "bg-slate-100 text-slate-600" },
  download: { icon: Download, farbe: "bg-blue-100 text-blue-700" },
  freischaltung: { icon: KeyRound, farbe: "bg-emerald-100 text-emerald-700" },
  fehlversuch: { icon: ShieldX, farbe: "bg-amber-100 text-amber-800" },
};

const wasText = (e: Spur) =>
  e.typ === "seite" ? seitenName(e.pfad) : e.typ === "download" ? e.name || "Gelöschtes Dokument" : e.typ === "freischaltung" ? "Lagerpasswort richtig" : "Lagerpasswort falsch";

/**
 * Verlauf als einheitliche Liste, eine Zeile je Ereignis, neueste zuoberst (auch über Tage hinweg): Uhrzeit auf die
 * Sekunde, Art, was, Lager, Herkunft, alte Adresse. Gleiches direkt hintereinander steht als «2×» in einer Zeile.
 * Jede Zeile klappt auf: ganze URL je Abruf. «geraete»: bei einem Haushalt das Gerät je Zeile. «max»: die neuesten.
 */
export function EreignisListe({
  ereignisse,
  geraete,
  mitTagen,
  max,
}: {
  ereignisse: (Spur & { besucher?: string })[];
  geraete?: Map<string, { geraet: string; name: string }>;
  mitTagen?: boolean;
  max?: number;
}) {
  const alle = ereignisZeilen(ereignisse).reverse();
  const zeilen = max ? alle.slice(0, max) : alle;
  // Tag je Zeile (Pausen ohne) und ob davor ein anderer Tag stand: dort die Überschrift.
  const tage = zeilen.map((z) => (z.art === "pause" ? "" : zuerichTag(pbZeit(z.ereignisse.at(-1)!.created))));
  const neu = tage.map((t, i) => !!t && t !== tage.slice(0, i).findLast((x) => x));
  return (
    <ol className="border-l-2 border-ink/10 pl-3">
      {zeilen.map((z, i) => {
        if (z.art === "pause")
          return (
            <li key={`p${i}`} className="py-1 pl-1 text-[11px] font-semibold text-muted">
              {dauer(z.minuten)} Pause
            </li>
          );
        const [erste, letzte] = [z.ereignisse[0], z.ereignisse.at(-1)!];
        const neuerTag = mitTagen && neu[i];
        const { icon: Icon, farbe } = ZEILE_ART[z.art];
        const zeit = SEKUNDEN.format(pbZeit(letzte.created));
        const geschuetzt = z.art === "download" && erste.sammlung === "dokumente_intern";
        const alt = z.ereignisse.some((e) => e.host === ALTE_ADRESSE);
        const geraet = geraete && erste.besucher ? geraete.get(erste.besucher) : undefined;
        const text = wasText(erste);
        return (
          <li key={`z${i}`} className="scroll-mt-28">
            {/* Ein Anker je Ereignis (Marke im Zeitstrahl), auch wenn mehrere Seiten eine Zeile sind. */}
            {z.ereignisse.map((e, k) => (e.id ? <span key={k} id={`e-${e.id}`} className="block scroll-mt-28" /> : null))}
            {neuerTag ? <p className="-ml-3 mb-1 mt-3 pl-3 text-xs font-bold uppercase tracking-wide text-ink first:mt-0">{TAG_LANG.format(pbZeit(letzte.created))}</p> : null}
            <details className="group/z rounded-xl [li:has(>span:target)_&]:bg-amber-50 [li:has(>span:target)_&]:ring-1 [li:has(>span:target)_&]:ring-amber-300">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl py-1 pr-2 hover:bg-ink/[0.03] [&::-webkit-details-marker]:hidden">
                <span className={cn("-ml-[23px] grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-white", farbe)} aria-hidden>
                  {geschuetzt ? <Lock className="size-3" /> : <Icon className="size-3" />}
                </span>
                <span className="w-[4.25rem] shrink-0 font-mono text-xs tabular-nums text-muted">{zeit}</span>
                <span className="min-w-0 flex-1 text-sm text-ink">
                  {geraet ? <GeraetIcon geraet={geraet.geraet} mini titel={geraet.name} /> : null}
                  <span className={cn(z.art !== "seite" && "font-semibold")}>{text}</span>
                  {z.art === "download" && erste.jahr ? <span className="ml-1.5 text-xs text-muted">Lager {erste.jahr}</span> : null}
                  {z.ereignisse.length > 1 ? <span className="ml-1.5 text-xs font-bold text-muted">{z.ereignisse.length}×</span> : null}
                  {erste.herkunft ? <span className="ml-1.5 rounded-md bg-ink/5 px-1.5 py-0.5 text-[11px] font-semibold text-muted">{erste.herkunft}</span> : null}
                  {alt ? <span className="ml-1.5 rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-bold text-orange-800 ring-1 ring-orange-200">alte Adresse</span> : null}
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted transition group-open/z:rotate-180" aria-hidden />
              </summary>
              <ul className="mb-2 ml-[4.75rem] mt-1 space-y-1.5 rounded-lg bg-ink/[0.03] p-3 text-xs">
                {z.ereignisse.slice(0, 50).map((e, k) => (
                  <li key={k} className="grid gap-x-3 sm:grid-cols-[4.5rem_1fr]">
                    <span className="font-mono tabular-nums text-muted">{SEKUNDEN.format(pbZeit(e.created))}</span>
                    <span className="min-w-0 break-words">
                      <span className="font-semibold text-ink">{wasText(e)}</span>
                      {e.typ === "download" ? <span className="text-muted"> · {e.sammlung === "dokumente_intern" ? "geschützt" : "öffentlich"}{e.jahr ? ` · Lager ${e.jahr}` : ""}</span> : null}
                      {e.herkunft ? <span className="text-muted"> · {e.herkunft === DIREKT ? "direkt (Mail-App, Lesezeichen)" : `über ${e.herkunft}`}</span> : null}
                      {e.host && (e.pfad || e.typ === "seite") ? <span className="mt-0.5 block font-mono text-[11px] text-muted">{adresse(e.host, e.pfad)}</span> : null}
                    </span>
                  </li>
                ))}
                {z.ereignisse.length > 50 ? <li className="text-muted">… und {z.ereignisse.length - 50} weitere</li> : null}
              </ul>
            </details>
          </li>
        );
      })}
      {max && alle.length > max ? <li className="py-1 pl-1 text-xs text-muted">… und {alle.length - max} ältere Zeilen</li> : null}
    </ol>
  );
}

/** Minuten seit Mitternacht (Schweizer Zeit) für die Lage im Tag. */
const tagesMinute = (zeit: string) => {
  const [h, m] = STUNDE_MINUTE.format(pbZeit(zeit)).split(":").map(Number);
  return h * 60 + m;
};

/**
 * «Besuche nach Tag»: je Tag (neueste zuoberst) eine Spur über 24 Stunden mit den Ereignissen und den Zahlen dazu.
 * Zeigt, wann und wie oft jemand wiederkam. Klick auf den Tag öffnet ihn im Reiter «Besucher».
 */
export function TageZeilen({ ereignisse, besucher }: { ereignisse: Spur[]; besucher: string }) {
  const je = Map.groupBy(ereignisse, (e) => zuerichTag(pbZeit(e.created)));
  const tage = [...je.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <div>
      <div className="grid grid-cols-[6.5rem_1fr] gap-x-3 sm:grid-cols-[6.5rem_1fr_11rem]">
        <span />
        <div className="relative mb-1 h-4 text-[11px] font-semibold tabular-nums text-muted" aria-hidden>
          {[0, 6, 12, 18, 24].map((h) => (
            <span key={h} className={cn("absolute", h === 0 ? "" : h === 24 ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${(h / 24) * 100}%` }}>
              {h}
            </span>
          ))}
        </div>
        <span className="hidden sm:block" />
        {tage.map(([tag, liste]) => (
          <div key={tag} className="contents">
            <Link href={`/admin/statistik/besucher?tag=${tag}#b-${besucher}`} className="py-1 text-xs font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
              {kurzDatum(tag)}
            </Link>
            <span className="relative my-1 block h-5 rounded-full bg-ink/[0.04]">
              {[6, 12, 18].map((h) => <span key={h} className="absolute inset-y-0 border-l border-ink/[0.07]" style={{ left: `${(h / 24) * 100}%` }} aria-hidden />)}
              {liste.map((e, i) => (
                <span key={i} title={`${UHR.format(pbZeit(e.created))} · ${spurMarke(e).text}`} className="absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-full" style={{ left: `${(tagesMinute(e.created) / 1440) * 100}%`, background: spurMarke(e).farbe }} />
              ))}
            </span>
            <span className="col-start-2 mb-1 flex gap-3 text-[11px] font-semibold tabular-nums text-muted sm:col-start-auto sm:mb-0 sm:items-center">
              <span className="inline-flex items-center gap-1"><Eye className="size-3" aria-hidden />{liste.filter((e) => e.typ === "seite").length}</span>
              <span className="inline-flex items-center gap-1"><Download className="size-3" aria-hidden />{liste.filter((e) => e.typ === "download").length}</span>
              <span className="inline-flex items-center gap-1"><KeyRound className="size-3" aria-hidden />{liste.filter((e) => e.typ === "freischaltung").length}/{liste.filter((e) => e.typ === "fehlversuch").length}</span>
            </span>
          </div>
        ))}
      </div>
      <VerlaufLegende />
    </div>
  );
}
