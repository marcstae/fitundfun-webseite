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

/** Absender aller Mails. Antworten leitet Cloudflare weiter, darum steht nirgends eine private Adresse. */
export const KONTAKT_MAIL = "anmeldung@fitund.fun";
/** Andreas plant das Lager und unterschreibt alle Mails an die Familien. */
export const GRUSS = "<p>Liebe Grüsse<br>Andreas Locher</p>";
const SCHRIFT = "font-family:Archivo,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const TINTE = "#0f1e33", GRAU = "#414d66", FELD = "#f3f5f8", LINIE = "#d5dbe5", LINK = "#1d4fc4", WARNUNG = "#b3360d";
/**
 * Farben für Mailprogramme mit eigenem Dunkelmodus. Andere (Proton, Gmail) rechnen die hellen Farben selbst um: Weiss
 * wird zum Hintergrund der App, Fast-Weiss zu einem ruhigen Feld, jede kräftigere Fläche dagegen grell. Darum gibt es
 * keinen farbigen Rahmen und keine getönten Flächen.
 */
const DUNKEL = `:root{color-scheme:light dark}@media (prefers-color-scheme:dark){.b{background:#17181c!important}.f{background:#24262c!important}.t{color:#f1f4f9!important}.g{color:#b4bdcc!important}.l{border-color:#3b404b!important}.a{color:#8ab8ff!important}.w{color:#ffb38f!important}.m{background:transparent!important;border-color:#59606e!important;color:#f1f4f9!important}}`;
const TABELLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

/** Baustein einer Mail: gestaltet und als reiner Text. */
export interface Teil { html: string; text: string }
type Symbol = "kalender" | "piste" | "skipass" | "telefon" | "mail" | "ort" | "dokument" | "achtung" | "eingang" | "fertig";

/** Bilder reisen in der Mail mit (public/mail, versand.ts). Sie stehen immer neben Text und bleiben für Vorlesehilfen stumm. */
const bild = (name: Symbol, groesse = 20, stil = "vertical-align:middle") => `<img src="cid:${name}.png" width="${groesse}" height="${groesse}" alt="" style="border:0;${stil}">`;
/** Was zusammengehört, steht in einem eigenen Feld. */
const feld = (inhalt: string) =>
  `<table ${TABELLE} class="f" style="background:${FELD};border-radius:14px"><tr><td style="padding:15px 16px">${inhalt}</td></tr></table><div style="height:10px;line-height:10px;font-size:1px">&nbsp;</div>`;
const titelZeile = (text: string) => `<h2 class="t" style="margin:20px 0 10px;font-size:18px;line-height:1.3;color:${TINTE}">${sicher(text)}</h2>`;
const mitUmbruch = (text: string) => sicher(text).replace(/\n/g, "<br>");

export interface PersonKarte { name: string; neben: string; spalten: [symbol: Symbol, was: string, wert: string][]; achtung?: string; marken: string[] }

const marke = (text: string, warnen = false) =>
  `<span class="${warnen ? "w" : "m"}" style="display:inline-block;margin:0 5px 5px 0;padding:3px 9px;border-radius:99px;font-size:13px;line-height:1.4;font-weight:bold;white-space:nowrap;${warnen ? `padding:2px 8px;border:2px solid #ea580c;color:${WARNUNG}` : `background:#ffffff;border:1px solid #aab4c4;color:${TINTE}`}">${sicher(text)}</span>`;

/** Kurze Hinweise als Marken. Was gefährlich werden kann, steht zuerst und farbig. */
export const marken = (liste: { text: string; warnen?: boolean }[]): Teil => ({
  html: `<div style="margin:0 0 9px">${liste.map((m) => marke(m.text, m.warnen)).join("")}</div>`, text: liste.map((m) => m.text).join(", "),
});

