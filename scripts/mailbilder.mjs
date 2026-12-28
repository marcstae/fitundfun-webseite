// Erzeugt die Bilder der Mails in public/mail, Brigels-Logo und Symbole aus lucide, dazu das Logo der PDFs.
// PNG, weil Outlook weder SVG noch WebP zeigt. Aufruf: node scripts/mailbilder.mjs (sharp kommt mit Next.js mit).
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CalendarDays, CircleCheck, FileText, Inbox, Mail, MapPin, MountainSnow, Phone, Ticket, TriangleAlert } from "lucide-react";
import sharp from "sharp";

const pfad = (p) => fileURLToPath(new URL("../public/" + p, import.meta.url));
mkdirSync(pfad("mail"), { recursive: true });

// Doppelte Auflösung für scharfe Handybildschirme. Mittlere Farbtöne: auf hellem und dunklem Grund sichtbar.
const BLAU = "#3b82f6";
const SYMBOLE = {
  kalender: [CalendarDays, BLAU, 20], piste: [MountainSnow, BLAU, 20], skipass: [Ticket, BLAU, 20], telefon: [Phone, BLAU, 20], mail: [Mail, BLAU, 20],
  ort: [MapPin, BLAU, 20], dokument: [FileText, BLAU, 20], achtung: [TriangleAlert, "#ea580c", 20], eingang: [Inbox, BLAU, 32], fertig: [CircleCheck, "#16a34a", 32],
};
for (const [name, [Symbol, farbe, groesse]] of Object.entries(SYMBOLE)) {
  const svg = renderToStaticMarkup(createElement(Symbol, { color: farbe, size: groesse * 2, strokeWidth: 2.2 }));
  await sharp(Buffer.from(svg)).png({ palette: true }).toFile(pfad(`mail/${name}.png`));
}

// Das schwarze Logo auf weissem Schild: hell unsichtbar, dunkel wie ein Aufkleber. Mailprogramme färben Bilder nicht um.
const breite = 290, hoehe = 128;
const logo = await sharp(await sharp(pfad("brigels-logo.png")).trim().toBuffer()).resize({ width: breite - 24, height: hoehe - 20, fit: "inside" }).toBuffer();
const schild = Buffer.from(`<svg width="${breite}" height="${hoehe}"><rect width="${breite}" height="${hoehe}" rx="18" fill="#fff"/></svg>`);
await sharp(schild).composite([{ input: logo, gravity: "centre" }]).png({ palette: true, colours: 32 }).toFile(pfad("mail/brigels.png"));

// Kleinere Fassung für die PDFs: scharf im Druck, aber ein Bruchteil der Grösse im Anhang.
await sharp(pfad("brigels-logo.png")).flatten({ background: "#fff" }).resize({ width: 800 }).greyscale().png({ palette: true, colours: 16 }).toFile(pfad("brigels-druck.png"));
