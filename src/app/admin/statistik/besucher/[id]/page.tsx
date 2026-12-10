import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Eye, Info, KeyRound, Lock, ShieldX } from "lucide-react";
import { pbRequest } from "@/lib/pb";
import {
  anbieter,
  DIREKT,
  geraetText,
  hinweise,
  jahreText,
  ortText,
  passwortText,
  pbZeit,
  seitenName,
  zeitspanne,
  zuerichTag,
  type BesucherDetail,
  type Spur,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Besucher" };

const LAND = new Intl.DisplayNames(["de-CH"], { type: "region" });
const TAG = new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
const UHR = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Zurich" });
/** Ab dieser Lücke im Verlauf steht die Pause dazwischen. */
const PAUSE_MIN = 10;

/** Alles zu einer Person (Besucher-Hash) aus der Statistik: Steckbrief, Dokumente, Zusammenhänge, Verlauf. */
export default async function BesucherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{16}$/.test(id)) notFound();
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (!pb.authStore.isValid) return null;
  let daten: BesucherDetail | null = null;
  try {
    daten = await pb.send<BesucherDetail>(`/api/statistik/besucher/${id}`, {});
  } catch (e) {
    if ((e as { status?: number })?.status === 404) notFound();
    console.error("fitundfun: Besucher nicht lesbar", e);
  }

  return (
    <div>
      <Link href="/admin/statistik/hinweise" className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
        <ArrowLeft className="size-4" aria-hidden /> Hinweise
      </Link>
      {daten ? (
        <Inhalt daten={daten} />
      ) : (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      )}
    </div>
  );
}

