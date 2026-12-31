"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAbschnitt } from "@/components/edit/abschnitt";
import { ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CockpitFehler, speichern } from "@/lib/cockpit";
import { cn } from "@/lib/utils";
import type { Vorschlag } from "./queries";
import { anschliessen, ibanFehler, LEERE_TARIFE, LEERES_KONTO, nachtpreis, rappenAus, rappenText, stufenFehler, type Konto, type Lagerplanung, type Stufe, type Tarife } from "./tarife";

interface Props { lagerId: string; planung: Lagerplanung | null; vorschlag: Vorschlag; schliessen: () => void }
type Felder = Omit<Lagerplanung, "id" | "lager" | "updated">;
const LEER: Felder = { anmeldung_ab: "", anmeldung_bis: "", mail_an: "", tarife: null, konto: null, zahlbar_bis: "" };

/**
 * Drei Abschnitte teilen sich einen Eintrag je Lager. Jeder schickt nur seine Felder und den Stand beim Öffnen: Hat jemand
 * dieselben Felder inzwischen geändert, lehnt PocketBase ab (409). Den Eintrag gibt es erst nach dem ersten Speichern.
 */
async function planungSpeichern(lagerId: string, jetzt: Lagerplanung | null, start: Lagerplanung | null, daten: Partial<Felder>) {
  try {
    await speichern("lagerplanung", jetzt?.id, jetzt ? { ...daten, vorher: JSON.stringify({ ...LEER, ...start }) } : { ...daten, lager: lagerId });
  } catch (e) {
    // Gleichzeitig in einem zweiten Fenster angelegt. Andere Fehler, etwa eine ungültige E-Mail-Adresse, nicht so nennen.
    if (e instanceof CockpitFehler && (e.response.data as { lager?: { code?: string } } | undefined)?.lager?.code === "validation_not_unique") throw new CockpitFehler(409, { message: "Die Planung wurde inzwischen in einem anderen Fenster angelegt. Bitte deine Eingaben kopieren und die Seite neu laden." });
    throw e;
  }
}

export function AnmeldezeitraumFormular({ lagerId, planung, vorschlag, schliessen }: Props) {
  const [start] = React.useState(planung);
  const { wert: f, setze, sichern, saving, fuss } = useAbschnitt({ ab: start?.anmeldung_ab ?? "", bis: start?.anmeldung_bis ?? "", mail_an: start?.mail_an || vorschlag.mail_an }, schliessen);
  const save = () => {
    const fehler = !f.ab !== !f.bis ? "Bitte Beginn und Ende der Anmeldung eingeben oder beide leer lassen."
      : f.bis < f.ab ? "Die Anmeldung endet vor dem Beginn."
      : f.ab && !f.mail_an.trim() ? "Bitte die E-Mail-Adresse eingeben, an die Anmeldungen gehen." : "";
    void sichern(fehler, () => planungSpeichern(lagerId, planung, start, { anmeldung_ab: f.ab, anmeldung_bis: f.bis, mail_an: f.mail_an.trim() }), "Speichern fehlgeschlagen. Stimmt die E-Mail-Adresse?");
  };
  return (
    <div inert={saving}>
      <p className="mb-4 text-sm leading-relaxed text-muted">In dieser Zeit steht auf der Lagerseite der Knopf «Anmelden». Leer heisst: keine Online-Anmeldung.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Feld id="ab" label="Offen ab"><Input id="ab" type="date" value={f.ab} onChange={(e) => setze({ ab: e.target.value })} /></Feld>
        <Feld id="bis" label="Offen bis und mit"><Input id="bis" type="date" value={f.bis} onChange={(e) => setze({ bis: e.target.value })} /></Feld>
        <Feld id="mail_an" label="Anmeldungen gehen an"><Input id="mail_an" type="email" autoComplete="off" value={f.mail_an} onChange={(e) => setze({ mail_an: e.target.value })} /></Feld>
      </div>
      {fuss(save)}
    </div>
  );
}

type Text = Record<string, string>;
/** In den Eingaben steht Text, damit Halbfertiges wie «51» oder «5.» beim Tippen stehen bleibt. */
interface Formular { kartendepot: string; lager: Text[]; skipass: (Text & { ausweis: string })[]; kurtaxe: Text[] }

const zahl = (n: number | null) => (n === null ? "" : String(n));
/** Die Jüngsten zuoberst, eine Stufe mit Ausweis nach der gewöhnlichen im selben Alter. */
const nachAlter = <T extends Stufe & { ausweis?: boolean }>(stufen: T[]) => [...stufen].sort((a, b) => a.ab - b.ab || Number(!!a.ausweis) - Number(!!b.ausweis));
const formularAus = (t: Tarife): Formular => ({
  kartendepot: rappenText(t.kartendepot),
  lager: nachAlter(t.lager).map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), woche: rappenText(s.woche), nacht: s.nacht === nachtpreis(s.woche) ? "" : rappenText(s.nacht) })),
  skipass: nachAlter(t.skipass).map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), ausweis: s.ausweis ? "ja" : "", ...Object.fromEntries(s.tage.map((r, i) => [`t${i + 1}`, rappenText(r)])) })),
  kurtaxe: nachAlter(t.kurtaxe).map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), nacht: rappenText(s.nacht) })),
});

