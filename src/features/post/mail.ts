import { richTextToPlainText, sanitizeRichText } from "../../lib/sanitize.ts";

/**
 * Fertige Mail für den Ausgangskorb. `pdf` ist der Name, unter dem das PDF des Eintrags angehängt wird.
 * Antworten der Familien gehen an den Absender auf fitund.fun, Cloudflare leitet sie weiter. `antwort_an`
 * braucht nur die Meldung an die Lagerleitung: Sie antwortet damit direkt der Familie.
 */
export interface Mail { an: string; antwort_an?: string; betreff: string; html: string; text: string; pdf?: string }

const sicher = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Im Betreff keine Zeilenumbrüche, sonst liessen sich weitere Kopfzeilen einschleusen. */
export const betreffZeile = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 200);

/** Andreas plant das Lager und unterschreibt alle Mails an die Familien. */
export const GRUSS = "<p>Liebe Grüsse<br>Andreas Locher</p>";
const SCHRIFT = "font-family:Archivo,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const TINTE = "#0f1e33", GRAU = "#414d66", FELD = "#eef4fc", LINIE = "#cdd9e8";
const TABELLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

/** Baustein einer Mail: gestaltet und als reiner Text. */
export interface Teil { html: string; text: string }
type Symbol = "kalender" | "piste" | "skipass" | "telefon" | "mail" | "ort" | "dokument" | "achtung" | "eingang" | "fertig";

/** Bilder reisen in der Mail mit (public/mail, versand.ts). Sie stehen immer neben Text und bleiben für Vorlesehilfen stumm. */
const bild = (name: Symbol, groesse = 20, stil = "vertical-align:middle") => `<img src="cid:${name}.png" width="${groesse}" height="${groesse}" alt="" style="border:0;${stil}">`;
/** Was zusammengehört, steht in einem eigenen Feld. */
const feld = (inhalt: string, farbe = FELD) =>
  `<table ${TABELLE} style="background:${farbe};border-radius:14px"><tr><td bgcolor="${farbe}" style="padding:16px 18px;border-radius:14px">${inhalt}</td></tr></table><div style="height:10px;line-height:10px;font-size:1px">&nbsp;</div>`;
const titelZeile = (text: string) => `<h2 style="margin:18px 0 10px;font-size:18px;line-height:1.3;color:${TINTE}">${sicher(text)}</h2>`;
const mitUmbruch = (text: string) => sicher(text).replace(/\n/g, "<br>");

export interface PersonKarte { name: string; neben: string; spalten: [symbol: Symbol, was: string, wert: string][]; achtung?: string; marken: string[] }

const marke = (text: string, warnen = false) =>
  `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border-radius:99px;font-size:14px;line-height:1.35;font-weight:bold;${warnen ? "background:#c2410c;color:#ffffff" : `background:#ffffff;color:${TINTE};border:1px solid ${LINIE}`}">${sicher(text)}</span>`;

/** Kurze Hinweise als Marken. Was gefährlich werden kann, steht zuerst und farbig. */
export const marken = (liste: { text: string; warnen?: boolean }[]): Teil => ({
  html: `<div style="margin:0 0 12px">${liste.map((m) => marke(m.text, m.warnen)).join("")}</div>`, text: liste.map((m) => m.text).join(", "),
});

