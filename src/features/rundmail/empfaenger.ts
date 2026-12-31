export interface Adresse { id: string; name: string; email: string; aktiv: boolean; notiz: string; updated: string }
export interface Empfaenger { name: string; email: string }
export type Gruppe = "alle" | "angemeldet" | "offen";
export const GRUPPEN: Record<Gruppe, string> = { alle: "Alle", angemeldet: "Angemeldete", offen: "Noch nicht Angemeldete" };

// Apostroph nur mitten im Namen (o'neill@…), am Rand ist er ein Anführungszeichen.
const MAIL = /[^\s<>,;:"'()[\]@][^\s<>,;:"()[\]@]*@[^\s<>,;:"'()[\]]+\.[a-z]{2,}/gi;

/** Adressen aus eingefügtem Text: aus Outlook («Muster, Petra <petra@…>; …»), aus Excel-Spalten oder eine pro Zeile. */
export function adressenAus(text: string): Empfaenger[] {
  const gefunden = new Map<string, string>();
  const sauber = (s: string) => {
    const name = s.replace(/mailto:/gi, "").replace(/[<>()[\]"\t]/g, " ").replace(/\s+/g, " ").replace(/^[\s,'’:]+|[\s,'’:]+$/g, "");
    const teile = name.split(",").map((t) => t.trim());
    return (teile.length === 2 ? `${teile[1]} ${teile[0]}` : name).slice(0, 120);
  };
  for (const teil of text.split(/[;\r\n]+/)) {
    const treffer = [...teil.matchAll(MAIL)];
    treffer.forEach((m, i) => {
      const vorher = treffer[i - 1];
      const davor = sauber(teil.slice(vorher ? vorher.index + vorher[0].length : 0, m.index));
      const name = davor || (treffer.length === 1 ? sauber(teil.slice(m.index + m[0].length)) : "");
      const email = m[0].toLowerCase();
      if (!gefunden.get(email)) gefunden.set(email, name === email ? "" : name);
    });
  }
  return [...gefunden].map(([email, name]) => ({ email, name }));
}

/** Wer eine Rundmail bekommt, jede Adresse einmal. Wer nicht mehr eingeladen wird (inaktiv), erhält nur noch Post zur eigenen Anmeldung. */
export function empfaengerListe(gruppe: Gruppe, adressen: Pick<Adresse, "name" | "email" | "aktiv">[], angemeldete: Empfaenger[]): Empfaenger[] {
  const klein = (e: Empfaenger): [string, Empfaenger] => [e.email.toLowerCase(), { name: e.name, email: e.email.toLowerCase() }];
  const dabei = new Map(angemeldete.map(klein));
  const eingeladen = new Map(adressen.filter((a) => a.aktiv).map(klein));
  const liste = gruppe === "angemeldet" ? dabei : gruppe === "alle" ? new Map([...eingeladen, ...dabei]) : new Map([...eingeladen].filter(([e]) => !dabei.has(e)));
  return [...liste.values()].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, "de-CH"));
}
