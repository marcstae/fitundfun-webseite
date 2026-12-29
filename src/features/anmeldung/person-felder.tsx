"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTagMitWochentag } from "@/lib/datum";
import { cn } from "@/lib/utils";
import { StrasseFeld } from "./strasse-feld";
import { alterAm, ausRaster, datumAusText, istDa, NIVEAU, rasterAus, SPORT, tage, type Fehler, type Kontakt, type Person, type Preisart } from "./personen";
import { EigenePreise, TageRaster } from "./tage-raster";

/** Person im Formular: dazu, ob jemand «Andere Tage» gewählt hat, auch wenn die Tage noch die üblichen sind. */
export type Eingabe = Omit<Person, "preis"> & { teilweise?: boolean; andereTage?: boolean; /** Beim Tippen als Text. */ preis?: Partial<Record<Preisart, string | number>> };
type Lager = { von: string; bis: string };

/** Üblicher Skipass: vom Tag nach der Anreise bis zum Tag vor der Abreise. */
function ueblicherSkipass({ anreise, abreise }: Pick<Person, "anreise" | "abreise">) {
  const da = tage(anreise, abreise);
  if (da.length < 2) return { skipass_von: "", skipass_bis: "" };
  return { skipass_von: da[1], skipass_bis: da[Math.max(1, da.length - 2)] };
}

export function neuePerson(lager: Lager, vorlage?: Partial<Eingabe>): Eingabe {
  const aufenthalt = { anreise: vorlage?.anreise || lager.von, abreise: vorlage?.abreise || lager.bis };
  return {
    vorname: "", nachname: vorlage?.nachname ?? "", geburtsdatum: "", ...aufenthalt, teilweise: vorlage?.teilweise,
    sport: "ski", niveau: "", ...ueblicherSkipass(aufenthalt), ausweis: false, vegetarisch: false, allergien: "", leiter: false,
  };
}

const AUSWAHL = "flex h-12 w-full rounded-xl border border-ink/15 bg-white px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

export function Feld({ id, label, fehler, className, children }: { id: string; label: string; fehler?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {fehler ? <p id={`${id}-fehler`} className="text-sm font-semibold text-red-700">{fehler}</p> : null}
    </div>
  );
}

const fehlerProps = (id: string, fehler?: string) => ({
  id, "aria-invalid": fehler ? true : undefined, "aria-describedby": fehler ? `${id}-fehler` : undefined,
  className: fehler ? "border-red-600" : undefined,
});

/** Auswahl aus wenigen Möglichkeiten: grosse Tippflächen statt einer Liste zum Aufklappen. */
function Wahl<T extends string>({ name, label, wert, wahl, onChange, fehler }: {
  name: string; label: string; wert: T | ""; wahl: readonly (readonly [T, string])[]; onChange: (wert: T) => void; fehler?: string;
}) {
  return (
    <fieldset className="min-w-0" aria-describedby={fehler ? `${name}-fehler` : undefined}>
      <legend className="mb-1.5 text-sm font-semibold text-ink">{label}</legend>
      <div className="flex gap-1.5">
        {wahl.map(([key, text], i) => (
          <label key={key} className="min-w-0 flex-1">
            <input type="radio" id={i ? undefined : name} name={name} className="peer sr-only" checked={wert === key} onChange={() => onChange(key)} />
            <span className={cn(
              "flex min-h-12 items-center justify-center rounded-xl border bg-white px-1.5 text-center text-[0.94rem] font-semibold leading-tight text-ink transition peer-checked:border-accent peer-checked:bg-accent peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2",
              fehler ? "border-red-600" : "border-ink/15"
            )}>{text}</span>
          </label>
        ))}
      </div>
      {fehler ? <p id={`${name}-fehler`} className="mt-1.5 text-sm font-semibold text-red-700">{fehler}</p> : null}
    </fieldset>
  );
}

export function Haken({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (wert: boolean) => void; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-base leading-snug text-ink">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-6 shrink-0 accent-[var(--color-accent)]" />
      <span>{children}</span>
    </label>
  );
}

const TagWahl = ({ id, wert, wahl, onChange, fehler }: { id: string; wert: string; wahl: string[]; onChange: (tag: string) => void; fehler?: string }) => (
  <select {...fehlerProps(id, fehler)} value={wert} onChange={(e) => onChange(e.target.value)} className={cn(AUSWAHL, fehler && "border-red-600")}>
    {wahl.includes(wert) ? null : <option value="">Wählen</option>}
    {wahl.map((tag) => <option key={tag} value={tag}>{formatTagMitWochentag(tag)}</option>)}
  </select>
);

