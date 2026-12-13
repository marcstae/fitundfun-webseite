export interface Auswertung {
  /** Ältester gespeicherter Tag (für die Saison-Knöpfe), leer ohne Daten. */
  aeltester: string;
  /** Ab diesem Tag sind Besucher über die Saison eindeutig, vorher nur pro Tag (leer: unbekannt). */
  eindeutigAb: string;
  summen: { besucher: number; besuche: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number };
  tage: { tag: string; besucher: number; seitenaufrufe: number; downloads: number; freischaltungen: number; handy: number }[];
  alleTage: { tag: string; besucher: number; downloads: number }[];
  dokumentTage: { dokument: string; tag: string; downloads: number }[];
  dokumentSeit: { dokument: string; downloads: number; personen: number }[];
  stunden: { tag: string; stunde: number; besucher: number }[];
  /** Letzte 48 Stunden je UTC-Stunde («2026-12-08 13»). */
  letzte48: { stunde: string; besucher: number; downloads: number }[];
  /** Je Woche (Montag) eindeutige Besucher und Downloads. */
  wochen: { montag: string; besucher: number; downloads: number }[];
  dokumente: { sammlung: string; dokument: string; name: string; jahr: number; downloads: number; personen: number; zuletzt: string }[];
  seiten: { name: string; anzahl: number }[];
  /** Webmail zusammengefasst als «E-Mail»; dienste: die Webmail-Namen darin, mit Komma getrennt. */
  herkunft: { name: string; anzahl: number; dienste: string }[];
  geraete: { name: string; anzahl: number }[];
  systeme: { name: string; anzahl: number }[];
  laender: { name: string; anzahl: number }[];
  regionen: { name: string; anzahl: number }[];
}
/** Antwort mit «teil=kurz» (Vergleichszeitraum, Wochen-Hinweis): nur die Teile, die vom Zeitraum abhängen. */
export type KurzAuswertung = Pick<Auswertung, "summen" | "tage" | "wochen" | "seiten" | "herkunft">;

/** Eine Person (Besucher-Hash) mit ihren Zahlen; Downloads, Dokumente und Jahre nur geschützte, der Takt auch öffentliche. */
export interface Person {
  besucher: string;
  /** PocketBase-Zeit (UTC) des ersten und letzten Ereignisses. */
  erster: string;
  letzter: string;
  ip: string;
  ort: string;
  region: string;
  land: string;
  asn: string;
  ua: string;
  geraet: string;
  system: string;
  seiten: number;
  freischaltungen: number;
  fehlversuche: number;
  downloads: number;
  dokumente: number;
  /** Lagerjahre der geschützten Downloads, mit Komma getrennt. */
  jahre: string;
  /** Meiste verschiedene Dokumente (auch öffentliche) innerhalb von 60 Sekunden; Doppel-Abrufe zählen einmal. */
  proMinute: number;
  /** Alle Downloads, je Dokument und Tag einmal (wie die Übersicht). */
  alleDownloads: number;
  /** Erste Seite (Pfad) oder erstes Dokument (Name, direkt geöffnet) und woher. */
  einstieg: string;
  einstiegHerkunft: string;
  /** Adresse des ersten Ereignisses: Host (alte oder neue Domain) und Pfad, zusammen die ganze URL. */
  einstiegHost: string;
  einstiegPfad: string;
}

/** Ein Ereignis eines Besuchers für den Verlauf (Detailseite). */
export interface Spur {
  /** Kennung des Eintrags (Anker zum Aufklappen); fehlt bei älteren Abfragen. */
  id?: string;
  /** Über welche Adresse (fitund.fun oder die alte); leer bei Einträgen vor E-18. */
  host?: string;
  /** Gerät (Besucher-Hash); nur in Ansichten mit mehreren Geräten (Haushalt). */
  besucher?: string;
  created: string;
  typ: "seite" | "download" | "freischaltung" | "fehlversuch";
  pfad: string;
  sammlung: string;
  dokument: string;
  name: string;
  jahr: number;
  herkunft: string;
  quelle: string;
}

export interface BesucherDetail {
  person: Person;
  ereignisse: Spur[];
  /** Weitere Geräte desselben Haushalts: gleiche IP im selben Kanton (anderer Browser oder anderes Gerät). */
  gleicheIp: { besucher: string; erster: string; letzter: string; anzahl: number; ua: string; geraet: string; system: string }[];
}

/** Ein Ereignis eines Tages mit seinem Besucher (Zeitstrahl /admin/statistik/besuche). */
export type BesuchSpur = Spur & { besucher: string };
export interface BesuchTag {
  tag: string;
  ereignisse: BesuchSpur[];
  besucher: Pick<Person, "besucher" | "geraet" | "system" | "ort" | "region" | "land" | "asn" | "ua" | "ip">[];
  /** Nächster Tag mit Daten davor und danach (leer: keiner). */
  vorher: string;
  nachher: string;
}

/** Seitenaufrufe und Besucher je Woche (Montag), für den Hinweis «mehr als üblich». */
export interface Woche {
  montag: string;
  seitenaufrufe: number;
  besucher: number;
}

/** Ein Hinweis, den die Lagerleitung angeschaut hat (Collection statistik_gesehen). */
export interface Gesehen {
  id: string;
  schluessel: string;
  /** Person: Zahlen hinter den Gründen beim Ansehen (hinweisStand, ältere Einträge die letzte Aktivität); Woche: Seitenaufrufe; Tag: falsche Eingaben. */
  stand: string;
  updated: string;
  wer: string;
}

/** Lagerpasswort je Tag: richtig, falsch, Geräte mit falschen Eingaben und wie viele davon auch richtig eingaben. */
export interface PasswortTag {
  tag: string;
  richtig: number;
  falsch: number;
  geraete: number;
  mitRichtig: number;
  /** Besucher-Hashes mit falscher Eingabe an diesem Tag, mit Komma getrennt. */
  falschVon: string;
}
