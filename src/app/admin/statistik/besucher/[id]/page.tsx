import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Compass, Download, Eye, Files, KeyRound, Link2, Lock, LogIn, MapPin, Monitor, Network, ShieldX, Wifi, type LucideIcon } from "lucide-react";
import { Beleg, BesuchVerlauf, Einordnung, GeraetIcon, JahreStreifen, Kennzahl, StufePill } from "@/components/admin/statistik-hinweise";
import { pbRequest } from "@/lib/pb";
import {
  anbieter,
  browser,
  dafuer,
  DIREKT,
  einschaetzung,
  geraetName,
  gruende,
  jePerson,
  ortText,
  passwortText,
  pbZeit,
  personTitel,
  saisonJahr,
  seitenName,
  zeitspanne,
  zuerichTag,
  type BesucherDetail,
  type Spur,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Person" };

const LAND = new Intl.DisplayNames(["de-CH"], { type: "region" });
const TAG = new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
const UHR = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Zurich" });
/** So viele Ereignisse liefert die Detail-Abfrage höchstens (statistik.js, besucher). */
const VERLAUF_MAX = 2000;
/** Ab dieser Lücke im Verlauf steht die Pause dazwischen. */
const PAUSE_MIN = 10;

/** Alles zu einer Person (Besucher-Hash): Einschätzung, Belege, Gerät und Anschluss, Dokumente, Zusammenhänge, Verlauf. */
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
  const lager = await pb.collection("lager").getFullList<{ jahr: number }>({ fields: "jahr", sort: "jahr" }).catch(() => [] as { jahr: number }[]);
  // Nur Jahre mit einem Lager in der Datenbank, keine Lücken auffüllen.
  const jahreAlle = [...new Set(lager.map((l) => l.jahr))];

  return (
    <div>
      <Link href="/admin/statistik/hinweise" className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink">
        <ArrowLeft className="size-4" aria-hidden /> Hinweise
      </Link>
      {daten ? (
        <Inhalt daten={daten} jahreAlle={jahreAlle} />
      ) : (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      )}
    </div>
  );
}

const NICHT_ERFASST = "nicht erfasst";

