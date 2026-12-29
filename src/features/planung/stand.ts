import { formatTag, formatZeitraum } from "../../lib/datum.ts";
import type { LagerRecord } from "../../lib/pb-types.ts";
import { ibanFehler, type Konto, type Lagerplanung, type Tarife } from "./tarife.ts";

/**
 * Einzige Stelle, die weiss, ob die Anmeldung offen ist, was einem Lager noch fehlt und wie das heisst.
 * Website, Formular, «Einrichten», «Übersicht» und Rundmails fragen alle hier. Tage immer als YYYY-MM-DD.
 */
type Lager = Pick<LagerRecord, "status" | "datum_von" | "datum_bis">;

/** Offen vom ersten bis und mit letztem Tag, Schweizer Zeit. */
export const anmeldungOffen = (lager: Lager, { ab, bis }: { ab: string; bis: string }, heute: string) =>
  lager.status === "veroeffentlicht" && !!lager.datum_von && !!lager.datum_bis && !!ab && !!bis && ab <= heute && heute <= bis;

const mitJahr = (tag: string, heute: string) => formatTag(tag) + (tag.slice(0, 4) === heute.slice(0, 4) ? "" : ` ${tag.slice(0, 4)}`);

/**
 * Jahr des früheren Lagers, das noch bevorsteht oder läuft, sonst 0. Erst danach ist dieses mit Veröffentlichen an der Reihe:
 * Auf der Website steht immer nur eines, das andere käme ins Archiv.
 */
export const wartetAuf = (jahr: number, alle: Pick<LagerRecord, "jahr" | "status" | "datum_bis">[], heute: string) =>
  Math.max(0, ...alle.filter((l) => l.status !== "archiviert" && l.jahr < jahr && (l.datum_bis.slice(0, 10) || `${l.jahr}-12-31`) >= heute).map((l) => l.jahr));

/** Ein Zeitraum, der so nicht gemeint sein kann, meist ein Tippfehler im Jahr. */
function zeitraumFehler(lager: Lager, ab: string, bis: string, heute: string): string {
  if (bis && lager.datum_von && bis > lager.datum_von.slice(0, 10)) return "Der Anmeldezeitraum geht über den Lagerbeginn hinaus";
  return ab && lager.status === "entwurf" && bis < heute ? "Der Anmeldezeitraum ist schon vorbei" : "";
}

/** Worauf Satz und Schritte beruhen. */
interface Lage { lager: Lager; planung: Lagerplanung | null; wartetAuf: number; lagerpasswort: boolean; heute: string }

/** Stand der Online-Anmeldung in einem Satz. «aus»: Dieses Lager hat keine, und das ist in Ordnung. */
export function anmeldestand({ lager, planung, wartetAuf, lagerpasswort, heute }: Lage): { art: "aus" | "fehlt" | "geplant" | "offen" | "zu"; text: string } {
  const ab = planung?.anmeldung_ab ?? "", bis = planung?.anmeldung_bis ?? "";
  const falsch = zeitraumFehler(lager, ab, bis, heute);
  if (falsch && !anmeldungOffen(lager, { ab, bis }, heute)) return { art: "fehlt", text: `${falsch}. Bitte das Datum prüfen.` };
  if (!ab && lager.status !== "entwurf") return { art: "aus", text: "Dieses Lager hat keine Online-Anmeldung." };
  if (ab && (heute > bis || lager.status === "archiviert")) return { art: "zu", text: `Die Anmeldung ist geschlossen. Sie war bis ${mitJahr(bis, heute)} vorgesehen.` };
  const entwurf = lager.status === "entwurf", spaeter = entwurf && wartetAuf > 0, laeuftSchon = !!ab && ab <= heute;
  const fehlt = [!lager.datum_von && "Datum des Lagers", !ab && "Anmeldezeitraum", !lagerpasswort && "Lagerpasswort", entwurf && !spaeter && "Veröffentlichen"].filter(Boolean);
  if (fehlt.length) return { art: "fehlt", text: `${laeuftSchon ? "Der Anmeldezeitraum läuft schon. Es" : ab ? `Anmeldung ab ${mitJahr(ab, heute)}. Dafür` : "Für die Online-Anmeldung"} fehlt noch: ${fehlt.join(", ")}.` };
  if (spaeter && laeuftSchon) return { art: "fehlt", text: "Der Anmeldezeitraum läuft schon. Die Anmeldung öffnet, sobald das Lager veröffentlicht ist." };
  if (spaeter) return { art: "geplant", text: `Die Anmeldung öffnet am ${mitJahr(ab, heute)}, sobald das Lager veröffentlicht ist.` };
  return heute < ab ? { art: "geplant", text: `Die Anmeldung öffnet am ${mitJahr(ab, heute)}.` } : { art: "offen", text: `Die Anmeldung ist offen bis ${mitJahr(bis, heute)}.` };
}

export const kontoFehlt = (k: Konto | null | undefined) => !k?.name || !k.strasse || !k.plz || !k.ort || !k.iban || !!ibanFehler(k.iban);
export const preisFehlt = (t: Tarife) => t.lager.some((s) => s.woche === null) || t.skipass.some((s) => s.tage.every((r) => r === null)) || t.kurtaxe.some((s) => s.nacht === null);

