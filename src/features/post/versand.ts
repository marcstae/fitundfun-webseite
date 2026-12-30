import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createTransport } from "nodemailer";
import { pbWebsite } from "@/lib/pb";
import { empfaenger, KONTAKT_MAIL } from "./mail";

const SERVER = new URL(process.env.SMTP2GO_URL || "smtps://mail.smtp2go.com:465");
const ABSENDER = `fit&fun Lager Brigels <${KONTAKT_MAIL}>`;
// Minuten bis zum nächsten Versuch. Danach entscheidet die Lagerleitung im Cockpit.
const PAUSEN = [1, 5, 30, 120, 720];

const postfach = createTransport({
  host: SERVER.hostname, port: Number(SERVER.port), secure: SERVER.protocol === "smtps:",
  auth: { user: process.env.SMTP2GO_BENUTZER ?? "", pass: process.env.SMTP2GO_PASSWORT ?? "" },
  // Zusammen unter zehn Minuten: Danach hält PocketBase den Versand für abgebrochen (pb_hooks/post.js).
  connectionTimeout: 20_000, greetingTimeout: 20_000, socketTimeout: 60_000,
});

/**
 * nodemailer liest die Nachricht erst, wenn Verbindung und Anmeldung stehen. Scheitert der Versand vorher, ist sicher nichts
 * hinausgegangen. Ein Merker genügt, weil immer nur eine Mail unterwegs ist (`postVersenden`).
 */
let begonnen = false;
postfach.use("stream", (mail, weiter) => {
  mail.message!.processFunc((strom) => { begonnen = true; return strom; });
  weiter();
});

interface Offen { id: string; versuche: number; an: string; antwort_an: string; betreff: string; html: string; text: string; pdf: string }
type SmtpFehler = Error & { code?: string; responseCode?: number; response?: string; command?: string };
type Ergebnis = { status: "gesendet" | "fehler" | "unklar" } | { status: "wartend"; warten: number };

async function senden(mail: Offen): Promise<Ergebnis & { fehler?: string }> {
  const nochmals = (fehler: string) => mail.versuche <= PAUSEN.length
    ? { status: "wartend" as const, warten: PAUSEN[mail.versuche - 1], fehler }
    : { status: "fehler" as const, fehler };
  const ziel = empfaenger(mail.an, mail.betreff, process.env.MAIL_NUR_AN, process.env.TESTSEITE === "1");
  if (!ziel || !process.env.SMTP2GO_BENUTZER || !process.env.SMTP2GO_PASSWORT) return { status: "fehler", fehler: "Mailversand ist nicht eingerichtet." };

  let bilder: { filename: string; content: Buffer; cid: string; contentDisposition: "inline" }[], pdf: Buffer | null = null;
  try {
    // Nur die Bilder mitschicken, die in dieser Mail vorkommen.
    const namen = [...new Set([...mail.html.matchAll(/src="cid:([a-z]+\.(?:png|jpg))"/g)].map((m) => m[1]))];
    bilder = await Promise.all(namen.map(async (name) => ({ filename: name, content: await readFile(join(process.cwd(), "public/mail", name)), cid: name, contentDisposition: "inline" as const })));
    if (mail.pdf) {
      const antwort = await pbWebsite(`/api/post/${mail.id}/pdf`);
      if (!antwort.ok) throw new Error(`PDF nicht lesbar (${antwort.status})`);
      pdf = Buffer.from(await antwort.arrayBuffer());
    }
  } catch (e) {
    return nochmals((e as Error).message);
  }

  begonnen = false;
  try {
    await postfach.sendMail({
      from: ABSENDER, to: ziel.an, replyTo: mail.antwort_an || undefined, subject: ziel.betreff, html: mail.html, text: mail.text,
      // Bei einem zweiten Versuch dieselbe Kennung: Kam die erste Mail doch an, erkennen viele Postfächer das Doppel.
      messageId: `<${mail.id}@fitund.fun>`,
      attachments: [
        ...bilder,
        ...(pdf ? [{ filename: mail.pdf, content: pdf, contentType: "application/pdf" }] : []),
      ],
    });
    return { status: "gesendet" };
  } catch (e) {
    const { code, responseCode, response, command, message } = e as SmtpFehler;
    // Schon vor dem Senden als ungültig erkannt.
    if (command === "API") return { status: "fehler", fehler: message };
    if (!begonnen) return nochmals(code === "EAUTH" ? "Der Mailserver lehnt Benutzer oder Passwort ab." : "Mailserver nicht erreichbar.");
    // 4xx heisst «später nochmals», 5xx ist endgültig.
    if (responseCode) return responseCode < 500 ? nochmals(response ?? message) : { status: "fehler", fehler: response ?? message };
    // Die Verbindung brach mittendrin ab. Ob die Mail hinausging, weiss niemand: nicht nochmals senden.
    return { status: "unklar", fehler: "Keine Antwort vom Mailserver: vielleicht trotzdem verschickt." };
  }
}

let laeuft: Promise<void> | null = null;

/** Alles Fällige verschicken. Läuft nie doppelt, ein zweiter Aufruf wartet auf den ersten. */
export function postVersenden(): Promise<void> {
  laeuft ??= (async () => {
    for (;;) {
      const antwort = await pbWebsite("/api/post/naechste", { method: "POST" });
      if (antwort.status !== 200) return;
      const mail = (await antwort.json()) as Offen;
      const ergebnis = await senden(mail);
      if (ergebnis.status !== "gesendet") console.error(`fitundfun: Mail ${mail.id} ${ergebnis.status}: ${ergebnis.fehler}`);
      await pbWebsite(`/api/post/${mail.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...ergebnis, an: mail.an }) });
    }
  })().catch((e) => console.error("fitundfun: Versand unterbrochen", e)).finally(() => { laeuft = null; });
  return laeuft;
}
