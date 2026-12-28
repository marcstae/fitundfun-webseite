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

  // Die Woche als Kästchen statt Kreuze: hell = im Lager, dunkel = Skipass. So sieht man Lücken sofort.
  const kaestchen = (x: number, breite: number, i: number) => ({ x: x + (i * breite) / woche.length, b: breite / woche.length - 2.5 });
  // Passt in die Spalte. Längeres steht vollständig unter der Tabelle.
  const kurz = (text: string) => text.length <= 18;
  const haken = (x: number, y: number, hoehe: number) =>
    doc.moveTo(x + 2, y + hoehe / 2).lineTo(x + 5.5, y + hoehe / 2 + 3.5).lineTo(x + 12, y + hoehe / 2 - 4).lineWidth(1.8).strokeColor(FARBE.tinte).stroke();

  pdf.tabelle([
    { titel: "Person", breite: 150 },
    { titel: "Geboren", breite: 78 },
    { titel: "Im Lager", breite: 112 },
    { titel: (x, y, b) => woche.forEach((tag, i) => { const k = kaestchen(x, b, i); zeile(WOCHENTAG[new Date(tag).getUTCDay()], k.x + 1.5, y, k.b, { schrift: "halbfett", groesse: 8.5, farbe: FARBE.grau }); }), breite: 168 },
    { titel: "Unterwegs mit", breite: 88 },
    { titel: "Ausweis", breite: 48 },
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
      const k = kaestchen(x, breite, i);
      const da = tag >= p.anreise && tag <= p.abreise, piste = !!p.skipass_von && tag >= p.skipass_von && tag <= p.skipass_bis;
      doc.roundedRect(k.x, y + (hoehe - 15) / 2, k.b, 15, 3);
      if (piste) doc.fill(FARBE.blau);
      else if (da) doc.fill("#cfe0f6");
      else doc.lineWidth(0.6).strokeColor(FARBE.linie).stroke();
    }),
    p.sport ? [SPORT[p.sport], p.niveau ? NIVEAU[p.niveau] : ""] : "–",
    (x, y, _b, h) => { if (p.ausweis) haken(x, y, h); },
    (x, y, _b, h) => { if (p.leiter) haken(x, y, h); },
    [
      ...(p.vegetarisch ? [{ text: "Vegetarisch", fett: true }] : []),
      ...(p.allergien ? [{ text: kurz(p.allergien) ? p.allergien : "Allergie, siehe unten", fett: !p.vegetarisch, farbe: FARBE.signal }] : []),
      ...(p.vegetarisch || p.allergien ? [] : ["–"]),
    ],
  ]), { hoehe: 31 });

  pdf.abstand(12);
  const legende = [["Skipass", FARBE.blau], ["im Lager, ohne Skipass", "#cfe0f6"]] as const;
  let x = pdf.RAND;
  for (const [text, farbe] of legende) {
    doc.roundedRect(x, pdf.y, 11, 11, 2.5).fill(farbe);
    zeile(text, x + 16, pdf.y, 160, { groesse: 9, farbe: FARBE.grau });
    x += 34 + doc.font("normal").fontSize(9).widthOfString(text);
  }
  pdf.abstand(26);
  for (const p of personen) if (p.allergien && !kurz(p.allergien)) pdf.stichwort(p.vorname, p.allergien);
  if (bemerkung) pdf.stichwort("Bemerkung", bemerkung);
  return pdf.fertig();
}
