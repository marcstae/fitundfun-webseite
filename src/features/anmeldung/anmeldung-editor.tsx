"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAktion } from "@/components/edit/aktion";
import { DirtySaveBar, useFormular } from "@/components/edit/save-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { bestaetigen, erfassen, korrigieren } from "./actions";
import { KontaktFelder, neuePerson, PersonFelder, type Eingabe } from "./person-felder";
import { alterAm, datumAusText, type Fehler, type Kontakt } from "./personen";
import type { Anmeldung } from "./queries";

interface Formular { kontakt: Kontakt; personen: Eingabe[]; bemerkung: string; notiz: string }
const LEER: Kontakt = { vorname: "", nachname: "", strasse: "", plz: "", ort: "", email: "", telefon: "" };

/** Dieselben Felder wie im Formular der Familien. Ohne `anmeldung` wird neu erfasst. */
export function AnmeldungEditor({ lager, anmeldung }: { lager: { id: string; von: string; bis: string }; anmeldung: Anmeldung | null }) {
  const router = useRouter();
  const start = React.useMemo<Formular>(() => ({
    kontakt: anmeldung?.kontakt ?? LEER, personen: anmeldung?.personen ?? [neuePerson(lager)], bemerkung: anmeldung?.bemerkung ?? "", notiz: anmeldung?.notiz ?? "",
  }), [anmeldung, lager]);
  const { wert: f, setWert, dirty, alsGespeichert } = useFormular(start);
  const [schluessel] = React.useState(() => crypto.randomUUID());
  const [fehler, setFehler] = React.useState<Fehler>({});
  const [offen, setOffen] = React.useState(anmeldung ? -1 : 0);
  const [saving, setSaving] = React.useState(false);
  const { laeuft, los } = useAktion();
  const setze = (neu: Partial<Formular>) => setWert((alt) => ({ ...alt, ...neu }));
  const vergessen = (praefix: string) => setFehler((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => !k.startsWith(praefix))));

  const save = async (status: "angemeldet" | "storniert" = anmeldung?.status ?? "angemeldet") => {
    setSaving(true);
    try {
      const angaben = { kontakt: f.kontakt, personen: f.personen, bemerkung: f.bemerkung };
      const e = anmeldung ? await korrigieren(anmeldung.id, anmeldung.updated, angaben, f.notiz, status) : await erfassen(lager.id, schluessel, angaben, f.notiz);
      if (!e.ok) {
        toast.error(e.meldung);
        const erster = e.fehler && Object.keys(e.fehler)[0];
        if (erster) {
          setFehler(e.fehler!);
          const karte = erster.match(/^personen\.(\d+)\./)?.[1];
          if (karte) setOffen(Number(karte));
          setTimeout(() => document.getElementById(erster)?.focus(), 60);
        }
        return;
      }
      setFehler({});
      alsGespeichert(f);
      toast.success(status !== (anmeldung?.status ?? "angemeldet") ? (status === "storniert" ? "Storniert" : "Wieder angemeldet") : "Gespeichert ✓");
      if (anmeldung) router.refresh(); else router.replace(`/admin/anmeldungen/${e.id}`);
    } catch {
      toast.error("Speichern fehlgeschlagen. Deine Eingaben sind noch da, bitte nochmals versuchen.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {anmeldung?.status === "angemeldet" && !anmeldung.bestaetigt ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="button" disabled={dirty || saving || laeuft} onClick={() => los(() => bestaetigen(lager.id, anmeldung.id), `Definitiv zusagen? Die Bestätigung geht an ${anmeldung.kontakt.email}.`)}><Check /> Bestätigen</Button>
          {dirty ? <p className="text-sm font-semibold text-red-800">Zuerst speichern.</p> : null}
        </div>
      ) : null}
      <section className={KARTE}>
        <h2 className="mb-5 font-display text-2xl text-ink">Kontakt</h2>
        <KontaktFelder autofill={false} kontakt={f.kontakt} setKontakt={(kontakt) => { setze({ kontakt }); vergessen("kontakt"); }} fehler={fehler} />
      </section>
      <section className={KARTE}>
        <h2 className="font-display text-2xl text-ink">Personen</h2>
        <ul className="mt-3 divide-y divide-ink/[0.07]">
          {f.personen.map((p, i) => {
            const geboren = datumAusText(p.geburtsdatum);
            return (
              <li key={i} className="py-1">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setOffen(offen === i ? -1 : i)} aria-expanded={offen === i} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left">
                    <ChevronDown className={cn("size-5 shrink-0 text-muted transition-transform", offen === i && "rotate-180")} aria-hidden />
                    <span className="min-w-0 truncate font-bold text-ink">{`${p.vorname} ${p.nachname}`.trim() || "Neue Person"}</span>
                    {geboren ? <span className="shrink-0 text-sm text-muted">{alterAm(geboren, lager.von)} Jahre</span> : null}
                  </button>
                  {f.personen.length > 1 ? (
                    <button type="button" aria-label={`${p.vorname || "Person"} entfernen`} className="grid size-11 place-items-center rounded-xl text-muted hover:bg-red-50 hover:text-red-700"
                      onClick={() => { if (window.confirm(`${p.vorname || "Diese Person"} entfernen?`)) { setze({ personen: f.personen.filter((_, n) => n !== i) }); setOffen(-1); setFehler({}); } }}>
                      <Trash2 className="size-4" />
                    </button>
                  ) : null}
                </div>
                {offen === i ? (
                  <div className="max-w-xl pb-5 pt-3">
                    <PersonFelder pfad={`personen.${i}`} person={p} lager={lager} fehler={fehler}
                      setPerson={(neu) => { setze({ personen: f.personen.map((x, n) => (n === i ? neu : x)) }); vergessen(`personen.${i}.`); }} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => { setze({ personen: [...f.personen, neuePerson(lager, f.personen.at(-1))] }); setOffen(f.personen.length); }} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent">
          <Plus className="size-4" /> Person
        </button>
      </section>
      <section className={cn(KARTE, "space-y-4")}>
        {(["bemerkung", "notiz"] as const).map((feld) => (
          <div key={feld} className="space-y-2">
            <Label htmlFor={feld}>{feld === "notiz" ? "Notiz der Lagerleitung" : "Bemerkung der Familie"}</Label>
            <textarea id={feld} rows={2} maxLength={2000} value={f[feld]} onChange={(e) => setze({ [feld]: e.target.value })} className="block w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" />
          </div>
        ))}
      </section>
      {anmeldung ? (
        <Button type="button" variant="outline" disabled={saving || dirty} title={dirty ? "Zuerst speichern" : undefined}
          onClick={() => { if (anmeldung.status === "storniert" || window.confirm("Diese Anmeldung stornieren? Sie bleibt gespeichert und lässt sich wieder aktivieren.")) void save(anmeldung.status === "storniert" ? "angemeldet" : "storniert"); }}>
          {anmeldung.status === "storniert" ? "Wieder anmelden" : "Anmeldung stornieren"}
        </Button>
      ) : null}
      <DirtySaveBar dirty={dirty} saving={saving} onSave={() => void save()} label={anmeldung ? undefined : "Neue Anmeldung"} />
    </div>
  );
}

const KARTE = "rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7";
