import Link from "next/link";
import { ChevronDown, CircleCheck, Download, Eye, Files, Globe, Info, KeyRound, Lock, Monitor, Server, ShieldX, Smartphone, Tablet, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { anteile } from "@/features/statistik/auswertung";
import { ereignisZeilen, type Zeile } from "@/features/statistik/besucher";
import { pbZeit, seitenName } from "@/features/statistik/formatierung";
import { adresse, ALTE_ADRESSE, DIREKT } from "@/features/statistik/herkunft";
import { STUFE_TEXT, type GrundArt, type Stufe } from "@/features/statistik/hinweise";
import { type PasswortTag, type Spur, type Woche } from "@/features/statistik/typen";
import { kurzDatum, zuerichTag } from "@/features/statistik/zeitraum";
import { cn } from "@/lib/utils";

// Bausteine der Unterseite «Hinweise» und der Detailseite einer Person. Farben nach dataviz: Datenmarken in
// Slot 1 (Blau), Kontext grau; Status nur, wo die Farbe «gut» oder «Achtung» bedeutet, immer mit Symbol und Text.
const BLAU = "#257de0";
const BLAU_HELL = "#84b9f3"; // Stufe 250 derselben Rampe (ordinal, > 2:1 auf Weiss)
const GUT = "#0aac23";
const ACHTUNG = "#fbb315";
const HERKUNFT_FARBEN = ["#257de0", "#f47230", "#00b894"]; // Slots 1–3, geprüft (validate_palette.js)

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

const ZEIT = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
const SEKUNDEN = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Zurich" });
const TAG_LANG = new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
const STUNDE_MINUTE = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Zurich" });

/** «17 Min.», «5 Std. 24 Min.», «2 Tage». */
export const dauer = (minuten: number) =>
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
                <span key={i} title={`${ZEIT.format(pbZeit(e.created))} · ${spurMarke(e).text}`} className="absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-full" style={{ left: `${(tagesMinute(e.created) / 1440) * 100}%`, background: spurMarke(e).farbe }} />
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

/** Farbe und Text einer Marke im Verlauf (Detailseite) und im Zeitstrahl (Besuche). */
export function spurMarke(e: Spur): { farbe: string; text: string } {
  if (e.typ === "seite") return { farbe: "rgb(15 23 42 / 0.45)", text: seitenName(e.pfad) };
  if (e.typ === "download")
    return { farbe: e.sammlung === "dokumente_intern" ? BLAU : BLAU_HELL, text: `${e.name || "Gelöschtes Dokument"}${e.sammlung === "dokumente_intern" ? " (geschützt)" : ""}` };
  return e.typ === "freischaltung" ? { farbe: GUT, text: "Lagerpasswort richtig" } : { farbe: ACHTUNG, text: "Lagerpasswort falsch" };
}

export function VerlaufLegende() {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
      <Legende farbe="rgb(15 23 42 / 0.45)" text="Seite" eckig />
      <Legende farbe={BLAU} text="geschützter Download" eckig />
      <Legende farbe={BLAU_HELL} text="öffentlicher Download" eckig />
      <Legende farbe={GUT} text="Passwort richtig" eckig />
      <Legende farbe={ACHTUNG} text="Passwort falsch" eckig />
    </ul>
  );
}

function Legende({ farbe, rand, text, eckig }: { farbe: string; rand?: string; text: string; eckig?: boolean }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5", eckig ? "rounded-sm" : "rounded-full")} style={{ background: farbe, boxShadow: rand ? `inset 0 0 0 1.5px ${rand}` : undefined }} aria-hidden />
      {text}
    </li>
  );
}