export function KontaktFelder({ kontakt, setKontakt, fehler, autofill = true }: {
  kontakt: Kontakt; setKontakt: (kontakt: Kontakt) => void; fehler: Fehler; autofill?: boolean;
}) {
  const feld = (name: keyof Kontakt, label: string, ausfuellen: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, className?: string) => {
    const id = `kontakt.${name}`;
    return (
      <Feld id={id} label={label} fehler={fehler[id]} className={className}>
        <Input {...fehlerProps(id, fehler[id])} value={kontakt[name]} autoComplete={autofill ? ausfuellen : "off"}
          onChange={(e) => setKontakt({ ...kontakt, [name]: e.target.value })} {...extra} />
      </Feld>
    );
  };
  return (
    <div className="grid grid-cols-6 gap-x-3 gap-y-4">
      {feld("vorname", "Vorname", "given-name", { autoCapitalize: "words" }, "col-span-3")}
      {feld("nachname", "Nachname", "family-name", { autoCapitalize: "words" }, "col-span-3")}
      <Feld id="kontakt.strasse" label="Strasse und Nummer" fehler={fehler["kontakt.strasse"]} className="col-span-6">
        <StrasseFeld {...fehlerProps("kontakt.strasse", fehler["kontakt.strasse"])} kontakt={kontakt} setKontakt={setKontakt} autoComplete={autofill ? "street-address" : "off"} autoCapitalize="words" />
      </Feld>
      {feld("plz", "PLZ", "postal-code", { inputMode: "numeric", maxLength: 10 }, "col-span-2")}
      {feld("ort", "Ort", "address-level2", { autoCapitalize: "words" }, "col-span-4")}
      {feld("email", "E-Mail", "email", { type: "email", inputMode: "email", autoCapitalize: "none", spellCheck: false }, "col-span-6 sm:col-span-3")}
      {feld("telefon", "Handynummer", "tel", { type: "tel", inputMode: "tel" }, "col-span-6 sm:col-span-3")}
    </div>
  );
}

