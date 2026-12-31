"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Monitor, Send, Smartphone, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useAktion } from "@/components/edit/aktion";
import { danachWechseln } from "@/components/edit/leave-guard";
import { MinimalEditor } from "@/components/edit/minimal-editor";
import { DirtySaveBar, useFormular } from "@/components/edit/save-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PostStatus } from "@/features/anmeldung/post-status";
import type { Postzeile } from "@/features/anmeldung/queries";
import { GRUSS } from "@/features/post/mail";
import { cockpit, CockpitFehler, speichern } from "@/lib/cockpit";
import type { DokumentRecord } from "@/lib/pb-types";
import { lagerPfad } from "@/lib/pfade";
import { cn, mehrzahl } from "@/lib/utils";
import { rundmailSenden, testSenden } from "./actions";
import { empfaengerListe, GRUPPEN, type Adresse, type Empfaenger, type Gruppe } from "./empfaenger";
import { KNOPF, rundmailInhalt, type Rundmail } from "./rundmail";

/** Platz für Bestätigungen und Rechnungen inbegriffen, siehe RUNDMAILS_PRO_TAG in pb_hooks/post.js. */
const PRO_TAG = 180;
const KARTE = "rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7";
type Formular = Pick<Rundmail, "betreff" | "inhalt" | "knopf" | "dokumente" | "gruppe"> & { ohne: string[] };

