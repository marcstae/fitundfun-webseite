import { CircleCheck, Eye, Files, Globe, Info, KeyRound, Monitor, Server, Smartphone, Tablet, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { anteile, GRENZEN, kurzDatum, pbZeit, seitenName, STUFE_TEXT, type GrundArt, type PasswortTag, type Spur, type Stufe, type Woche } from "@/lib/statistik";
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

export function GeraetIcon({ geraet, klein }: { geraet: string; klein?: boolean }) {
  const Icon = geraet === "handy" ? Smartphone : geraet === "tablet" ? Tablet : Monitor;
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
const ZEIT_TAG = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

/**
 * Zeitstrahl eines Besuchs in drei Spuren: Seiten, Downloads (geschützt dunkel, öffentlich hell), Lagerpasswort
 * (richtig grün, falsch gelb). Striche statt Punkte: Dichte Folgen bleiben als «Strichcode» lesbar.
 */
export function BesuchVerlauf({ ereignisse }: { ereignisse: Spur[] }) {
  if (!ereignisse.length) return null;
  const zeiten = ereignisse.map((e) => pbZeit(e.created).getTime());
  const [von, bis] = [Math.min(...zeiten), Math.max(...zeiten)];
  const x = (t: number) => (bis > von ? 2 + ((t - von) / (bis - von)) * 96 : 50);
  const format = bis - von > 20 * 3600e3 ? ZEIT_TAG : ZEIT;
  const spuren = [
    { titel: "Seiten", typen: ["seite"] },
    { titel: "Downloads", typen: ["download"] },
    { titel: "Lagerpasswort", typen: ["freischaltung", "fehlversuch"] },
  ];
  const marke = (e: Spur) =>
    e.typ === "seite"
      ? { farbe: "rgb(15 23 42 / 0.45)", text: seitenName(e.pfad) }
      : e.typ === "download"
        ? { farbe: e.sammlung === "dokumente_intern" ? BLAU : BLAU_HELL, text: `${e.name || "Gelöschtes Dokument"}${e.sammlung === "dokumente_intern" ? " (geschützt)" : ""}` }
        : e.typ === "freischaltung"
          ? { farbe: GUT, text: "Lagerpasswort richtig" }
          : { farbe: ACHTUNG, text: "Lagerpasswort falsch" };
  return (
    <div>
      <div className="grid grid-cols-[6.5rem_1fr] items-center gap-y-1.5 text-xs">
        {spuren.map((s) => (
          <div key={s.titel} className="contents">
            <span className="font-semibold text-muted">{s.titel}</span>
            <div className="relative h-5 rounded-full bg-ink/[0.04]">
              {ereignisse.map((e, i) =>
                s.typen.includes(e.typ) ? (
                  <span
                    key={i}
                    title={`${ZEIT_TAG.format(pbZeit(e.created))}: ${marke(e).text}`}
                    className="absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-full"
                    style={{ left: `${x(zeiten[i])}%`, background: marke(e).farbe }}
                  />
                ) : null
              )}
            </div>
          </div>
        ))}
        <span />
        <div className="flex justify-between text-[11px] font-semibold tabular-nums text-muted">
          <span>{format.format(von)}</span>
          {format.format(bis) !== format.format(von) ? <span>{format.format(bis)}</span> : null}
        </div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe="rgb(15 23 42 / 0.45)" text="Seite" eckig />
        <Legende farbe={BLAU} text="geschützter Download" eckig />
        <Legende farbe={BLAU_HELL} text="öffentlicher Download" eckig />
        <Legende farbe={GUT} text="Passwort richtig" eckig />
        <Legende farbe={ACHTUNG} text="Passwort falsch" eckig />
      </ul>
    </div>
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

/** Wie viele Personen wie viele Lagerjahre geöffnet haben; ab der Grenze in Achtung-Farbe (mit Legende). */
export function JahreVerteilung({ anzahlen }: { anzahlen: number[] }) {
  const max = Math.max(GRENZEN.jahre, ...anzahlen);
  const balken = Array.from({ length: max }, (_, i) => ({ jahre: i + 1, personen: anzahlen.filter((a) => a === i + 1).length }));
  const hoch = Math.max(1, ...balken.map((b) => b.personen));
  return (
    <div>
      <div className="flex h-36 items-end gap-1" role="img" aria-label={balken.map((b) => `${b.jahre} Lagerjahr${b.jahre === 1 ? "" : "e"}: ${b.personen} Personen`).join(", ")}>
        {balken.map((b) => (
          <div key={b.jahre} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${b.personen} ${b.personen === 1 ? "Person hat" : "Personen haben"} Dokumente aus ${b.jahre} Lagerjahr${b.jahre === 1 ? "" : "en"} geöffnet`}>
            {b.personen ? <span className="mb-1 text-center text-[11px] font-bold tabular-nums text-ink">{b.personen}</span> : null}
            <div className="rounded-t-[4px]" style={{ height: b.personen ? `${Math.max(4, (b.personen / hoch) * 100)}%` : "2px", background: b.personen ? (b.jahre >= GRENZEN.jahre ? ACHTUNG : BLAU) : "rgb(15 23 42 / 0.08)" }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 border-t border-ink/10 pt-1 text-[11px] font-semibold tabular-nums text-muted">
        {balken.map((b) => (
          <span key={b.jahre} className="min-w-0 flex-1 text-center">
            {b.jahre === 1 || b.jahre === max || b.jahre === GRENZEN.jahre ? b.jahre : ""}
          </span>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <Legende farbe={BLAU} text="Personen je Anzahl Lagerjahre" eckig />
        <Legende farbe={ACHTUNG} text={`ab ${GRENZEN.jahre} Lagerjahren gibt es einen Hinweis`} eckig />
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
        {unter ? <dd className="text-xs text-muted">{unter}</dd> : null}
      </div>
    </div>
  );
}
