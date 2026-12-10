import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Compass, Download, Eye, Files, Home, KeyRound, Lock, LogIn, MapPin, Monitor, Network, Wifi, type LucideIcon } from "lucide-react";
import { AnkerOeffnen } from "@/components/admin/statistik";
import { Beleg, Einordnung, EreignisListe, GeraetIcon, JahreStreifen, Kennzahl, StufePill, TageZeilen } from "@/components/admin/statistik-hinweise";
import { pbRequest } from "@/lib/pb";
import {
  ALTE_ADRESSE,
  anbieter,
  browser,
  dafuer,
  DIREKT,
  einschaetzung,
  einstiegText,
  geraetName,
  gruende,
  ortText,
  passwortText,
  pbZeit,
  personTitel,
  saisonJahr,
  zeitspanne,
  zuerichTag,
  type BesucherDetail,
  type Spur,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Person" };

const LAND = new Intl.DisplayNames(["de-CH"], { type: "region" });
const UHR = new Intl.DateTimeFormat("de-CH", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Zurich",
});
/** So viele Ereignisse liefert die Detail-Abfrage höchstens (statistik.js, besucher). */
const VERLAUF_MAX = 2000;

/** Alles zu einer Person (Besucher-Hash): Einschätzung, Besuche nach Tag, Dokumente, Gerät, Haushalt, Verlauf. */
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
  const lager = await pb
    .collection("lager")
    .getFullList<{ jahr: number }>({ fields: "jahr", sort: "jahr" })
    .catch(() => [] as { jahr: number }[]);
  // Nur Jahre mit einem Lager in der Datenbank, keine Lücken auffüllen.
  const jahreAlle = [...new Set(lager.map((l) => l.jahr))];
  const zurueck = daten ? `/admin/statistik/besucher?tag=${zuerichTag(pbZeit(daten.person.letzter))}#b-${id}` : "/admin/statistik/besucher";

  return (
    <div>
      <AnkerOeffnen />
      <Link
        href={zurueck}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Besucher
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

function Inhalt({ daten: { person: p, ereignisse, gleicheIp }, jahreAlle }: { daten: BesucherDetail; jahreAlle: number[] }) {
  // IP-Adressen löscht der Server am Saisonende (salzAufraeumen); Browser und Netz fehlen nur bei Einträgen vor E-17.
  const ipGeloescht = !p.ip && saisonJahr(zuerichTag(pbZeit(p.letzter))) < saisonJahr(zuerichTag());
  const lueckenhaft = (!p.ip && !ipGeloescht) || !p.ua || !p.asn;
  const woher = p.einstiegHerkunft === DIREKT ? "direkt, etwa Link aus einer Mail-App" : p.einstiegHerkunft ? `über ${p.einstiegHerkunft}` : "";
  // Dokumente: je Dokument wie oft und wann, nach Lagerjahr (neueste zuerst).
  const proDokument = new Map<string, { spur: Spur; zeiten: string[] }>();
  for (const d of ereignisse.filter((e) => e.typ === "download")) {
    const eintrag = proDokument.get(d.dokument) ?? { spur: d, zeiten: [] };
    eintrag.zeiten.push(d.created);
    proDokument.set(d.dokument, eintrag);
  }

  return (
    <>
      <div className="mt-6 flex items-start gap-4">
        <GeraetIcon geraet={p.geraet} />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Person</p>
          <h1 className="camp-display mt-1 text-3xl text-ink sm:text-4xl">{personTitel(p)}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {p.dokumente || p.freischaltungen || p.fehlversuche ? <StufePill stufe={einschaetzung(p)} /> : null}
            <span className="text-sm text-muted">{zeitspanne(p.erster, p.letzter)}</span>
          </div>
          {p.einstieg ? (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted">
              <LogIn className="size-4" aria-hidden /> Einstieg{" "}
              <span className="break-all font-mono text-ink">{einstiegText(p.einstiegHost, p.einstiegPfad, p.einstieg)}</span>
              {woher ? <span>{woher}</span> : null}
              {p.einstiegHost === ALTE_ADRESSE ? (
                <span className="rounded-md bg-orange-50 px-1.5 py-0.5 text-xs font-bold text-orange-800 ring-1 ring-orange-200">
                  alte Adresse, weitergeleitet
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>

      {gruende(p).length || p.dokumente || p.freischaltungen ? (
        <div className="mt-6">
          <Einordnung gruende={gruende(p)} dafuer={dafuer(p)} />
        </div>
      ) : null}

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {/* Aus der Datenbank, nicht aus dem Verlauf: Der zeigt höchstens die neuesten 2000 Ereignisse. */}
        <Kennzahl icon={Eye} titel="Seiten angeschaut" wert={p.seiten} kachel="bg-slate-100 text-slate-700" />
        <Kennzahl icon={Download} titel="Downloads" wert={p.alleDownloads} unter="je Dokument und Tag" kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={Lock} titel="Geschützte Dokumente" wert={p.dokumente} kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={Files} titel="Aus Lagerjahren" wert={p.jahre ? new Set(p.jahre.split(",")).size : 0} kachel="bg-amber-100 text-amber-800" />
        <Kennzahl icon={KeyRound} titel="Falsche Passwörter" wert={p.fehlversuche} kachel="bg-orange-100 text-orange-800" />
      </dl>

      <Kasten titel="Besuche nach Tag" text="Je Tag, wann die Person aktiv war; neueste zuoberst. Klick auf den Tag zeigt ihn mit allen anderen Besuchern.">
        <TageZeilen ereignisse={ereignisse} besucher={p.besucher} />
      </Kasten>

      <div className={cn("grid gap-5", gleicheIp.length && "xl:grid-cols-2")}>
        <Kasten titel="Gerät und Anschluss">
          <dl className={cn("grid gap-x-6 gap-y-4 sm:grid-cols-2", !gleicheIp.length && "lg:grid-cols-4")}>
            <Angabe icon={Monitor} titel="Gerät">
              {geraetName(p)}
            </Angabe>
            <Angabe icon={Compass} titel="Browser">
              {browser(p.ua) || NICHT_ERFASST}
            </Angabe>
            <Angabe icon={MapPin} titel="Ort">
              {[ortText(p), p.region.startsWith("CH-") ? LAND.of("CH") : ""].filter(Boolean).join(", ") || NICHT_ERFASST}
            </Angabe>
            <Angabe icon={Wifi} titel="Internetanbieter">
              {p.asn ? `${anbieter(p.asn)}${anbieter(p.asn).startsWith("AS") ? "" : ` (AS${p.asn})`}` : NICHT_ERFASST}
            </Angabe>
            <Angabe icon={Network} titel="IP-Adresse" mono={!!p.ip}>
              {p.ip || (ipGeloescht ? "am Saisonende gelöscht" : NICHT_ERFASST)}
            </Angabe>
            <Angabe icon={KeyRound} titel="Lagerpasswort">
              {passwortText(p)}
            </Angabe>
            <Angabe icon={Clock} titel="Erster Besuch">
              {zeitspanne(p.erster, p.erster)}
            </Angabe>
            <Angabe icon={Clock} titel="Letzter Besuch">
              {zeitspanne(p.letzter, p.letzter)}
            </Angabe>
          </dl>
          {lueckenhaft ? (
            <p className="mt-4 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">
              «Nicht erfasst»: Vor dem 10. Dezember 2026 speicherte die Statistik das nicht. Nachgetragen wurde es aus den Cloudflare-Protokollen, wo sich ein
              passender Eintrag fand, bei diesem Besuch nicht.
            </p>
          ) : null}
          <details className="mt-4 text-sm">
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

        {gleicheIp.length ? (
          <Kasten titel="Haushalt">
            <>
              <p className="flex items-start gap-2 text-sm text-muted">
                <Home className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
                Weitere Geräte mit derselben Internetverbindung (IP) im selben Kanton, wohl dieselbe Familie:
              </p>
              <ul className="mt-3 divide-y divide-ink/5">
                {gleicheIp.map((g) => (
                  <li key={g.besucher}>
                    <Link href={`/admin/statistik/besucher/${g.besucher}`} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-ink/[0.03]">
                      <GeraetIcon geraet={g.geraet} klein />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold text-ink underline decoration-ink/20 underline-offset-4">{geraetName(g)}</span>
                        <span className="ml-2 text-xs text-muted">{browser(g.ua)}</span>
                        <span className="block text-xs text-muted">
                          {g.anzahl} {g.anzahl === 1 ? "Ereignis" : "Ereignisse"} · {zeitspanne(g.erster, g.letzter)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          </Kasten>
        ) : null}
      </div>

      <Kasten titel="Heruntergeladene Dokumente">
        {p.jahre && jahreAlle.length ? (
          <div className="mb-5">
            <Beleg titel="Aus welchen Lagern geschützte Dokumente">
              <JahreStreifen alle={jahreAlle} geoeffnet={p.jahre.split(",").map(Number)} />
            </Beleg>
          </div>
        ) : null}
        {proDokument.size ? (
          <ul className="divide-y divide-ink/5">
            {[...proDokument.values()]
              .sort((x, y) => y.spur.jahr - x.spur.jahr || x.spur.name.localeCompare(y.spur.name, "de-CH"))
              .map(({ spur, zeiten }) => (
                <li key={spur.dokument} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-3 gap-y-1 py-2 sm:grid-cols-[5.5rem_1fr_auto]">
                  <span className="inline-flex w-fit rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-bold text-ink">
                    {spur.jahr ? `Lager ${spur.jahr}` : "ohne Lager"}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-2 break-words">
                    {spur.sammlung === "dokumente_intern" ? (
                      <Lock className="size-3.5 shrink-0 text-accent" aria-label="geschützt" />
                    ) : (
                      <Download className="size-3.5 shrink-0 text-muted" aria-label="öffentlich" />
                    )}
                    <span className="font-semibold text-ink">{spur.name || "Gelöschtes Dokument"}</span>
                  </span>
                  <span className="col-start-2 text-xs text-muted tabular-nums sm:col-start-auto">
                    <strong className="text-sm text-ink">{zeiten.length}×</strong> {zeiten.map((z) => UHR.format(pbZeit(z))).join(", ")}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Keine Downloads.</p>
        )}
      </Kasten>

      <Kasten titel="Schritt für Schritt" text="Neueste zuoberst. Jede Zeile klappt auf: Uhrzeit auf die Sekunde, ganze Adresse, Herkunft.">
        {ereignisse.length >= VERLAUF_MAX ? (
          <p className="mb-4 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">Der Verlauf zeigt die neuesten {VERLAUF_MAX} Ereignisse.</p>
        ) : null}
        <EreignisListe ereignisse={ereignisse} mitTagen />
      </Kasten>
    </>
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
        <dd className={cn("mt-0.5 break-words text-sm font-semibold", fehlt ? "font-normal italic text-muted" : "text-ink", mono && "font-mono")}>
          {children}
        </dd>
      </div>
    </div>
  );
}

function Kasten({ titel, text, children }: { titel: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      {text ? <p className="mt-1 text-sm text-muted">{text}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
