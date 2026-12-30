"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Gift, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DirtySaveBar, useFormular } from "@/components/edit/save-dialog";
import { ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LEITER, PREISART, type Preisart as Art } from "@/features/anmeldung/personen";
import { franken, rappenAus, rappenText } from "@/features/planung/tarife";
import { cn } from "@/lib/utils";
import { speichern } from "./actions";
import type { Rechnung } from "./lage";
import { depotAendern, mitDepot, summe, type Adresse, type Zeile, type Zusatz } from "./rechnen";

const ARTEN = Object.entries(PREISART) as [Art, string][];
/** Beträge stehen als Text in den Eingaben, damit Halbfertiges beim Tippen stehen bleibt. */
interface Formular { an: Adresse; frist: string; betraege: Record<Art, string>[]; /** Grund je Person, null = bezahlt normal. */ gratis: (string | null)[]; /** Wessen Kartendepot dabei wegfiel. */ ohneDepot: boolean[]; zusatz: { text: string; betrag: string }[] }

/** Wie `rappenAus`, aber auch negativ: Anzahlung oder Rabatt. */
const mitVorzeichen = (text: string) => {
  const minus = /^\s*[-–]/.test(text), r = rappenAus(text.replace(/^\s*[-–]/, ""));
  return minus && r ? -r : r;
};
const betraegeAus = (z: Zeile): Record<Art, string> => ({ lager: rappenText(z.lager.rappen), skipass: rappenText(z.skipass.rappen), kurtaxe: rappenText(z.kurtaxe.rappen) });
const zusatzAus = (z: Zusatz) => ({ text: z.text, betrag: rappenText(z.rappen) });
const aus = (r: Rechnung): Formular => ({ an: r.an, frist: r.frist, betraege: r.zeilen.map(betraegeAus), gratis: r.zeilen.map((z) => z.gratis ?? null), ohneDepot: r.zeilen.map((z) => !!z.ohne_depot), zusatz: r.zusatz.map(zusatzAus) });

