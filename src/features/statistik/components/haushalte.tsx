import { GeraetIcon } from "./hinweise";
import { EreignisListe } from "./ereignisse";
import { spurMarke, VerlaufLegende } from "./legende";
import type { BesuchTag } from "../typen";
import Link from "next/link";
import { ChevronRight, Home, LogIn, TriangleAlert, Wifi } from "lucide-react";
import { haushalte } from "../besucher";
import { STUNDE, UHR, geraetName, herkunftOrt, pbZeit, personTitel, zeitspanne } from "../formatierung";
import { einstiegText, ALTE_ADRESSE, browser, herkunftName } from "../herkunft";
import { anbieter } from "../hinweise";
import { cn } from "@/lib/utils";

type Info = BesuchTag["besucher"][number];
const ohneInfo = (besucher: string): Info => ({ besucher, geraet: "", system: "", ort: "", region: "", land: "", asn: "", ua: "", ip: "" });

type Haus = ReturnType<typeof haushalte>[number];

/** Titel eines Haushalts: ein Gerät «iPhone aus Chur GR», mehrere «2 Geräte aus Windisch AG». */
function hausTitel(h: Haus, info: Map<string, Info>) {
  const erste = info.get(h.mitglieder[0].besucher) ?? ohneInfo(h.mitglieder[0].besucher);
  return h.mitglieder.length === 1 ? personTitel(erste) : [`${h.mitglieder.length} Geräte`, herkunftOrt(erste)].filter(Boolean).join(" ");
}

/** Eine Zeile je Haushalt über die Zeit des Tages (oder der Stunde); jede Marke ein Link zum Ereignis. */
export function Zeitstrahl({ haeuser, info, stunde, tag }: { haeuser: Haus[]; info: Map<string, Info>; stunde: number | null; tag: string }) {
  const zeiten = haeuser.flatMap((h) => h.ereignisse.map((e) => pbZeit(e.created).getTime()));
  const h = 3600e3;
  const von = Math.floor(Math.min(...zeiten) / h) * h;
  const bis = stunde !== null ? von + h : Math.max(von + h, Math.ceil((Math.max(...zeiten) + 1) / h) * h);
  const x = (t: number) => ((t - von) / (bis - von)) * 100;
  const stunden = Math.round((bis - von) / h);
  const schritt = stunden <= 8 ? 1 : stunden <= 16 ? 2 : 3;
  const marken =
    stunde !== null
      ? [0, 15, 30, 45, 60].map((m) => ({ t: von + m * 60e3, text: UHR.format(von + m * 60e3), uhr: false }))
      : Array.from({ length: Math.floor(stunden / schritt) + 1 }, (_, i) => ({ t: von + i * schritt * h, text: STUNDE.format(von + i * schritt * h), uhr: true }));
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,7.5rem)_1fr] gap-x-3 sm:grid-cols-[minmax(0,13rem)_1fr] xl:grid-cols-[minmax(0,17rem)_1fr]">
        <span />
        <div className="relative mb-1 h-5 text-[11px] font-semibold tabular-nums text-muted" aria-hidden>
          {/* Auf dem Handy nur jede zweite Marke und ohne «Uhr», sonst überlappen sie. */}
          {marken.map((m, i) => (
            <span
              key={m.t}
              className={cn("absolute whitespace-nowrap", i === 0 ? "" : i === marken.length - 1 ? "-translate-x-full" : "-translate-x-1/2", i % 2 && i !== marken.length - 1 && "max-sm:hidden")}
              style={{ left: `${x(m.t)}%` }}
            >
              {m.text}
              {m.uhr ? <span className="max-sm:hidden"> Uhr</span> : null}
            </span>
          ))}
        </div>
        {haeuser.map((haus) => {
          const geraete = haus.mitglieder.map((m) => (info.get(m.besucher) ?? ohneInfo(m.besucher)).geraet);
          return (
            <div key={haus.schluessel} className="group col-span-2 grid grid-cols-subgrid items-center rounded-lg py-0.5 hover:bg-ink/[0.03]">
              <a href={`#b-${haus.schluessel}`} className="flex min-w-0 items-center gap-1.5 pl-1 text-xs font-semibold text-ink">
                <span className="flex shrink-0 -space-x-1.5">
                  {geraete.slice(0, 3).map((g, i) => (
                    <GeraetIcon key={i} geraet={g} klein />
                  ))}
                </span>
                <span className="truncate group-hover:underline">{hausTitel(haus, info)}</span>
              </a>
              <span className="relative block h-6 rounded-full bg-ink/[0.04]">
                {marken.map((m) => <span key={m.t} className="absolute inset-y-0 border-l border-ink/[0.06]" style={{ left: `${x(m.t)}%` }} aria-hidden />)}
                {haus.ereignisse.map((e, i) => {
                  const t = pbZeit(e.created).getTime();
                  return (
                    <a key={i} href={`#e-${e.id}`} title={`${UHR.format(t)} · ${spurMarke(e).text}`} className="absolute inset-y-0 flex w-2.5 -translate-x-1/2 justify-center hover:scale-x-150" style={{ left: `${x(t)}%` }}>
                      <span className="my-1 w-[3px] rounded-full" style={{ background: spurMarke(e).farbe }} />
                      <span className="sr-only">{`${UHR.format(t)} ${spurMarke(e).text}`}</span>
                    </a>
                  );
                })}
              </span>
            </div>
          );
        })}
      </div>
      <VerlaufLegende />
      {stunde === null ? null : (
        <p className="mt-2 text-xs text-muted">
          Nur {stunde}–{stunde + 1} Uhr.{" "}
          <Link href={`/admin/statistik/besucher?tag=${tag}`} className="font-bold text-ink underline decoration-ink/20 underline-offset-4">
            Ganzer Tag
          </Link>
        </p>
      )}
    </div>
  );
}

