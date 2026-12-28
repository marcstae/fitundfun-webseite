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

export const MAIL_LOGO = "brigels.png";
/** Andreas plant das Lager und unterschreibt alle Mails an die Familien. */
export const GRUSS = "<p>Liebe Grüsse<br>Andreas Locher</p>";
const SCHRIFT = "font-family:Archivo,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const TINTE = "#0f1e33", GRAU = "#55617a";

/** Gestaltung aller Mails: Logo und Datum wie auf den PDFs. Tabellen und Inline-Stile, weil Outlook nichts anderes kann. */
export function mailInhalt({ zeitraum, titel, inhalt, fakten = [], links = [], knopf, gruss = "" }: {
  zeitraum: string;
  titel: string;
  /** Formatierter Text aus dem Editor oder einfache Absätze. */
  inhalt: string;
  fakten?: [stichwort: string, wert: string][];
  /** Dokumente, je eine Zeile zum Antippen. */
  links?: { text: string; url: string }[];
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
  const zeilen = fakten.map(([s, w]) =>
    `<tr><td style="padding:9px 14px 9px 0;border-top:1px solid #dbe3ec;font-size:14px;line-height:1.55;color:${GRAU};vertical-align:top;width:30%">${sicher(s)}</td>` +
    `<td style="padding:9px 0;border-top:1px solid #dbe3ec;font-size:15px;line-height:1.45;color:${TINTE}">${sicher(w).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const dokumente = links.map((l) =>
    `<tr><td style="border-top:1px solid #dbe3ec"><a href="${sicher(l.url)}" style="display:block;padding:12px 0;font-size:16px;line-height:1.4;font-weight:bold;color:#1d4fc4;text-decoration:none">${sicher(l.text)}</a></td></tr>`).join("");
  const html = `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${sicher(titel)}</title></head>
<body style="margin:0;padding:0;background:#f2f5f8;${SCHRIFT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f8"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;${SCHRIFT}">
<tr><td style="padding:24px 26px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td><img src="cid:${MAIL_LOGO}" width="101" height="42" alt="Brigels" style="display:block;border:0"></td>
<td align="right" style="font-size:13px;line-height:1.4;font-weight:bold;white-space:nowrap;color:${TINTE}">fit&amp;fun Familienlager<br>${sicher(zeitraum)}</td>
</tr></table></td></tr>
<tr><td style="padding:26px 26px 12px">
<h1 style="margin:0 0 14px;font-size:25px;line-height:1.2;color:${TINTE}">${sicher(titel)}</h1>
${gestalten(inhalt)}
${zeilen ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border-bottom:1px solid #dbe3ec">${zeilen}</table>` : ""}
${dokumente ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border-bottom:1px solid #dbe3ec">${dokumente}</table>` : ""}
${knopf ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td style="border-radius:12px;background:#2563eb"><a href="${sicher(knopf.url)}" style="display:inline-block;padding:14px 24px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${sicher(knopf.text)}</a></td></tr></table>` : ""}
${gestalten(gruss)}
</td></tr></table></td></tr></table></body></html>`;
  const absaetze = (text: string) => sanitizeRichText(text).replace(/<li>/g, "<li>- ").split(/<\/(?:p|li|h2|h3)>/)
    .map((a) => a.split(/<br\s*\/?>/).map(richTextToPlainText).filter(Boolean).join("\n")).filter(Boolean);
  const text = [titel, ...absaetze(inhalt), fakten.map(([s, w]) => `${s}: ${w.replace(/\n/g, ", ")}`).join("\n"), links.map((l) => `${l.text}: ${l.url}`).join("\n"), knopf ? `${knopf.text}: ${knopf.url}` : "", ...absaetze(gruss)]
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
