import { SwissQRBill } from "swissqrbill/pdf";
import { formatTag } from "../../lib/datum.ts";
import { pdfDokument } from "../../lib/pdf/dokument.ts";
import { KONTAKT_MAIL } from "../post/mail.ts";
import { franken } from "../planung/tarife.ts";
import { summe, type Adresse, type Betrag, type Zeile, type Zusatz } from "./rechnen.ts";

/** Buchstaben, die sich nicht in Grundbuchstabe und Zeichen zerlegen lassen. */
const ERSATZ: Record<string, string> = { đ: "d", Đ: "D", ł: "l", Ł: "L", ı: "i", œ: "oe", Œ: "OE", "’": "'", "‘": "'", "–": "-", "—": "-" };
/** Die Schrift im Zahlteil kennt nur westeuropäische Zeichen: Petrović wird dort zu Petrovic. */
export const latein = (s: string) => [...s].map((z) => ERSATZ[z] ?? (z.charCodeAt(0) < 256 ? z : z.normalize("NFD").replace(/[^\x20-\xff]/g, ""))).join("");

export function rechnungPdf({ lager, nummer, datum, frist, an, zeilen, zusatz, total, konto, grundlage, ausland = false }: {
  lager: { titel: string; zeitraum: string };
  nummer: string;
  datum: string;
  frist: string;
  an: Adresse;
  zeilen: Zeile[];
  /** Kartendepot, Anzahlung, Rabatte. */
  zusatz: Zusatz[];
  total: number;
  /** Worauf die Forderung beruht: Verbindlich macht sie die Anmeldung zu bekannten Preisen, nicht die Rechnung. */
  grundlage: string;
  /** Rechnungssteller und Konto. Nur nötig, wenn etwas zu bezahlen ist. */
  konto: (Adresse & { iban: string }) | null;
  /** Die Adresse ist wohl nicht in der Schweiz. */
  ausland?: boolean;
}) {
  const pdf = pdfDokument({ titel: "Rechnung", lager: lager.titel, zeitraum: lager.zeitraum });
  pdf.titelzeile(`Nr. ${nummer} vom ${formatTag(datum).replace(/^\S+ /, "")} ${datum.slice(0, 4)}`, [an.name, an.strasse, `${an.plz} ${an.ort}`]);
  pdf.band([
    { titel: total < 0 ? "Guthaben" : "Zu bezahlen", wert: `CHF ${franken(Math.abs(total))}`, anteil: 39, gross: true },
    ...(total > 0 ? [{ titel: "Zahlbar bis", wert: `${formatTag(frist)} ${frist.slice(0, 4)}`, anteil: 61 }] : []),
  ]);

  const betrag = (b: Betrag) => (b.rappen || b.text ? [franken(b.rappen ?? 0), b.rappen === 0 ? "gratis" : b.text] : "–");
  pdf.tabelle([
    { titel: "Person", breite: 170 },
    { titel: "Lager", breite: 80, rechts: true },
    { titel: "Skipass", breite: 80, rechts: true },
    { titel: "Kurtaxe", breite: 80, rechts: true },
    { titel: "Betrag", breite: 90, rechts: true },
  ], zeilen.map((z) => [
    [{ text: z.name, fett: true }, z.gratis || z.kategorie],
    betrag(z.lager), betrag(z.skipass), betrag(z.kurtaxe),
    [{ text: franken(summe([z], [])), fett: true }],
  ]), { hoehe: 30 }); // damit eine Familie mit fünf Personen auf eine Seite passt
  pdf.summen(zusatz.map((z) => [z.text, franken(z.rappen)]), ["Total", `CHF ${franken(total)}`]);
  pdf.abstand(8);
  if (konto && total > 0) pdf.stichwort("Rechnung von", [konto.name, konto.strasse, `${konto.plz} ${konto.ort}`, KONTAKT_MAIL].filter((t) => t.trim()).join(", "));
  pdf.stichwort("Grundlage", grundlage);

  // Bei Total 0 oder Guthaben gibt es nichts einzuzahlen.
  if (total > 0) {
    if (!konto) throw new Error("Konto fehlt");
    const teil = (a: Adresse) => {
      // Die QR-Rechnung verlangt Strasse und Nummer getrennt.
      const [, strasse, nr] = a.strasse.match(/^(.*?)\s+(\d+\s?[a-zA-Z]?(?:[/-]\d+)?)$/) ?? [null, a.strasse, undefined];
      return { name: latein(a.name).slice(0, 70), address: latein(strasse!).slice(0, 70), buildingNumber: nr, zip: a.plz, city: latein(a.ort).slice(0, 35), country: "CH" };
    };
    const qr = new SwissQRBill({
      amount: total / 100, currency: "CHF", creditor: { ...teil(konto), account: konto.iban },
      // Nach dem Land fragt niemand. Ohne vierstellige PLZ und mit einer aus Liechtenstein (9485 bis 9498) ist es nicht die Schweiz, dann
      // bleibt das Feld zum Ausfüllen leer.
      debtor: !ausland && an.name && an.strasse && /^(?!94(8[5-9]|9[0-8]))\d{4}$/.test(an.plz) && an.ort ? teil(an) : undefined,
      message: latein(`Rechnung ${nummer}, ${lager.titel}`).slice(0, 140),
    }, { separate: true });
    if (pdf.y > pdf.doc.page.height - 298 - 12) pdf.seite();
    pdf.doc.fillColor("black");
    pdf.doc.y = 0; // sonst rechnet das Paket ab der letzten Textzeile und legt eine neue Seite an
    qr.attachTo(pdf.doc, 0, pdf.doc.page.height - 297.64);
  }
  return pdf.fertig();
}
