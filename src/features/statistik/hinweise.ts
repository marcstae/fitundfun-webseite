import { LAENDER, jahreText, seitenName } from "./formatierung.ts";
import { ALTE_ADRESSE, adresse, DIREKT } from "./herkunft.ts";
import { type Person, type Woche, type Gesehen, type PasswortTag } from "./typen.ts";
import { kurzDatum, zuerichTag, tagPlus, montag } from "./zeitraum.ts";

// Netzbetreiber nach AS-Nummer (geprüft per whois, RIPE/RADB, 2026-12-10). Unbekannte: «AS12345».
// ponytail: feste Liste der häufigen Schweizer und deutschen Anbieter und grossen Rechenzentren.
const ANBIETER: Record<string, string> = {
  "3303": "Swisscom", "6730": "Sunrise", "6830": "Sunrise (UPC)", "15796": "Salt", "1836": "green.ch", "13030": "Init7",
  "15600": "Quickline", "8758": "iWay", "12350": "VTX", "559": "SWITCH (Hochschulen)",
  "3320": "Telekom", "3209": "Vodafone", "8881": "1&1 Versatel", "6805": "Telefónica",
  "24940": "Hetzner", "16276": "OVH", "16509": "Amazon", "14618": "Amazon", "15169": "Google", "8075": "Microsoft",
  "14061": "DigitalOcean", "31898": "Oracle", "63949": "Linode", "20473": "Vultr", "29222": "Infomaniak", "51852": "Private Layer",
};
const RECHENZENTRUM = new Set(["24940", "16276", "16509", "14618", "15169", "8075", "14061", "31898", "63949", "20473", "29222", "51852"]);
/** Internetanschlüsse für zu Hause in der Schweiz (für «spricht für eine Lagerfamilie»). */
const HEIMANSCHLUSS = new Set(["3303", "6730", "6830", "15796", "1836", "13030", "15600", "8758", "12350"]);
export const anbieter = (asn: string) => (!asn ? "" : Object.hasOwn(ANBIETER, asn) ? ANBIETER[asn] : `AS${asn}`);

export type Hinweis =
  | { art: "person"; schluessel: string; zeit: string; stand: string; gruende: Grund[]; person: Person }
  | { art: "woche"; schluessel: string; zeit: string; stand: string; woche: Woche; ueblich: number }
  | { art: "raten"; schluessel: string; zeit: string; stand: string; tag: PasswortTag };

/** Ab hier gibt es einen Hinweis (Lagerpasswort mehrfach falsch, viele Lagerjahre, Takt eines Skripts). */
// Takt: Wer von Hand durch die Lagerjahre klickt, schafft bis 6 pro Minute (Vorfall 10.12.2026), ein Skript Dutzende.
// Raten über mehrere Geräte: so viele falsche Eingaben an einem Tag, verteilt auf so viele Geräte.
export const GRENZEN = { fehlversuche: 3, jahre: 3, proMinute: 10, tagFalsch: 10, tagGeraete: 3 };

export type GrundArt = "jahre" | "passwort" | "tempo" | "rechenzentrum" | "ausland";
/** Was an einer Person ungewöhnlich ist: kurz (Abzeichen), als Satz (Titel) und warum es auffällt. */
export interface Grund {
  art: GrundArt;
  kurz: string;
  titel: string;
  text: string;
}