export function RundmailEditor({ rundmail, lager, dokumente, adressen, angemeldete, post, ich, heute, website, oeffentlich, anmeldungOffen }: {
  rundmail: Rundmail | null; lager: { id: string; jahr: number; zeitraum: string }; dokumente: DokumentRecord[]; adressen: Adresse[]; angemeldete: Empfaenger[]; post: Postzeile[];
  ich: string; heute: number; website: string; oeffentlich: boolean; anmeldungOffen: boolean;
}) {
  const router = useRouter();
  const start = React.useMemo<Formular>(() => ({
    betreff: rundmail?.betreff ?? "", inhalt: rundmail?.inhalt ?? `<p>Hoi zäme</p><p><br></p>${GRUSS}`, knopf: rundmail?.knopf ?? "", dokumente: rundmail?.dokumente ?? [], gruppe: rundmail?.gruppe ?? "alle", ohne: rundmail?.ohne ?? [],
  }), [rundmail]);
  const { wert: f, setWert, dirty, alsGespeichert } = useFormular(start);
  const [saving, setSaving] = React.useState(false);
  const [wechselt, starte] = React.useTransition();
  const { laeuft: sendet, los } = useAktion(), laeuft = wechselt || sendet;
  const setze = (neu: Partial<Formular>) => setWert((alt) => ({ ...alt, ...neu }));
  const liste = empfaengerListe(f.gruppe, adressen, angemeldete);
  const ohne = new Set(f.ohne);
  const gewaehlt = liste.filter((e) => !ohne.has(e.email));
  const vorschau = React.useDeferredValue(f);
  const html = React.useMemo(() => rundmailInhalt({ ...vorschau, betreff: vorschau.betreff || "Betreff" }, lager, dokumente, website).html, [vorschau, lager, dokumente, website]);
  const verlinkt = f.knopf || f.dokumente.length;
  const hinweise = [
    verlinkt && !oeffentlich ? "Das Lager ist noch nicht veröffentlicht. Die Links funktionieren erst danach." : "",
    f.knopf === "anmeldung" && oeffentlich && !anmeldungOffen ? "Die Anmeldung ist zurzeit nicht offen." : "",
    gewaehlt.length + heute > PRO_TAG ? `Heute gehen noch ${Math.max(0, PRO_TAG - heute)} E-Mails hinaus, der Rest in den nächsten Tagen.` : "",
  ].filter(Boolean);

  const save = async () => {
    if (!f.betreff.trim()) return void toast.error("Bitte einen Betreff eingeben.");
    setSaving(true);
    try {
      const daten = { ...f, betreff: f.betreff.trim(), ohne: f.ohne.filter((e) => liste.some((x) => x.email === e)) };
      const neu = await speichern<Rundmail>("rundmails", rundmail?.id, rundmail ? { ...daten, vorher: JSON.stringify(rundmail) } : { ...daten, lager: lager.id, status: "entwurf" });
      alsGespeichert(f);
      toast.success("Gespeichert ✓");
      // Gesperrt, bis die gespeicherte Fassung da ist: Gesendet wird nur, was auf dem Bildschirm steht.
      danachWechseln(() => starte(() => (rundmail ? router.refresh() : router.replace(lagerPfad(lager.id, "emails", neu.id)))));
    } catch (e) {
      toast.error(e instanceof CockpitFehler && e.status === 409 && e.response.message ? e.response.message : "Speichern fehlgeschlagen. Deine Eingaben sind noch da, bitte nochmals versuchen.");
    } finally {
      setSaving(false);
    }
  };
  const gesperrt = !rundmail || dirty || laeuft;
  const anzahl = mehrzahl(gewaehlt.length, "Person", "Personen");

  // Auch bis die gespeicherte Fassung geladen ist: Danach baut sich das Formular neu auf, und inzwischen Getipptes wäre weg.
  return (
    <div className="mt-6" inert={saving || laeuft}>
      {rundmail ? (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Button disabled={gesperrt || !gewaehlt.length} onClick={() => { if (window.confirm(`«${rundmail.betreff}» an ${anzahl} senden?`)) los(() => rundmailSenden(rundmail.id, rundmail.updated, lager.zeitraum, gewaehlt.map((e) => e.email))); }}><Send /> An {anzahl} senden</Button>
          <Button variant="outline" className="bg-white" disabled={gesperrt} onClick={() => { const an = window.prompt("Testmail an:", ich); if (an) los(() => testSenden(rundmail.id, rundmail.updated, lager.zeitraum, an)); }}>Testmail</Button>
          <Button variant="dangerOutline" disabled={laeuft} onClick={() => { if (window.confirm("Diesen Entwurf löschen?")) los(async () => { await cockpit(`rundmails/${rundmail.id}`, "DELETE"); router.push(lagerPfad(lager.id, "emails")); return { ok: true, meldung: "Entwurf gelöscht" }; }); }}>Löschen</Button>
        </div>
      ) : null}
      {hinweise.length ? <ul className="mb-5 space-y-1">{hinweise.map((h) => <li key={h} className="flex items-start gap-1.5 text-sm font-semibold text-amber-900"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {h}</li>)}</ul> : null}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <section className={cn(KARTE, "space-y-5")}>
            <div className="space-y-2"><Label htmlFor="betreff">Betreff</Label><Input id="betreff" maxLength={150} autoComplete="off" value={f.betreff} onChange={(e) => setze({ betreff: e.target.value })} /></div>
            <div className="space-y-2"><p className="text-sm font-semibold text-ink">Text</p><MinimalEditor label="Text" value={f.inhalt} onChange={(inhalt) => setze({ inhalt })} className="[&_.richtext]:min-h-56" /></div>
            <Auswahl titel="Knopf" wert={f.knopf} setWert={(knopf) => setze({ knopf })} moeglich={[["", "Keiner"], ["anmeldung", KNOPF.anmeldung], ["lager", KNOPF.lager]]} />
            {dokumente.length ? (
              <fieldset><legend className="text-sm font-semibold text-ink">Dokumente</legend>
                {dokumente.map((d) => <Haken key={d.id} an={f.dokumente.includes(d.id)} setAn={(an) => setze({ dokumente: an ? [...f.dokumente, d.id] : f.dokumente.filter((x) => x !== d.id) })}>{d.name}</Haken>)}
              </fieldset>
            ) : null}
          </section>
          <section className={KARTE}>
            <Auswahl titel="Empfänger" wert={f.gruppe} setWert={(gruppe: Gruppe) => setze({ gruppe, ohne: [] })} moeglich={Object.entries(GRUPPEN) as [Gruppe, string][]} />
            <details className="mt-4">
              <summary className="cursor-pointer font-bold text-accent">{gewaehlt.length === liste.length ? anzahl : `${gewaehlt.length} von ${liste.length} Personen`}</summary>
              <div className="mt-2 flex gap-4 text-sm font-bold text-accent">
                <button type="button" className="min-h-10" onClick={() => setze({ ohne: [] })}>Alle</button><button type="button" className="min-h-10" onClick={() => setze({ ohne: liste.map((e) => e.email) })}>Keine</button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {liste.map((e) => <Haken key={e.email} an={!ohne.has(e.email)} setAn={(an) => setze({ ohne: an ? f.ohne.filter((x) => x !== e.email) : [...f.ohne, e.email] })}><span className="wrap-anywhere">{e.name || e.email}{e.name ? <span className="block text-sm font-normal text-muted">{e.email}</span> : null}</span></Haken>)}
              </div>
            </details>
          </section>
          {post.length ? <section className={KARTE}><h2 className="mb-3 font-display text-xl text-ink">Testmails</h2><PostStatus post={post} /></section> : null}
        </div>
        <div className="min-w-0 xl:sticky xl:top-6"><Vorschau html={html} /></div>
      </div>
      <DirtySaveBar dirty={dirty} saving={saving} onSave={() => void save()} label={rundmail ? undefined : "Neue E-Mail"} />
    </div>
  );
}

