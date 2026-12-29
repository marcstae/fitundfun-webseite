import { createHash } from "node:crypto";
import type { Anmeldung } from "../anmeldung/queries.ts";
import { kontoFehlt } from "../planung/stand.ts";
import type { Lagerplanung } from "../planung/tarife.ts";
import { adresseAus, fehltPreis, vorschlag, type Adresse, type Betrag, type Zeile, type Zusatz } from "./rechnen.ts";

/**
 * Einzige Stelle, die weiss, was eine Rechnung vorschlägt, ob sie noch stimmt und ob sie geprüft ist.
 * Liste, Rechnung, Übersicht und Versand fragen alle hier. Tage immer als YYYY-MM-DD.
 */
export interface Inhalt { email: string; an: Adresse; zeilen: Zeile[]; zusatz: Zusatz[]; frist: string }
export interface Rechnung extends Inhalt {
  id: string; anmeldung: string; lager: string; nummer: string; status: "entwurf" | "gesendet" | "bezahlt" | "storniert";
  total: number; /** Vorschlag, auf dem sie beruht, siehe `standVon`. */ stand_anmeldung: string; /** Wann die Lagerleitung sie freigegeben hat. */ geprueft: string;
  gesendet: string; bezahlt: string; pdf: string; created: string; updated: string;
}
interface Rahmen { lager: { datum_von: string; datum_bis: string }; planung: Lagerplanung | null; heute: string }

/** Feld für Feld, weil PocketBase JSON umsortiert. */
const kennung = ({ email, an, zeilen, zusatz }: Inhalt) => {
  const betrag = (b: Betrag) => [b.rappen, b.text];
  return createHash("sha1").update(JSON.stringify([
    email, an.name, an.strasse, an.plz, an.ort, zeilen.map((z) => [z.name, z.kategorie, betrag(z.lager), betrag(z.skipass), betrag(z.kurtaxe), ...(z.gratis ? [z.gratis] : [])]), zusatz.map((z) => [z.text, z.rappen]),
  ])).digest("hex");
};
/** Kennung des Inhalts (40 Zeichen) und dahinter die Zahlungsfrist: Diese zählt nur bei Entwürfen. */
export const standVon = (i: Inhalt) => kennung(i) + i.frist;

/** Was die Rechnung nach heutigem Stand von Anmeldung und Preisen wäre. */
export function vorgeschlagen(a: Pick<Anmeldung, "kontakt" | "personen">, { lager, planung }: Pick<Rahmen, "lager" | "planung">): Inhalt | null {
  if (!planung?.tarife || !lager.datum_von || !lager.datum_bis) return null;
  return { email: a.kontakt.email, an: adresseAus(a.kontakt), frist: planung.zahlbar_bis, ...vorschlag(a.personen, { von: lager.datum_von.slice(0, 10), bis: lager.datum_bis.slice(0, 10) }, planung.tarife) };
}

const zugesagt = (a: Pick<Anmeldung, "status" | "bestaetigt"> | null | undefined) => a?.status === "angemeldet" && !!a.bestaetigt;

/** Was einem Entwurf vor dem Senden noch fehlt, sonst leer. */
function hindernis(r: Rechnung, a: Pick<Anmeldung, "status" | "bestaetigt"> | null | undefined, neu: Inhalt | null, { planung, heute }: Rahmen): string {
  if (a?.status !== "angemeldet") return "Die Anmeldung ist storniert.";
  if (!a.bestaetigt) return "Die Anmeldung ist noch nicht bestätigt.";
  if (!neu) return "Es fehlen die Preise oder das Datum des Lagers.";
  if (!r.zeilen.length) return "Die Rechnung hat keine Positionen.";
  if (fehltPreis(r.zeilen)) return "Es fehlt noch ein Preis.";
  if (r.total > 0 && !r.frist) return "Es fehlt das Datum «Zahlbar bis».";
  if (r.total > 0 && r.frist < heute) return "«Zahlbar bis» liegt in der Vergangenheit.";
  if (r.total > 0 && kontoFehlt(planung?.konto)) return "Es fehlt das Konto unter «Einrichten».";
  return "";
}

export function rechnungsstand(r: Rechnung, a: Anmeldung | null | undefined, rahmen: Rahmen) {
  const entwurf = r.status === "entwurf", neu = a ? vorgeschlagen(a, rahmen) : null;
  const ist = kennung(r), soll = neu && kennung(neu), basis = r.stand_anmeldung.slice(0, 40), basisFrist = r.stand_anmeldung.slice(40);
  const fehlt = entwurf ? hindernis(r, a, neu, rahmen) : "";
  /** Anmeldung, Preise oder Frist haben sich geändert, seit die Rechnung entstand oder geprüft wurde. */
  const geaendert = !!neu && ((soll !== basis && soll !== ist) || (entwurf && neu.frist !== basisFrist && neu.frist !== r.frist));
  return {
    neu, fehlt, geaendert,
    /** Niemand hat etwas daran geändert: Der Entwurf darf dem Vorschlag von selbst folgen. */
    unberuehrt: entwurf && (ist === basis || ist === soll) && (r.frist === basisFrist || r.frist === neu?.frist),
    geprueft: entwurf && !!r.geprueft && !geaendert && !fehlt,
  };
}

/** Alle Rechnungen eines Lagers und was an den Entwürfen von selbst nachzuführen ist. */
export function rechnungslage({ rechnungen, anmeldungen, ...rahmen }: Rahmen & { rechnungen: Rechnung[]; anmeldungen: Anmeldung[] }) {
  const eintraege = rechnungen.map((r) => { const a = anmeldungen.find((x) => x.id === r.anmeldung) ?? null; return { r, a, ...rechnungsstand(r, a, rahmen) }; });
  const vonSelbst = eintraege.filter((e) => e.unberuehrt);
  // Je Zusage einmal von selbst: Ein Storno danach ist ein Entscheid, die nächste erstellt die Lagerleitung. Hat die Familie
  // abgesagt und kommt doch, gilt ihre neue Zusage und nicht das Storno von vorher.
  const neu = anmeldungen.filter((a) => zugesagt(a) && !rechnungen.some((r) => r.anmeldung === a.id && (r.status !== "storniert" || r.updated > a.bestaetigt))).flatMap((a) => { const inhalt = vorgeschlagen(a, rahmen); return inhalt ? [{ a, inhalt }] : []; });
  const veraltet = vonSelbst.filter((e) => zugesagt(e.a) && e.geaendert), ueberzaehlig = vonSelbst.filter((e) => !zugesagt(e.a) && !e.r.nummer);
  return {
    eintraege, neu, veraltet, ueberzaehlig, nachzufuehren: neu.length + veraltet.length + ueberzaehlig.length,
    /** Auch was beim nächsten Öffnen erst entsteht: Die Übersicht soll es schon zählen. */
    zuPruefen: neu.length + eintraege.filter((e) => e.r.status === "entwurf" && !e.geprueft && !ueberzaehlig.includes(e)).length,
  };
}
