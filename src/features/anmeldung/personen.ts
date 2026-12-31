import { formatDateRangeWithDays, formatTagMitWochentag } from "../../lib/datum.ts";
import { mehrzahl } from "../../lib/utils.ts";
import { rappenAus } from "../planung/tarife.ts";

/** Eine Anmeldung gilt für eine Familie: einmal Kontakt, dazu beliebig viele Personen. Tage immer als YYYY-MM-DD. */
export interface Kontakt {
  vorname: string;
  nachname: string;
  strasse: string;
  plz: string;
  ort: string;
  email: string;
  telefon: string;
}

export interface Person {
  vorname: string;
  nachname: string;
  geburtsdatum: string;
  anreise: string;
  abreise: string;
  /** Leer = fährt weder Ski noch Snowboard. */
  sport: "ski" | "snowboard" | "";
  niveau: "anfaenger" | "mittel" | "fortgeschritten" | "";
  /** Erster und letzter Pistentag, beide leer = kein Skipass. Skipässe gelten nur am Stück. */
  skipass_von: string;
  skipass_bis: string;
  ausweis: boolean;
  vegetarisch: boolean;
  allergien: string;
  /** Nur ein Angebot, siehe `LEITER`. Wer wirklich leitet und darum gratis kommt, steht auf der Rechnung. */
  leiter: boolean;
  // Ausnahmen trägt nur die Lagerleitung ein. Fehlen sie, gilt der übliche Fall.
  /** Tage zwischen An- und Abreise, an denen jemand nicht da ist. */
  weg?: string[];
  /** Nächte, die jemand nicht im Haus schläft, obwohl er am Tag davor und danach da ist. Es steht der Tag, an dem sie beginnen. */
  ohne_nacht?: string[];
  /** Tage ohne Skipass zwischen dem ersten und dem letzten. */
  pause?: string[];
  /** Eigener Preis in Rappen statt des berechneten. */
  preis?: Partial<Record<Preisart, number>>;
}
export const PREISART = { lager: "Lager", skipass: "Skipass", kurtaxe: "Kurtaxe" } as const;
export type Preisart = keyof typeof PREISART;

export const SPORT = { ski: "Ski", snowboard: "Snowboard" } as const;
/** Wortlaut wie im bisherigen Anmeldeformular der Lagerleitung. */
export const LEITER = "Potenzieller Ski- / Board-Leiter";
export const NIVEAU = { anfaenger: "Anfänger", mittel: "Mittel", fortgeschritten: "Fortgeschritten" } as const;

const TAG_MS = 86_400_000;

/** Alle Tage von bis, beide mitgezählt. */
export function tage(von: string, bis: string): string[] {
  const start = Date.parse(von), ende = Date.parse(bis);
  if (Number.isNaN(start) || Number.isNaN(ende) || ende < start) return [];
  return Array.from({ length: Math.round((ende - start) / TAG_MS) + 1 }, (_, i) => new Date(start + i * TAG_MS).toISOString().slice(0, 10));
}

type Aufenthalt = Pick<Person, "anreise" | "abreise" | "weg" | "ohne_nacht">;
type Skipass = Pick<Person, "skipass_von" | "skipass_bis" | "pause">;
const folgetag = (tag: string) => new Date(Date.parse(tag) + TAG_MS).toISOString().slice(0, 10);

/** Einzige Stelle, die weiss, wer wann da ist, schläft und fährt: für Ansicht, PDF, Excel, Küche und Rechnung. */
export const istDa = (p: Aufenthalt, tag: string) => !!p.anreise && p.anreise <= tag && tag <= p.abreise && !p.weg?.includes(tag);
/** Die Nacht, die an diesem Tag beginnt. */
export const schlaeft = (p: Aufenthalt, tag: string) => istDa(p, tag) && istDa(p, folgetag(tag)) && !p.ohne_nacht?.includes(tag);
export const aufPiste = (p: Skipass, tag: string) => !!p.skipass_von && p.skipass_von <= tag && tag <= p.skipass_bis && !p.pause?.includes(tag);
export const naechte = (p: Aufenthalt) => tage(p.anreise, p.abreise).filter((tag) => schlaeft(p, tag)).length;
export const skitage = (p: Skipass) => tage(p.skipass_von, p.skipass_bis).filter((tag) => aufPiste(p, tag)).length;
export const ganzeWoche = (p: Aufenthalt, lager: { von: string; bis: string }) => lager.von < lager.bis && p.anreise === lager.von && p.abreise === lager.bis && naechte(p) === tage(lager.von, lager.bis).length - 1;