/** Je Person ein Feld, die Angaben immer am gleichen Platz: So vergleicht man, ohne zu lesen. */
export const personenKarten = (titel: string, personen: PersonKarte[]): Teil => ({
  html: titelZeile(titel) + personen.map((p) => feld(
    `<table ${TABELLE}><tr><td style="font-size:18px;line-height:1.3;font-weight:bold;color:${TINTE}">${sicher(p.name)}</td><td align="right" valign="top" style="padding-left:10px;font-size:15px;line-height:1.55;white-space:nowrap;color:${GRAU}">${sicher(p.neben)}</td></tr></table>` +
    `<table ${TABELLE} style="margin-top:12px"><tr>${p.spalten.map(([symbol, was, wert], i) =>
      `<td width="${[39, 36, 25][i]}%" valign="top" style="padding-right:8px">${bild(symbol)}<div style="margin-top:5px;font-size:13px;line-height:1.3;color:${GRAU}">${sicher(was)}</div><div style="font-size:15px;line-height:1.35;font-weight:bold;color:${TINTE}">${sicher(wert)}</div></td>`).join("")}</tr></table>` +
    (p.marken.length ? `<div style="margin:12px 0 -6px">${p.marken.map((m) => marke(m)).join("")}</div>` : "") +
    (p.achtung ? `<table ${TABELLE} style="margin-top:12px;background:#fdeadf;border-radius:10px"><tr><td width="20" valign="top" style="padding:10px 0 10px 12px">${bild("achtung")}</td><td style="padding:10px 12px;font-size:15px;line-height:1.4;font-weight:bold;color:#8a2c08">${sicher(p.achtung)}</td></tr></table>` : ""),
  )).join(""),
  text: `${titel}\n${personen.map((p) => `- ${[`${p.name}, ${p.neben}`, ...p.spalten.map(([, was, wert]) => `${was}: ${wert}`), ...p.marken, p.achtung].filter(Boolean).join(", ")}`).join("\n")}`,
});

/** Zeilen mit Symbol, etwa Kontakt oder Dokumente. Mit `url` ist die ganze Zeile zum Antippen. */
export const zeilen = (titel: string, liste: { symbol: Symbol; text: string; url?: string }[]): Teil => ({
  html: (titel ? titelZeile(titel) : "") + feld(`<table ${TABELLE}>${liste.map((z, i) => {
    const rand = i ? `border-top:1px solid ${LINIE};` : "";
    return `<tr><td width="20" valign="top" style="${rand}padding:11px 12px 11px 0">${bild(z.symbol)}</td><td style="${rand}padding:11px 0;font-size:16px;line-height:1.4;color:${TINTE}">${z.url ? `<a href="${sicher(z.url)}" style="display:block;font-weight:bold;color:#1d4fc4;text-decoration:none">${mitUmbruch(z.text)}</a>` : mitUmbruch(z.text)}</td></tr>`;
  }).join("")}</table>`),
  text: [titel, ...liste.map((z) => (z.url?.startsWith("http") ? `${z.text}: ${z.url}` : z.text))].filter(Boolean).join("\n"),
});

/** Freier Text der Familie, als solcher erkennbar. */
export const notiz = (titel: string, text: string): Teil => ({ html: titelZeile(titel) + feld(`<div style="font-size:16px;line-height:1.5;color:${TINTE}">${mitUmbruch(text)}</div>`), text: `${titel}: ${text}` });

/** Eine Zahl, auf die es ankommt, gross. Alles Weitere klein darunter. */
export const betragFeld = (titel: string, wert: string, daneben: [string, string][]): Teil => ({
  html: feld(`<div style="font-size:14px;color:${GRAU}">${sicher(titel)}</div><div style="margin:2px 0 14px;font-size:32px;line-height:1.2;font-weight:bold;color:${TINTE}">${sicher(wert)}</div>` +
    `<table ${TABELLE} style="border-top:1px solid ${LINIE}"><tr>${daneben.map(([was, w]) => `<td valign="top" style="padding:12px 10px 0 0"><div style="font-size:14px;color:${GRAU}">${sicher(was)}</div><div style="font-size:16px;line-height:1.35;font-weight:bold;color:${TINTE}">${sicher(w)}</div></td>`).join("")}</tr></table>`),
  text: [[titel, wert], ...daneben].map(([was, w]) => `${was}: ${w}`).join("\n"),
});

/**
 * Rahmen aller Mails. Oben das Bild des Lagerpasses, damit man den Absender erkennt, dann das Wichtigste, dann
 * Bausteine mit Abstand (E-45). Tabellen und Inline-Stile, weil Outlook nichts anderes kann.
 */
