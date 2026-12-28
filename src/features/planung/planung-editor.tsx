"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ICON_BUTTON } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DirtySaveBar, useFormular, useSaveAction } from "@/components/edit/save-dialog";
import { speichern } from "@/lib/cockpit";
import { cn } from "@/lib/utils";
import { ibanFehler, LEERE_TARIFE, LEERES_KONTO, rappenAus, rappenText, stufenFehler, type Konto, type Lagerplanung, type Tarife } from "./tarife";

type Text = Record<string, string>;
/** In den Eingaben steht Text, damit Halbfertiges wie «51» oder «5.» beim Tippen stehen bleibt. */
interface Formular {
  ab: string; bis: string; mail_an: string; zahlbar_bis: string; konto: Konto; kartendepot: string;
  lager: Text[]; skipass: (Text & { ausweis: string })[]; kurtaxe: Text[];
}

const zahl = (n: number | null) => (n === null ? "" : String(n));
function formularAus(p: Partial<Lagerplanung>): Formular {
  const t = p.tarife ?? LEERE_TARIFE;
  return {
    ab: p.anmeldung_ab || "", bis: p.anmeldung_bis || "", mail_an: p.mail_an || "", zahlbar_bis: p.zahlbar_bis || "",
    konto: { ...LEERES_KONTO, ...p.konto }, kartendepot: rappenText(t.kartendepot),
    lager: t.lager.map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), woche: rappenText(s.woche), nacht: rappenText(s.nacht) })),
    skipass: t.skipass.map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), ausweis: s.ausweis ? "ja" : "", ...Object.fromEntries(s.tage.map((r, i) => [`t${i + 1}`, rappenText(r)])) })),
    kurtaxe: t.kurtaxe.map((s) => ({ name: s.name, ab: zahl(s.ab), bis: zahl(s.bis), nacht: rappenText(s.nacht) })),
  };
}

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
  for (const [wo, stufen] of [["Lagerkosten", tarife.lager], ["Skipass", tarife.skipass], ["Kurtaxe", tarife.kurtaxe]] as const) {
    const f = stufenFehler(stufen);
    if (f) fehler ||= `${wo}: ${f}`;
  }
  return fehler || tarife;
}

export function PlanungEditor({ lagerId, planung, vorlage }: { lagerId: string; planung: Lagerplanung | null; vorlage: Lagerplanung | null }) {
  const [stand, setStand] = React.useState(planung);
  // Ohne eigenen Eintrag Tarife, Konto und Adresse vom letzten Lager vorschlagen, nie die Daten des Zeitraums.
  const start = React.useMemo(() => formularAus(stand ?? { mail_an: vorlage?.mail_an, tarife: vorlage?.tarife, konto: vorlage?.konto }), [stand, vorlage]);
  const { wert: f, setWert, dirty, nachSpeichern } = useFormular(start, false);
  const { saving, run } = useSaveAction();
  const setze = (neu: Partial<Formular>) => setWert((alt) => ({ ...alt, ...neu }));

  const save = async () => {
    const tarife = tarifeAus(f);
    const iban = f.konto.iban.trim() && ibanFehler(f.konto.iban);
    const fehler = !f.ab !== !f.bis ? "Bitte Beginn und Ende der Anmeldung eingeben oder beide leer lassen."
      : f.bis < f.ab ? "Die Anmeldung endet vor dem Beginn."
      : f.ab && !f.mail_an.trim() ? "Bitte die E-Mail-Adresse eingeben, an die Anmeldungen gehen."
      : iban || (typeof tarife === "string" ? tarife : "");
    if (fehler) return void toast.error(fehler);
    await run(async () => {
      const daten = { anmeldung_ab: f.ab, anmeldung_bis: f.bis, mail_an: f.mail_an.trim(), zahlbar_bis: f.zahlbar_bis, tarife, konto: { ...f.konto, iban: f.konto.iban.replace(/\s/g, "").toUpperCase() } };
      const neu = await speichern<Lagerplanung>("lagerplanung", stand?.id, stand ? { ...daten, vorher: JSON.stringify(stand) } : { ...daten, lager: lagerId });
      setStand(neu);
      nachSpeichern(f, formularAus(neu));
    });
  };

  const datum = (id: "ab" | "bis" | "zahlbar_bis", label: string) => (
    <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} type="date" value={f[id]} onChange={(e) => setze({ [id]: e.target.value })} /></div>
  );
  const konto = (id: keyof Konto, label: string, className?: string) => (
    <div className={cn("space-y-2", className)}><Label htmlFor={`konto-${id}`}>{label}</Label>
      <Input id={`konto-${id}`} autoComplete="off" value={f.konto[id]} onChange={(e) => setze({ konto: { ...f.konto, [id]: e.target.value } })} /></div>
  );

  return (
    <div className="mt-6 space-y-5 pb-4">
      <Block titel="Anmeldung">
        <div className="grid gap-4 sm:grid-cols-3">
          {datum("ab", "Offen ab")}{datum("bis", "Offen bis und mit")}
          <div className="space-y-2"><Label htmlFor="mail_an">Anmeldungen gehen an</Label><Input id="mail_an" type="email" autoComplete="off" value={f.mail_an} onChange={(e) => setze({ mail_an: e.target.value })} /></div>
        </div>
      </Block>
      <Block titel="Lagerkosten">
        <Stufen zeilen={f.lager} setZeilen={(lager) => setze({ lager })} spalten={[["woche", "Ganze Woche"], ["nacht", "Pro Nacht"]]} />
      </Block>
      <Block titel="Skipass">
        <Stufen zeilen={f.skipass} setZeilen={(skipass) => setze({ skipass: skipass as Formular["skipass"] })} ausweis
          spalten={Array.from({ length: 8 }, (_, i) => [`t${i + 1}`, i ? `${i + 1} Tage` : "1 Tag"])} />
        <div className="mt-5 max-w-44 space-y-2"><Label htmlFor="kartendepot">Kartendepot</Label><Input id="kartendepot" inputMode="decimal" value={f.kartendepot} onChange={(e) => setze({ kartendepot: e.target.value })} /></div>
      </Block>
      <Block titel="Kurtaxe">
        <Stufen zeilen={f.kurtaxe} setZeilen={(kurtaxe) => setze({ kurtaxe })} spalten={[["nacht", "Pro Nacht"]]} />
      </Block>
      <Block titel="Konto für die Rechnungen">
        <div className="grid gap-4 sm:grid-cols-6">
          {konto("name", "Inhaber", "sm:col-span-3")}{konto("iban", "IBAN", "sm:col-span-3")}
          {konto("strasse", "Strasse und Nummer", "sm:col-span-3")}{konto("plz", "PLZ")}{konto("ort", "Ort", "sm:col-span-2")}
          <div className="sm:col-span-3">{datum("zahlbar_bis", "Rechnungen zahlbar bis")}</div>
        </div>
      </Block>
      <DirtySaveBar dirty={dirty || (!stand && !!vorlage)} saving={saving} onSave={save} label={stand ? undefined : "Noch nicht gespeichert"} />
    </div>
  );
}