/** Der Lagerzeitraum wurde seit der Anmeldung geändert, und diese Person hätte Tage davor oder danach. */
export const ausserhalb = (p: Pick<Person, "anreise" | "abreise">, lager: { von: string; bis: string }) => p.anreise < lager.von || p.abreise > lager.bis;

/** «Ganze Woche», «Di 8. – Do 10. Februar», «Sa 5. – Sa 12. Februar, 4 Nächte» oder «Mi 9. Feb, ohne Übernachtung». */
export function aufenthaltText(p: Aufenthalt, lager: { von: string; bis: string }): string {
  if (ganzeWoche(p, lager)) return "Ganze Woche";
  const n = naechte(p), bereich = p.anreise === p.abreise ? formatTagMitWochentag(p.anreise) : formatDateRangeWithDays(p.anreise, p.abreise);
  return n && n === tage(p.anreise, p.abreise).length - 1 ? bereich : `${bereich}, ${n ? `${n} ${n === 1 ? "Nacht" : "Nächte"}` : "ohne Übernachtung"}`;
}

/** Ein Aufenthalt als angekreuzte Tage, Nächte und Pistentage, wie ihn die Lagerleitung eintippt. */
export interface Raster { da: string[]; nacht: string[]; piste: string[] }
export const rasterAus = (p: Aufenthalt & Skipass, lager: { von: string; bis: string }): Raster => {
  const woche = tage(lager.von, lager.bis);
  return { da: woche.filter((t) => istDa(p, t)), nacht: woche.filter((t) => schlaeft(p, t)), piste: woche.filter((t) => aufPiste(p, t)) };
};
/** Ohne den Tag gibt es weder die Nächte davor und danach noch die Piste. Kommt er dazu, füllt sich, was er unterbrochen hat. */
export function rasterUmschalten(r: Raster, art: keyof Raster, tag: string): Raster {
  const an = r[art].includes(tag), ohne = (l: string[], ...weg: string[]) => l.filter((t) => !weg.includes(t)), mit = (l: string[], ...neu: string[]) => [...new Set([...l, ...neu])].sort();
  if (art !== "da") return { ...r, [art]: an ? ohne(r[art], tag) : mit(r[art], tag) };
  const davor = new Date(Date.parse(tag) - TAG_MS).toISOString().slice(0, 10);
  return an ? { da: ohne(r.da, tag), nacht: ohne(r.nacht, tag, davor), piste: ohne(r.piste, tag) }
    : { piste: r.piste.some((t) => t < tag) && r.piste.some((t) => t > tag) ? mit(r.piste, tag) : r.piste, da: mit(r.da, tag), nacht: mit(r.nacht, ...(r.da.includes(davor) ? [davor] : []), ...(r.da.includes(folgetag(tag)) ? [tag] : [])) };
}
export function ausRaster({ da, nacht, piste }: Raster): Aufenthalt & Skipass {
  const luecken = (l: string[]) => tage(l[0] ?? "", l.at(-1) ?? "").filter((t) => !l.includes(t));
  return {
    anreise: da[0] ?? "", abreise: da.at(-1) ?? "", weg: luecken(da), ohne_nacht: da.filter((t) => da.includes(folgetag(t)) && !nacht.includes(t)),
    skipass_von: piste[0] ?? "", skipass_bis: piste.at(-1) ?? "", pause: luecken(piste),
  };
}

/** «1 Jahr», «12 Jahre» */
export const jahre = (alter: number) => mehrzahl(alter, "Jahr", "Jahre");