function tarifeAus(f: Formular): Tarife | string {
  let fehler = "";
  const geld = (text: string, wo: string) => {
    const r = rappenAus(text ?? "");
    if (r === undefined) fehler ||= `${wo}: «${text}» ist kein Betrag.`;
    return r ?? null;
  };
  const stufe = (s: Text) => ({ name: s.name.trim() || "Stufe", ab: Number(s.ab || 0), bis: s.bis === "" ? null : Number(s.bis) });
  const tarife: Tarife = {
    lager: f.lager.map((s) => ({ ...stufe(s), woche: geld(s.woche, "Lagerkosten"), nacht: geld(s.nacht, "Lagerkosten") })),
    skipass: f.skipass.map((s) => ({ ...stufe(s), ausweis: s.ausweis === "ja", tage: Array.from({ length: 8 }, (_, i) => geld(s[`t${i + 1}`], "Skipass")) })),
    kurtaxe: f.kurtaxe.map((s) => ({ ...stufe(s), nacht: geld(s.nacht, "Kurtaxe") })),
    kartendepot: geld(f.kartendepot, "Kartendepot"),
  };
  for (const [wo, zeilen, stufen] of [["Lagerkosten", f.lager, tarife.lager], ["Skipass", f.skipass, tarife.skipass], ["Kurtaxe", f.kurtaxe, tarife.kurtaxe]] as const) {
    const ohne = zeilen.find((z, i) => !z.ausweis && !z.bis && zeilen.slice(i + 1).some((x) => !x.ausweis)), falsch = ohne ? `Bis zu welchem Alter gilt «${ohne.name || "die neue Stufe"}»?` : stufenFehler(stufen);
    if (falsch) fehler ||= `${wo}: ${falsch}`;
  }
  return fehler || tarife;
}

export function PreiseFormular({ lagerId, planung, vorschlag, schliessen }: Props) {
  const [start] = React.useState(planung);
  const { wert: f, setze, sichern, saving, fuss } = useAbschnitt(formularAus(start?.tarife ?? vorschlag.preise?.wert ?? LEERE_TARIFE), schliessen);
  const save = () => {
    const tarife = tarifeAus(f);
    void sichern(typeof tarife === "string" && tarife, () => planungSpeichern(lagerId, planung, start, { tarife: tarife as Tarife }));
  };
  return (
    <div className="space-y-7" inert={saving}>
      <Tabelle titel="Lagerkosten"><Stufen zeilen={f.lager} setZeilen={(lager) => setze({ lager })} spalten={[["woche", "Ganze Woche"], ["nacht", "Pro Nacht"]]} vonSelbst={(z) => rappenText(nachtpreis(rappenAus(z.woche ?? "") ?? null))} />
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">«Pro Nacht» gilt nur für Personen, die nicht die ganze Woche bleiben, zusammen nie mehr als die ganze Woche. Grau ist von selbst gerechnet: ein Siebtel der Woche, auf 10 Franken aufgerundet. Trag nur etwas ein, wenn es anders sein soll.</p></Tabelle>
      <Tabelle titel="Skipass">
        <Stufen zeilen={f.skipass} setZeilen={(skipass) => setze({ skipass: skipass as Formular["skipass"] })} ausweis
          spalten={Array.from({ length: 8 }, (_, i) => [`t${i + 1}`, i ? `${i + 1} Tage` : "1 Tag"])} />
        <div className="mt-4 max-w-44 space-y-2"><Label htmlFor="kartendepot">Kartendepot</Label><Input id="kartendepot" inputMode="decimal" value={f.kartendepot} onChange={(e) => setze({ kartendepot: e.target.value })} /></div>
      </Tabelle>
      <Tabelle titel="Kurtaxe"><Stufen zeilen={f.kurtaxe} setZeilen={(kurtaxe) => setze({ kurtaxe })} spalten={[["nacht", "Pro Nacht"]]} /></Tabelle>
      {fuss(save)}
    </div>
  );
}