function Inhalt({ daten: { person: p, ereignisse, gleicheIp, zeitnah } }: { daten: BesucherDetail }) {
  const h = hinweise(p);
  const downloads = ereignisse.filter((e) => e.typ === "download");
  // Einstieg: erste Seite (mit Pfad, wie im Link aus einer Mail) oder erstes direkt geöffnetes Dokument.
  const erstes = ereignisse.find((e) => e.typ === "seite" || e.typ === "download");
  const einstieg = !erstes ? "–" : erstes.typ === "seite" ? `${seitenName(erstes.pfad)} (${erstes.pfad})` : erstes.name || "Gelöschtes Dokument";
  const woher = erstes?.herkunft === DIREKT ? "direkt, etwa Link aus einer Mail-App" : erstes?.herkunft ? `über ${erstes.herkunft}` : "";
  const herkuenfte = [...new Set(ereignisse.map((e) => e.herkunft).filter((x) => x && x !== erstes?.herkunft))];

  // Dokumente: je Dokument wie oft und wann, nach Lagerjahr (neueste zuerst).
  const proDokument = new Map<string, { spur: Spur; zeiten: string[] }>();
  for (const d of downloads) {
    const eintrag = proDokument.get(d.dokument) ?? { spur: d, zeiten: [] };
    eintrag.zeiten.push(d.created);
    proDokument.set(d.dokument, eintrag);
  }
  const dokumente = [...proDokument.values()].sort((a, b) => b.spur.jahr - a.spur.jahr || a.spur.name.localeCompare(b.spur.name, "de-CH"));

  // Verlauf nach Schweizer Tag, neueste Tage zuerst, innerhalb des Tages der Reihe nach.
  const tage = new Map<string, Spur[]>();
  for (const e of ereignisse) {
    const tag = zuerichTag(pbZeit(e.created));
    tage.set(tag, [...(tage.get(tag) ?? []), e]);
  }

  return (
    <>
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-accent">Besucher</p>
      <h1 className="camp-display mt-2 text-4xl text-ink sm:text-5xl">{ortText(p) || "Ort unbekannt"}</h1>
      <p className="mt-2 text-sm font-semibold text-muted">
        {[p.asn ? anbieter(p.asn) : "", geraetText(p), zeitspanne(p.erster, p.letzter)].filter(Boolean).join(" · ")}
      </p>
      {h.length ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Hinweise">
          {h.map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-ink ring-1 ring-ink/10">
              <Info className="size-3.5 text-accent" aria-hidden /> {t}
            </li>
          ))}
        </ul>
      ) : null}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Zahl titel="Seitenaufrufe" wert={ereignisse.filter((e) => e.typ === "seite").length} />
        <Zahl titel="Downloads" wert={downloads.length} />
        <Zahl titel="Dokumente" wert={proDokument.size} />
        <Zahl titel="Lagerjahre" wert={new Set(downloads.map((d) => d.jahr).filter(Boolean)).size} />
        <Zahl titel="Falsches Passwort" wert={p.fehlversuche} />
      </dl>

      <Kasten titel="Steckbrief">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Angabe titel="IP-Adresse" mono>{p.ip || "–"}</Angabe>
          <Angabe titel="Netz">{p.asn ? `${anbieter(p.asn)}${anbieter(p.asn).startsWith("AS") ? "" : ` (AS${p.asn})`}` : "–"}</Angabe>
          <Angabe titel="Ort">{[ortText(p), p.region.startsWith("CH-") ? LAND.of("CH") : ""].filter(Boolean).join(", ") || "–"}</Angabe>
          <Angabe titel="Gerät">{geraetText(p) || "–"}</Angabe>
          <Angabe titel="Erster Besuch">{zeitspanne(p.erster, p.erster)}</Angabe>
          <Angabe titel="Letzter Besuch">{zeitspanne(p.letzter, p.letzter)}</Angabe>
          <Angabe titel="Einstieg">
            {einstieg}
            {woher ? `, ${woher}` : ""}
            {herkuenfte.length ? ` (später auch ${herkuenfte.join(", ")})` : ""}
          </Angabe>
          <Angabe titel="Lagerpasswort">{passwortText(p)}</Angabe>
          <Angabe titel="Lagerjahre">{jahreText(p.jahre) || "–"}</Angabe>
          <div className="sm:col-span-2 lg:col-span-3">
            <Angabe titel="Browserkennung" mono klein>{p.ua || "–"}</Angabe>
          </div>
        </dl>
      </Kasten>

      <Kasten titel="Dokumente">
        {dokumente.length ? (
          <ul className="divide-y divide-ink/5">
            {dokumente.map(({ spur, zeiten }) => (
              <li key={spur.dokument} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                <span className="min-w-0 break-words">
                  <span className="font-semibold text-ink">{spur.name || "Gelöschtes Dokument"}</span>{" "}
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    {spur.jahr ? `Lager ${spur.jahr}` : ""}
                    {spur.sammlung === "dokumente_intern" ? (
                      <>
                        {spur.jahr ? " · " : ""}
                        <Lock className="size-3" aria-hidden /> geschützt
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="text-xs text-muted tabular-nums">
                  <strong className="text-sm text-ink">{zeiten.length}×</strong> {zeiten.map((z) => UHR.format(pbZeit(z)).slice(0, 5)).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Keine Downloads.</p>
        )}
      </Kasten>

      <Kasten titel="Zusammenhänge">
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-ink">Dieselben Dokumente innert einer Stunde</h3>
            {zeitnah.length ? (
              <ul className="mt-2 divide-y divide-ink/5">
                {zeitnah.map((z) => (
                  <Verweis key={z.besucher} id={z.besucher} titel={[ortText(z) || "Ort unbekannt", anbieter(z.asn)].filter(Boolean).join(" · ")}>
                    {z.dokumente} {z.dokumente === 1 ? "Dokument" : "Dokumente"} · {geraetText(z)} · {zeitspanne(z.erster, z.letzter)}
                  </Verweis>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Niemand.</p>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">Gleiche IP-Adresse</h3>
            {gleicheIp.length ? (
              <ul className="mt-2 divide-y divide-ink/5">
                {gleicheIp.map((g) => (
                  <Verweis key={g.besucher} id={g.besucher} titel={geraetText(g) || "Unbekanntes Gerät"}>
                    {g.anzahl} {g.anzahl === 1 ? "Ereignis" : "Ereignisse"} · {zeitspanne(g.erster, g.letzter)}
                  </Verweis>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Kein anderes Gerät.</p>
            )}
          </div>
        </div>
      </Kasten>

      <Kasten titel="Verlauf">
        <div className="space-y-6">
          {[...tage.entries()].reverse().map(([tag, liste]) => (
            <section key={tag}>
              <h3 className="text-sm font-bold text-ink">{TAG.format(new Date(`${tag}T12:00:00Z`))}</h3>
              <ol className="mt-2 border-l-2 border-ink/10">
                {liste.map((e, i) => {
                  const pause = i > 0 ? Math.round((pbZeit(e.created).getTime() - pbZeit(liste[i - 1].created).getTime()) / 60000) : 0;
                  return (
                    <li key={`${e.created}-${i}`}>
                      {pause >= PAUSE_MIN ? <p className="py-1.5 pl-4 text-xs font-semibold text-muted">{pause} Min. Pause</p> : null}
                      <Zeile e={e} />
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </Kasten>

    </>
  );
}

function Zeile({ e }: { e: Spur }) {
  const art = {
    seite: { icon: Eye, text: seitenName(e.pfad), farbe: "text-muted" },
    download: { icon: Download, text: e.name || "Gelöschtes Dokument", farbe: "text-accent" },
    freischaltung: { icon: KeyRound, text: "Lagerpasswort richtig", farbe: "text-emerald-700" },
    fehlversuch: { icon: ShieldX, text: "Lagerpasswort falsch", farbe: "text-amber-700" },
  }[e.typ];
  const Icon = art.icon;
  return (
    <p className="-ml-[9px] flex items-start gap-3 py-1 text-sm">
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-white">
        <Icon className={cn("size-4", art.farbe)} aria-hidden />
      </span>
      <span className="w-[4.5rem] shrink-0 font-mono text-xs leading-5 text-muted tabular-nums">{UHR.format(pbZeit(e.created))}</span>
      <span className="min-w-0 break-words text-ink">
        <span className={cn(e.typ !== "seite" && "font-semibold")}>{art.text}</span>
        {e.typ === "download" ? (
          <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-muted">
            {e.jahr ? `Lager ${e.jahr}` : ""}
            {e.sammlung === "dokumente_intern" ? <Lock className="size-3" aria-label="geschützt" /> : null}
          </span>
        ) : null}
        {e.herkunft ? <span className="ml-1.5 rounded-md bg-ink/5 px-1.5 py-0.5 text-xs font-semibold text-muted">{e.herkunft}</span> : null}
      </span>
    </p>
  );
}

function Zahl({ titel, wert }: { titel: string; wert: number }) {
  return (
    <div className="rounded-[1.25rem] border border-ink/10 bg-white p-4">
      <dt className="text-sm font-semibold text-muted">{titel}</dt>
      <dd className="mt-1 text-3xl font-bold text-ink">{wert}</dd>
    </div>
  );
}

function Verweis({ id, titel, children }: { id: string; titel: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={`/admin/statistik/besucher/${id}`} className="-mx-3 block rounded-xl px-3 py-2.5 hover:bg-ink/[0.03]">
        <span className="font-semibold text-ink underline decoration-ink/20 underline-offset-4">{titel}</span>
        <span className="block text-xs text-muted">{children}</span>
      </Link>
    </li>
  );
}

function Angabe({ titel, children, mono, klein }: { titel: string; children: React.ReactNode; mono?: boolean; klein?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold uppercase tracking-wide text-muted">{titel}</dt>
      <dd className={cn("mt-1 break-words font-semibold text-ink", mono && "font-mono", klein ? "text-xs font-normal" : "text-sm")}>{children}</dd>
    </div>
  );
}

function Kasten({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}