export type SchrittId = "datum" | "anmeldung" | "preise" | "konto" | "passwort" | "veroeffentlichung" | "fotos";
export interface Schritt { id: SchrittId; titel: string; /** So heisst er als Aufgabe in der Übersicht. */ aufgabe: string; knopf: string; art: "erledigt" | "offen" | "unnoetig"; text: string }

/** Was es zum Einrichten eines Lagers braucht, in der Reihenfolge der Lagerleitung. */
export function schritte({ lager, planung, wartetAuf, angemeldet, vorschlag, lagerpasswort, fotos, dokumente, heute }: Lage & {
  lager: Pick<LagerRecord, "beschreibung">; /** Zahl der gültigen Anmeldungen, auch von Hand erfasster. */ angemeldet: number;
  /** Jahr, aus dem Preise und Konto vorgeschlagen werden, solange dieses Lager keine eigenen hat. */
  vorschlag: { preise?: number; konto?: number }; /** Was es an Fotos und Video schon gibt, als Text. */ fotos: string; dokumente: number;
}): Schritt[] {
  const { status } = lager, zeitraum = lager.datum_von && lager.datum_bis ? formatZeitraum(lager.datum_von, lager.datum_bis) : "";
  // Ein laufendes oder altes Lager ohne Anmeldungen braucht nichts davon und soll auch nicht danach aussehen.
  const noetig = status === "entwurf" || (status === "veroeffentlicht" && (!!planung?.anmeldung_ab || angemeldet > 0));
  const art = (fertig: boolean, sonst = noetig): Schritt["art"] => (fertig ? "erledigt" : sonst ? "offen" : "unnoetig");
  const aus = (jahr?: number) => (!noetig ? "Nicht nötig" : jahr ? `Vorschlag vom Lager ${jahr}, bitte prüfen und speichern` : "Noch nicht eingetragen");
  const eintragen = (jahr?: number) => (jahr ? "prüfen" : "eintragen");
  const p = planung, konto = p?.konto, kontoFertig = !kontoFehlt(konto) && !!p?.zahlbar_bis;
  const knopf = (s: Omit<Schritt, "knopf">, offen = "Eintragen"): Schritt => ({ ...s, knopf: s.art === "erledigt" ? "Ändern" : offen });
  const falsch = zeitraumFehler(lager, p?.anmeldung_ab ?? "", p?.anmeldung_bis ?? "", heute);
  return [
    knopf({ id: "datum", titel: "Datum und Infos", aufgabe: "Datum eintragen", art: art(!!zeitraum, true), text: zeitraum ? `${zeitraum}${lager.beschreibung ? "" : ", noch ohne Beschreibung"}` : "Noch kein Datum" }),
    knopf({ id: "anmeldung", titel: "Anmeldezeitraum", aufgabe: "Anmeldezeitraum eintragen", art: falsch ? "offen" : art(!!p?.anmeldung_ab, status === "entwurf"),
      text: falsch || (p?.anmeldung_ab ? `${formatZeitraum(p.anmeldung_ab, p.anmeldung_bis)}, an ${p.mail_an}` : status === "entwurf" ? "Noch nicht eingetragen" : "Keine Online-Anmeldung") }),
    knopf({ id: "preise", titel: "Preise", aufgabe: `Preise ${eintragen(vorschlag.preise)}`, art: art(!!p?.tarife && !preisFehlt(p.tarife)),
      text: !p?.tarife ? aus(vorschlag.preise) : preisFehlt(p.tarife) ? "Es fehlen noch Preise" : "Lagerkosten, Skipass und Kurtaxe" }, !p?.tarife && vorschlag.preise ? "Prüfen" : undefined),
    knopf({ id: "konto", titel: "Konto für Rechnungen", aufgabe: `Konto für Rechnungen ${eintragen(vorschlag.konto)}`, art: art(kontoFertig),
      text: !konto?.name ? aus(vorschlag.konto) : kontoFehlt(konto) ? "Die Angaben sind noch nicht vollständig" : `${konto.name}, ${p!.zahlbar_bis ? `zahlbar bis ${mitJahr(p!.zahlbar_bis, heute)}` : "es fehlt «zahlbar bis»"}` }, !konto?.name && vorschlag.konto ? "Prüfen" : undefined),
    // Es gilt für alle Lager und steht unter «Konto». Hier nur, wenn es fehlt.
    ...(lagerpasswort ? [] : [knopf({ id: "passwort", titel: "Lagerpasswort", aufgabe: "Lagerpasswort setzen", art: "offen", text: "Ohne Lagerpasswort kommt niemand zu Anmeldung und geschützten Dokumenten" })]),
    knopf({ id: "veroeffentlichung", titel: "Veröffentlichung", aufgabe: "Veröffentlichen", art: art(status !== "entwurf", !wartetAuf),
      text: { entwurf: `Entwurf, nur im Cockpit sichtbar${dokumente ? "" : ". Noch ohne Dokumente"}${wartetAuf ? `. Erst nach dem Lager ${wartetAuf} veröffentlichen` : ""}`, veroeffentlicht: "Auf der Website als aktuelles Lager", archiviert: "Im Archiv bei den früheren Lagern" }[status] }),
    knopf({ id: "fotos", titel: "Fotos und Video", aufgabe: "Fotos und Video eintragen", art: art(!!fotos, false), text: fotos || (lager.datum_bis && lager.datum_bis.slice(0, 10) < heute ? "Noch nicht eingetragen" : "Fotoalbum vor der Anreise, Video nach dem Lager") }),
  ];
}
