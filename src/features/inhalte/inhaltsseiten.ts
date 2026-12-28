import type { KontaktRecord, SeiteRecord } from "../../lib/pb-types.ts";
import { telefonLink } from "../../lib/telefon.ts";
import { isValidHttpUrl } from "../../lib/url.ts";

/**
 * Inhalte von Lagerhaus- und Kontaktseite, im Cockpit je unter eigenem Punkt bearbeitbar
 * (seiten.daten). Die Standardwerte sind die bisherigen Texte: Solange nichts gespeichert
 * ist, sieht die Website gleich aus wie vorher.
 */

/** Auswahl der Symbole für Einträge; die Zuordnung zu den Icons steht in inhalt-icons. */
export const ICONS = {
  bett: "Bett",
  schuhe: "Hausschuhe",
  essen: "Essen",
  mond: "Nachtruhe",
  auto: "Anreise",
  spiel: "Spiele",
  rucksack: "Rucksack",
  ski: "Ski & Berge",
  schnee: "Schnee",
  haus: "Haus",
  uhr: "Uhrzeit",
  dusche: "Dusche",
  wlan: "WLAN",
  musik: "Musik",
  sonne: "Draussen",
  info: "Info",
} as const;
export type IconKey = keyof typeof ICONS;
const ICON_KEYS = Object.keys(ICONS) as IconKey[];

/** bild: Kennung des eigenen Fotos. Die Datei in seiten.bilder heisst «<bild>_<zufällig>.jpg». */
export type Eintrag = { icon: IconKey; titel: string; text: string; bild?: string };

/** Illustrationen für Hinweise ohne eigenes Foto. */
export const MOTIVE: Partial<Record<IconKey, string>> = {
  auto: "/lagerhaus/ankunft.webp",
  essen: "/lagerhaus/lunch.webp",
  bett: "/lagerhaus/dachzimmer.webp",
  spiel: "/lagerhaus/spielraum.webp",
};

/** Dateiname des eigenen Fotos, sobald es gespeichert ist. */
export function fotoDatei(bilder: string[] | undefined, { bild }: Pick<Eintrag, "bild">) {
  return bild ? bilder?.find((name) => name.startsWith(bild + "_")) : undefined;
}

export type LagerhausInhalt = {
  name: string;
  adresse: string;
  website: string;
  fakten: Eintrag[];
  infosTitel: string;
  infos: Eintrag[];
  hinweis: string;
};

export const LAGERHAUS_STANDARD: LagerhausInhalt = {
  name: "Lagerhaus Albin",
  adresse: "Via Cadruvi Sut 20, 7165 Breil/Brigels",
  website: "https://www.ferienheim-albin.ch/",
  fakten: [
    { icon: "bett", titel: "Bettzeug vorhanden", text: "Kein Bettanzug oder Schlafsack nötig" },
    { icon: "schuhe", titel: "Hausschuhe mitnehmen", text: "Im Haus Pflicht" },
    { icon: "essen", titel: "3 Mahlzeiten", text: "In der Lagerpauschale inbegriffen" },
    { icon: "mond", titel: "Ab 22 Uhr", text: "Nachtruhe, ausser im Aufenthaltsraum und Keller" },
  ],
  infosTitel: "Gut zu wissen fürs Lager",
  infos: [
    {
      icon: "auto",
      titel: "Ankommen & parkieren",
      text: "Individuelle Anreise am Samstag, Hausbezug ab 16 Uhr. Zum Ausladen kurz vor dem Haus halten, danach auf dem Gemeindeparkplatz beim Restaurant Tödi parkieren.",
    },
    {
      icon: "essen",
      titel: "Lunch für die Piste",
      text: "Am Vorabend bei der Küche anmelden und einen Tagesrucksack mitbringen. Tee steht immer bereit, die Kaffeemaschine ist gratis nutzbar.",
    },
    {
      icon: "bett",
      titel: "Zusammen im Haus",
      text: "Essen und Trinken gehören in die Gemeinschaftsräume. Im ganzen Haus und auf den Balkonen gilt Rauchverbot. Zimmerwechsel bitte mit der Lagerleitung absprechen.",
    },
    {
      icon: "spiel",
      titel: "Für die Lagerabende",
      text: "Spiele, Bücher oder ein Musikinstrument sind willkommen. Für Tischtennis eigene Schläger und Bälle mitbringen. Beamer und Soundanlage sind vorhanden.",
    },
  ],
  hinweis: "Die Hinweise stammen aus früheren Lagern. Für eure Lagerwoche gelten die aktuellen Infos der Lagerleitung.",
};

/** Bisherige Standardtexte der Seitenspalten titel und inhalt. */
export const LAGERHAUS_TITEL = "Unser Lagerhaus";
export const LAGERHAUS_EINLEITUNG =
  "<p>Das Ferienheim Albin in Brigels ist unser Zuhause während der Lagerwoche. Hier essen wir gemeinsam und verbringen die Abende mit Spielen und Lagerprogramm.</p>";

export const KONTAKT_TITEL = "Kontakt";

export function objekt(daten: unknown): Record<string, unknown> {
  return daten && typeof daten === "object" && !Array.isArray(daten) ? (daten as Record<string, unknown>) : {};
}

/** Gespeicherter Text; fehlt das Feld, gilt der Standard. Ein leerer Text bleibt leer. */
function text(wert: unknown, standard: string): string {
  return typeof wert === "string" ? wert.trim() : standard;
}