function Block({ titel, children }: { titel: string; children: React.ReactNode }) {
  return <section className="rounded-[1.5rem] border border-ink/10 bg-white p-5 sm:p-7"><h2 className="mb-5 font-display text-2xl text-ink">{titel}</h2>{children}</section>;
}

function Stufen({ zeilen, setZeilen, spalten, ausweis }: { zeilen: Text[]; setZeilen: (zeilen: Text[]) => void; spalten: (readonly [string, string])[] | string[][]; ausweis?: boolean }) {
  const setze = (i: number, neu: Text) => setZeilen(zeilen.map((z, n) => (n === i ? { ...z, ...neu } : z)));
  const zelle = (z: Text, i: number, feld: string, label: string, breite: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <td className="py-1 pr-2"><Input aria-label={`${label}, ${z.name}`} autoComplete="off" value={z[feld] ?? ""} onChange={(e) => setze(i, { [feld]: e.target.value })} className={cn("h-11 px-3", breite)} {...extra} /></td>
  );
  return (
    <div>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
        <table className="text-left text-sm">
          <thead><tr className="text-muted">
            {["Stufe", "Alter von", "bis", ...(ausweis ? ["Mit Ausweis"] : []), ...spalten.map(([, label]) => label), ""].map((t, i) => <th key={i} scope="col" className="whitespace-nowrap pb-1 pr-2 font-semibold">{t}</th>)}
          </tr></thead>
          <tbody>
            {zeilen.map((z, i) => (
              <tr key={i}>
                {zelle(z, i, "name", "Stufe", "w-36")}
                {zelle(z, i, "ab", "Alter von", "w-16", { inputMode: "numeric" })}
                {zelle(z, i, "bis", "Alter bis", "w-16", { inputMode: "numeric", placeholder: "∞" })}
                {ausweis ? <td className="py-1 pr-2 text-center"><input type="checkbox" aria-label={`Nur mit Ausweis, ${z.name}`} checked={z.ausweis === "ja"} onChange={(e) => setze(i, { ausweis: e.target.checked ? "ja" : "" })} className="size-5 accent-[var(--color-accent)]" /></td> : null}
                {spalten.map(([feld, label]) => <React.Fragment key={feld}>{zelle(z, i, feld, label, ausweis ? "w-[4.25rem] px-2 text-right" : "w-20 text-right", { inputMode: "decimal" })}</React.Fragment>)}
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