function Inhalt({ daten: { person: p, ereignisse, gleicheIp, zeitnah }, jahreAlle }: { daten: BesucherDetail; jahreAlle: number[] }) {
  const g = gruende(p);
  const downloads = ereignisse.filter((e) => e.typ === "download");
  // Einstieg aus der Datenbank: erste Seite (Pfad, wie im Link aus einer Mail) oder erstes direkt geöffnetes Dokument
  // (Name). Nicht aus dem Verlauf, der zeigt höchstens die neuesten 2000 Ereignisse.
  const einstieg = !p.einstieg ? NICHT_ERFASST : p.einstieg.startsWith("/") ? `${seitenName(p.einstieg)} (${p.einstieg})` : p.einstieg;
  const woher = p.einstiegHerkunft === DIREKT ? "direkt, etwa Link aus einer Mail-App" : p.einstiegHerkunft ? `über ${p.einstiegHerkunft}` : "";
  // IP-Adressen löscht der Server am Saisonende (salzAufraeumen); Browser und Netz fehlen nur bei Einträgen vor E-17.
  const ipGeloescht = !p.ip && saisonJahr(zuerichTag(pbZeit(p.letzter))) < saisonJahr(zuerichTag());
  const lueckenhaft = (!p.ip && !ipGeloescht) || !p.ua || !p.asn;

  // Dokumente: je Dokument wie oft und wann, nach Lagerjahr (neueste zuerst).
  const proDokument = new Map<string, { spur: Spur; zeiten: string[] }>();
  for (const d of downloads) {
    const eintrag = proDokument.get(d.dokument) ?? { spur: d, zeiten: [] };
    eintrag.zeiten.push(d.created);
    proDokument.set(d.dokument, eintrag);
  }

  // Verlauf nach Schweizer Tag, neueste Tage zuerst, innerhalb des Tages der Reihe nach.
  const tage = new Map<string, Spur[]>();
  for (const e of ereignisse) {
    const tag = zuerichTag(pbZeit(e.created));
    tage.set(tag, [...(tage.get(tag) ?? []), e]);
  }
  const verwandt = jePerson([
    ...zeitnah.map((z) => ({ id: z.besucher, wer: personTitel(z), was: `hat innert einer Stunde ${z.dokumente === 1 ? "dasselbe Dokument" : `${z.dokumente} derselben Dokumente`} geladen`, wann: zeitspanne(z.erster, z.letzter) })),
    ...gleicheIp.map((z) => ({ id: z.besucher, wer: `${geraetName(z)} mit derselben IP-Adresse`, was: `${z.anzahl} ${z.anzahl === 1 ? "Ereignis" : "Ereignisse"}, anderes Gerät oder anderer Browser`, wann: zeitspanne(z.erster, z.letzter) })),
  ]);

  return (
    <>
      <div className="mt-6 flex items-start gap-4">
        <GeraetIcon geraet={p.geraet} />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Person</p>
          <h1 className="camp-display mt-1 text-3xl text-ink sm:text-4xl">{personTitel(p)}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StufePill stufe={einschaetzung(p)} />
            <span className="text-sm text-muted">{zeitspanne(p.erster, p.letzter)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <Einordnung gruende={g} dafuer={dafuer(p)} />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {/* Aus der Datenbank, nicht aus dem Verlauf: Der zeigt höchstens die neuesten 2000 Ereignisse. */}
        <Kennzahl icon={Eye} titel="Seiten angeschaut" wert={p.seiten} kachel="bg-slate-100 text-slate-700" />
        <Kennzahl icon={Download} titel="Downloads" wert={p.alleDownloads} unter="je Dokument und Tag" kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={Lock} titel="Geschützte Dokumente" wert={p.dokumente} kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={Files} titel="Aus Lagerjahren" wert={p.jahre ? new Set(p.jahre.split(",")).size : 0} kachel="bg-amber-100 text-amber-800" />
        <Kennzahl icon={KeyRound} titel="Falsche Passwörter" wert={p.fehlversuche} kachel="bg-orange-100 text-orange-800" />
      </dl>

      <Kasten titel="Auf einen Blick">
        <div className="space-y-6">
          {p.jahre && jahreAlle.length ? (
            <Beleg titel="Aus welchen Lagern geschützte Dokumente geöffnet wurden">
              <JahreStreifen alle={jahreAlle} geoeffnet={p.jahre.split(",").map(Number)} />
            </Beleg>
          ) : null}
          <Beleg titel="Ablauf des Besuchs">
            <BesuchVerlauf ereignisse={ereignisse} />
          </Beleg>
        </div>
      </Kasten>

      <Kasten titel="Gerät und Anschluss">
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <Angabe icon={Monitor} titel="Gerät">{geraetName(p)}</Angabe>
          <Angabe icon={Compass} titel="Browser">{browser(p.ua) || NICHT_ERFASST}</Angabe>
          <Angabe icon={MapPin} titel="Ort">{[ortText(p), p.region.startsWith("CH-") ? LAND.of("CH") : ""].filter(Boolean).join(", ") || NICHT_ERFASST}</Angabe>
          <Angabe icon={Wifi} titel="Internetanbieter">{p.asn ? `${anbieter(p.asn)}${anbieter(p.asn).startsWith("AS") ? "" : ` (AS${p.asn})`}` : NICHT_ERFASST}</Angabe>
          <Angabe icon={Network} titel="IP-Adresse" mono={!!p.ip}>{p.ip || (ipGeloescht ? "am Saisonende gelöscht" : NICHT_ERFASST)}</Angabe>
          <Angabe icon={LogIn} titel="Einstieg">{woher ? `${einstieg}, ${woher}` : einstieg}</Angabe>
          <Angabe icon={KeyRound} titel="Lagerpasswort">{passwortText(p)}</Angabe>
          <Angabe icon={Clock} titel="Erster Besuch">{zeitspanne(p.erster, p.erster)}</Angabe>
          <Angabe icon={Clock} titel="Letzter Besuch">{zeitspanne(p.letzter, p.letzter)}</Angabe>
        </dl>
        {lueckenhaft ? (
          <p className="mt-5 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">
            «Nicht erfasst»: Vor dem 10. Dezember 2026 speicherte die Statistik das nicht. Nachgetragen wurde es aus den Cloudflare-Protokollen, wo sich ein passender Eintrag fand, bei diesem Besuch nicht.
          </p>
        ) : null}
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer py-1 font-bold text-ink">Technische Angaben</summary>
          <dl className="mt-2 grid gap-3 text-xs">
            <div>
              <dt className="font-bold uppercase tracking-wide text-muted">Browserkennung</dt>
              <dd className="mt-0.5 break-words font-mono text-ink">{p.ua || NICHT_ERFASST}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase tracking-wide text-muted">Kennung in der Statistik</dt>
              <dd className="mt-0.5 font-mono text-ink">{p.besucher}</dd>
            </div>
          </dl>
        </details>
      </Kasten>

      <Kasten titel="Heruntergeladene Dokumente">
        {proDokument.size ? (
          <ul className="divide-y divide-ink/5">
            {[...proDokument.values()]
              .sort((x, y) => y.spur.jahr - x.spur.jahr || x.spur.name.localeCompare(y.spur.name, "de-CH"))
              .map(({ spur, zeiten }) => (
                <li key={spur.dokument} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-3 gap-y-1 py-2 sm:grid-cols-[5.5rem_1fr_auto]">
                  <span className="inline-flex w-fit rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-bold text-ink">{spur.jahr ? `Lager ${spur.jahr}` : "ohne Lager"}</span>
                  <span className="inline-flex min-w-0 items-center gap-2 break-words">
                    {spur.sammlung === "dokumente_intern" ? <Lock className="size-3.5 shrink-0 text-accent" aria-label="geschützt" /> : <Download className="size-3.5 shrink-0 text-muted" aria-label="öffentlich" />}
                    <span className="font-semibold text-ink">{spur.name || "Gelöschtes Dokument"}</span>
                  </span>
                  <span className="col-start-2 text-xs text-muted tabular-nums sm:col-start-auto">
                    <strong className="text-sm text-ink">{zeiten.length}×</strong> {zeiten.map((z) => UHR.format(pbZeit(z)).slice(0, 5)).join(", ")}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Keine Downloads.</p>
        )}
      </Kasten>

      <Kasten titel="Passende andere Besuche">
        {verwandt.length ? (
          <ul className="divide-y divide-ink/5">
            {verwandt.map((v) => (
              <li key={v.id}>
                <Link href={`/admin/statistik/besucher/${v.id}`} className="-mx-3 flex items-start gap-3 rounded-xl px-3 py-3 hover:bg-ink/[0.03]">
                  <Link2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0">
                    <span className="font-semibold text-ink underline decoration-ink/20 underline-offset-4">{v.wer}</span>
                    <span className="block text-sm text-muted">
                      {v.was} · {v.wann}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Niemand hat zur gleichen Zeit dieselben Dokumente geladen, und kein anderes Gerät nutzte dieselbe IP-Adresse.</p>
        )}
      </Kasten>

      <Kasten titel="Schritt für Schritt">
        {ereignisse.length >= VERLAUF_MAX ? <p className="mb-4 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">Der Verlauf zeigt die neuesten {VERLAUF_MAX} Ereignisse.</p> : null}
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
    seite: { icon: Eye, text: seitenName(e.pfad), farbe: "bg-slate-100 text-slate-600" },
    download: { icon: e.sammlung === "dokumente_intern" ? Lock : Download, text: e.name || "Gelöschtes Dokument", farbe: "bg-blue-100 text-blue-700" },
    freischaltung: { icon: KeyRound, text: "Lagerpasswort richtig", farbe: "bg-emerald-100 text-emerald-700" },
    fehlversuch: { icon: ShieldX, text: "Lagerpasswort falsch", farbe: "bg-amber-100 text-amber-800" },
  }[e.typ];
  const Icon = art.icon;
  return (
    <p className="-ml-[11px] flex items-start gap-3 py-1 text-sm">
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-white", art.farbe)}>
        <Icon className="size-3" aria-hidden />
      </span>
      <span className="w-[4.5rem] shrink-0 font-mono text-xs leading-5 text-muted tabular-nums">{UHR.format(pbZeit(e.created))}</span>
      <span className="min-w-0 break-words text-ink">
        <span className={cn(e.typ !== "seite" && "font-semibold")}>{art.text}</span>
        {e.typ === "download" && e.jahr ? <span className="ml-1.5 text-xs text-muted">Lager {e.jahr}</span> : null}
        {e.herkunft ? <span className="ml-1.5 rounded-md bg-ink/5 px-1.5 py-0.5 text-xs font-semibold text-muted">{e.herkunft}</span> : null}
      </span>
    </p>
  );
}

function Angabe({ icon: Icon, titel, children, mono }: { icon: LucideIcon; titel: string; children: string; mono?: boolean }) {
  const fehlt = children === NICHT_ERFASST;
  return (
    <div className="flex min-w-0 gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink/5 text-ink" aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-bold uppercase tracking-wide text-muted">{titel}</dt>
        <dd className={cn("mt-0.5 break-words text-sm font-semibold", fehlt ? "font-normal italic text-muted" : "text-ink", mono && "font-mono")}>{children}</dd>
      </div>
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
