import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pbWebsite } from "@/lib/pb";
import { empfaenger, MAIL_LOGO } from "./mail";

const API = process.env.SMTP2GO_URL || "https://api.smtp2go.com/v3/email/send";
const ABSENDER = process.env.MAIL_ABSENDER || "fit&fun Lager Brigels <anmeldung@fitund.fun>";
// Minuten bis zum nächsten Versuch. Danach entscheidet die Lagerleitung im Cockpit.
const PAUSEN = [1, 5, 30, 120, 720];

interface Offen { id: string; versuche: number; an: string; antwort_an: string; betreff: string; html: string; text: string; pdf: string }
type Ergebnis = { status: "gesendet" | "fehler" | "unklar" } | { status: "wartend"; warten: number };

async function senden(mail: Offen): Promise<Ergebnis & { fehler?: string }> {
  const nochmals = (fehler: string) => mail.versuche <= PAUSEN.length
    ? { status: "wartend" as const, warten: PAUSEN[mail.versuche - 1], fehler }
    : { status: "fehler" as const, fehler };
  const ziel = empfaenger(mail.an, mail.betreff, process.env.MAIL_NUR_AN);
  if (!ziel || !process.env.SMTP2GO_API_KEY) return { status: "fehler", fehler: "Mailversand ist nicht eingerichtet." };

  let anhang: { filename: string; fileblob: string; mimetype: string }[] = [];
  let logo: string;
  try {
    logo = (await readFile(join(process.cwd(), "public/mail-logo.png"))).toString("base64");
    if (mail.pdf) {
      const pdf = await pbWebsite(`/api/post/${mail.id}/pdf`);
      if (!pdf.ok) throw new Error(`PDF nicht lesbar (${pdf.status})`);
      anhang = [{ filename: mail.pdf, fileblob: Buffer.from(await pdf.arrayBuffer()).toString("base64"), mimetype: "application/pdf" }];
    }
  } catch (e) {
    return nochmals((e as Error).message);
  }

  let antwort: Response;
  try {
    antwort = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Smtp2go-Api-Key": process.env.SMTP2GO_API_KEY },
      body: JSON.stringify({
        sender: ABSENDER, to: [ziel.an], subject: ziel.betreff, html_body: mail.html, text_body: mail.text,
        custom_headers: mail.antwort_an ? [{ header: "Reply-To", value: mail.antwort_an }] : [],
        inlines: [{ filename: MAIL_LOGO, fileblob: logo, mimetype: "image/png" }],
        attachments: anhang,
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    // Kam keine Verbindung zustande, ist sicher nichts verschickt. Sonst weiss es niemand: nicht nochmals senden.
    const code = (e as { cause?: { code?: string } }).cause?.code ?? "";
    return ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"].includes(code)
      ? nochmals("Mailserver nicht erreichbar.")
      : { status: "unklar", fehler: "Keine Antwort vom Mailserver: vielleicht trotzdem verschickt." };
  }
  // SMTP2GO antwortet auch bei Fehlern mit 200. Es zählt nur, was in «succeeded» steht.
  const { data } = (await antwort.json().catch(() => ({}))) as { data?: { succeeded?: number; failures?: unknown[]; error?: string } };
  if (antwort.ok && data?.succeeded === 1) return { status: "gesendet" };
  const grund = data?.error || JSON.stringify(data?.failures ?? "") || `Status ${antwort.status}`;
  return antwort.status === 429 || antwort.status >= 500 ? nochmals(grund) : { status: "fehler", fehler: grund };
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
      await pbWebsite(`/api/post/${mail.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ergebnis) });
    }
  })().catch((e) => console.error("fitundfun: Versand unterbrochen", e)).finally(() => { laeuft = null; });
  return laeuft;
}
