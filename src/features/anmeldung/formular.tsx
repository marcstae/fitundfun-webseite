"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FamilyUnlock } from "@/features/familie/family-unlock";
import { formatDateRangeWithDays } from "@/lib/datum";
import { cn } from "@/lib/utils";
import { KontaktFelder, neuePerson, PersonFelder, type Eingabe } from "./person-felder";
import { pruefen, skitage, SPORT, type Fehler, type Kontakt } from "./personen";

type Lager = { jahr: number; von: string; bis: string };
const SCHRITTE = ["Kontakt", "Personen", "Absenden"] as const;

interface Entwurf {
  schluessel: string;
  kontakt: Kontakt;
  personen: Eingabe[];
  bemerkung: string;
  schritt: number;
  /** Aufgeklappte Person, -1 = alle zu. */
  offen: number;
}
type Fertig = { name: string; email: string; anzahl: number };

const leer = (): Entwurf => ({
  schluessel: crypto.randomUUID(), personen: [], bemerkung: "", schritt: 0, offen: 0,
  kontakt: { vorname: "", nachname: "", strasse: "", plz: "", ort: "", email: "", telefon: "" },
});

/** Eingaben liegen bis zum Absenden auf dem Gerät: Neuladen, Tabwechsel und Funklöcher kosten nichts. */
function gespeichert(ort: string): Entwurf | null {
  try {
    const e = JSON.parse(localStorage.getItem(ort) || "null") as Entwurf | null;
    return e && typeof e.schluessel === "string" && Array.isArray(e.personen) && e.kontakt ? { ...leer(), ...e } : null;
  } catch {
    return null;
  }
}

const MELDUNG: Record<number, string> = {
  409: "Diese Anmeldung ist schon angekommen. Änderungen schickst du am besten als Antwort auf die Bestätigung.",
  410: "Die Anmeldung ist inzwischen geschlossen. Melde dich bitte direkt bei der Lagerleitung.",
  429: "Zu viele Versuche. Bitte warte eine Stunde. Deine Eingaben bleiben gespeichert.",
};
const KEINE_VERBINDUNG = "Keine Verbindung. Deine Eingaben bleiben gespeichert, versuche es gleich nochmals.";

