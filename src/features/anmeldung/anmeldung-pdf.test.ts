import { mock, test } from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { anmeldungPdf } from "./anmeldung-pdf.ts";
import type { Person } from "./personen.ts";

const lager = { titel: "fit&fun Familienlager", zeitraum: "5. – 12. Februar 2028", von: "2028-02-05", bis: "2028-02-12" };
const person: Person = { vorname: "Lina", nachname: "Muster", geburtsdatum: "2009-02-07", anreise: lager.von, abreise: lager.bis, sport: "ski", niveau: "mittel", skipass_von: "2028-02-06", skipass_bis: "2028-02-11", ausweis: false, vegetarisch: false, allergien: "", leiter: false };
const kontakt = { vorname: "Petra", nachname: "Muster", strasse: "Musterweg 12", plz: "5000", ort: "Aarau", email: "petra@example.ch", telefon: "079 000 00 00" };

/** Alle Texte des PDFs. Einzeilige (`lineBreak: false`) verschlucken einen Zeilenumbruch, darum darf dort keiner stehen. */
async function texte(allergien: string) {
  const text = mock.method(PDFDocument.prototype as { text: (...angaben: unknown[]) => unknown }, "text");
  try {
    await anmeldungPdf({ lager, kontakt, personen: [{ ...person, allergien }], bemerkung: "", eingang: new Date("2027-11-03T10:00:00Z") });
    const alle = text.mock.calls.map(({ arguments: [t, , , o] }) => ({ text: String(t), einzeilig: (o as { lineBreak?: boolean } | undefined)?.lineBreak === false }));
    assert.deepEqual(alle.filter((t) => t.einzeilig && t.text.includes("\n")), []);
    return alle.map((t) => t.text);
  } finally {
    text.mock.restore();
  }
}

test("Allergien stehen vollständig und lesbar im PDF, auch auf mehreren Zeilen", async () => {
  assert.ok((await texte("Nüsse")).includes("Nüsse"), "kurz: in der Tabelle");
  for (const lang of ["Nüsse\nMilch\nEi", "Haselnüsse, Erdnüsse und Sellerie", "MEERESFRÜCHTE/MOHN", "KOKOSNUSS/HÜHNEREI"]) {
    const alle = await texte(lang);
    assert.ok(alle.includes(`Lina Muster – ${lang}`) && alle.includes("Allergie, siehe unten"), lang);
  }
});