/** Alter an einem Tag. Wer am 29. Februar Geburtstag hat, wird in anderen Jahren am 1. März älter. */
export function alterAm(geburtsdatum: string, tag: string): number {
  return Number(tag.slice(0, 4)) - Number(geburtsdatum.slice(0, 4)) - (tag.slice(5) < geburtsdatum.slice(5) ? 1 : 0);
}

const JAHR = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Getipptes Datum («7.2.2009», «07.02.09», auch schon YYYY-MM-DD) als YYYY-MM-DD, sonst leer. */
export function datumAusText(text: string, heute = new Date().getFullYear()): string {
  const iso = text.trim().match(JAHR);
  const teile = iso ? [iso[3], iso[2], iso[1]] : text.trim().match(/^(\d{1,2})[.\s/-]+(\d{1,2})[.\s/-]+(\d{4}|\d{2})$/)?.slice(1);
  if (!teile) return "";
  let jahr = Number(teile[2]);
  if (teile[2].length === 2) jahr += jahr + 2000 > heute ? 1900 : 2000;
  const tag = `${jahr}-${teile[1].padStart(2, "0")}-${teile[0].padStart(2, "0")}`;
  // Unmögliche Daten wie den 31. Februar verschiebt JavaScript in den nächsten Monat.
  const datum = new Date(`${tag}T00:00:00Z`);
  return !Number.isNaN(datum.getTime()) && datum.toISOString().slice(0, 10) === tag ? tag : "";
}

export interface Angaben { kontakt: Kontakt; personen: Person[]; bemerkung: string }
/** Ein Text je Feld, der Schlüssel ist der Pfad: «kontakt.email», «personen.0.geburtsdatum». */
export type Fehler = Record<string, string>;

// Keine Grenze für Familien, nur gegen Unfug.
const HOECHSTENS = 60;
// Steuerzeichen und unsichtbare Umkehrzeichen haben in Namen nichts verloren.
const text = (wert: unknown, max: number) =>
  typeof wert === "string" ? wert.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "";
const einzeilig = (wert: unknown, max = 80) => text(wert, max).replace(/\s+/g, " ");
const ausWahl = <T extends string>(wert: unknown, wahl: Record<T, string>): T | "" => (typeof wert === "string" && Object.hasOwn(wahl, wert) ? (wert as T) : "");

