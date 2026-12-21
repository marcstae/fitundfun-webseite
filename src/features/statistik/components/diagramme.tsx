"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import { skala, vergleichsPunkte, verlauf, type Messwerte, type Punkt } from "../auswertung";
import { STUNDE, UHR } from "../formatierung";
import { kurzDatum, tageZwischen, tagPlus, zuerichTag, type Zeitraum } from "../zeitraum";
import { cn } from "@/lib/utils";

/** Tooltip über einer Stelle (Anteil 0–1 der Breite), am Rand nach innen geklappt. */
export function Tooltip({ links, children }: { links: number; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg",
        links < 0.2 ? "translate-x-0" : links > 0.8 ? "-translate-x-full" : "-translate-x-1/2"
      )}
      style={{ left: `${links * 100}%` }}
    >
      {children}
    </div>
  );
}

const REIHEN = [
  { feld: "besucher", name: "Besucher", farbe: "#2563eb" },
  { feld: "seitenaufrufe", name: "Seitenaufrufe", farbe: "#8546bf" },
  { feld: "downloads", name: "Downloads", farbe: "#007e70" },
  { feld: "freischaltungen", name: "Freischaltungen", farbe: "#bf500f" },
] as const;
type Feld = (typeof REIHEN)[number]["feld"];

const datum = (p: Punkt) => `${kurzDatum(p.tag)} ${p.tag.slice(0, 4)}`;
const zeitText = (p: Punkt, minuten: number) => p.zeit === undefined ? datum(p)
  : `${kurzDatum(p.tag)} ${UHR.format(p.zeit)}–${UHR.format(p.zeit + minuten * 60_000)}`;
const besuche = (p: Punkt) => `/admin/statistik/besucher?tag=${p.tag}${p.zeit === undefined ? "" : "&stunde=" + Number(STUNDE.format(p.zeit))}`;