/** Was an einer Person ungewöhnlich ist, sachlich und für jemanden verständlich, der die Seite zum ersten Mal sieht. */
export function gruende(p: Pick<Person, "fehlversuche" | "freischaltungen" | "jahre" | "proMinute" | "asn" | "land">): Grund[] {
  const jahre = p.jahre ? jahreText(p.jahre) : "";
  const anzahlJahre = p.jahre ? new Set(p.jahre.split(",")).size : 0;
  const land = p.land ? (LAENDER.of(p.land) ?? p.land) : "";
  const liste: (Grund | false)[] = [
    anzahlJahre >= GRENZEN.jahre && {
      art: "jahre",
      kurz: `Dokumente aus ${anzahlJahre} Lagerjahren`,
      titel: `Geschützte Dokumente aus ${anzahlJahre} verschiedenen Lagerjahren geöffnet`,
      text: `Familien holen meist nur die Dokumente des aktuellen Lagers. Hier waren es geschützte Dokumente aus mehreren Lagerjahren (${jahre}).`,
    },
    p.fehlversuche >= GRENZEN.fehlversuche && {
      art: "passwort",
      kurz: `${p.fehlversuche} falsche Lagerpasswörter`,
      // Ohne Reihenfolge: Die Zahlen sagen nicht, ob die richtige Eingabe vor oder nach den falschen kam.
      titel: `Lagerpasswort ${p.fehlversuche}-mal falsch eingegeben, ${p.freischaltungen ? (p.freischaltungen === 1 ? "einmal richtig" : `${p.freischaltungen}-mal richtig`) : "nie richtig"}`,
      text: "Vertippen kommt vor. Viele Versuche ohne Erfolg können heissen, dass jemand das Passwort errät. Nach 10 Versuchen in einer Stunde sperrt die Website.",
    },
    p.proMinute >= GRENZEN.proMinute && {
      art: "tempo",
      kurz: `${p.proMinute} Dokumente in einer Minute`,
      titel: `${p.proMinute} verschiedene Dokumente innerhalb einer Minute heruntergeladen`,
      text: "Von Hand schafft man etwa 5 pro Minute. So schnell lädt eher ein Programm.",
    },
    RECHENZENTRUM.has(p.asn) && {
      art: "rechenzentrum",
      kurz: `Rechenzentrum (${anbieter(p.asn)})`,
      titel: `Über ein Rechenzentrum (${anbieter(p.asn)}) statt über einen Internetanschluss`,
      text: "Familien surfen über Anbieter wie Swisscom, Sunrise oder Salt. Ein Rechenzentrum deutet auf ein Programm oder einen VPN-Dienst hin.",
    },
    !!p.land && p.land !== "CH" && {
      art: "ausland",
      kurz: `aus ${land}`,
      titel: `Aufruf aus ${land}`,
      text: "Die Website ist nur aus der Schweiz und den Nachbarländern erreichbar. Eine Familie in den Ferien ist gut möglich.",
    },
  ];
  return liste.filter((g): g is Grund => !!g);
}

/** Kurzform der Gründe (Abzeichen); leer = nichts Ungewöhnliches. */
export const hinweise = (p: Parameters<typeof gruende>[0]) => gruende(p).map((g) => g.kurz);

const MAILDIENST = /mail|appsuite/i;
/** Was dafür spricht, dass eine Lagerfamilie dahintersteckt (zur Einordnung neben den Gründen). */
export function dafuer(p: Pick<Person, "freischaltungen" | "fehlversuche" | "dokumente" | "einstieg" | "einstiegHerkunft" | "asn"> & Partial<Pick<Person, "einstiegHost">>): string[] {
  const liste: string[] = [];
  if (p.freischaltungen && p.fehlversuche < GRENZEN.fehlversuche)
    liste.push(p.fehlversuche ? `Kannte das Lagerpasswort (dazu ${p.fehlversuche === 1 ? "eine falsche Eingabe" : `${p.fehlversuche} falsche Eingaben`})` : "Kannte das Lagerpasswort, ohne falsche Eingabe");
  else if (!p.freischaltungen && !p.fehlversuche && p.dokumente) liste.push("War auf diesem Gerät schon freigeschaltet, hat das Lagerpasswort also früher eingegeben");
  const lagerseite = /^\/lager\/\d{4}$/.test(p.einstieg);
  if (p.einstiegHerkunft && p.einstiegHerkunft !== DIREKT && (MAILDIENST.test(p.einstiegHerkunft) || MAIL_NAMEN.has(p.einstiegHerkunft)))
    liste.push(`Kam über einen Link in einer E-Mail (${p.einstiegHerkunft})`);
  else if (p.einstiegHerkunft === DIREKT && lagerseite)
    liste.push(
      p.einstiegHost === ALTE_ADRESSE
        ? `Kam über einen alten Link auf «${seitenName(p.einstieg)}» (${adresse(ALTE_ADRESSE, p.einstieg)}), etwa aus einer früheren Lager-Mail`
        : `Kam direkt auf «${seitenName(p.einstieg)}» (${p.einstiegHost ? adresse(p.einstiegHost, p.einstieg) : p.einstieg}), etwa über den Link aus der Lager-Mail`
    );
  else if (p.einstiegHerkunft === DIREKT && p.einstieg && !p.einstieg.startsWith("/")) liste.push("Öffnete direkt ein Dokument, etwa über einen Link aus einer Mail");
  if (HEIMANSCHLUSS.has(p.asn)) liste.push(`Internetanschluss bei ${anbieter(p.asn)}, wie bei Familien üblich`);
  return liste;
}
const MAIL_NAMEN = new Set(["Gmail", "Outlook", "Bluewin", "GMX", "Web.de", "iCloud Mail", "E-Mail"]);

