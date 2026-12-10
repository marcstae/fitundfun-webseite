import Link from "next/link";
import { cookies } from "next/headers";
import { Check, ChevronRight, Info, RotateCcw, X } from "lucide-react";
import { ladeHinweise, StatistikKopf } from "@/components/admin/statistik-kopf";
import { pbRequest } from "@/lib/pb";
import {
  anbieter,
  DIREKT,
  geraetText,
  jahreText,
  kurzDatum,
  ortText,
  passwortText,
  pbZeit,
  seitenName,
  tagPlus,
  zeitspanne,
  type Auswertung,
  type BesucherDetail,
  type Hinweis,
  type Person,
} from "@/lib/statistik";
import { alsGesehen, wiederOeffnen } from "./aktionen";

export const metadata = { title: "Hinweise" };

const GESEHEN = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

/**
 * Unterseite der Statistik: Hinweise auf Ungewöhnliches (Personen, Wochen) mit allem zur Einordnung, je mit «Gesehen»,
 * darunter alle Personen mit Lagerpasswort oder geschützten Dokumenten (?dokument=: wer dieses Dokument geladen hat).
 */
export default async function HinweisePage({ searchParams }: { searchParams: Promise<{ dokument?: string }> }) {
  const { dokument: param } = await searchParams;
  const dokument = /^[a-z0-9]{15}$/.test(param ?? "") ? param! : "";
  // Layout und Seite rendern parallel: Ohne Anmeldung leitet das Layout um, hier nicht abfragen.
  const pb = pbRequest((await cookies()).toString());
  if (!pb.authStore.isValid) return null;
  const daten = await ladeHinweise(pb, dokument);

  // Zur Einordnung: Zusammenhänge der offenen Personen, Seiten und Herkunft der Wochen.
  const offen = daten?.offen ?? [];
  const [details, wochen, dokumentName] = await Promise.all([
    Promise.all(offen.map((h) => (h.art === "person" ? pb.send<BesucherDetail>(`/api/statistik/besucher/${h.person.besucher}`, {}).catch(() => null) : null))),
    Promise.all(offen.map((h) => (h.art === "woche" ? pb.send<Auswertung>("/api/statistik", { query: { von: h.woche.montag, bis: tagPlus(h.woche.montag, 6) } }).catch(() => null) : null))),
    dokument ? dokumentNamen(pb, dokument) : "",
  ]);

  return (
    <div>
      <StatistikKopf aktiv="hinweise" offen={offen.length} />
      {!daten ? (
        <p role="alert" className="mt-8 rounded-[1.5rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
          Die Statistik ist gerade nicht erreichbar. Bitte später nochmals versuchen.
        </p>
      ) : (
        <>
          <section aria-labelledby="hinweise-titel" className="mt-6">
            <h2 id="hinweise-titel" className="sr-only">
              Hinweise
            </h2>
            {offen.length ? (
              <ul className="space-y-4">
                {offen.map((h, i) => (
                  <li key={h.schluessel}>
                    <Karte h={h} detail={details[i]} woche={wochen[i]} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 rounded-[1.25rem] border border-ink/10 bg-white p-5 text-sm font-semibold text-ink">
                <Check className="size-4 text-emerald-700" aria-hidden /> Keine neuen Hinweise.
              </p>
            )}
            {daten.gesehen.length ? (
              <details className="mt-4 rounded-[1.25rem] border border-ink/10 bg-white px-5 py-3 text-sm">
                <summary className="cursor-pointer py-1 font-bold text-ink">Bereits gesehen ({daten.gesehen.length})</summary>
                <ul className="mt-2 divide-y divide-ink/5">
                  {daten.gesehen.map((h) => (
                    <li key={h.schluessel} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                      <span className="min-w-0">
                        <span className="font-semibold text-ink">{titel(h)}</span>
                        <span className="block text-xs text-muted">
                          {unterzeile(h)} · gesehen {GESEHEN.format(pbZeit(h.gesehen.updated))}
                          {h.gesehen.wer ? ` von ${h.gesehen.wer}` : ""}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {h.art === "person" ? <Knopf href={`/admin/statistik/besucher/${h.person.besucher}`}>Einzelheiten</Knopf> : null}
                        <form action={wiederOeffnen}>
                          <input type="hidden" name="schluessel" value={h.schluessel} />
                          <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
                            <RotateCcw className="size-3.5" aria-hidden /> Wieder als neu
                          </button>
                        </form>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <Personen personen={daten.dokument ?? daten.personen} dokument={dokumentName} />
        </>
      )}
    </div>
  );
}

async function dokumentNamen(pb: ReturnType<typeof pbRequest>, id: string) {
  for (const sammlung of ["dokumente", "dokumente_intern"]) {
    const d = await pb.collection(sammlung).getOne<{ name: string }>(id, { fields: "name" }).catch(() => null);
    if (d) return d.name;
  }
  return "Gelöschtes Dokument";
}

const titel = (h: Hinweis) => (h.art === "person" ? h.gruende.join(" · ") : "Mehr Seitenaufrufe als üblich");
const unterzeile = (h: Hinweis) =>
  h.art === "person"
    ? [ortText(h.person) || "Ort unbekannt", anbieter(h.person.asn), geraetText(h.person), zeitspanne(h.person.erster, h.person.letzter)].filter(Boolean).join(" · ")
    : `Woche ab ${kurzDatum(h.woche.montag)}: ${h.woche.seitenaufrufe} Seitenaufrufe, sonst etwa ${h.ueblich}`;

/** Erste Seite mit Pfad (wie im Link aus einer Mail) oder erstes Dokument, und woher. */
function einstieg(p: Person) {
  if (!p.einstieg) return "–";
  const was = p.einstieg.startsWith("/") ? `${seitenName(p.einstieg)} (${p.einstieg})` : p.einstieg;
  const woher = p.einstiegHerkunft === DIREKT ? "direkt, etwa Link aus einer Mail-App" : p.einstiegHerkunft ? `über ${p.einstiegHerkunft}` : "";
  return woher ? `${was}, ${woher}` : was;
}

function Karte({ h, detail, woche }: { h: Hinweis; detail: BesucherDetail | null; woche: Auswertung | null }) {
  const punkte: [string, string][] =
    h.art === "person"
      ? [
          ["Einstieg", einstieg(h.person)],
          ["Lagerpasswort", passwortText(h.person)],
          ["Geschützte Dokumente", h.person.dokumente ? `${h.person.dokumente} aus ${jahreText(h.person.jahre)}` : "keine"],
          [
            "Zusammenhänge",
            [
              detail?.zeitnah.length ? `${detail.zeitnah.length} ${detail.zeitnah.length === 1 ? "weitere Person hat" : "weitere Personen haben"} innert einer Stunde dieselben Dokumente geladen` : "",
              detail?.gleicheIp.length ? `${detail.gleicheIp.length} weitere ${detail.gleicheIp.length === 1 ? "Gerät" : "Geräte"} mit derselben IP` : "",
            ]
              .filter(Boolean)
              .join("; ") || "keine",
          ],
        ]
      : [
          ["Besucher", String(h.woche.besucher)],
          ["Meist aufgerufen", woche?.seiten.slice(0, 3).map((s) => `${seitenName(s.name)} (${s.anzahl})`).join(", ") || "–"],
          ["Herkunft", woche?.herkunft.slice(0, 3).map((s) => `${s.name} (${s.anzahl})`).join(", ") || "–"],
        ];
  return (
    <article className="flex gap-3 rounded-[1.25rem] border border-ink/10 bg-white p-5">
      <Info className="mt-1 size-5 shrink-0 text-accent" aria-hidden />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg text-ink">{titel(h)}</h3>
        <p className="mt-0.5 text-sm text-muted">{unterzeile(h)}</p>
        <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {punkte.map(([t, w]) => (
            <div key={t} className="min-w-0">
              <dt className="text-xs font-bold uppercase tracking-wide text-muted">{t}</dt>
              <dd className="mt-0.5 break-words text-sm font-semibold text-ink">{w}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form action={alsGesehen}>
            <input type="hidden" name="schluessel" value={h.schluessel} />
            <input type="hidden" name="stand" value={h.stand} />
            <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:bg-ink/90">
              <Check className="size-4" aria-hidden /> Gesehen
            </button>
          </form>
          {h.art === "person" ? <Knopf href={`/admin/statistik/besucher/${h.person.besucher}`}>Alle Einzelheiten</Knopf> : null}
        </div>
      </div>
    </article>
  );
}

function Knopf({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-10 items-center gap-1 rounded-xl px-4 text-sm font-bold text-ink ring-1 ring-ink/10 hover:bg-ink/5">
      {children} <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}

/** Personen mit Lagerpasswort oder geschützten Dokumenten (mit «dokument»: wer es geladen hat), neueste zuerst. */
function Personen({ personen, dokument }: { personen: Person[]; dokument: string }) {
  const sichtbar = 15;
  const zeile = (p: Person) => (
    <li key={p.besucher}>
      <Link href={`/admin/statistik/besucher/${p.besucher}`} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-ink/[0.03]">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 font-semibold text-ink">
            <span>{ortText(p) || "Ort unbekannt"}</span>
            {p.asn ? <span className="text-sm font-normal text-muted">{anbieter(p.asn)}</span> : null}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
            <span>{geraetText(p)}</span>
            {p.ip ? <span className="font-mono">{p.ip}</span> : null}
            <span>{zeitspanne(p.erster, p.letzter)}</span>
          </p>
          <p className="mt-1 text-sm text-ink">
            {p.dokumente ? (
              <>
                <strong>{p.dokumente}</strong> {p.dokumente === 1 ? "geschütztes Dokument" : "geschützte Dokumente"} aus {jahreText(p.jahre) || "gelöschten Lagern"}
                {" · "}
              </>
            ) : null}
            Lagerpasswort {passwortText(p)}
          </p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
  return (
    <section id="personen" className="mt-8 scroll-mt-6 rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl text-ink">{dokument ? `Wer hat «${dokument}» geladen` : "Personen mit Lagerpasswort"}</h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-muted">
        {dokument ? "Neueste zuerst." : "Lagerpasswort eingegeben oder geschützte Dokumente geladen, neueste zuerst."}
        {dokument ? (
          <Link href="/admin/statistik/hinweise#personen" className="inline-flex items-center gap-1 font-bold text-ink underline decoration-ink/20 underline-offset-4">
            <X className="size-3.5" aria-hidden /> Alle Personen
          </Link>
        ) : null}
      </p>
      {personen.length ? (
        <>
          <ul className="mt-3 divide-y divide-ink/5">{personen.slice(0, sichtbar).map(zeile)}</ul>
          {personen.length > sichtbar ? (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer py-1 font-bold text-ink">Weitere {personen.length - sichtbar} Personen</summary>
              <ul className="mt-1 divide-y divide-ink/5">{personen.slice(sichtbar).map(zeile)}</ul>
            </details>
          ) : null}
        </>
      ) : (
        <p className="mt-4 text-sm text-muted">Noch niemand.</p>
      )}
    </section>
  );
}
