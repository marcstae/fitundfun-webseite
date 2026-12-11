import Link from "next/link";
import { cookies } from "next/headers";
import { ChevronLeft, ChevronRight, Download, Eye, Home, KeyRound, LogIn, TriangleAlert, Users, Wifi, X } from "lucide-react";
import { AnkerOeffnen } from "@/components/admin/statistik";
import { ladeHinweise, StatistikKopf } from "@/components/admin/statistik-kopf";
import { EreignisListe, GeraetIcon, Kennzahl, spurMarke, StufePill, VerlaufLegende } from "@/components/admin/statistik-hinweise";
import { pbRequest } from "@/lib/pb";
import {
  einstiegText,
  ALTE_ADRESSE,
  anbieter,
  besucheGruppieren,
  browser,
  einschaetzung,
  geraetName,
  haushalte,
  herkunftOrt,
  kurzDatum,
  passwortText,
  pbZeit,
  personTitel,
  zeitspanne,
  zuerichTag,
  type BesuchTag,
  type Person,
  type Spur,
} from "@/lib/statistik";
import { cn } from "@/lib/utils";

export const metadata = { title: "Besucher" };

const TAG = new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
const UHR = new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
const STUNDE = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Zurich" });

/**
 * Reiter «Besucher»: ein Tag als Zeitstrahl, Geräte mit derselben IP als Haushalt gebündelt. Jede Marke führt zum
 * Ereignis in der Liste darunter (neueste zuoberst), dort klappt es mit allen Angaben auf.
 * ?tag=YYYY-MM-DD (Standard heute), ?stunde=0–23 (Klick im 48-Stunden-Diagramm), ?dokument=: wer es geladen hat.
 */
export default async function BesucherPage({ searchParams }: { searchParams: Promise<{ tag?: string; stunde?: string; dokument?: string }> }) {
  const { tag: tagParam, stunde: stundeParam, dokument: dokParam } = await searchParams;
  const heute = zuerichTag();
  const tag = /^\d{4}-\d{2}-\d{2}$/.test(tagParam ?? "") && tagParam! <= heute ? tagParam! : heute;
  const stunde = /^\d{1,2}$/.test(stundeParam ?? "") && Number(stundeParam) < 24 ? Number(stundeParam) : null;
  const dokument = /^[a-z0-9]{15}$/.test(dokParam ?? "") ? dokParam! : "";
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (!pb.authStore.isValid) return null;
  const [daten, hinweise] = await Promise.all([
    dokument
      ? null
      : pb.send<BesuchTag>("/api/statistik/besuche", { query: { tag } }).catch((e) => {
          console.error("fitundfun: Besuche nicht lesbar", e);
          return null;
        }),
    ladeHinweise(pb, dokument),
  ]);
  const mitHinweis = new Set([...(hinweise?.offen ?? []), ...(hinweise?.gesehen ?? [])].flatMap((h) => (h.art === "person" ? [h.person.besucher] : [])));

  return (
    <div>
      <StatistikKopf aktiv="besucher" offen={hinweise?.offen.length ?? 0} />
      <AnkerOeffnen />
      {dokument ? (
        <DokumentPersonen personen={hinweise?.dokument ?? []} gekuerzt={!!hinweise?.dokumentGekuerzt} name={await dokumentName(pb, dokument)} />
      ) : !daten ? (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      ) : (
        <Tag daten={daten} heute={heute} stunde={stunde} mitHinweis={mitHinweis} />
      )}
    </div>
  );
}

async function dokumentName(pb: ReturnType<typeof pbRequest>, id: string) {
  for (const sammlung of ["dokumente", "dokumente_intern"]) {
    const d = await pb.collection(sammlung).getOne<{ name: string }>(id, { fields: "name" }).catch(() => null);
    if (d) return d.name;
  }
  return "Gelöschtes Dokument";
}

type Info = BesuchTag["besucher"][number];
const ohneInfo = (besucher: string): Info => ({ besucher, geraet: "", system: "", ort: "", region: "", land: "", asn: "", ua: "", ip: "" });