export function AnmeldeFormular({ lager }: { lager: Lager }) {
  const ort = `fitundfun-anmeldung-${lager.jahr}`;
  const [entwurf, setEntwurf] = React.useState<Entwurf | null>(null);
  const [fehler, setFehler] = React.useState<Fehler>({});
  const [einverstanden, setEinverstanden] = React.useState(false);
  const [sendet, setSendet] = React.useState(false);
  const [meldung, setMeldung] = React.useState("");
  const [gesperrt, setGesperrt] = React.useState(false);
  const [fertig, setFertig] = React.useState<Fertig | null>(null);
  const oben = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => setEntwurf(gespeichert(ort) ?? leer()), [ort]);
  React.useEffect(() => {
    if (!entwurf || fertig) return;
    try { localStorage.setItem(ort, JSON.stringify(entwurf)); } catch { /* privater Modus: Eingaben gelten bis zum Schliessen */ }
  }, [entwurf, fertig, ort]);

  const schritt = entwurf?.schritt ?? 0;
  // Die Zurück-Taste des Handys führt zum vorherigen Schritt statt von der Seite weg.
  React.useEffect(() => {
    const zurueck = (e: PopStateEvent) => {
      const ziel = (e.state as { schritt?: number } | null)?.schritt ?? 0;
      setEntwurf((alt) => alt && { ...alt, schritt: Math.min(ziel, 2) });
    };
    addEventListener("popstate", zurueck);
    return () => removeEventListener("popstate", zurueck);
  }, []);

  if (fertig) return <Danke fertig={fertig} jahr={lager.jahr} nochmals={() => { setFertig(null); setEntwurf(leer()); setEinverstanden(false); history.replaceState(null, "", location.pathname); }} />;
  if (!entwurf) return <div className="mt-6 h-96 animate-pulse rounded-2xl bg-white" aria-hidden />;

  const { kontakt, personen } = entwurf;
  const aendern = (neu: Partial<Entwurf>) => setEntwurf((alt) => alt && { ...alt, ...neu });
  const setPerson = (i: number, person: Eingabe) => setEntwurf((alt) => alt && { ...alt, personen: alt.personen.map((p, n) => (n === i ? person : p)) });
  const vergessen = (praefix: string) => setFehler((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => !k.startsWith(praefix))));

  /** Fehler zeigen und zum ersten springen, auch wenn seine Karte zugeklappt ist. */
  const zeigeFehler = (alle: Fehler) => {
    setFehler(alle);
    const erster = Object.keys(alle)[0];
    const karte = erster.match(/^personen\.(\d+)\./)?.[1];
    aendern({ schritt: erster.startsWith("kontakt") ? 0 : 1, ...(karte ? { offen: Number(karte) } : {}) });
    setTimeout(() => {
      const el = document.getElementById(erster);
      el?.focus({ preventScroll: true });
      (el?.closest("fieldset") ?? el)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);
  };
  const gehe = (ziel: number) => {
    if (ziel > schritt) history.pushState({ schritt: ziel }, "", location.pathname);
    aendern({ schritt: ziel, ...(ziel === 1 && !personen.length ? { personen: [neuePerson(lager, kontakt)].map((p) => ({ ...p, vorname: kontakt.vorname.trim() })), offen: 0 } : {}) });
    setMeldung("");
    setTimeout(() => oben.current?.focus(), 30);
    scrollTo({ top: 0 });
  };
  const angaben = { kontakt, personen, bemerkung: entwurf.bemerkung };
  const geprueft = pruefen(angaben, lager, new Date().toLocaleDateString("en-CA"));
  const nurFuer = (praefix: string) => Object.fromEntries(Object.entries(geprueft.fehler).filter(([k]) => k.startsWith(praefix)));

  const weiter = () => {
    const offen = nurFuer(schritt === 0 ? "kontakt" : "personen");
    if (Object.keys(offen).length) return zeigeFehler(offen);
    setFehler({});
    gehe(schritt + 1);
  };
  const weiterePerson = () => {
    const offen = nurFuer("personen");
    if (Object.keys(offen).length) return zeigeFehler(offen);
    setFehler({});
    aendern({ personen: [...personen, neuePerson(lager, personen.at(-1) ?? kontakt)], offen: personen.length });
    setTimeout(() => document.getElementById(`personen.${personen.length}.vorname`)?.focus(), 60);
  };

  const allergie = personen.some((p) => p.allergien.trim());
  const senden = async () => {
    if (Object.keys(geprueft.fehler).length) return zeigeFehler(geprueft.fehler);
    if (allergie && !einverstanden) {
      setFehler({ einverstanden: "Bitte bestätigen" });
      document.getElementById("einverstanden")?.focus();
      return;
    }
    setSendet(true);
    setMeldung("");
    try {
      const antwort = await fetch("/api/anmeldung", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jahr: lager.jahr, schluessel: entwurf.schluessel, angaben: geprueft.angaben }), signal: AbortSignal.timeout(45_000),
      });
      if (antwort.ok) {
        try { localStorage.removeItem(ort); } catch {}
        setFertig({ name: geprueft.angaben.kontakt.vorname, email: geprueft.angaben.kontakt.email, anzahl: personen.length });
        scrollTo({ top: 0 });
      } else if (antwort.status === 422) {
        zeigeFehler(((await antwort.json()) as { fehler: Fehler }).fehler);
      } else {
        setGesperrt(antwort.status === 401);
        setMeldung(antwort.status === 401 ? "Bitte gib das Lagerpasswort nochmals ein, dann kannst du absenden." : MELDUNG[antwort.status] ?? KEINE_VERBINDUNG);
      }
    } catch {
      setMeldung(KEINE_VERBINDUNG);
    } finally {
      setSendet(false);
    }
  };

  return (
    <div className="mt-6">
      <ol className="flex gap-2" aria-label="Schritte">
        {SCHRITTE.map((name, i) => (
          <li key={name} className="flex-1" aria-current={i === schritt ? "step" : undefined}>
            <button type="button" disabled={i >= schritt} onClick={() => gehe(i)} className="w-full text-left">
              <span className={cn("block h-1.5 rounded-full", i <= schritt ? "bg-accent" : "bg-ink/12")} />
              <span className={cn("mt-1.5 block text-sm", i === schritt ? "font-bold text-ink" : "text-muted")}>{name}</span>
            </button>
          </li>
        ))}
      </ol>
      <div ref={oben} tabIndex={-1} className="sr-only" aria-live="polite">{`Schritt ${schritt + 1} von 3: ${SCHRITTE[schritt]}`}</div>

      {/* noValidate: eigene Meldungen in Schweizer Schreibweise statt der des Browsers. Enter führt weiter. */}
      <form noValidate className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); if (schritt < 2) weiter(); else void senden(); }}>
        {schritt === 0 ? (
          <section className={KARTE}>
            <KontaktFelder kontakt={kontakt} setKontakt={(k) => { aendern({ kontakt: k }); vergessen("kontakt"); }} fehler={fehler} />
          </section>
        ) : null}

        {schritt === 1 ? (
          <>
            {personen.map((p, i) => entwurf.offen === i ? (
              <section key={i} className={KARTE} aria-label={p.vorname || `Person ${i + 1}`}>
                <div className="mb-4 flex min-h-10 items-center justify-between gap-3">
                  <h2 className="font-display text-xl text-ink">{p.vorname.trim() || `Person ${i + 1}`}</h2>
                  {personen.length > 1 ? <Entfernen name={p.vorname || `Person ${i + 1}`} weg={() => { aendern({ personen: personen.filter((_, n) => n !== i), offen: -1 }); setFehler({}); }} /> : null}
                </div>
                <PersonFelder pfad={`personen.${i}`} person={p} setPerson={(neu) => { setPerson(i, neu); vergessen(`personen.${i}.`); }} fehler={fehler} lager={lager} />
              </section>
            ) : (
              <button key={i} type="button" onClick={() => aendern({ offen: i })} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-5 py-3 text-left">
                <Zusammenfassung person={p} lager={lager} />
                <Pencil className="size-5 shrink-0 text-muted" aria-label="Bearbeiten" />
              </button>
            ))}
            {fehler.personen ? <p className="px-1 text-sm font-semibold text-red-700">{fehler.personen}</p> : null}
            <button type="button" onClick={weiterePerson} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 text-base font-bold text-ink">
              <Plus className="size-5" aria-hidden /> Weitere Person
            </button>
          </>
        ) : null}

        {schritt === 2 ? (
          <>
            <section className={KARTE}>
              <Kopf titel="Kontakt" zurueck={() => gehe(0)} />
              <p className="mt-1 wrap-anywhere leading-relaxed text-ink">
                {kontakt.vorname} {kontakt.nachname}<br />{kontakt.strasse}, {kontakt.plz} {kontakt.ort}<br />{kontakt.email}<br />{kontakt.telefon}
              </p>
            </section>
            <section className={KARTE}>
              <Kopf titel={personen.length === 1 ? "1 Person" : `${personen.length} Personen`} zurueck={() => gehe(1)} />
              <ul className="mt-1 divide-y divide-ink/[0.07]">
                {personen.map((p, i) => <li key={i} className="flex py-3 last:pb-0"><Zusammenfassung person={p} lager={lager} ganz /></li>)}
              </ul>
            </section>
            <section className={KARTE}>
              <label htmlFor="bemerkung" className="text-sm font-semibold text-ink">Bemerkung</label>
              <textarea id="bemerkung" rows={3} maxLength={2000} value={entwurf.bemerkung} onChange={(e) => aendern({ bemerkung: e.target.value })}
                className="mt-1.5 block w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" />
              {allergie ? (
                <div className="mt-3">
                  <label htmlFor="einverstanden" className="flex min-h-12 cursor-pointer items-start gap-3 py-2 text-base leading-snug text-ink">
                    <input id="einverstanden" type="checkbox" checked={einverstanden} aria-describedby={fehler.einverstanden ? "einverstanden-fehler" : undefined}
                      onChange={(e) => { setEinverstanden(e.target.checked); vergessen("einverstanden"); }} className="size-6 shrink-0 accent-[var(--color-accent)]" />
                    Lagerleitung und Küche dürfen die Allergien sehen.
                  </label>
                  {fehler.einverstanden ? <p id="einverstanden-fehler" className="text-sm font-semibold text-red-700">{fehler.einverstanden}</p> : null}
                </div>
              ) : null}
            </section>
            <p className="px-1 text-sm leading-relaxed text-muted">Die Lagerleitung braucht die Angaben nur für dieses Lager. Allergien werden 60 Tage danach gelöscht.</p>
          </>
        ) : null}

        <div aria-live="assertive">
          {meldung ? <p className="rounded-2xl border border-red-200 bg-red-50 p-4 font-semibold leading-relaxed text-red-900">{meldung}</p> : null}
        </div>
        {gesperrt ? (
          <FamilyUnlock href={null} locked nurFreischalten className="flex min-h-12 w-full items-center justify-center rounded-xl bg-ink px-5 font-bold text-white">
            Lagerpasswort eingeben
          </FamilyUnlock>
        ) : null}

        <div className="sticky bottom-0 z-10 -mx-4 flex gap-3 bg-sand/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0">
          {schritt > 0 ? (
            <button type="button" onClick={() => gehe(schritt - 1)} aria-label="Zurück" className="grid size-14 shrink-0 place-items-center rounded-xl border border-ink/15 bg-white text-ink">
              <ChevronLeft className="size-6" aria-hidden />
            </button>
          ) : null}
          <Button type="submit" size="lg" disabled={sendet} className="min-w-0 flex-1 text-base">
            {schritt < 2 ? "Weiter" : sendet ? "Wird gesendet…" : "Anmeldung absenden"}
          </Button>
        </div>
      </form>
    </div>
  );
}