export function KontoFormular({ lagerId, planung, vorschlag, schliessen }: Props) {
  const [start] = React.useState(planung);
  const { wert: f, setze, sichern, saving, fuss } = useAbschnitt({ ...LEERES_KONTO, ...(start?.konto ?? vorschlag.konto?.wert), zahlbar_bis: start?.zahlbar_bis ?? "" }, schliessen);
  const save = () => {
    const { zahlbar_bis, ...konto } = f, fehler = konto.iban.trim() && ibanFehler(konto.iban);
    void sichern(fehler, () => planungSpeichern(lagerId, planung, start, { zahlbar_bis, konto: { ...konto, iban: konto.iban.replace(/\s/g, "").toUpperCase() } }));
  };
  const feld = (id: keyof Konto, label: string, className?: string) => (
    <Feld id={`konto-${id}`} label={label} className={className}><Input id={`konto-${id}`} autoComplete="off" value={f[id]} onChange={(e) => setze({ [id]: e.target.value })} /></Feld>
  );
  return (
    <div inert={saving}>
      <div className="grid gap-4 sm:grid-cols-6">
        {feld("name", "Inhaber", "sm:col-span-3")}{feld("iban", "IBAN", "sm:col-span-3")}
        {feld("strasse", "Strasse und Nummer", "sm:col-span-3")}{feld("plz", "PLZ")}{feld("ort", "Ort", "sm:col-span-2")}
        <Feld id="zahlbar_bis" label="Rechnungen zahlbar bis" className="sm:col-span-3"><Input id="zahlbar_bis" type="date" value={f.zahlbar_bis} onChange={(e) => setze({ zahlbar_bis: e.target.value })} /></Feld>
      </div>
      {fuss(save)}
    </div>
  );
}

const Feld = ({ id, label, className, children }: { id: string; label: string; className?: string; children: React.ReactNode }) => <div className={cn("space-y-2", className)}><Label htmlFor={id}>{label}</Label>{children}</div>;
const Tabelle = ({ titel, children }: { titel: string; children: React.ReactNode }) => <div><h3 className="mb-3 font-display text-xl text-ink">{titel}</h3>{children}</div>;

/** `vonSelbst`: was in der letzten Spalte gilt, solange dort nichts steht. */
function Stufen({ zeilen, setZeilen: melde, spalten, ausweis, vonSelbst }: { zeilen: Text[]; setZeilen: (zeilen: Text[]) => void; spalten: (readonly [string, string])[] | string[][]; ausweis?: boolean; vonSelbst?: (zeile: Text) => string }) {
  const setZeilen = (neu: Text[]) => melde(anschliessen(neu)), letzte = zeilen.findLastIndex((z) => !z.ausweis);
  const setze = (i: number, neu: Text) => setZeilen(zeilen.map((z, n) => (n === i ? { ...z, ...neu } : z)));
  const eingabe = (z: Text, i: number, feld: string, label: string, breite: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Input aria-label={`${label}, ${z.name}`} autoComplete="off" value={z[feld] ?? ""} onChange={(e) => setze(i, { [feld]: e.target.value })} className={cn("h-11 px-3", breite)} {...extra} />
  );
  return (
    <div>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mr-7 sm:ml-0 sm:pl-0 sm:pr-7">
        <table className="text-left text-sm">
          <thead><tr className="text-muted">
            {["Stufe", "Alter", ...(ausweis ? ["Mit Ausweis"] : []), ...spalten.map(([, label]) => label), ""].map((t, i) => <th key={i} scope="col" className="whitespace-nowrap pb-1 pr-2 font-semibold">{t}</th>)}
          </tr></thead>
          <tbody>
            {zeilen.map((z, i) => (
              <tr key={i}>
                <td className="py-1 pr-2">{eingabe(z, i, "name", "Stufe", "w-28 sm:w-36")}</td>
                <td className="py-1 pr-2"><span className="flex items-center gap-1.5 whitespace-nowrap font-semibold tabular-nums text-ink">
                  {z.ausweis ? <>{eingabe(z, i, "ab", "Alter von", "w-12 px-2 text-center", { inputMode: "numeric" })} bis {eingabe(z, i, "bis", "Alter bis", "w-12 px-2 text-center", { inputMode: "numeric" })}</>
                    : i === letzte ? (zeilen.length === 1 || z.ab === "0" ? "alle" : z.ab ? `ab ${z.ab}` : "")
                    : <><span className="min-w-11 text-right">{z.ab ? `${z.ab} bis` : "bis"}</span>{eingabe(z, i, "bis", "Alter bis", "w-12 px-2 text-center", { inputMode: "numeric" })}</>}
                </span></td>
                {ausweis ? <td className="py-1 pr-2 text-center"><input type="checkbox" aria-label={`Nur mit Ausweis, ${z.name}`} checked={z.ausweis === "ja"} onChange={(e) => setze(i, { ausweis: e.target.checked ? "ja" : "" })} className="size-5 accent-[var(--color-accent)]" /></td> : null}
                {spalten.map(([feld, label], n) => <td key={feld} className="py-1 pr-2">{eingabe(z, i, feld, label, ausweis ? "w-[4.25rem] px-2 text-right" : "w-20 text-right", { inputMode: "decimal", placeholder: n === spalten.length - 1 ? vonSelbst?.(z) : undefined })}</td>)}
                <td><button type="button" disabled={zeilen.length === 1} onClick={() => setZeilen(zeilen.filter((_, n) => n !== i))} className={ICON_BUTTON} aria-label={`Stufe ${z.name} entfernen`}><Trash2 className="size-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => setZeilen([...zeilen, { name: "", ab: "", bis: "" }])} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent"><Plus className="size-4" /> Stufe</button>
    </div>
  );
}