/** Seitenaufrufe der letzten Wochen; die gemeldete Woche hervorgehoben, gestrichelt das Übliche. */
export function WochenSaeulen({ wochen, markiert, ueblich }: { wochen: Woche[]; markiert: string; ueblich: number }) {
  const i = wochen.findIndex((w) => w.montag === markiert);
  const reihe = wochen.slice(Math.max(0, i - 7), i + 3);
  const max = Math.max(1, ...reihe.map((w) => w.seitenaufrufe), ueblich);
  return (
    <div role="img" aria-label={`Seitenaufrufe je Woche; Woche ab ${kurzDatum(markiert)}: ${wochen[i]?.seitenaufrufe}, üblich etwa ${ueblich}`}>
      <div className="relative flex h-32 items-end gap-1.5">
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/30" style={{ bottom: `${(ueblich / max) * 100}%` }}>
          <span className="absolute -top-5 right-0 rounded bg-white px-1 text-[11px] font-semibold text-muted">üblich ≈ {ueblich}</span>
        </div>
        {reihe.map((w) => (
          <div key={w.montag} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`Woche ab ${kurzDatum(w.montag)}: ${w.seitenaufrufe} Seitenaufrufe`}>
            {w.montag === markiert ? <span className="mb-1 text-center text-xs font-bold tabular-nums text-ink">{w.seitenaufrufe}</span> : null}
            <div className="rounded-t-[4px]" style={{ height: `${Math.max(2, (w.seitenaufrufe / max) * 100)}%`, background: w.montag === markiert ? BLAU : "rgb(15 23 42 / 0.12)" }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between border-t border-ink/10 pt-1 text-[11px] font-semibold text-muted">
        <span>{kurzDatum(reihe[0].montag)}</span>
        <span>Wochen</span>
        <span>{kurzDatum(reihe.at(-1)!.montag)}</span>
      </div>
    </div>
  );
}

/** Ein Ganzes in Teilen (höchstens 3 Farben + «Andere» grau), mit Zahlen in der Legende. */
export function SegmentBalken({ teile }: { teile: { name: string; anzahl: number }[] }) {
  const oben = teile.slice(0, 3);
  const rest = teile.slice(3).reduce((s, t) => s + t.anzahl, 0);
  const alle = rest ? [...oben, { name: "Andere", anzahl: rest }] : oben;
  const summe = alle.reduce((s, t) => s + t.anzahl, 0) || 1;
  // Gerundet, aber zusammen genau 100 %.
  const prozent = anteile(alle.map((t) => t.anzahl));
  const farbe = (i: number) => (i < 3 ? HERKUNFT_FARBEN[i] : "rgb(15 23 42 / 0.25)");
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={alle.map((t) => `${t.name} ${t.anzahl}`).join(", ")}>
        {alle.map((t, i) => (
          <div key={t.name} title={`${t.name}: ${t.anzahl}`} style={{ width: `${(t.anzahl / summe) * 100}%`, background: farbe(i) }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {alle.map((t, i) => (
          <li key={t.name} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: farbe(i) }} aria-hidden />
            <span className="font-semibold text-ink">{t.name}</span> {t.anzahl} ({prozent[i]} %)
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Eine Zeile je Eintrag: Name, Balken, Zahl. */
export function MeterListe({ zeilen }: { zeilen: { name: string; anzahl: number }[] }) {
  const max = Math.max(1, ...zeilen.map((z) => z.anzahl));
  return (
    <ul className="space-y-1.5 text-xs">
      {zeilen.map((z) => (
        <li key={z.name} className="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-2">
          <span className="truncate font-semibold text-ink">{z.name}</span>
          <span className="h-2 rounded-r-[4px]" style={{ width: `${(z.anzahl / max) * 100}%`, background: BLAU }} />
          <span className="text-right font-bold tabular-nums text-ink">{z.anzahl}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Die letzten 30 Tage: Besucher je Tag (blau; davon über die alte Adresse orange) und darunter, an welchem Tag ein
 * Hinweis entstand (Symbol der Art). Klick auf einen Tag öffnet ihn im Reiter «Besucher».
 */
export function DreissigTage({ tage, marker }: { tage: { tag: string; besucher: number; alt: number }[]; marker: Map<string, (keyof typeof ART)[]> }) {
  const max = Math.max(1, ...tage.map((t) => t.besucher));
  const arten = [...new Set([...marker.values()].flat())];
  return (
    <div>
      <div className="flex h-36 items-end gap-[3px]">
        {tage.map((t) => (
          <Link
            key={t.tag}
            href={`/admin/statistik/besucher?tag=${t.tag}`}
            title={`${kurzDatum(t.tag)}: ${t.besucher} Besucher${t.alt ? `, ${t.alt} über die alte Adresse` : ""}${marker.get(t.tag)?.length ? ", mit Hinweis" : ""}`}
            className="group flex h-full min-w-0 flex-1 flex-col justify-end gap-[2px] rounded-t-[4px] hover:bg-ink/5"
          >
            {t.besucher - t.alt > 0 ? <span className={cn("block rounded-t-[3px] group-hover:opacity-80", t.alt && "rounded-t-none")} style={{ height: `${((t.besucher - t.alt) / max) * 100}%`, background: BLAU }} /> : null}
            {t.alt ? <span className="block rounded-t-[3px] group-hover:opacity-80" style={{ height: `${(t.alt / max) * 100}%`, background: HERKUNFT_FARBEN[1] }} /> : null}
            {!t.besucher ? <span className="block" style={{ height: "2px", background: "rgb(15 23 42 / 0.08)" }} /> : null}
          </Link>
        ))}
      </div>
      <div className="mt-1 flex gap-[3px] border-t border-ink/10 pt-1" aria-hidden>
        {tage.map((t) => {
          const m = marker.get(t.tag) ?? [];
          const Icon = m[0] ? ART[m[0]].icon : null;
          return (
            <span key={t.tag} className="flex min-w-0 flex-1 justify-center">
              {Icon ? (
                <span className={cn("grid size-4 place-items-center rounded-full", ART[m[0]].kachel)}>
                  <Icon className="size-2.5" />
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-semibold text-muted">
        <span>{kurzDatum(tage[0].tag)}</span>
        <span>heute</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe={BLAU} text="Besucher" eckig />
        <Legende farbe={HERKUNFT_FARBEN[1]} text="davon über die alte Adresse" eckig />
        {arten.length ? (
          <li className="inline-flex items-center gap-1.5">
            {arten.map((a) => {
              const Icon = ART[a].icon;
              return (
                <span key={a} className={cn("grid size-4 place-items-center rounded-full", ART[a].kachel)}>
                  <Icon className="size-2.5" aria-hidden />
                </span>
              );
            })}
            Hinweis an diesem Tag
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Lagerpasswort je Tag: richtig (unten, grün) und falsch (oben, gelb), mit 2px Abstand; «markiert» umrandet einen Tag. */
export function PasswortTage({ tage, markiert }: { tage: Pick<PasswortTag, "tag" | "richtig" | "falsch">[]; markiert?: string }) {
  const max = Math.max(1, ...tage.map((t) => t.richtig + t.falsch));
  const summe = tage.reduce((s, t) => ({ richtig: s.richtig + t.richtig, falsch: s.falsch + t.falsch }), { richtig: 0, falsch: 0 });
  return (
    <div>
      <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`Letzte 30 Tage: ${summe.richtig} richtig, ${summe.falsch} falsch`}>
        {tage.map((t) => (
          <div key={t.tag} className={cn("flex h-full min-w-0 flex-1 flex-col justify-end gap-[2px]", t.tag === markiert && "rounded-[4px] bg-ink/5 ring-1 ring-ink/30")} title={`${kurzDatum(t.tag)}: ${t.richtig} richtig, ${t.falsch} falsch`}>
            {t.falsch ? <div className="rounded-t-[3px]" style={{ height: `${(t.falsch / max) * 100}%`, background: ACHTUNG }} /> : null}
            {t.richtig ? <div className={t.falsch ? "" : "rounded-t-[3px]"} style={{ height: `${(t.richtig / max) * 100}%`, background: GUT }} /> : null}
            {!t.richtig && !t.falsch ? <div style={{ height: "2px", background: "rgb(15 23 42 / 0.08)" }} /> : null}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between border-t border-ink/10 pt-1 text-[11px] font-semibold text-muted">
        <span>{kurzDatum(tage[0].tag)}</span>
        <span>heute</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe={GUT} text={`richtig (${summe.richtig})`} eckig />
        <Legende farbe={ACHTUNG} text={`falsch (${summe.falsch})`} eckig />
      </ul>
    </div>
  );
}

/** Kennzahl mit Symbol in einer farbigen Kachel. */
export function Kennzahl({ icon: Icon, titel, wert, unter, kachel }: { icon: LucideIcon; titel: string; wert: React.ReactNode; unter?: string; kachel: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", kachel)} aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <dt className="text-sm font-semibold text-muted">{titel}</dt>
        <dd className="text-2xl font-bold tabular-nums text-ink">{wert}</dd>
        {unter ? <dd className="text-xs text-muted [overflow-wrap:anywhere]">{unter}</dd> : null}
      </div>
    </div>
  );
}