export function mailInhalt({ zeitraum, titel, inhalt, vorschau = "", symbol, teile = [], knopf, gruss = "" }: {
  zeitraum: string;
  titel: string;
  /** Formatierter Text aus dem Editor oder einfache Absätze. */
  inhalt: string;
  /** Steht im Posteingang neben dem Betreff. */
  vorschau?: string;
  /** Grosses Zeichen über dem Titel: eingegangen (blau) oder bestätigt (grün). Verwechseln wäre schlimm. */
  symbol?: "eingang" | "fertig";
  teile?: Teil[];
  knopf?: { text: string; url: string };
  /** Schluss nach den Angaben, für automatische Mails. Bei Rundmails steht er im Text und bleibt änderbar. */
  gruss?: string;
}): { html: string; text: string } {
  const absatz = `margin:0 0 14px;font-size:16px;line-height:1.55;color:${TINTE}`;
  const gestalten = (text: string) => sanitizeRichText(text)
    .replace(/<p>/g, `<p style="${absatz}">`)
    .replace(/<(ul|ol)>/g, `<$1 style="${absatz};padding-left:22px">`)
    .replace(/<h([23])>/g, `<h$1 style="margin:22px 0 8px;font-size:18px;line-height:1.3;color:${TINTE}">`)
    .replace(/<a /g, '<a style="color:#1d4fc4" ');
  const html = `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${sicher(titel)}</title></head>
<body style="margin:0;padding:0;background:#dfeaf6;${SCHRIFT}">
${vorschau ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${sicher(vorschau)}</div>` : ""}
<table ${TABELLE} style="background:#dfeaf6"><tr><td align="center" style="padding:16px 10px 28px">
<table ${TABELLE} style="max-width:600px;background:#ffffff;border-radius:18px;${SCHRIFT}">
<tr><td bgcolor="#a6e1ff" style="border-radius:18px 18px 0 0"><img src="cid:kopf.jpg" width="600" alt="Brigels" style="display:block;width:100%;height:auto;border:0;border-radius:18px 18px 0 0"></td></tr>
<tr><td style="padding:14px 22px;border-bottom:1px solid ${LINIE}"><table ${TABELLE}><tr>
<td style="font-size:14px;line-height:1.4;font-weight:bold;color:${TINTE}">fit&amp;fun Familienlager</td>
<td align="right" style="font-size:14px;line-height:1.4;color:${GRAU}">${sicher(zeitraum)}</td>
</tr></table></td></tr>
<tr><td style="padding:24px 22px 14px">
${symbol ? bild(symbol, 40, "display:block;margin:0 0 10px") : ""}<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;color:${TINTE}">${sicher(titel)}</h1>
${gestalten(inhalt)}
${teile.map((t) => t.html).join("\n")}
${knopf ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 20px"><tr><td bgcolor="#2563eb" style="border-radius:12px"><a href="${sicher(knopf.url)}" style="display:inline-block;padding:15px 26px;font-size:17px;font-weight:bold;color:#ffffff;text-decoration:none">${sicher(knopf.text)}</a></td></tr></table>` : ""}
${gruss ? `<div style="margin-top:14px">${gestalten(gruss)}</div>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  const absaetze = (text: string) => sanitizeRichText(text).replace(/<li>/g, "<li>- ").split(/<\/(?:p|li|h2|h3)>/)
    .map((a) => a.split(/<br\s*\/?>/).map(richTextToPlainText).filter(Boolean).join("\n")).filter(Boolean);
  const text = [titel, ...absaetze(inhalt), ...teile.map((t) => t.text), knopf ? `${knopf.text}: ${knopf.url}` : "", ...absaetze(gruss)]
    .filter(Boolean).join("\n\n");
  return { html, text };
}

/** Einfache Sätze als Absätze für `mailInhalt`. */
export const absaetze = (...saetze: string[]) => saetze.map((s) => `<p>${sicher(s)}</p>`).join("");

/**
 * An wen eine Mail wirklich geht. MAIL_NUR_AN ist «*» auf der echten Seite, auf der Testseite eine Liste
 * erlaubter Adressen. Fehlt der Wert, geht nichts hinaus: So verschickt keine Kopie je echte Mails.
 */
export function empfaenger(an: string, betreff: string, nurAn: string | undefined): { an: string; betreff: string } | null {
  if (nurAn?.trim() === "*") return { an, betreff };
  const erlaubt = (nurAn ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (!erlaubt.length) return null;
  return erlaubt.includes(an.toLowerCase())
    ? { an, betreff: `[Test] ${betreff}` }
    : { an: erlaubt[0], betreff: `[Test, eigentlich an ${an}] ${betreff}` };
}
