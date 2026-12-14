import type { KontaktRecord } from "../../lib/pb-types.ts";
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

export type Eintrag = { icon: IconKey; titel: string; text: string };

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
      text: "Am Samstag, 6. Februar, reist ihr individuell an. Ab 16 Uhr könnt ihr vor dem Haus ausladen und eure Zimmer beziehen. Parkiert danach bitte auf dem Gemeindeparkplatz beim Restaurant Tödi. Um 18 Uhr begrüssen wir euch beim Abendessen.",
    },
    {
      icon: "essen",
      titel: "Lunch für die Piste",
      text: "Von Sonntag bis Freitag gibt es um 12.30 Uhr Mittagessen. Ihr bleibt auf der Piste? Fragt am Vorabend in der Küche nach einem Lunch und nehmt einen Tagesrucksack mit.",
    },
    {
      icon: "bett",
      titel: "Zusammen im Haus",
      text: "Bitte esst und trinkt in den Gemeinschaftsräumen und sprecht Zimmerwechsel mit der Lagerleitung ab. Im Haus und auf den Balkonen gilt Rauchverbot. Am Samstag, 13. Februar, räumen wir gemeinsam auf. Nach dem Abschiedsfrühstück könnt ihr ab 10.30 Uhr abreisen.",
    },
    {
      icon: "spiel",
      titel: "Für die Lagerabende",
      text: "Am Montag gibt es Fondue und Karaoke, am Donnerstag Disco. Am Freitag könnt ihr den Bunten Abend mitgestalten. Im Spielzimmer stehen zwei Töggelikästen und ein Tischtennistisch. Bringt dafür eigene Schläger und Bälle mit.",
    },
  ],
  hinweis: "Die Zeiten stammen aus dem Wochenprogramm 2027. Die Hinweise zu Hausregeln, Gepäck, Parkieren und Lunch beruhen auf den Lagerinfos 2026.",
};

/** Bisherige Standardtexte der Seitenspalten titel und inhalt. */
export const LAGERHAUS_TITEL = "Unser Lagerhaus";
export const LAGERHAUS_EINLEITUNG =
  '<p>Vom 6. bis 13. Februar 2027 wohnen wir im Ferienheim Albin (Casa Crestneder) in Brigels. Das Wochenprogramm findet ihr bei den <a href="/lager/2027">Lagerinfos 2027</a>.</p>';

export const KONTAKT_TITEL = "Kontakt";

export function objekt(daten: unknown): Record<string, unknown> {
  return daten && typeof daten === "object" && !Array.isArray(daten) ? (daten as Record<string, unknown>) : {};
}

/** Gespeicherter Text; fehlt das Feld, gilt der Standard. Ein leerer Text bleibt leer. */
function text(wert: unknown, standard: string): string {
  return typeof wert === "string" ? wert.trim() : standard;
}

function eintraege(wert: unknown, standard: Eintrag[]): Eintrag[] {
  if (!Array.isArray(wert)) return standard;
  return wert.flatMap((roh) => {
    const e = objekt(roh);
    const titel = text(e.titel, "");
    const beschreibung = text(e.text, "");
    if (!titel && !beschreibung) return [];
    const icon = ICON_KEYS.includes(e.icon as IconKey) ? (e.icon as IconKey) : "info";
    return [{ icon, titel, text: beschreibung }];
  });
}

/** Gespeicherte Lagerhaus-Daten prüfen und mit den Standardwerten ergänzen. */
export function lagerhausInhalt(daten: unknown): LagerhausInhalt {
  const d = objekt(daten);
  const S = LAGERHAUS_STANDARD;
  const website = text(d.website, S.website);
  return {
    // Name, Adresse und Abschnittstitel dürfen nicht leer sein.
    name: text(d.name, "") || S.name,
    adresse: text(d.adresse, "") || S.adresse,
    website: isValidHttpUrl(website) ? website : "",
    fakten: eintraege(d.fakten, S.fakten),
    infosTitel: text(d.infosTitel, "") || S.infosTitel,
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

/** Nur Ziffern, Leerzeichen und + ( ) / - mit mindestens drei Ziffern, damit der Anruf-Link funktioniert. */
export function telefonGueltig(telefon: string) {
  return /^[+\d\s()/-]+$/.test(telefon) && (telefon.match(/\d/g) || []).length >= 3;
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
  const telefon = kontakt.telefon?.trim() || "";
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
  { key: "links", label: "Nützliche Links", text: "Erscheinen auf jeder Lagerseite unter «Nützliche Links».", seite: null },
  { key: "lagerhaus", label: "Lagerhaus", text: "Hausbild, Adresse, Kurzfakten und Infos fürs Lager.", seite: "/lagerhaus" },
  { key: "kontakt", label: "Kontakt", text: "Überschrift, Kontaktpersonen und Gruppen.", seite: "/kontakt" },
] as const;

/** Google-Maps-Suche nach Haus und Adresse (für Lagerhaus- und Lagerseiten). */
export function mapsUrl({ name, adresse }: Pick<LagerhausInhalt, "name" | "adresse">): string {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${name}, ${adresse}`);
}