export function Aktivitaet({ titel, zeitraum, daten, jetzt, vorher, aenderungen, kompakt = false }: {
  titel: string;
  zeitraum: Zeitraum;
  daten: Messwerte;
  jetzt: number;
  vorher?: { zeitraum: Zeitraum & { label: string }; daten: Messwerte };
  aenderungen?: { zeit: number; name: string }[];
  kompakt?: boolean;
}) {
  const router = useRouter();
  const [felder, setFelder] = React.useState<Feld[]>(kompakt ? ["besucher", "downloads"] : ["besucher"]);
  const [vergleich, setVergleich] = React.useState(false);
  const [tag, setTag] = React.useState("");
  const [zoom, setZoom] = React.useState<[number, number] | null>(null);
  const [aktiv, setAktiv] = React.useState<number | null>(null);
  const [start, setStart] = React.useState<number | null>(null);
  const startX = React.useRef(0);
  const [tipp, setTipp] = React.useState(false);
  const minuten = zeitraum.fenster?.minuten ?? (tag || zeitraum.key === "7" ? 60 : 0);
  const einheit = minuten === 60 ? "pro Stunde" : minuten ? `pro ${minuten} Minuten` : "pro Tag";

  const reihe = React.useMemo(() => {
    const auswahl = (z: Zeitraum) => {
      if (!tag) return { ...z, key: zeitraum.key };
      const datum = tagPlus(z.von, tageZwischen(zeitraum.von, tag));
      return { key: "tag", von: datum, bis: datum };
    };
    const alle = verlauf(daten, auswahl(zeitraum), jetzt);
    const davor = vorher && vergleich ? vergleichsPunkte(alle, verlauf(vorher.daten, auswahl(vorher.zeitraum), jetzt), minuten) : [];
    // PocketBase kennt pro Dokument nur die jeweils letzte Änderung.
    const marken = new Map<string | number, string[]>();
    for (const d of aenderungen ?? []) {
      const schritt = minuten * 60_000;
      const zeit = schritt ? Math.floor(d.zeit / schritt) * schritt : zuerichTag(new Date(d.zeit));
      marken.set(zeit, [...(marken.get(zeit) ?? []), d.name]);
    }
    return alle.map((p, i) => ({ ...p, vorher: davor[i], dokumente: marken.get(p.zeit ?? p.tag) }));
  }, [daten, zeitraum, jetzt, tag, vorher, vergleich, aenderungen, minuten]);

  const punkte = React.useMemo(() => zoom ? reihe.slice(zoom[0], zoom[1] + 1) : reihe, [reihe, zoom]);
  const n = punkte.length;
  const sichtbar = REIHEN.filter((r) => felder.includes(r.feld));
  const mitMarken = punkte.some((p) => p.dokumente);
  const p = aktiv === null ? null : punkte[aktiv];
  const von = start === null || aktiv === null ? 0 : Math.min(start, aktiv);
  const bis = start === null || aktiv === null ? 0 : Math.max(start, aktiv);
  const x = (i: number) => kompakt ? ((i + 0.5) / n) * 100 : n === 1 ? 50 : (i / (n - 1)) * 100;
  const stelle = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const anteil = (e.clientX - r.left) / r.width;
    return Math.max(0, Math.min(n - 1, kompakt ? Math.floor(anteil * n) : Math.round(anteil * (n - 1))));
  };
  function loesen() {
    setAktiv(null);
    setStart(null);
    setTipp(false);
  }
  function zurueck() {
    loesen();
    if (zoom) setZoom(null);
    else setTag("");
  }
  function oeffnen(punkt: Punkt) {
    if (punkt.zeit !== undefined) return router.push(besuche(punkt));
    loesen();
    setZoom(null);
    setTag(punkt.tag);
  }
  function vergroessern(a: number, b: number) {
    const ab = zoom?.[0] ?? 0;
    setZoom([ab + Math.min(a, b), ab + Math.max(a, b)]);
    loesen();
  }
  function taste(e: React.KeyboardEvent) {
    if (e.key === "Escape") return zurueck();
    if (e.key === "Enter" && p) {
      e.preventDefault();
      return bis > von ? vergroessern(von, bis) : oeffnen(p);
    }
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    setTipp(false);
    setStart(e.shiftKey ? start ?? aktiv : null);
    const rechts = e.key === "ArrowRight";
    const i = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : rechts ? (aktiv ?? -1) + 1 : (aktiv ?? n) - 1;
    setAktiv(Math.min(n - 1, Math.max(0, i)));
  }

  let spitze = { index: 0, wert: 0, farbe: "" };
  let max = 0;
  for (const { feld, farbe } of sichtbar) {
    punkte.forEach((p, i) => {
      if (p[feld] > spitze.wert) spitze = { index: i, wert: p[feld], farbe };
      max = Math.max(max, p[feld], p.vorher?.[feld] ?? 0);
    });
  }
  const achseY = skala(max);
  const oben = achseY.at(-1)!;
  const y = (wert: number) => 100 - (wert / oben) * 100;
  const schritte = n >= 9 ? 8 : n >= 5 ? 4 : Math.min(n - 1, 2);
  const teilung = schritte && n % schritte === 0 ? n : n - 1;
  const achseX = Array.from({ length: schritte + 1 }, (_, i) => i === schritte ? n - 1 : Math.round((i * teilung) / schritte));
  const beschriftung = zoom ? `${zeitText(punkte[0], minuten)} bis ${zeitText(punkte[n - 1], minuten)}` : tag ? datum(punkte[0]) : titel;
  const details = p ? (
    <>
      <p className="font-bold">{zeitText(p, minuten)}</p>
      {p.vorher ? <p className="mt-0.5 text-white/80">Davor · {zeitText(p.vorher, minuten)}</p> : null}
      <div className="mt-2 grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1">
        {p.vorher ? <><span /><span className="text-right text-white/80">Wert</span><span className="text-right text-white/80">Davor</span></> : null}
        {REIHEN.map(({ feld, name }) => (
          <React.Fragment key={feld}>
            <span>{name}</span>
            <strong className="text-right">{p[feld]}</strong>
            <span className="text-right text-white/80">{p.vorher?.[feld]}</span>
          </React.Fragment>
        ))}
      </div>
      {p.dokumente ? (
        <p className="mt-2 line-clamp-3 border-t border-white/20 pt-1 [overflow-wrap:anywhere]">
          {p.dokumente.length > 1 ? `${p.dokumente.length} Dokumente geändert` : `Geändert · ${p.dokumente[0]}`}
        </p>
      ) : null}
    </>
  ) : null;
  const aktion = minuten ? "Besuche der Stunde" : "Stunden anzeigen";
  return (
    <section className="@container mt-5 min-w-0 rounded-[1.5rem] border border-ink/10 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl text-ink">{kompakt ? titel : "Aktivität"}</h2>
          <p className="mt-1 text-sm font-semibold text-muted">
            {kompakt && !zoom ? "Schweizer Zeit" : beschriftung} · {einheit}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          {tag || zoom ? (
            <button type="button" className="inline-flex min-h-11 items-center gap-1.5 text-accent" onClick={zurueck}>
              <RotateCcw className="size-4" aria-hidden />{zoom ? "Zoom zurücksetzen" : `Zurück · ${titel}`}
            </button>
          ) : null}
          {vorher ? (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-muted">
              <input type="checkbox" checked={vergleich} onChange={(e) => setVergleich(e.target.checked)} className="size-4 accent-accent" />
              <span className="w-5 border-t-2 border-dashed" aria-hidden />{vorher.zeitraum.label}
            </label>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[0.9fr_1.1fr] gap-2 @xs:grid-cols-2 @xl:flex @xl:flex-wrap">
        {REIHEN.filter((r) => !kompakt || r.feld === "besucher" || r.feld === "downloads").map(({ feld, name, farbe }) => {
          const an = felder.includes(feld);
          return (
            <button key={feld} type="button" aria-pressed={an} disabled={an && felder.length === 1}
              className={cn("flex min-h-11 items-center gap-1 rounded-xl border px-1.5 text-xs font-bold @xs:gap-1.5 @xs:px-2 @sm:px-3 @sm:text-sm", an ? "border-current" : "border-ink/15 text-muted hover:border-ink/30")}
              style={an ? { color: farbe, backgroundColor: farbe + "0d" } : undefined}
              onClick={() => setFelder(an ? felder.filter((f) => f !== feld) : [...felder, feld])}>
              <span className="grid size-4 shrink-0 place-items-center rounded-[5px] border-2" style={{ borderColor: farbe, backgroundColor: an ? farbe : undefined }} aria-hidden>
                {an ? <Check className="size-3 text-white" strokeWidth={3} /> : null}
              </span>
              {name}
            </button>
          );
        })}
      </div>

      <div className="mt-10 ml-8 mr-1">
        <div
          tabIndex={0}
          role="group"
          aria-label={`${kompakt ? titel : "Aktivität"} ${einheit}. Pfeiltasten zeigen Werte, Umschalt und Pfeiltasten markieren, Enter öffnet die Auswahl, Escape geht zurück.`}
          onKeyDown={taste}
          onBlur={() => { if (!tipp) loesen(); }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            startX.current = e.clientX;
            setStart(stelle(e));
            setAktiv(stelle(e));
            setTipp(e.pointerType !== "mouse");
          }}
          onPointerMove={(e) => { if (e.isPrimary && (e.pointerType === "mouse" || start !== null)) setAktiv(stelle(e)); }}
          onPointerUp={(e) => {
            if (!e.isPrimary || start === null) return;
            const i = stelle(e);
            setStart(null);
            if (start !== i && Math.abs(e.clientX - startX.current) >= 6) return vergroessern(start, i);
            if (e.pointerType === "mouse") return oeffnen(punkte[i]);
            setAktiv(i);
          }}
          onPointerCancel={loesen}
          onPointerLeave={(e) => { if (e.pointerType === "mouse" && start === null) loesen(); }}
          className={cn("relative max-h-[max(10rem,45svh)] touch-pan-y cursor-crosshair select-none rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent", kompakt ? "h-52" : "h-60 @xl:h-72")}
        >
          {achseY.map((wert) => (
            <div key={wert} aria-hidden className="absolute inset-x-0 border-t border-ink/10" style={{ top: `${y(wert)}%` }}>
              <span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-xs tabular-nums text-muted">{wert}</span>
            </div>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {sichtbar.map(({ feld, farbe }) => {
              if (kompakt && feld === "besucher") {
                return <g key={feld} fill={farbe}>{punkte.map((d, i) => (
                  <rect key={i} x={x(i) - 40 / n} y={y(d[feld])} width={80 / n} height={100 - y(d[feld])} />
                ))}</g>;
              }
              const linie = punkte.map((d, i) => `${x(i)},${y(d[feld])}`).join(" ");
              return (
                <g key={feld} fill="none" strokeLinejoin="round" strokeLinecap="round">
                  {sichtbar.length === 1 && !kompakt ? <polygon points={`0,100 ${linie} 100,100`} fill={farbe} fillOpacity={0.08} /> : null}
                  {vergleich ? (
                    <path d={punkte.map((d, i) => d.vorher ? `${punkte[i - 1]?.vorher ? "L" : "M"}${x(i)},${y(d.vorher[feld])}` : "").join(" ")}
                      vectorEffect="non-scaling-stroke" stroke={farbe} opacity={0.6} strokeWidth={2} strokeDasharray="5 5" />
                  ) : null}
                  <polyline points={linie} vectorEffect="non-scaling-stroke" stroke={farbe} strokeWidth={kompakt ? 2 : 2.5} />
                </g>
              );
            })}
          </svg>
          {mitMarken ? punkte.map((d, i) => d.dokumente ? (
            <span key={i} className="absolute inset-y-0 border-l border-dashed border-amber-600/50" style={{ left: `${x(i)}%` }} aria-hidden>
              <span className="absolute -bottom-1 -left-px size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-amber-600 ring-2 ring-white" />
            </span>
          ) : null) : null}
          {spitze.wert ? (
            <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" aria-hidden
              style={{ top: `${y(spitze.wert)}%`, left: `${x(spitze.index)}%`, background: spitze.farbe }}>
              <strong className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md px-1.5 py-0.5 text-xs text-white" style={{ background: spitze.farbe }}>{spitze.wert}</strong>
            </span>
          ) : max === 0 ? (
            <span className="absolute inset-0 grid place-items-center text-center text-sm text-muted">Keine Werte für diese Auswahl</span>
          ) : null}
          {bis > von ? (
            <span className="absolute inset-y-0 border-x border-accent bg-accent/10" style={{ left: `${x(von)}%`, width: `${x(bis) - x(von)}%` }} aria-hidden />
          ) : null}
          {p && aktiv !== null ? (
            <>
              <div className="absolute inset-y-0 border-l border-ink/40" style={{ left: `${x(aktiv)}%` }} aria-hidden />
              {sichtbar.map(({ feld, farbe }) => (
                <span key={feld} className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" aria-hidden
                  style={{ left: `${x(aktiv)}%`, top: `${y(p[feld])}%`, background: farbe }} />
              ))}
              {!tipp ? (
                <div aria-hidden className={cn("pointer-events-none absolute top-0 z-10 w-52 max-w-full rounded-xl bg-ink px-3 py-2 text-xs tabular-nums text-white shadow-lg", x(aktiv) > 50 ? "left-0" : "right-0")}>
                  {details}
                </div>
              ) : null}
            </>
          ) : null}
          <p className="sr-only" aria-live="polite">
            {p ? [zeitText(p, minuten), ...REIHEN.map((r) => `${r.name} ${p[r.feld]}`), ...(p.dokumente ?? []),
              ...(p.vorher ? ["Davor", zeitText(p.vorher, minuten), ...REIHEN.map((r) => `${r.name} ${p.vorher?.[r.feld]}`)] : [])].join(", ") : ""}
          </p>
        </div>
        <div className="relative mt-3 h-9 text-xs tabular-nums text-muted" aria-hidden>
          {achseX.map((i, j) => (
            <span key={i} className={cn("absolute whitespace-nowrap", n === 1 ? "left-1/2 -translate-x-1/2 text-center" : j === 0 ? "left-0" : j === schritte ? "right-0 text-right" : "-translate-x-1/2 text-center",
              schritte === 8 && j % 2 ? "hidden @2xl:block" : schritte > 2 && j % (schritte / 2) ? "hidden @min-[18rem]:block" : "")}
              style={j && j < schritte ? { left: `${x(i)}%` } : undefined}>
              {minuten ? <span className="block font-semibold">{UHR.format(punkte[i].zeit)}</span> : null}
              <span className="@sm:hidden">{punkte[i].tag.slice(8)}.{punkte[i].tag.slice(5, 7)}.</span>
              <span className="hidden @sm:inline">{kurzDatum(punkte[i].tag)}</span>
              {!minuten && punkte[0].tag.slice(0, 4) !== punkte[n - 1].tag.slice(0, 4) ? <span className="block">{punkte[i].tag.slice(0, 4)}</span> : null}
            </span>
          ))}
        </div>
      </div>
      {tipp && p ? (
        <div className="mt-3 rounded-xl bg-ink p-3 text-sm tabular-nums text-white">
          {details}
          <div className="mt-3 flex items-center justify-between gap-2 text-xs font-bold">
            <button type="button" className="min-h-11 rounded-lg bg-white px-3 text-ink" onClick={() => oeffnen(p)}>{aktion} →</button>
            <button type="button" className="min-h-11 px-2" onClick={loesen}>Schliessen</button>
          </div>
        </div>
      ) : null}
      <div className="mt-2 flex min-h-8 flex-wrap items-center justify-between gap-2 text-xs text-muted">
        {!tipp ? (
          <span>
            <span className="pointer-coarse:hidden">{minuten ? "Stunde öffnen" : "Tag öffnen"}</span>
            <span className="hidden pointer-coarse:inline">Für Werte antippen</span> · Zum Zoomen ziehen
          </span>
        ) : null}
        {mitMarken ? (
          <span className="inline-flex items-center gap-2"><span className="size-2 rotate-45 rounded-[2px] bg-amber-600" aria-hidden />Letzte Dokumentänderung</span>
        ) : null}
        {tag ? <Link className="inline-flex min-h-11 items-center font-bold text-accent" href={`/admin/statistik/besucher?tag=${tag}`}>Alle Besuche des Tages →</Link> : null}
      </div>
      <Tabelle punkte={punkte} minuten={minuten} mitMarken={mitMarken} />
    </section>
  );
}

type Tabellenpunkt = Punkt & { vorher?: Punkt; dokumente?: string[] };

// Erst beim Aufklappen aufbauen. Das Fadenkreuz bewegt sich unabhängig von den unter Umständen vielen Zeilen.
const Tabelle = React.memo(function Tabelle({ punkte, minuten, mitMarken }: {
  punkte: Tabellenpunkt[];
  minuten: number;
  mitMarken: boolean;
}) {
  const [offen, setOffen] = React.useState(false);
  function zeile(p: Tabellenpunkt, davor = false) {
    return (
      <tr className={cn("@max-2xl:grid @max-2xl:gap-x-5 @max-2xl:gap-y-1 @max-2xl:py-2 @xs:@max-2xl:grid-cols-2", davor ? "text-muted" : "border-t border-ink/10")}>
        <th scope="row" className="text-left @max-2xl:col-span-full @2xl:py-2">
          {davor ? (
            <span className="font-normal">Davor · {zeitText(p, minuten)}</span>
          ) : (
            <Link prefetch={false} href={besuche(p)} className="inline-flex items-center underline decoration-ink/30 underline-offset-4 @max-2xl:min-h-11">{zeitText(p, minuten)}</Link>
          )}
        </th>
        {REIHEN.map(({ feld, name }) => (
          <td key={feld} data-name={name} className="@max-2xl:flex @max-2xl:items-center @max-2xl:justify-between @max-2xl:gap-1 @max-2xl:before:text-xs @max-2xl:before:text-muted @max-2xl:before:content-[attr(data-name)]">
            {p[feld]}
          </td>
        ))}
        {mitMarken ? <td className="col-span-full text-xs [overflow-wrap:anywhere] @2xl:pl-3">{p.dokumente?.join(", ")}</td> : null}
      </tr>
    );
  }
  return (
    <details onToggle={(e) => setOffen(e.currentTarget.open)} className="mt-2 border-t border-ink/10 pt-1 text-sm">
      <summary className="cursor-pointer py-3 font-bold text-ink">Als Tabelle</summary>
      {offen ? (
        <div className="max-h-[min(24rem,60svh)] overflow-auto">
          <table className="w-full text-right tabular-nums @max-2xl:block">
            <thead className="sticky top-0 bg-white text-xs text-muted @max-2xl:sr-only">
              <tr>
                <th className="py-2 text-left">{minuten ? "Uhrzeit" : "Tag"}</th>
                {REIHEN.map((r) => <th key={r.feld} className="pl-3">{r.name}</th>)}
                {mitMarken ? <th className="w-1/4 pl-3">Dokumentänderung</th> : null}
              </tr>
            </thead>
            <tbody className="@max-2xl:block">
              {punkte.map((d) => (
                <React.Fragment key={d.zeit ?? d.tag}>
                  {zeile(d)}
                  {d.vorher ? zeile(d.vorher, true) : null}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </details>
  );
});