/** `gesperrt`: Der Entwurf wird gerade nachgeführt, Getipptes ginge verloren. `children`: der Entscheid. Er verschwindet, solange etwas ungespeichert ist, sonst gälte er dem alten Stand. */
export function RechnungEditor({ rechnung: r, gesperrt, berechnet, depot, leiter, children }: {
  rechnung: Rechnung; gesperrt: boolean; children: React.ReactNode;
  /** Was die Personen nach Anmeldung und Preisen bezahlen, falls doch nicht gratis. */ berechnet: Zeile[]; depot: number | null; /** Namen der potenziellen Leiter. */ leiter: string[];
}) {
  const router = useRouter();
  const start = React.useMemo(() => aus(r), [r]);
  const { wert: f, setWert, dirty, alsGespeichert } = useFormular(start);
  const [saving, setSaving] = React.useState(false);
  const setze = (neu: Partial<Formular>) => setWert((alt) => ({ ...alt, ...neu }));
  const zeilen: Zeile[] = r.zeilen.map((z, i) => ({ ...z, ...Object.fromEntries(ARTEN.map(([art]) => [art, { ...z[art], rappen: rappenAus(f.betraege[i][art]) ?? null }])), gratis: f.gratis[i]?.trim() || undefined, ohne_depot: f.ohneDepot[i] || undefined }));
  const zusatz = f.zusatz.map((z) => ({ text: z.text, rappen: mitVorzeichen(z.betrag) ?? 0 }));

  /** Gratis heisst alles auf 0, auch das Kartendepot dieser Person. Einzelne Beträge lassen sich danach wieder eintragen. */
  const setGratis = (i: number, grund: string | null) => {
    const vorher = f.gratis[i], gratis = f.gratis.map((g, n) => (n === i ? grund : g)), z = r.zeilen[i];
    if ((vorher === null) === (grund === null)) return setze({ gratis });
    const normal = berechnet[i]?.name === z.name ? berechnet[i] : berechnet.find((b) => b.name === z.name) ?? z;
    // Nur wer den Skipass auf dieser Rechnung bezahlt, hat ein Depot (war die Person schon gratis, zählt der berechnete Preis), und zurück kommt nur, was wirklich wegfiel.
    const zusatz = grund === null ? (f.ohneDepot[i] ? depotAendern(f.zusatz, 1, depot) : null) : mitDepot(z.gratis ? normal : z) ? depotAendern(f.zusatz, -1, depot) : null;
    setze({
      gratis, ohneDepot: f.ohneDepot.map((o, n) => (n === i ? grund !== null && !!zusatz : o)), betraege: f.betraege.map((b, n) => (n !== i ? b : grund === null ? betraegeAus(normal) : { lager: "0", skipass: "0", kurtaxe: "0" })),
      zusatz: zusatz ?? f.zusatz,
    });
  };

  const save = async () => {
    const ohneGrund = f.gratis.findIndex((g) => g !== null && !g.trim());
    if (ohneGrund >= 0) return void toast.error(`Bitte angeben, warum ${r.zeilen[ohneGrund].name} gratis kommt.`);
    const falsch = [...f.betraege.flatMap((b) => Object.values(b)).filter((t) => rappenAus(t) === undefined), ...f.zusatz.map((z) => z.betrag).filter((t) => mitVorzeichen(t) === undefined)][0];
    if (falsch !== undefined) return void toast.error(`«${falsch}» ist kein Betrag.`);
    if (f.zusatz.some((z) => z.betrag.trim() && !z.text.trim())) return void toast.error("Bitte jeden weiteren Betrag beschreiben.");
    setSaving(true);
    try {
      const e = await speichern(r.id, r.updated, { an: f.an, zeilen, zusatz, frist: f.frist });
      if (!e.ok) return void toast.error(e.meldung);
      alsGespeichert(f);
      toast.success(e.meldung);
      router.refresh();
    } catch {
      toast.error("Speichern fehlgeschlagen. Deine Eingaben sind noch da, bitte nochmals versuchen.");
    } finally {
      setSaving(false);
    }
  };

  const adresse = (id: keyof Adresse, label: string, className: string) => (
    <div className={cn("space-y-2", className)}><Label htmlFor={`an-${id}`}>{label}</Label><Input id={`an-${id}`} autoComplete="off" value={f.an[id]} onChange={(e) => setze({ an: { ...f.an, [id]: e.target.value } })} /></div>
  );
  return (
    <div className="space-y-5" inert={saving || gesperrt}>
      <section className={KARTE}>
        <ul className="divide-y divide-ink/[0.07]">
          {r.zeilen.map((z, i) => (
            <li key={i} className="grid items-end gap-x-3 gap-y-3 py-4 first:pt-0 md:grid-cols-[minmax(0,1fr)_repeat(3,7rem)_6rem]">
              <p className="self-center"><span className="block wrap-anywhere font-bold text-ink">{z.name}</span><span className="block text-sm text-muted">{z.kategorie}</span>
                {leiter.includes(z.name) ? <span className="block text-sm font-semibold text-ink">{LEITER}</span> : null}
                {f.gratis[i] === null ? <button type="button" aria-label={`${z.name} kommt gratis`} onClick={() => setGratis(i, "")} className="-ml-1 mt-0.5 inline-flex min-h-10 items-center gap-1.5 px-1 text-sm font-bold text-accent hover:underline"><Gift className="size-4" aria-hidden /> Gratis</button> : null}</p>
              <div className="grid grid-cols-3 gap-3 md:contents">
                {ARTEN.map(([art, label]) => (
                  <label key={art} className="block">
                    <span className="block text-xs font-semibold text-muted">{label}<span className="block font-normal">{z[art].text || "–"}</span></span>
                    <Input aria-label={`${label}, ${z.name}`} inputMode="decimal" autoComplete="off" value={f.betraege[i][art]} aria-invalid={zeilen[i][art].rappen === null || undefined} placeholder="fehlt"
                      onChange={(e) => setze({ betraege: f.betraege.map((b, n) => (n === i ? { ...b, [art]: e.target.value } : b)) })} className="mt-1 h-11 px-3 text-right tabular-nums aria-invalid:border-red-700" />
                  </label>
                ))}
              </div>
              <p className="pb-2.5 text-right font-bold tabular-nums text-ink">{franken(summe([zeilen[i]], []))}</p>
              {f.gratis[i] === null ? null : <GratisWeil name={z.name} grund={f.gratis[i]} setGrund={(grund) => setGratis(i, grund)} />}
            </li>
          ))}
        </ul>
        <ul className="space-y-2 border-t border-ink/[0.07] pt-4">
          {f.zusatz.map((z, i) => (
            <li key={i} className="flex items-center gap-2">
              <Input aria-label="Weiterer Betrag, Beschreibung" placeholder="Anzahlung, Rabatt …" autoComplete="off" maxLength={60} value={z.text} onChange={(e) => setze({ zusatz: f.zusatz.map((x, n) => (n === i ? { ...x, text: e.target.value } : x)) })} className="h-11 min-w-0 flex-1 px-3" />
              <Input aria-label={`Betrag, ${z.text || "weiterer Betrag"}`} placeholder="–50" autoComplete="off" value={z.betrag} onChange={(e) => setze({ zusatz: f.zusatz.map((x, n) => (n === i ? { ...x, betrag: e.target.value } : x)) })} className="h-11 w-20 shrink-0 px-3 text-right tabular-nums" />
              <button type="button" aria-label={`${z.text || "Betrag"} entfernen`} onClick={() => setze({ zusatz: f.zusatz.filter((_, n) => n !== i) })} className={ICON_BUTTON}><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setze({ zusatz: [...f.zusatz, { text: "", betrag: "" }] })} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent"><Plus className="size-4" /> Betrag</button>
        <p className="mt-4 flex items-baseline justify-between border-t-2 border-ink pt-4 text-lg font-bold text-ink"><span>Total</span><span className="tabular-nums">CHF {franken(summe(zeilen, zusatz))}</span></p>
      </section>
      <section className={cn(KARTE, "grid gap-4 sm:grid-cols-6")}>
        {adresse("name", "Rechnung an", "sm:col-span-3")}{adresse("strasse", "Strasse und Nummer", "sm:col-span-3")}{adresse("plz", "PLZ", "sm:col-span-1")}{adresse("ort", "Ort", "sm:col-span-2")}
        <div className="space-y-2 sm:col-span-3"><Label htmlFor="frist">Zahlbar bis</Label><Input id="frist" type="date" value={f.frist} onChange={(e) => setze({ frist: e.target.value })} /></div>
      </section>
      {dirty ? <DirtySaveBar dirty saving={saving} onSave={() => void save()} /> : children}
    </div>
  );
}

const GRUENDE = ["Ski-Leiter", "Board-Leiter", "Küchenteam"];

/** Warum jemand nichts bezahlt. Die Knöpfe füllen nur das Feld aus. Der Grund steht auch auf der Rechnung. */
function GratisWeil({ name, grund, setGrund }: { name: string; grund: string; setGrund: (grund: string | null) => void }) {
  return (
    <div role="group" aria-label={`${name} kommt gratis, weil`} className="col-span-full flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3">
      <span className="mr-1 flex items-center gap-1.5 font-bold text-emerald-900"><Gift className="size-4" aria-hidden /> Gratis, weil</span>
      {GRUENDE.map((g) => <button key={g} type="button" aria-pressed={grund === g} onClick={() => setGrund(g)} className={cn("min-h-11 rounded-xl border px-3.5 text-sm font-bold", grund === g ? "border-emerald-700 bg-emerald-700 text-white" : "border-ink/15 bg-white text-ink hover:border-ink/40")}>{g}</button>)}
      <Input aria-label={`Grund, ${name}`} placeholder="anderer Grund" autoComplete="off" maxLength={40} value={grund} onChange={(e) => setGrund(e.target.value)} className="h-11 min-w-36 flex-1 px-3" />
      <button type="button" onClick={() => setGrund(null)} className="min-h-11 px-1 text-sm font-bold text-accent hover:underline">Doch nicht gratis</button>
    </div>
  );
}

const KARTE = "rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7";