const KARTE = "rounded-2xl bg-white p-5";

function Kopf({ titel, zurueck }: { titel: string; zurueck: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-xl text-ink">{titel}</h2>
      <button type="button" onClick={zurueck} className="-mr-2 inline-flex min-h-11 items-center px-2 font-semibold text-accent">Ändern<span className="sr-only">: {titel}</span></button>
    </div>
  );
}

function Entfernen({ name, weg }: { name: string; weg: () => void }) {
  return (
    <button type="button" onClick={() => { if (window.confirm(`${name} aus der Anmeldung entfernen?`)) weg(); }} aria-label={`${name} entfernen`} className="-mr-2 grid size-11 place-items-center rounded-xl text-muted hover:text-red-700">
      <Trash2 className="size-5" aria-hidden />
    </button>
  );
}

function Zusammenfassung({ person: p, lager, ganz = false }: { person: Eingabe; lager: Lager; ganz?: boolean }) {
  const n = skitage(p);
  const teile = [
    p.anreise === lager.von && p.abreise === lager.bis ? "Ganze Woche" : formatDateRangeWithDays(p.anreise, p.abreise),
    p.sport ? SPORT[p.sport] : "",
    n ? `Skipass ${n} ${n === 1 ? "Tag" : "Tage"}` : "ohne Skipass",
    ...(ganz ? [p.vegetarisch ? "vegetarisch" : "", p.ausweis ? "mit Ausweis" : "", p.leiter ? "möglicher Leiter" : ""] : []),
  ].filter(Boolean);
  return (
    <span className="min-w-0 flex-1 wrap-anywhere">
      <span className="block font-bold text-ink">{`${p.vorname} ${p.nachname}`.trim() || "Noch ohne Name"}</span>
      <span className="block text-sm leading-snug text-muted">{teile.join(", ")}</span>
      {ganz && p.allergien.trim() ? <span className="mt-0.5 block text-sm font-semibold leading-snug text-ink">Allergie: {p.allergien}</span> : null}
    </span>
  );
}

function Danke({ fertig, jahr, nochmals }: { fertig: Fertig; jahr: number; nochmals: () => void }) {
  const titel = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => titel.current?.focus(), []);
  return (
    <section className="mt-6 rounded-2xl bg-white p-6 text-center sm:p-10">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-800"><Check className="size-8" aria-hidden /></span>
      <h2 ref={titel} tabIndex={-1} className="mt-5 font-display text-2xl text-ink outline-none">Danke {fertig.name}, {fertig.anzahl === 1 ? "deine" : "eure"} Anmeldung ist da</h2>
      <p className="mt-2 wrap-anywhere leading-relaxed text-muted">Die Bestätigung geht an {fertig.email}.</p>
      <Button asChild size="lg" className="mt-6 w-full sm:w-auto"><Link href={`/lager/${jahr}`}>Zum Lager {jahr}</Link></Button>
      <button type="button" onClick={nochmals} className="mt-3 inline-flex min-h-11 w-full items-center justify-center text-sm font-bold text-muted hover:text-ink">Weitere Familie anmelden</button>
    </section>
  );
}