/** Je Person ein Feld, die Angaben immer am gleichen Platz: So vergleicht man, ohne zu lesen. */
export const personenKarten = (titel: string, personen: PersonKarte[]): Teil => ({
  html: titelZeile(titel) + personen.map((p) => feld(
    `<table ${TABELLE}><tr><td class="t" style="font-size:17px;line-height:1.3;font-weight:bold;color:${TINTE}">${sicher(p.name)}</td><td class="g" align="right" valign="top" style="padding-left:10px;font-size:15px;line-height:1.5;white-space:nowrap;color:${GRAU}">${sicher(p.neben)}</td></tr></table>` +
    `<table ${TABELLE} style="margin-top:9px;table-layout:fixed"><tr>${p.spalten.map(([symbol, was, wert], i) =>
      `<td width="${[39, 37, 24][i]}%" valign="top" style="padding-right:6px"><div class="g" style="font-size:13px;line-height:18px;white-space:nowrap;color:${GRAU}">${bild(symbol, 16, "vertical-align:-3px;margin-right:4px")}${sicher(was)}</div><div class="t" style="margin-top:2px;font-size:15px;line-height:1.35;font-weight:bold;color:${TINTE}">${sicher(wert)}</div></td>`).join("")}</tr></table>` +
    (p.marken.length ? `<div style="margin:10px 0 -5px">${p.marken.map((m) => marke(m)).join("")}</div>` : "") +
    // Rand statt Fläche: Eine getönte Fläche wird im Dunkelmodus so kräftig, dass das Zeichen darin verschwindet.
    (p.achtung ? `<table ${TABELLE} style="margin-top:11px;border:2px solid #ea580c;border-radius:10px"><tr><td width="20" valign="top" style="padding:8px 0 8px 10px">${bild("achtung")}</td><td class="w" style="padding:8px 10px;font-size:15px;line-height:1.4;font-weight:bold;color:${WARNUNG}">${sicher(p.achtung)}</td></tr></table>` : ""),
  )).join(""),
  text: `${titel}\n${personen.map((p) => `- ${[`${p.name}, ${p.neben}`, ...p.spalten.map(([, was, wert]) => `${was}: ${wert}`), ...p.marken, p.achtung].filter(Boolean).join(", ")}`).join("\n")}`,
});

/** Zeilen mit Symbol, etwa Kontakt oder Dokumente. Mit `url` ist die ganze Zeile zum Antippen. */
export const zeilen = (titel: string, liste: { symbol: Symbol; text: string; url?: string }[]): Teil => ({
  html: titelZeile(titel) + feld(`<table ${TABELLE}>${liste.map((z) =>
    `<tr><td width="20" valign="top" style="padding:7px 11px 7px 0">${bild(z.symbol)}</td><td class="t" style="padding:7px 0;font-size:16px;line-height:1.4;color:${TINTE}">${z.url ? `<a class="a" href="${sicher(z.url)}" style="display:block;font-weight:bold;color:${LINK};text-decoration:none">${mitUmbruch(z.text)}</a>` : mitUmbruch(z.text)}</td></tr>`).join("")}</table>`),
  text: [titel, ...liste.map((z) => (z.url?.startsWith("http") ? `${z.text}: ${z.url}` : z.text))].join("\n"),
});

/** Freier Text der Familie, als solcher erkennbar. */
export const notiz = (titel: string, text: string): Teil => ({ html: titelZeile(titel) + feld(`<div class="t" style="font-size:16px;line-height:1.5;color:${TINTE}">${mitUmbruch(text)}</div>`), text: `${titel}: ${text}` });

/** Eine Zahl, auf die es ankommt, gross. Alles Weitere klein darunter. */
export const betragFeld = (titel: string, wert: string, daneben: [string, string][]): Teil => ({
  html: feld(`<div class="g" style="font-size:14px;color:${GRAU}">${sicher(titel)}</div><div class="t" style="margin:2px 0 14px;font-size:32px;line-height:1.2;font-weight:bold;color:${TINTE}">${sicher(wert)}</div>` +
    `<table ${TABELLE} class="l" style="border-top:1px solid ${LINIE}"><tr>${daneben.map(([was, w]) => `<td valign="top" style="padding:12px 10px 0 0"><div class="g" style="font-size:14px;color:${GRAU}">${sicher(was)}</div><div class="t" style="font-size:16px;line-height:1.35;font-weight:bold;color:${TINTE}">${sicher(w)}</div></td>`).join("")}</tr></table>`),
  text: [[titel, wert], ...daneben].map(([was, w]) => `${was}: ${w}`).join("\n"),
});

/** Knopf für das eine, was zu tun ist. */
export const knopfTeil = (text: string, url: string): Teil => ({
  html: `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 14px"><tr><td bgcolor="#2563eb" style="border-radius:12px"><a href="${sicher(url)}" style="display:inline-block;padding:14px 24px;font-size:17px;line-height:1.3;font-weight:bold;color:#ffffff;text-decoration:none">${sicher(text)}</a></td></tr></table>`,
  text: `${text}: ${url}`,
});

/**
 * Rahmen aller Mails. Kopf wie auf den PDFs: Logo links, Lager und Datum rechts. Dann das Wichtigste, dann Bausteine
 * mit Abstand (E-45). Randlos auf Weiss. Tabellen und Inline-Stile, weil Outlook nichts anderes kann.
 */