/** So streng wie PocketBase: Was hier durchgeht und dort scheitert, sähe für die Familie wie ein Ausfall aus. */
const EMAIL = /^[\p{L}\d!#$%&'*+/=?^_`{|}~-]+(\.[\p{L}\d!#$%&'*+/=?^_`{|}~-]+)*@([\p{L}\d]([\p{L}\d-]*[\p{L}\d])?\.)+\p{L}([\p{L}\d-]*\p{L})$/u;

/** Höchstens 10'000 Franken: Mehr ist ein Tippfehler. */
const eigenerPreis = (wert: unknown) => { const r = typeof wert === "string" ? rappenAus(wert) : wert; return typeof r === "number" && Number.isSafeInteger(r) && r >= 0 && r <= 1_000_000 ? r : undefined; };

/**
 * Eingaben bereinigen und prüfen. Dieselbe Prüfung läuft im Formular und auf dem Server. Ausnahmen und eigene Preise nimmt
 * sie nur mit `cockpit` an: Über das Formular der Familien fallen sie weg, egal, was jemand mitschickt.
 */
export function pruefen(roh: unknown, lager: { von: string; bis: string }, heute: string, cockpit = false): { angaben: Angaben; fehler: Fehler } {
  const fehler: Fehler = {};
  const e = (roh ?? {}) as { kontakt?: Record<string, unknown>; personen?: unknown; bemerkung?: unknown };
  const k = e.kontakt ?? {};
  const kontakt: Kontakt = {
    vorname: einzeilig(k.vorname), nachname: einzeilig(k.nachname), strasse: einzeilig(k.strasse), plz: einzeilig(k.plz, 10),
    ort: einzeilig(k.ort), email: typeof k.email === "string" ? k.email.trim() : "", telefon: einzeilig(k.telefon, 30),
  };
  const fehlt = { vorname: "Vorname fehlt", nachname: "Nachname fehlt", strasse: "Strasse fehlt", plz: "PLZ fehlt", ort: "Ort fehlt" };
  for (const [feld, meldung] of Object.entries(fehlt)) if (!kontakt[feld as keyof Kontakt]) fehler[`kontakt.${feld}`] = meldung;
  if (kontakt.plz && !/^[A-Za-z0-9 -]{4,10}$/.test(kontakt.plz)) fehler["kontakt.plz"] = "PLZ prüfen";
  if (kontakt.email.length > 120) fehler["kontakt.email"] = "E-Mail-Adresse mit höchstens 120 Zeichen eingeben";
  else if (!EMAIL.test(kontakt.email)) fehler["kontakt.email"] = kontakt.email ? "E-Mail-Adresse prüfen" : "E-Mail-Adresse fehlt";
  if (kontakt.telefon.replace(/\D/g, "").length < 9 || !/^\+?[\d\s()/.-]+$/.test(kontakt.telefon)) fehler["kontakt.telefon"] = kontakt.telefon ? "Nummer prüfen" : "Handynummer fehlt";

  const liste = Array.isArray(e.personen) ? e.personen : [];
  if (!liste.length) fehler.personen = "Mindestens eine Person erfassen";
  if (liste.length > HOECHSTENS) fehler.personen = `Höchstens ${HOECHSTENS} Personen je Anmeldung`;
  const lagertag = (wert: unknown) => (typeof wert === "string" && JAHR.test(wert) && datumAusText(wert) === wert && wert >= lager.von && wert <= lager.bis ? wert : "");
  const personen = liste.slice(0, HOECHSTENS).map((r, i): Person => {
    const p = (r ?? {}) as Record<string, unknown>;
    const melden = (feld: string, meldung: string) => { fehler[`personen.${i}.${feld}`] = meldung; };
    const sport = ausWahl(p.sport, SPORT);
    const person: Person = {
      vorname: einzeilig(p.vorname), nachname: einzeilig(p.nachname), geburtsdatum: datumAusText(text(p.geburtsdatum, 20), Number(heute.slice(0, 4))),
      anreise: lagertag(p.anreise), abreise: lagertag(p.abreise), sport, niveau: sport ? ausWahl(p.niveau, NIVEAU) : "",
      skipass_von: lagertag(p.skipass_von), skipass_bis: lagertag(p.skipass_bis),
      ausweis: p.ausweis === true, vegetarisch: p.vegetarisch === true, allergien: text(p.allergien, 500), leiter: p.leiter === true,
    };
    if (!person.vorname) melden("vorname", "Vorname fehlt");
    if (!person.nachname) melden("nachname", "Nachname fehlt");
    if (!person.geburtsdatum) melden("geburtsdatum", text(p.geburtsdatum, 20) ? "Datum prüfen" : "Geburtsdatum fehlt");
    else if (person.geburtsdatum > heute || alterAm(person.geburtsdatum, heute) > 110) melden("geburtsdatum", "Datum prüfen");
    if (sport && !person.niveau) melden("niveau", "Niveau wählen");
    if (!person.anreise || !person.abreise) melden("anreise", "An- und Abreise wählen");
    else if (person.abreise < person.anreise || (!cockpit && person.abreise === person.anreise)) melden("anreise", "Abreise muss nach der Anreise sein");
    if (cockpit) {
      const liste = (wert: unknown, passt: (tag: string) => boolean) => (Array.isArray(wert) ? [...new Set(wert.map(lagertag))].filter((t) => t && passt(t)).sort() : []);
      // Nur ablegen, was vom Üblichen abweicht.
      const ablegen = (feld: "weg" | "ohne_nacht" | "pause", tage: string[]) => { if (tage.length) person[feld] = tage; };
      ablegen("weg", liste(p.weg, (t) => person.anreise < t && t < person.abreise));
      ablegen("ohne_nacht", liste(p.ohne_nacht, (t) => schlaeft(person, t)));
      ablegen("pause", liste(p.pause, (t) => person.skipass_von < t && t < person.skipass_bis));
      const preis: NonNullable<Person["preis"]> = {};
      for (const [art, wert] of Object.entries((p.preis ?? {}) as Record<string, unknown>)) {
        if (!Object.hasOwn(PREISART, art) || wert === "" || wert === null || wert === undefined) continue;
        const r = eigenerPreis(wert);
        if (r === undefined) melden(`preis.${art}`, "Betrag prüfen"); else preis[art as Preisart] = r;
      }
      if (Object.keys(preis).length) person.preis = preis;
    }
    if ((p.skipass_von || p.skipass_bis) && (!person.skipass_von || !person.skipass_bis)) melden("skipass_von", "Skipass-Tage wählen");
    else if (person.skipass_von && person.skipass_bis < person.skipass_von) melden("skipass_von", "Letzter Tag liegt vor dem ersten");
    else if (tage(person.skipass_von, person.skipass_bis).some((t) => aufPiste(person, t) && !istDa(person, t))) melden("skipass_von", "Skipass liegt ausserhalb des Aufenthalts");
    return person;
  });
  return { angaben: { kontakt, personen, bemerkung: text(e.bemerkung, 2000) }, fehler };
}

type Name = Pick<Kontakt, "vorname" | "nachname">;
const gleich = (a: string, b: string) => a.trim().localeCompare(b.trim(), "de", { sensitivity: "base" }) === 0;
export const aufzaehlen = (teile: string[]) => new Intl.ListFormat("de-CH").format(teile);

/** Kleine Wörter vor dem Namen («van», «Dalla») verbinden keine Familien. */
const ZUSATZ = /^(van|von|vom|zu|de|del|della|dalla|di|da|dos|el|al|la|le|der|den|ten|ter)$/i;
const teileVon = (nachname: string) => nachname.split(/[\s-]+/).filter((t) => t && !ZUSATZ.test(t));

/** Nachname, unter dem mindestens zwei Angemeldete mit der Kontaktperson verwandt aussehen. Aus «Meier-Huber» und «Meier» wird «Meier». */
function familienname(kontakt: Name, personen: Name[]): string | null {
  const eigene = teileVon(kontakt.nachname);
  const namen = personen.map((p) => p.nachname.trim()).filter((n) => teileVon(n).some((t) => eigene.some((e) => gleich(t, e))));
  if (namen.length < 2) return null;
  const anzahl = (name: string) => namen.filter((n) => gleich(n, name)).length;
  return namen.sort((a, b) => anzahl(b) - anzahl(a) || a.length - b.length)[0];
}
const kommtMit = (kontakt: Name, personen: Name[]) => personen.some((p) => gleich(p.vorname, kontakt.vorname) && gleich(p.nachname, kontakt.nachname));

/** «Hoi …»: die Familie, wenn mehrere so heissen, sonst die Person, die angemeldet hat. */
export function anrede(kontakt: Name, personen: Name[]): string {
  const familie = familienname(kontakt, personen);
  return familie ? `Familie ${familie}` : kontakt.vorname;
}

/** Zusage in einem Satz. Meldet ein Elternteil nur die Kinder an, ist nicht er dabei, sondern sie. */
export function zusage(kontakt: Name, personen: Name[]): string {
  if (!kommtMit(kontakt, personen)) return `${aufzaehlen(personen.map((p) => p.vorname))} ${personen.length === 1 ? "ist" : "sind"} dabei`;
  return personen.length === 1 ? "Du bist dabei" : "Ihr seid dabei";
}

/** Wer kommt, als Titel für die Lagerleitung. */
export function werKommt(kontakt: Name, personen: Name[]): string {
  const familie = familienname(kontakt, personen), voll = personen.map((p) => `${p.vorname} ${p.nachname}`);
  return familie ? `Familie ${familie}` : voll.length <= 2 ? voll.join(" und ") : `${voll[0]} und ${voll.length - 1} weitere`;
}