function Tag({ daten, heute, stunde, mitHinweis }: { daten: BesuchTag; heute: string; stunde: number | null; mitHinweis: Set<string> }) {
  const info = new Map(daten.besucher.map((b) => [b.besucher, b]));
  const inStunde = (e: Spur) => stunde === null || Number(STUNDE.format(pbZeit(e.created))) === stunde;
  const gruppen = besucheGruppieren(daten.ereignisse.filter(inStunde));
  const haeuser = haushalte(gruppen, info);
  // Wie die Übersicht: Wer nur ein falsches Lagerpasswort eingab, zählt nicht als Besucher (bleibt aber im Zeitstrahl).
  const besucher = gruppen.filter((g) => g.ereignisse.some((e) => e.typ !== "fehlversuch"));
  const besucherHaeuser = haushalte(besucher, info).length;
  const alle = gruppen.flatMap((g) => g.ereignisse);
  const link = (t: string) => `/admin/statistik/besucher?tag=${t}`;
  const alt = new Set(alle.filter((e) => e.host === ALTE_ADRESSE).map((e) => e.besucher)).size;

  return (
    <>
      <nav aria-label="Tag" className="mt-6 flex flex-wrap items-center gap-2">
        {daten.vorher ? (
          <Link href={link(daten.vorher)} className="inline-flex h-10 items-center gap-1 rounded-xl bg-white px-3 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
            <ChevronLeft className="size-4" aria-hidden /> {kurzDatum(daten.vorher)}
          </Link>
        ) : null}
        <h2 className="px-1 font-display text-xl text-ink sm:text-2xl">{TAG.format(new Date(`${daten.tag}T12:00:00Z`))}</h2>
        {daten.nachher ? (
          <Link href={link(daten.nachher)} className="inline-flex h-10 items-center gap-1 rounded-xl bg-white px-3 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
            {kurzDatum(daten.nachher)} <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
        {daten.tag !== heute ? (
          <Link href={link(heute)} className="inline-flex h-10 items-center rounded-xl px-2 text-sm font-bold text-ink underline decoration-ink/20 underline-offset-4">
            Heute
          </Link>
        ) : null}
        {stunde !== null ? (
          <Link href={link(daten.tag)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-sm font-bold text-white">
            {stunde}–{stunde + 1} Uhr <X className="size-3.5" aria-label="ganzer Tag" />
          </Link>
        ) : null}
      </nav>

      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kennzahl icon={Users} titel="Besucher" wert={besucher.length} unter={besucherHaeuser < besucher.length ? `in ${besucherHaeuser} Haushalten` : undefined} kachel="bg-sky-100 text-sky-800" />
        <Kennzahl icon={Eye} titel="Seitenaufrufe" wert={alle.filter((e) => e.typ === "seite").length} kachel="bg-slate-100 text-slate-700" />
        <Kennzahl icon={Download} titel="Downloads" wert={new Set(alle.filter((e) => e.typ === "download").map((e) => `${e.besucher}|${e.dokument}`)).size} unter="je Person und Dokument" kachel="bg-blue-100 text-blue-800" />
        <Kennzahl icon={KeyRound} titel="Lagerpasswort" wert={`${alle.filter((e) => e.typ === "freischaltung").length} / ${alle.filter((e) => e.typ === "fehlversuch").length}`} unter="richtig / falsch" kachel="bg-orange-100 text-orange-800" />
        <Kennzahl icon={LogIn} titel="Über alte Adresse" wert={alt} unter={ALTE_ADRESSE} kachel="bg-orange-50 text-orange-800" />
      </dl>

      {daten.ereignisse.length >= 5000 ? (
        <p className="mt-5 rounded-xl bg-ink/[0.03] px-4 py-3 text-sm text-muted">An diesem Tag gab es mehr als 5000 Ereignisse; gezeigt werden die ersten 5000.</p>
      ) : null}
      {haeuser.length ? (
        <>
          <Kasten titel="Zeitstrahl" text="Eine Zeile je Haushalt (gleiche Internetverbindung), neueste zuoberst. Jede Marke öffnet das Ereignis.">
            <Zeitstrahl haeuser={haeuser} info={info} stunde={stunde} tag={daten.tag} />
          </Kasten>
          <Kasten titel="Was die Besucher gemacht haben" text="Je Haushalt, neueste zuoberst. Jede Zeile klappt auf: Uhrzeit, ganze Adresse, Herkunft.">
            <ul className="space-y-4">
              {haeuser.map((h) => (
                <li key={h.schluessel}>
                  {/* Ein Anker je Gerät für Links von Person und Tag; div, weil span:target eine Ereigniszeile markiert. */}
                  {h.mitglieder.map((m) => (
                    <div key={m.besucher} id={`b-${m.besucher}`} className="scroll-mt-24" />
                  ))}
                  <Haushalt haus={h} info={info} hinweis={h.mitglieder.some((m) => mitHinweis.has(m.besucher))} />
                </li>
              ))}
            </ul>
          </Kasten>
        </>
      ) : (
        <p className="mt-5 rounded-[1.25rem] border border-ink/10 bg-white p-5 text-sm text-muted">{stunde === null ? "An diesem Tag gab es keine Besuche." : "In dieser Stunde gab es keine Besuche."}</p>
      )}
    </>
  );
}

type Haus = ReturnType<typeof haushalte>[number];

/** Titel eines Haushalts: ein Gerät «iPhone aus Chur GR», mehrere «2 Geräte aus Windisch AG». */
function hausTitel(h: Haus, info: Map<string, Info>) {
  const erste = info.get(h.mitglieder[0].besucher) ?? ohneInfo(h.mitglieder[0].besucher);
  return h.mitglieder.length === 1 ? personTitel(erste) : [`${h.mitglieder.length} Geräte`, herkunftOrt(erste)].filter(Boolean).join(" ");
}

/** Eine Zeile je Haushalt über die Zeit des Tages (oder der Stunde); jede Marke ein Link zum Ereignis. */
function Zeitstrahl({ haeuser, info, stunde, tag }: { haeuser: Haus[]; info: Map<string, Info>; stunde: number | null; tag: string }) {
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
function Haushalt({ haus, info, hinweis }: { haus: Haus; info: Map<string, Info>; hinweis: boolean }) {
  const mitglieder = haus.mitglieder.map((m) => ({ ...m, b: info.get(m.besucher) ?? ohneInfo(m.besucher) }));
  const erste = mitglieder[0].b;
  const einstieg = haus.ereignisse.find((e) => e.typ === "seite" || e.typ === "download");
  const geraete = mitglieder.length > 1 ? new Map(mitglieder.map((m) => [m.besucher, { geraet: m.b.geraet, name: `${geraetName(m.b)}${browser(m.b.ua) ? `, ${browser(m.b.ua)}` : ""}` }])) : undefined;
  return (
    <article className="rounded-2xl border border-ink/10 p-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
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

/** Wer ein Dokument geladen hat (Klick auf ein Dokument in der Übersicht), neueste zuerst. */
function DokumentPersonen({ personen, gekuerzt, name }: { personen: Person[]; gekuerzt: boolean; name: string }) {
  return (
    <section className="mt-6 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">Wer hat «{name}» geladen</h2>
      <p className="mt-1 text-sm text-muted">
        Neueste zuerst.{gekuerzt ? ` Nur die ${personen.length} zuletzt aktiven Personen.` : ""}{" "}
        <Link href="/admin/statistik/besucher" className="font-bold text-ink underline decoration-ink/20 underline-offset-4">
          Zu den Besuchern von heute
        </Link>
      </p>
      {personen.length ? (
        <ul className="mt-4 divide-y divide-ink/5">
          {personen.map((p) => (
            <li key={p.besucher}>
              <Link href={`/admin/statistik/besucher/${p.besucher}`} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-ink/[0.03]">
                <GeraetIcon geraet={p.geraet} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    {personTitel(p)} {p.dokumente || p.freischaltungen || p.fehlversuche ? <StufePill stufe={einschaetzung(p)} klein /> : null}
                  </span>
                  <span className="block text-xs text-muted">
                    {[zeitspanne(p.erster, p.letzter), p.asn ? anbieter(p.asn) : "", browser(p.ua), `Lagerpasswort ${passwortText(p)}`, p.einstieg ? `Einstieg ${einstiegText(p.einstiegHost, p.einstiegPfad, p.einstieg)}` : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">Noch niemand.</p>
      )}
    </section>
  );
}

function Kasten({ titel, text, children }: { titel: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <p className="mt-1 text-sm text-muted">{text}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}