export type Stufe = "familie" | "anschauen" | "offen";
export const STUFE_TEXT: Record<Stufe, string> = {
  familie: "Wahrscheinlich eine Lagerfamilie",
  anschauen: "Genauer anschauen",
  offen: "Nicht eindeutig",
};
/**
 * Einschätzung einer Person: «genauer anschauen» bei Zeichen eines Programms oder des Ratens (falsches Passwort,
 * Tempo, Rechenzentrum), «wahrscheinlich eine Lagerfamilie» ab zwei Zeichen dafür, sonst «nicht eindeutig».
 * ponytail: einfache Regel, keine Gewichtung; die Gründe stehen immer daneben.
 */
export function einschaetzung(p: Parameters<typeof gruende>[0] & Parameters<typeof dafuer>[0]): Stufe {
  if (gruende(p).some((g) => g.art === "passwort" || g.art === "tempo" || g.art === "rechenzentrum")) return "anschauen";
  return dafuer(p).length >= 2 ? "familie" : "offen";
}

/** Titel und Erklärung eines Wochen-Hinweises. */
export const wochenText = (w: Woche, ueblich: number) => ({
  titel: `Mehr Besuche als üblich in der Woche ab ${kurzDatum(w.montag)}`,
  text: `${w.seitenaufrufe} Seitenaufrufe statt sonst etwa ${ueblich} pro Woche. Das kommt oft vor, wenn eine Mail an die Familien geht.`,
});

/** Wochen-Hinweis ab doppelt so vielen Seitenaufrufen wie üblich (Median der 4 Wochen davor) und mindestens 100 mehr. */
export const WOCHE = { faktor: 2, mehr: 100, vorwochen: 4 };