export function archivTexte(seite: Pick<SeiteRecord, "titel" | "inhalt" | "daten"> | null) {
  const d = objekt(seite?.daten);
  return {
    titel: seite?.titel.trim() || "Alle Lagerjahre",
    inhalt: text(seite?.inhalt, "Termine, Programme, Dokumente und Erinnerungen aus fast zwei Jahrzehnten fit&fun in Brigels."),
    aktuell: text(d.aktuell, "") || "Aktuelles Lager",
    aktuellText: text(d.aktuellText, "Alle Informationen und Dokumente zu diesem Lager."),
    rueckblick: text(d.rueckblick, "Rückblick"),
    vergangen: text(d.vergangen, "") || "Vergangene Lager",
    ersatztext: text(d.ersatztext, "Dokumente und Erinnerungen aus diesem Lagerjahr."),
  };
}

function eintraege(wert: unknown, standard: Eintrag[]): Eintrag[] {
  if (!Array.isArray(wert)) return standard;
  return wert.flatMap((roh) => {
    const e = objekt(roh);
    const titel = text(e.titel, "");
    const beschreibung = text(e.text, "");
    if (!titel && !beschreibung) return [];
    const icon = ICON_KEYS.includes(e.icon as IconKey) ? (e.icon as IconKey) : "info";
    const bild = /^foto\d+$/.test(text(e.bild, "")) ? { bild: text(e.bild, "") } : {};
    return [{ icon, titel, text: beschreibung, ...bild }];
  });
}

/** Gespeicherte Lagerhaus-Daten prüfen und mit den Standardwerten ergänzen. */
export function lagerhausInhalt(daten: unknown): LagerhausInhalt {
  const d = objekt(daten);
  const S = LAGERHAUS_STANDARD;
  const website = text(d.website, S.website);
  return {
    // Name und Adresse dürfen nicht leer sein.
    name: text(d.name, "") || S.name,
    adresse: text(d.adresse, "") || S.adresse,
    website: isValidHttpUrl(website) ? website : "",
    fakten: eintraege(d.fakten, S.fakten),
    infosTitel: text(d.infosTitel, S.infosTitel),
    infos: eintraege(d.infos, S.infos),
    hinweis: text(d.hinweis, S.hinweis),
  };
}

/** Notfallkontakt zuoberst auf der Kontaktseite, im Cockpit änderbar (Daten der Kontaktseite). */
export const NOTFALL_STANDARD = {
  // Quelle: Fusszeile von www.brigels.ch (Bergbahnen Brigels Waltensburg Andiast), geprüft 13.11.2026.
  name: "Pistenrettung Brigels",
  telefon: "+41 81 920 14 34",
};
export type NotfallKontakt = typeof NOTFALL_STANDARD;

/** Auch Kurzwahlen zulassen. Entscheidend ist, was im Anruf-Link übrig bleibt. */
export function telefonGueltig(telefon: string) {
  return /^\+?[\d\s()/.-]+$/.test(telefon) && /^\+?\d{3,}$/.test(telefonLink(telefon));
}

/** Nie gespeichert: bisherige Pistenrettung. Leere oder ungültige Nummer: keine Notfall-Karte. */
export function notfallKontakt(daten: unknown): NotfallKontakt {
  const n = objekt(objekt(daten).notfall);
  const telefon = text(n.telefon, NOTFALL_STANDARD.telefon);
  return { name: text(n.name, "") || NOTFALL_STANDARD.name, telefon: telefonGueltig(telefon) ? telefon : "" };
}

/**
 * Was Besucherinnen und Besucher von einem Kontakt sehen dürfen. Geschützte E-Mail und
 * Telefonnummer werden ohne Lagerpasswort entfernt, nicht nur versteckt.
 */
export function sichtbarerKontakt(kontakt: KontaktRecord, zugang: boolean) {
  const email = kontakt.email?.trim() || "";
  const nummer = kontakt.telefon?.trim() || "";
  const telefon = telefonGueltig(nummer) ? nummer : "";
  const emailFrei = !kontakt.email_geschuetzt || zugang;
  const telefonFrei = !kontakt.telefon_geschuetzt || zugang;
  return {
    id: kontakt.id,
    gruppe: kontakt.gruppe,
    name: kontakt.name,
    email: emailFrei ? email : "",
    telefon: telefonFrei ? telefon : "",
    emailGesperrt: !!email && !emailFrei,
    telefonGesperrt: !!telefon && !telefonFrei,
  };
}

/** Eigene Punkte der Cockpit-Navigation unter /admin/inhaltsseiten/<key> (Reihenfolge = Navigation). */
export const INHALTSSEITEN_BEREICHE = [
  { key: "archiv", label: "Lagerarchiv", text: "Texte der Übersicht «Alle Lagerjahre». Die Jahreszahlen und Lagerkarten folgen den veröffentlichten und archivierten Lagern.", seite: "/lager" },
  { key: "links", label: "Nützliche Links", text: "Erscheinen auf jeder Lagerseite unter «Nützliche Links».", seite: null },
  { key: "lagerhaus", label: "Lagerhaus", text: "Name, Adresse, Kurzfakten und Infos mit Fotos.", seite: "/lagerhaus" },
  { key: "kontakt", label: "Kontakt", text: "Überschrift, Kontaktpersonen und Gruppen.", seite: "/kontakt" },
] as const;

/** Google-Maps-Suche nach Haus und Adresse (für Lagerhaus- und Lagerseiten). */
export function mapsUrl({ name, adresse }: Pick<LagerhausInhalt, "name" | "adresse">): string {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${name}, ${adresse}`);
}
