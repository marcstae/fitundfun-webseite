import { FARBE, pdfDokument, type Zelle } from "../../lib/pdf/dokument.ts";
import { formatDateRangeWithDays, formatTagKurz } from "../../lib/datum.ts";
import { besonderes } from "./besonderes.ts";
import { alterAm, NIVEAU, SPORT, tage, type Kontakt, type Person } from "./personen.ts";

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export function anmeldungPdf({ lager, kontakt, personen, bemerkung, eingang }: {
  lager: { titel: string; zeitraum: string; von: string; bis: string };
  kontakt: Kontakt;
  personen: Person[];
  bemerkung: string;
  eingang: Date;
}) {
  const pdf = pdfDokument({ quer: true, titel: "Anmeldung", lager: lager.titel, zeitraum: lager.zeitraum });
  const { doc, zeile } = pdf;
  const woche = tage(lager.von, lager.bis);
  const achtung = besonderes(personen, lager);

  pdf.titelzeile(`Eingegangen am ${eingang.toLocaleString("de-CH", { timeZone: "Europe/Zurich", dateStyle: "long", timeStyle: "short" })}`);
  pdf.band([
    { titel: "Kontakt", wert: `${kontakt.vorname} ${kontakt.nachname}`, unter: [kontakt.strasse, `${kontakt.plz} ${kontakt.ort}`], anteil: 28 },
    { titel: "Erreichbar", wert: kontakt.telefon, unter: [kontakt.email], anteil: 27 },
    { titel: "Personen", wert: String(personen.length), anteil: 12 },
    { titel: "Beachten", wert: achtung[0] ?? "Nichts Besonderes", unter: achtung.slice(1), anteil: 26, farbe: achtung.length ? FARBE.signal : undefined },
  ]);

  // Ausgefüllt = im Lager, mit Kreuz wie im bisherigen Anmeldeformular = mit Skipass, Strich = nicht da. Ein leeres
  // Kästchen läse sich wie «nicht da». Rand, Kreuz und Strich tragen die Bedeutung auch schwarz-weiss gedruckt.
  type Tag = "skipass" | "ohne" | "weg";
  const SEITE = 15;
  const mitte = (x: number, breite: number, i: number) => x + ((i + 0.5) * breite) / woche.length;
  const zeichnen = (art: Tag, x: number, y: number, s = SEITE) => {
    const m = x + s / 2, n = y + s / 2, a = s * 0.24;
    if (art === "weg") return doc.moveTo(m - 3.5, n).lineTo(m + 3.5, n).lineWidth(1).strokeColor(FARBE.grau).stroke();
    doc.roundedRect(x + 0.6, y + 0.6, s - 1.2, s - 1.2, 2.5).lineWidth(1.2).fillAndStroke(art === "ohne" ? "#7fabeb" : FARBE.tinte, FARBE.tinte);
    if (art === "ohne") return;
    doc.moveTo(m - a, n - a).lineTo(m + a, n + a).moveTo(m + a, n - a).lineTo(m - a, n + a).lineWidth(1.9).strokeColor("white").stroke();
  };
  // Passt in die Spalte. Längeres steht vollständig unter der Tabelle.
  const kurz = (text: string) => text.length <= 18;
  const haken = (x: number, y: number, hoehe: number) =>
    doc.moveTo(x + 2, y + hoehe / 2).lineTo(x + 5.5, y + hoehe / 2 + 3.5).lineTo(x + 12, y + hoehe / 2 - 4).lineWidth(1.8).strokeColor(FARBE.tinte).stroke();

  pdf.tabelle([
    { titel: "Person", breite: 146 },
    { titel: "Geboren", breite: 74 },
    { titel: "Im Lager", breite: 126 },
    { titel: (x, y, b) => woche.forEach((tag, i) => { const t = WOCHENTAG[new Date(tag).getUTCDay()]; zeile(t, mitte(x, b, i) - doc.font("halbfett").fontSize(9.5).widthOfString(t) / 2, y, 20, { schrift: "halbfett", groesse: 9.5, farbe: FARBE.grau }); }), breite: 166 },
    { titel: "Unterwegs mit", breite: 86 },
    { titel: "Ausweis", breite: 56 },
    { titel: "Leiter", breite: 42 },
    { titel: "Essen", breite: 112 },
  ], personen.map((p): Zelle[] => [
    // Lange Namen auf zwei Zeilen, damit der Nachname lesbar bleibt.
    `${p.vorname} ${p.nachname}`.length <= 22 ? [{ text: `${p.vorname} ${p.nachname}`, fett: true }] : [{ text: p.vorname, fett: true }, { text: p.nachname, farbe: FARBE.tinte }],
    [formatTagKurz(p.geburtsdatum), `${alterAm(p.geburtsdatum, lager.von)} Jahre`],
    p.anreise === lager.von && p.abreise === lager.bis
      ? "Ganze Woche"
      : [{ text: formatDateRangeWithDays(p.anreise, p.abreise), fett: true, farbe: FARBE.signal }],
    (x, y, breite, hoehe) => woche.forEach((tag, i) => {
      const da = tag >= p.anreise && tag <= p.abreise, piste = !!p.skipass_von && tag >= p.skipass_von && tag <= p.skipass_bis;
      zeichnen(piste ? "skipass" : da ? "ohne" : "weg", mitte(x, breite, i) - SEITE / 2, y + (hoehe - SEITE) / 2);
    }),
    p.sport ? [SPORT[p.sport], p.niveau ? NIVEAU[p.niveau] : ""] : "–",
    (x, y, _b, h) => { if (p.ausweis) haken(x, y, h); },
    (x, y, _b, h) => { if (p.leiter) haken(x, y, h); },
    [
      ...(p.vegetarisch ? [{ text: "Vegetarisch", fett: true }] : []),
      ...(p.allergien ? [{ text: kurz(p.allergien) ? p.allergien : "Allergie, siehe unten", fett: !p.vegetarisch, farbe: FARBE.signal }] : []),
      ...(p.vegetarisch || p.allergien ? [] : ["–"]),
    ],
  ]), { hoehe: 33 });

  pdf.abstand(12);
  const legende: [Tag, string][] = [["skipass", "im Lager, mit Skipass"], ["ohne", "im Lager, ohne Skipass"], ["weg", "nicht im Lager"]];
  let x = pdf.RAND;
  for (const [art, text] of legende) {
    if (art === "weg" && personen.every((p) => p.anreise === lager.von && p.abreise === lager.bis)) continue;
    zeichnen(art, x, pdf.y - 1, 13);
    zeile(text, x + 18, pdf.y, 180, { groesse: 10 });
    x += 42 + doc.font("normal").fontSize(10).widthOfString(text);
  }
  pdf.abstand(26);
  for (const p of personen) if (p.allergien && !kurz(p.allergien)) pdf.stichwort(p.vorname, p.allergien);
  if (bemerkung) pdf.stichwort("Bemerkung", bemerkung);
  return pdf.fertig();
}