export function mailInhalt({ zeitraum, titel, inhalt, vorschau = "", symbol, teile = [], gruss = "" }: {
  zeitraum: string;
  titel: string;
  /** Formatierter Text aus dem Editor oder einfache Absätze. */
  inhalt: string;
  /** Steht im Posteingang neben dem Betreff. */
  vorschau?: string;
  /** Zeichen vor dem Titel: eingegangen (blau) oder bestätigt (grün). Verwechseln wäre schlimm. */
  symbol?: "eingang" | "fertig";
  teile?: Teil[];
  /** Schluss nach den Angaben, für automatische Mails. Bei Rundmails steht er im Text und bleibt änderbar. */
  gruss?: string;
}): { html: string; text: string } {
  const absatz = `margin:0 0 13px;font-size:16px;line-height:1.5;color:${TINTE}`;
  const gestalten = (text: string) => sanitizeRichText(text)
    .replace(/<p>/g, `<p class="t" style="${absatz}">`)
    .replace(/<(ul|ol)>/g, `<$1 class="t" style="${absatz};padding-left:22px">`)
    .replace(/<h([23])>/g, `<h$1 class="t" style="margin:22px 0 8px;font-size:18px;line-height:1.3;color:${TINTE}">`)
    .replace(/<a /g, `<a class="a" style="color:${LINK}" `);
  const ueberschrift = `<h1 class="t" style="margin:0;font-size:24px;line-height:1.25;color:${TINTE}">${sicher(titel)}</h1>`;
  const html = `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${sicher(titel)}</title><style>${DUNKEL}</style></head>
<body class="b" style="margin:0;padding:0;background:#ffffff;${SCHRIFT}">
${vorschau ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${sicher(vorschau)}</div>` : ""}
<table ${TABELLE} class="b" style="background:#ffffff"><tr><td align="center" style="padding:14px 16px 24px">
<table ${TABELLE} style="max-width:600px;text-align:left;${SCHRIFT}">
<tr><td class="l" style="padding:0 0 12px;border-bottom:1px solid ${LINIE}"><table ${TABELLE}><tr>
<td width="118"><img src="cid:brigels.png" width="118" height="52" alt="Brigels" style="display:block;border:0"></td>
<td class="t" align="right" style="padding-left:12px;font-size:14px;line-height:1.45;font-weight:bold;color:${TINTE}">fit&amp;fun Familienlager<br>${sicher(zeitraum)}</td>
</tr></table></td></tr>
<tr><td style="padding:20px 0 0">
${symbol ? `<table ${TABELLE}><tr><td width="32" valign="top" style="padding:0 10px 0 0">${bild(symbol, 32, "display:block")}</td><td>${ueberschrift}</td></tr></table>` : ueberschrift}
<div style="height:12px;line-height:12px;font-size:1px">&nbsp;</div>
${gestalten(inhalt)}
${teile.map((t) => t.html).join("\n")}
${gruss ? `<div style="margin-top:16px">${gestalten(gruss)}</div>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  // Im reinen Text steht die Adresse eines Links dahinter.
  const absaetze = (text: string) => sanitizeRichText(text).replace(/<a href="([^"]*)"[^>]*>(.*?)<\/a>/g, (_, url: string, wort: string) => { const ziel = url.replace(/^mailto:/i, ""); return wort.includes(ziel) ? wort : `${wort} (${ziel})`; }).replace(/<li>/g, "<li>- ").split(/<\/(?:p|li|h2|h3)>/)
    .map((a) => a.split(/<br\s*\/?>/).map(richTextToPlainText).filter(Boolean).join("\n")).filter(Boolean);
  const text = [titel, ...absaetze(inhalt), ...teile.map((t) => t.text), ...absaetze(gruss)].filter(Boolean).join("\n\n");
  return { html, text };
}

/** Einfache Sätze als Absätze für `mailInhalt`. */
export const absaetze = (...saetze: string[]) => saetze.map((s) => `<p>${sicher(s)}</p>`).join("");

/**
 * An wen eine Mail wirklich geht. MAIL_NUR_AN ist «*» auf der echten Seite, auf der Testseite eine Liste
 * erlaubter Adressen. Fehlt der Wert, geht nichts hinaus: So verschickt keine Kopie je echte Mails.
 */
export function empfaenger(an: string, betreff: string, nurAn: string | undefined, testseite = false): { an: string; betreff: string } | null {
  // Auf der Testseite liegen echte Adressen: Dort gilt «*» nicht, auch wenn jemand die falsche .env kopiert.
  if (nurAn?.trim() === "*") return testseite ? null : { an, betreff };
  const erlaubt = (nurAn ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (!erlaubt.length) return null;
  return erlaubt.includes(an.toLowerCase())
    ? { an, betreff: `[Test] ${betreff}` }
    : { an: erlaubt[0], betreff: `[Test, eigentlich an ${an}] ${betreff}` };
}