const median = (werte: number[]) => {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Alle Wochen vom ersten Eintrag bis heute, Lücken mit 0. */
export function wochenReihe(wochen: Woche[], heute = zuerichTag()): Woche[] {
  if (!wochen.length) return [];
  const proMontag = new Map(wochen.map((w) => [w.montag, w]));
  const alle: Woche[] = [];
  for (let m = wochen[0].montag; m <= montag(heute); m = tagPlus(m, 7)) alle.push(proMontag.get(m) ?? { montag: m, seitenaufrufe: 0, besucher: 0 });
  return alle;
}

/**
 * Wochen mit deutlich mehr Seitenaufrufen als in den Wochen davor (Lücken = 0, mindestens 2 Wochen Vorlauf). Die
 * erste Woche der Aufzeichnung ist meist angebrochen und zählt nie als Massstab.
 */
export function wochenHinweise(wochen: Woche[], heute = zuerichTag()): Extract<Hinweis, { art: "woche" }>[] {
  const alle = wochenReihe(wochen, heute);
  return alle.flatMap((w, i) => {
    const davor = alle.slice(Math.max(1, i - WOCHE.vorwochen), i).map((x) => x.seitenaufrufe);
    if (davor.length < 2) return [];
    const ueblich = median(davor);
    if (w.seitenaufrufe < WOCHE.faktor * ueblich || w.seitenaufrufe - ueblich < WOCHE.mehr) return [];
    return [{ art: "woche" as const, schluessel: `woche-${w.montag}`, zeit: `${w.montag} 00:00:00.000Z`, stand: String(w.seitenaufrufe), woche: w, ueblich }];
  });
}

/** Tage, an denen viele falsche Lagerpasswörter von mehreren Geräten kamen (Raten mit wechselndem Gerät). */
export function ratenHinweise(tage: PasswortTag[]): Extract<Hinweis, { art: "raten" }>[] {
  return tage
    .filter((t) => t.falsch >= GRENZEN.tagFalsch && t.geraete >= GRENZEN.tagGeraete)
    .map((t) => ({ art: "raten" as const, schluessel: `raten-${t.tag}`, zeit: `${t.tag} 23:59:59.999Z`, stand: String(t.falsch), tag: t }));
}

/** Titel und Erklärung eines Hinweises «Raten an einem Tag». */
export const ratenText = (t: PasswortTag) => ({
  titel: `Lagerpasswort am ${kurzDatum(t.tag)} ${t.falsch}-mal falsch eingegeben, von ${t.geraete} Geräten`,
  text: "An normalen Tagen gibt es höchstens ein paar falsche Eingaben. Viele, verteilt auf mehrere Geräte, können heissen, dass jemand rät und dabei Gerät oder Browser wechselt.",
});

/** Zahlen hinter den Gründen einer Person, kurz gespeichert («j11p0t6r0a0»): Ist eine grösser als beim Ansehen, ist der Hinweis wieder neu. */
const STAND_ART: Record<string, GrundArt> = { j: "jahre", p: "passwort", t: "tempo", r: "rechenzentrum", a: "ausland" };
function standWerte(p: Parameters<typeof gruende>[0]): Record<GrundArt, number> {
  return {
    jahre: p.jahre ? new Set(p.jahre.split(",")).size : 0,
    passwort: p.fehlversuche,
    tempo: p.proMinute,
    rechenzentrum: RECHENZENTRUM.has(p.asn) ? 1 : 0,
    ausland: p.land && p.land !== "CH" ? 1 : 0,
  };
}
export const hinweisStand = (p: Parameters<typeof gruende>[0]) =>
  Object.entries(standWerte(p)).map(([art, wert]) => `${art[0]}${wert}`).join("");

/**
 * Alle Hinweise, neueste zuerst, getrennt in offen und gesehen. Eine Person gibt einen Hinweis, wenn mehr als nur
 * «aus dem Ausland» auffällt (Nachbarländer sind erlaubt, Ferien häufig). Gesehen bleibt gesehen, bis ein Grund
 * dazukommt oder grösser wird; neue Seitenaufrufe allein ändern nichts. Wochen und Tage bleiben gesehen.
 */
export function hinweisListe(personen: Person[], wochen: Woche[], gesehen: Gesehen[], heute = zuerichTag(), tage: PasswortTag[] = []) {
  const alle: Hinweis[] = [
    ...personen.flatMap((p) => {
      const g = gruende(p);
      return g.some((x) => x.art !== "ausland")
        ? [{ art: "person" as const, schluessel: `person-${p.besucher}`, zeit: p.letzter, stand: hinweisStand(p), gruende: g, person: p }]
        : [];
    }),
    ...wochenHinweise(wochen, heute),
    ...ratenHinweise(tage),
  ].sort((a, b) => b.zeit.localeCompare(a.zeit));
  const proSchluessel = new Map(gesehen.map((g) => [g.schluessel, g]));
  const istOffen = (h: Hinweis) => {
    const g = proSchluessel.get(h.schluessel);
    if (!g) return true;
    if (h.art !== "person") return false;
    // Ältere Einträge speicherten die Zeit der letzten Aktivität (vor dem 11.12.2026).
    if (/^\d{4}-/.test(g.stand)) return h.person.letzter > g.stand;
    const vorher: Partial<Record<GrundArt, number>> = {};
    for (const [, k, wert] of g.stand.matchAll(/([a-z])(\d+)/g)) if (STAND_ART[k]) vorher[STAND_ART[k]] = Number(wert);
    const jetzt = standWerte(h.person);
    return h.gruende.some((x) => jetzt[x.art] > (vorher[x.art] ?? 0));
  };
  const { offen = [], erledigt = [] } = Object.groupBy(alle, (h) => istOffen(h) ? "offen" : "erledigt");
  return {
    offen,
    gesehen: erledigt.map((h) => ({ ...h, gesehen: proSchluessel.get(h.schluessel)! })),
  };
}