/** Ein Haushalt: Geräte (je mit Browser und Link zu allen Einzelheiten), Ort, Netz, Einstieg mit ganzer Adresse, Verlauf. */
export function Haushalt({ haus, info, hinweis }: { haus: Haus; info: Map<string, Info>; hinweis: boolean }) {
  const mitglieder = haus.mitglieder.map((m) => ({ ...m, b: info.get(m.besucher) ?? ohneInfo(m.besucher) }));
  const erste = mitglieder[0].b;
  const einstieg = haus.ereignisse.find((e) => e.typ === "seite" || e.typ === "download");
  const geraete = mitglieder.length > 1 ? new Map(mitglieder.map((m) => [m.besucher, { geraet: m.b.geraet, name: `${geraetName(m.b)}${browser(m.b.ua) ? `, ${browser(m.b.ua)}` : ""}` }])) : undefined;
  return (
    <article className="rounded-2xl border border-ink/10 p-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 wrap-anywhere font-semibold text-ink">
            {mitglieder.length > 1 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-900 ring-1 ring-sky-200">
                <Home className="size-3" aria-hidden /> Haushalt
              </span>
            ) : null}
            {hausTitel(haus, info)}
            {hinweis ? (
              <Link href="/admin/statistik/hinweise" className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900 ring-1 ring-amber-300">
                <TriangleAlert className="size-3" aria-hidden /> Hinweis
              </Link>
            ) : null}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
            <span>{zeitspanne(haus.erster, haus.letzter)}</span>
            {erste.asn ? (
              <span className="inline-flex items-center gap-1">
                <Wifi className="size-3" aria-hidden /> {anbieter(erste.asn)}
              </span>
            ) : null}
            {erste.ip ? <span className="font-mono">{erste.ip}</span> : null}
          </p>
          {einstieg ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <LogIn className="size-3" aria-hidden /> Einstieg <span className="break-all font-mono text-ink">{einstiegText(einstieg.host, einstieg.pfad, einstieg.name || "Gelöschtes Dokument")}</span>
              {einstieg.herkunft && <span className="break-all">{herkunftName(einstieg.herkunft)}</span>}
              {einstieg.host === ALTE_ADRESSE ? <span className="rounded-md bg-orange-50 px-1.5 py-0.5 font-bold text-orange-800 ring-1 ring-orange-200">alte Adresse, weitergeleitet</span> : null}
            </p>
          ) : null}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {mitglieder.map((m) => (
          <li key={m.besucher}>
            <Link href={`/admin/statistik/besucher/${m.besucher}`} className="inline-flex items-center gap-2 rounded-xl py-1 pl-1 pr-3 text-xs font-semibold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
              <GeraetIcon geraet={m.b.geraet} klein />
              {geraetName(m.b)}
              {browser(m.b.ua) ? <span className="font-normal text-muted">{browser(m.b.ua)}</span> : null}
              <ChevronRight className="size-3.5 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <EreignisListe ereignisse={haus.ereignisse} geraete={geraete} />
      </div>
    </article>
  );
}
