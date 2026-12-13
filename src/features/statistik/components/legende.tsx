import { seitenName } from "../formatierung";
import { type Spur } from "../typen";
import { cn } from "@/lib/utils";

// Bausteine der Unterseite «Hinweise» und der Detailseite einer Person. Farben nach dataviz: Datenmarken in
// Slot 1 (Blau), Kontext grau; Status nur, wo die Farbe «gut» oder «Achtung» bedeutet, immer mit Symbol und Text.
export const BLAU = "#257de0";
export const BLAU_HELL = "#84b9f3"; // Stufe 250 derselben Rampe (ordinal, > 2:1 auf Weiss)
export const GUT = "#0aac23";
export const ACHTUNG = "#fbb315";
export const HERKUNFT_FARBEN = ["#257de0", "#f47230", "#00b894"]; // Slots 1–3, geprüft (validate_palette.js)

/** Farbe und Text einer Marke im Verlauf (Detailseite) und im Zeitstrahl (Besuche). */
export function spurMarke(e: Spur): { farbe: string; text: string } {
  if (e.typ === "seite") return { farbe: "rgb(15 23 42 / 0.45)", text: seitenName(e.pfad) };
  if (e.typ === "download")
    return { farbe: e.sammlung === "dokumente_intern" ? BLAU : BLAU_HELL, text: `${e.name || "Gelöschtes Dokument"}${e.sammlung === "dokumente_intern" ? " (geschützt)" : ""}` };
  return e.typ === "freischaltung" ? { farbe: GUT, text: "Lagerpasswort richtig" } : { farbe: ACHTUNG, text: "Lagerpasswort falsch" };
}

export function VerlaufLegende() {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
      <Legende farbe="rgb(15 23 42 / 0.45)" text="Seite" eckig />
      <Legende farbe={BLAU} text="geschützter Download" eckig />
      <Legende farbe={BLAU_HELL} text="öffentlicher Download" eckig />
      <Legende farbe={GUT} text="Passwort richtig" eckig />
      <Legende farbe={ACHTUNG} text="Passwort falsch" eckig />
    </ul>
  );
}

export function Legende({ farbe, rand, text, eckig }: { farbe: string; rand?: string; text: string; eckig?: boolean }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5", eckig ? "rounded-sm" : "rounded-full")} style={{ background: farbe, boxShadow: rand ? `inset 0 0 0 1.5px ${rand}` : undefined }} aria-hidden />
      {text}
    </li>
  );
}