function Auswahl<T extends string>({ titel, wert, setWert, moeglich }: { titel: string; wert: T; setWert: (w: T) => void; moeglich: [T, string][] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">{titel}</legend>
      <div className="flex flex-wrap gap-2">
        {moeglich.map(([w, label]) => (
          <label key={w} className={cn("inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-sm font-bold has-focus-visible:ring-2 has-focus-visible:ring-accent/40", w === wert ? "border-ink bg-ink text-white" : "border-ink/15 bg-white text-ink hover:border-ink/40")}>
            <input type="radio" name={titel} checked={w === wert} onChange={() => setWert(w)} className="sr-only" />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Haken({ an, setAn, children }: { an: boolean; setAn: (an: boolean) => void; children: React.ReactNode }) {
  return <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 font-semibold text-ink"><input type="checkbox" checked={an} onChange={(e) => setAn(e.target.checked)} className="size-5 shrink-0 accent-[var(--color-accent)]" /> {children}</label>;
}

/**
 * Zeigt die Mail wie im Postfach. Der Rahmen erlaubt keine Skripte. Direkt hineingeschrieben statt über srcDoc: Das
 * legte bei jeder Änderung einen Eintrag im Verlauf an, und «Zurück» ging durch alle Zwischenstände.
 */
export function Vorschau({ html }: { html: string }) {
  const [handy, setHandy] = React.useState(true);
  const rahmen = React.useRef<HTMLIFrameElement>(null);
  React.useEffect(() => {
    const dok = rahmen.current?.contentDocument;
    if (!dok) return;
    const oben = dok.documentElement?.scrollTop ?? 0;
    dok.open();
    dok.write(html.replaceAll('src="cid:', 'src="/mail/'));
    dok.close();
    // Ein Klick führte den Rahmen auf eine Fehlerseite und legte einen Eintrag im Verlauf an, an dem das Speichern hängen bliebe.
    dok.addEventListener("click", (e) => e.preventDefault());
    dok.documentElement.scrollTop = oben;
  }, [html]);
  return (
    <section aria-label="Vorschau" className="rounded-[1.5rem] border border-ink/10 bg-ink/[0.04] p-3 sm:p-4">
      <div className="mb-3 flex justify-center gap-1" role="group" aria-label="Vorschau auf">
        {([[true, "Handy", Smartphone], [false, "Computer", Monitor]] as const).map(([w, label, Icon]) => (
          <button key={label} type="button" aria-pressed={handy === w} onClick={() => setHandy(w)} className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold", handy === w ? "bg-ink text-white" : "text-muted hover:text-ink")}><Icon className="size-4" aria-hidden /> {label}</button>
        ))}
      </div>
      <iframe title="Vorschau der E-Mail" sandbox="allow-same-origin" ref={rahmen} className={cn("mx-auto block h-[42rem] w-full rounded-xl border border-ink/10 bg-white", handy ? "max-w-[375px]" : "max-w-[680px]")} />
    </section>
  );
}

/** Neue Rundmail mit demselben Text, etwa für eine Erinnerung. */
export function KopierenKnopf({ rundmail: r }: { rundmail: Rundmail }) {
  const router = useRouter();
  const [laeuft, start] = React.useTransition();
  return (
    <Button variant="outline" className="w-full bg-white" disabled={laeuft} onClick={() => start(async () => {
      try {
        const neu = await speichern<Rundmail>("rundmails", undefined, { lager: r.lager, status: "entwurf", betreff: r.betreff, inhalt: r.inhalt, knopf: r.knopf, dokumente: r.dokumente, gruppe: r.gruppe, ohne: r.ohne });
        router.push(lagerPfad(r.lager, "emails", neu.id));
      } catch {
        toast.error("Kopieren fehlgeschlagen. Bitte nochmals versuchen.");
      }
    })}><Copy /> Als neue E-Mail verwenden</Button>
  );
}
