// Erzeugt die Bilder der Mails in public/mail: Kopfbild aus dem Lagerpass und Symbole aus lucide.
// PNG und JPEG, weil Outlook weder SVG noch WebP zeigt. Aufruf: node scripts/mailbilder.mjs (sharp kommt mit Next.js mit).
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CalendarDays, CircleCheck, FileText, Inbox, Mail, MapPin, MountainSnow, Phone, Ticket, TriangleAlert } from "lucide-react";
import sharp from "sharp";

const pfad = (p) => fileURLToPath(new URL("../public/" + p, import.meta.url));
mkdirSync(pfad("mail"), { recursive: true });

// Doppelte Auflösung für scharfe Handybildschirme. Mittlere Farbtöne: auf hellem und dunklem Grund sichtbar.
const BLAU = "#2563eb";
const SYMBOLE = {
  kalender: [CalendarDays, BLAU, 20], piste: [MountainSnow, BLAU, 20], skipass: [Ticket, BLAU, 20], telefon: [Phone, BLAU, 20], mail: [Mail, BLAU, 20],
  ort: [MapPin, BLAU, 20], dokument: [FileText, BLAU, 20], achtung: [TriangleAlert, "#c2410c", 20], eingang: [Inbox, BLAU, 40], fertig: [CircleCheck, "#15803d", 40],
};
for (const [name, [Symbol, farbe, groesse]] of Object.entries(SYMBOLE)) {
  const svg = renderToStaticMarkup(createElement(Symbol, { color: farbe, size: groesse * 2, strokeWidth: 2.2 }));
  await sharp(Buffer.from(svg)).png({ palette: true }).toFile(pfad(`mail/${name}.png`));
}

// Das Logo steht im Himmel des Lagerpasses. So bleibt es auch im Dunkelmodus auf hellem Grund.
const breite = 1200, hoehe = 300;
const logo = await sharp(pfad("brigels-logo.png")).resize({ width: 330 }).toBuffer();
await sharp(await sharp(pfad("lagerpass.webp")).resize({ width: breite }).extract({ left: 0, top: 11, width: breite, height: hoehe }).toBuffer())
  .composite([{ input: logo, left: 52, top: 44 }]).jpeg({ quality: 82, mozjpeg: true }).toFile(pfad("mail/kopf.jpg"));
