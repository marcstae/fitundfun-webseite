import { join } from "node:path";
import PDFDocument from "pdfkit";

/**
 * Gemeinsames Gerüst aller PDFs, angelehnt an die Dokumente der Lagerleitung: Logo links, Lager und Datum rechts.
 * Der Aufbau ist immer gleich, damit man ihn wiedererkennt: Kopf (was ist das?), Band (das Wichtigste auf einen
 * Blick), Tabelle (die Einzelheiten), Fuss (was tun?). Neue Dokumente setzen nur diese Bausteine zusammen.
 */
export const FARBE = { tinte: "#0f1e33", grau: "#414d66", blau: "#13499a", flaeche: "#e9f1fb", linie: "#8d9bb0", signal: "#b3360d" };
const RAND = 48;
const datei = (pfad: string) => join(process.cwd(), "public", pfad);

type Text = { text: string; fett?: boolean; farbe?: string };
/** Zelle: eine Zeile, mehrere Zeilen (ab der zweiten klein und grau) oder selbst gezeichnet. */
export type Zelle = string | (string | Text)[] | ((x: number, y: number, breite: number, hoehe: number) => void);
export type Spalte = { titel: string | ((x: number, y: number, breite: number) => void); breite: number; rechts?: boolean };

export function pdfDokument({ quer = false, titel, lager, zeitraum }: { quer?: boolean; titel: string; lager: string; zeitraum: string }) {
  const doc = new PDFDocument({
    size: "A4", layout: quer ? "landscape" : "portrait", margin: 0, autoFirstPage: false, bufferPages: true,
    info: { Title: `${titel} ${lager}`, Author: "fit&fun Lager Brigels" }, lang: "de-CH",
  });
  doc.registerFont("normal", datei("schrift/Archivo-Regular.ttf"));
  doc.registerFont("halbfett", datei("schrift/Archivo-SemiBold.ttf"));
  doc.registerFont("fett", datei("schrift/Archivo-Bold.ttf"));
  const teile: Buffer[] = [];
  doc.on("data", (teil: Buffer) => teile.push(teil));
  const ende = new Promise<Buffer>((ok, fehler) => doc.on("end", () => ok(Buffer.concat(teile))).on("error", fehler));

  let y = 0;
  const breite = () => doc.page.width - 2 * RAND;

  /** Eine Zeile Text, die nie umbricht: Zu Langes wird schmaler gesetzt und zuletzt mit … gekürzt. */
  function zeile(text: string, x: number, oben: number, platz: number, { schrift = "normal", groesse = 10, farbe = FARBE.tinte, rechts = false } = {}) {
    let g = groesse;
    const weite = (s: string) => doc.font(schrift).fontSize(g).widthOfString(s, { features: ["tnum"] });
    while (g > groesse * 0.8 && weite(text) > platz) g -= 0.25;
    let s = text;
    while (s.length > 1 && weite(s) > platz) s = s.replace(/.…?$/u, "").trimEnd() + "…";
    doc.font(schrift).fontSize(g).fillColor(farbe)
      .text(s, rechts ? x + platz - weite(s) : x, oben + (groesse - g) * 0.8, { lineBreak: false, features: ["tnum"] });
  }

  function seite() {
    doc.addPage();
    doc.image(datei("brigels-druck.png"), RAND - 4, 34, { width: 142 });
    zeile(lager, RAND + 180, 42, breite() - 180, { schrift: "fett", groesse: 17, rechts: true });
    zeile(zeitraum, RAND + 180, 64, breite() - 180, { schrift: "fett", groesse: 17, rechts: true });
    y = 122;
  }

  /** Dokumenttitel links, Empfänger oder Angaben rechts. */
  function titelzeile(unter: string, rechts: string[] = []) {
    const halb = breite() / 2;
    zeile(titel, RAND, y, halb, { schrift: "fett", groesse: 25 });
    zeile(unter, RAND, y + 32, halb, { farbe: FARBE.grau });
    rechts.forEach((s, i) => zeile(s, RAND + breite() - 200, y + 5 + i * 14.5, 200, { schrift: i ? "normal" : "halbfett", groesse: 10.5 }));
    y += Math.max(58, 16 + rechts.length * 14.5);
  }

  /** Das Wichtigste auf einen Blick. `gross` hebt genau eine Angabe hervor. */
  function band(felder: { titel: string; wert: string; unter?: string[]; anteil: number; gross?: boolean; farbe?: string }[]) {
    const innen = 16, platz = breite() - 2 * innen, summe = felder.reduce((s, f) => s + f.anteil, 0);
    const hoehe = 58 + Math.max(0, ...felder.map((f) => (f.unter?.length ?? 0))) * 12.5;
    doc.roundedRect(RAND, y, breite(), hoehe, 7).fill(FARBE.flaeche);
    let x = RAND + innen;
    for (const f of felder) {
      const b = (platz * f.anteil) / summe;
      zeile(f.titel, x, y + 12, b - 12, { groesse: 9.5, farbe: FARBE.grau });
      zeile(f.wert, x, y + (f.gross ? 24 : 28), b - 12, { schrift: "fett", groesse: f.gross ? 21 : 13, farbe: f.farbe });
      f.unter?.forEach((s, i) => zeile(s, x, y + 47 + i * 12.5, b - 12, { groesse: 10 }));
      x += b;
    }
    y += hoehe + 22;
  }

  function tabelle(spalten: Spalte[], zeilen: Zelle[][], { hoehe = 34, unten = 40 } = {}) {
    const summe = spalten.reduce((s, c) => s + c.breite, 0), luft = 12;
    const lage = spalten.map((c, i) => ({
      ...c,
      x: RAND + (spalten.slice(0, i).reduce((s, v) => s + v.breite, 0) / summe) * breite(),
      b: (c.breite / summe) * breite() - (i === spalten.length - 1 ? 0 : luft),
    }));
    const kopf = () => {
      for (const c of lage) {
        if (typeof c.titel === "function") c.titel(c.x, y, c.b);
        else zeile(c.titel, c.x, y - 1, c.b, { schrift: "halbfett", groesse: 9.5, farbe: FARBE.grau, rechts: c.rechts });
      }
      y += 15;
      doc.moveTo(RAND, y).lineTo(RAND + breite(), y).lineWidth(1.2).strokeColor(FARBE.tinte).stroke();
    };
    kopf();
    for (const z of zeilen) {
      if (y + hoehe > doc.page.height - unten) {
        seite();
        kopf();
      }
      z.forEach((zelle, i) => {
        const c = lage[i];
        if (typeof zelle === "function") return zelle(c.x, y, c.b, hoehe);
        const texte = (Array.isArray(zelle) ? zelle : [zelle]).filter(Boolean).map((t) => (typeof t === "string" ? { text: t } : t) as Text);
        const oben = y + (hoehe - (texte.length > 1 ? 24.5 : 11.5)) / 2;
        texte.forEach((t, n) => zeile(t.text, c.x, oben + n * 13.2, c.b, {
          schrift: t.fett ? "halbfett" : "normal", groesse: n ? 9.5 : 11, farbe: t.farbe ?? (n ? FARBE.grau : FARBE.tinte), rechts: c.rechts,
        }));
      });
      y += hoehe;
      doc.moveTo(RAND, y).lineTo(RAND + breite(), y).lineWidth(0.5).strokeColor(FARBE.linie).stroke();
    }
  }

  /** Zeilen unter der Tabelle, rechtsbündig unter der letzten Spalte: Zuschläge, Abzüge und das Total. */
  function summen(zeilen: [text: string, betrag: string][], total: [text: string, betrag: string]) {
    if (y + zeilen.length * 16 + 43 > doc.page.height - 40) seite();
    y += 9;
    const x = RAND + breite() - 230;
    // Lange Beschreibungen brauchen links mehr Platz. Alle beginnen am selben Ort.
    const platz = Math.min(breite() - 90, Math.max(140, ...zeilen.map(([text]) => doc.font("normal").fontSize(10).widthOfString(text) + 8)));
    for (const [text, betrag] of zeilen) {
      zeile(text, x + 140 - platz, y, platz, { farbe: FARBE.grau });
      zeile(betrag, x + 140, y, 90, { groesse: 10.5, rechts: true });
      y += 16;
    }
    doc.moveTo(x, y + 3).lineTo(x + 230, y + 3).lineWidth(1.2).strokeColor(FARBE.tinte).stroke();
    zeile(total[0], x, y + 11, 90, { schrift: "fett", groesse: 13 });
    zeile(total[1], x + 90, y + 11, 140, { schrift: "fett", groesse: 13, rechts: true });
    y += 34;
  }

  /** Fettes Stichwort links, Text rechts daneben, wie in den Lagerinfos. Lange Texte brechen um. */
  function stichwort(name: string, text: string, spalte = 92) {
    const h = doc.font("normal").fontSize(10).heightOfString(text, { width: breite() - spalte });
    if (y + h > doc.page.height - 40) seite();
    zeile(name, RAND, y, spalte - 8, { schrift: "halbfett" });
    doc.font("normal").fontSize(10).fillColor(FARBE.tinte).text(text, RAND + spalte, y, { width: breite() - spalte });
    y += h + 7;
  }

  seite();
  return {
    doc, RAND, zeile, titelzeile, band, tabelle, summen, stichwort, seite,
    get y() { return y; },
    abstand(n: number) { y += n; },
    fertig() { doc.end(); return ende; },
  };
}