/** `cockpit`: Die Lagerleitung wählt jeden Tag einzeln und kann eigene Preise abmachen. */
export function PersonFelder({ pfad, person: p, setPerson, fehler, lager, cockpit = false }: {
  /** «personen.0», davon leiten sich die Kennungen der Felder und Fehler ab. */
  pfad: string; person: Eingabe; setPerson: (person: Eingabe) => void; fehler: Fehler; lager: Lager; cockpit?: boolean;
}) {
  const id = (feld: string) => `${pfad}.${feld}`;
  const f = (feld: string) => fehler[id(feld)];
  const setze = (neu: Partial<Eingabe>) => setPerson({ ...p, ...neu });
  const woche = tage(lager.von, lager.bis);
  // Auch nach «Ganze Woche»: Wurde der Lagerzeitraum seither verschoben, passen die gemerkten Tage nicht mehr und müssen sichtbar sein.
  const teilweise = p.teilweise || p.anreise !== lager.von || p.abreise !== lager.bis;
  const ueblich = ueblicherSkipass(p);
  const skipass = !p.skipass_von && !p.skipass_bis && !p.andereTage ? "kein"
    : p.andereTage || p.skipass_von !== ueblich.skipass_von || p.skipass_bis !== ueblich.skipass_bis ? "andere" : "alle";
  const aufenthalt = (neu: Pick<Person, "anreise" | "abreise">) => setze({ ...neu, ...(skipass === "alle" ? ueblicherSkipass(neu) : {}) });
  const geboren = datumAusText(p.geburtsdatum);
  const alter = geboren ? alterAm(geboren, lager.von) : null;
  const anzahl = tage(ueblich.skipass_von, ueblich.skipass_bis).length;
  const tag = (iso: string) => ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(iso).getUTCDay()];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Feld id={id("vorname")} label="Vorname" fehler={f("vorname")}>
          <Input {...fehlerProps(id("vorname"), f("vorname"))} value={p.vorname} autoComplete="off" autoCapitalize="words" onChange={(e) => setze({ vorname: e.target.value })} />
        </Feld>
        <Feld id={id("nachname")} label="Nachname" fehler={f("nachname")}>
          <Input {...fehlerProps(id("nachname"), f("nachname"))} value={p.nachname} autoComplete="off" autoCapitalize="words" onChange={(e) => setze({ nachname: e.target.value })} />
        </Feld>
        <Feld id={id("geburtsdatum")} label="Geburtsdatum" fehler={f("geburtsdatum")} className="col-span-2">
          <Input {...fehlerProps(id("geburtsdatum"), f("geburtsdatum"))} className={cn("max-w-44", f("geburtsdatum") && "border-red-600")} inputMode="numeric"
            autoComplete="off" placeholder="TT.MM.JJJJ" maxLength={10} value={/^\d{4}-/.test(p.geburtsdatum) ? p.geburtsdatum.split("-").reverse().join(".") : p.geburtsdatum}
            onChange={(e) => setze({ geburtsdatum: mitPunkten(e.target.value, p.geburtsdatum) })} />
        </Feld>
      </div>

      {cockpit ? <TageRaster pfad={pfad} person={p} setze={setze} lager={lager} fehler={fehler} /> : <Wahl name={id("aufenthalt")} label="Im Lager" wert={teilweise ? "teil" : "ganz"} wahl={[["ganz", "Ganze Woche"], ["teil", "Nur teilweise"]]}
        onChange={(w) => setze(w === "ganz" ? { teilweise: false, anreise: lager.von, abreise: lager.bis, ...(skipass === "alle" ? ueblicherSkipass({ anreise: lager.von, abreise: lager.bis }) : {}) } : { teilweise: true })} />}
      {teilweise && !cockpit ? (
        <div className="grid grid-cols-2 gap-3">
          <Feld id={id("anreise")} label="Anreise" fehler={f("anreise")}>
            <TagWahl id={id("anreise")} wert={p.anreise} wahl={woche.slice(0, -1)} fehler={f("anreise")} onChange={(anreise) => aufenthalt({ anreise, abreise: p.abreise > anreise ? p.abreise : lager.bis })} />
          </Feld>
          <Feld id={id("abreise")} label="Abreise">
            <TagWahl id={id("abreise")} wert={p.abreise} wahl={woche.filter((t) => t > p.anreise)} onChange={(abreise) => aufenthalt({ anreise: p.anreise, abreise })} />
          </Feld>
        </div>
      ) : null}

      <Wahl name={id("sport")} label="Auf der Piste" wert={p.sport || "keins"} wahl={[["ski", SPORT.ski], ["snowboard", SPORT.snowboard], ["keins", "Weder noch"]]}
        onChange={(w) => setze(w === "keins" ? { sport: "", niveau: "", skipass_von: "", skipass_bis: "", pause: [], andereTage: false } : { sport: w, ...(p.sport || p.skipass_von ? {} : cockpit ? ausRaster({ ...rasterAus(p, lager), piste: tage(ueblich.skipass_von, ueblich.skipass_bis).filter((t) => istDa(p, t)) }) : ueblich) })} />
      {p.sport ? (
        <Wahl name={id("niveau")} label="Niveau" wert={p.niveau} fehler={f("niveau")} onChange={(niveau) => setze({ niveau })}
          wahl={[["anfaenger", NIVEAU.anfaenger], ["mittel", NIVEAU.mittel], ["fortgeschritten", "Fort\u00adgeschritten"]]} />
      ) : null}

      {cockpit ? null : <Wahl name={id("skipass")} label="Skipass" wert={skipass}
        wahl={[["alle", anzahl === 1 ? tag(ueblich.skipass_von) : `${tag(ueblich.skipass_von)} bis ${tag(ueblich.skipass_bis)}`], ["andere", "Andere Tage"], ["kein", "Keiner"]]}
        onChange={(w) => setze(w === "kein" ? { skipass_von: "", skipass_bis: "", andereTage: false } : w === "alle" ? { ...ueblich, andereTage: false } : { ...(p.skipass_von ? {} : ueblich), andereTage: true })} />}
      {skipass === "andere" && !cockpit ? (
        <div className="grid grid-cols-2 gap-3">
          <Feld id={id("skipass_von")} label="Erster Tag" fehler={f("skipass_von")}>
            <TagWahl id={id("skipass_von")} wert={p.skipass_von} wahl={tage(p.anreise, p.abreise)} fehler={f("skipass_von")} onChange={(t) => setze({ skipass_von: t, andereTage: true })} />
          </Feld>
          <Feld id={id("skipass_bis")} label="Letzter Tag">
            <TagWahl id={id("skipass_bis")} wert={p.skipass_bis} wahl={tage(p.anreise, p.abreise)} onChange={(t) => setze({ skipass_bis: t, andereTage: true })} />
          </Feld>
        </div>
      ) : null}

      <div className="divide-y divide-ink/[0.07] border-y border-ink/[0.07]">
        <Haken id={id("vegetarisch")} checked={p.vegetarisch} onChange={(vegetarisch) => setze({ vegetarisch })}>Isst vegetarisch</Haken>
        {alter === null || alter >= 15 || p.ausweis ? <Haken id={id("ausweis")} checked={p.ausweis} onChange={(ausweis) => setze({ ausweis })}>Hat einen gültigen Studenten- oder Lehrlingsausweis</Haken> : null}
        {alter === null || alter >= 15 || p.leiter ? <Haken id={id("leiter")} checked={p.leiter} onChange={(leiter) => setze({ leiter })}>Könnte eine Ski- oder Snowboardgruppe leiten</Haken> : null}
      </div>
      <Feld id={id("allergien")} label="Allergien, die die Küche kennen muss">
        <textarea id={id("allergien")} rows={p.allergien.length > 40 ? 3 : 1} maxLength={500} value={p.allergien} placeholder="Keine" onChange={(e) => setze({ allergien: e.target.value })}
          className="block min-h-12 w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-base text-ink placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30" />
      </Feld>
      {cockpit ? <EigenePreise pfad={pfad} person={p} setze={setze} fehler={fehler} /> : null}
    </div>
  );
}

/** Punkte beim Tippen einsetzen: Die Zahlentastatur des iPhones hat keinen. Beim Löschen nicht stören. */
export function mitPunkten(neu: string, alt: string): string {
  if (neu.length < alt.length || /[^\d.]/.test(neu)) return neu;
  if (/^\d{2}$/.test(neu) || /^\d{1,2}\.\d{2}$/.test(neu)) return `${neu}.`;
  // Acht Ziffern am Stück, etwa eingefügt.
  return neu.replace(/^(\d{2})(\d{2})(\d{4})$/, "$1.$2.$3").replace(/^(\d{2})(\d)$/, "$1.$2");
}
