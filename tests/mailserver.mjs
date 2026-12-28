// Nachgebaute Schnittstelle von SMTP2GO für die Tests. Verschickt nichts, merkt sich alles.
// Verhalten je Empfänger, damit sich Ausfälle gezielt auslösen lassen: fehler@, spaeter@, stumm@.
import { createServer } from "node:http";

export async function mailserver(port = 8025) {
  const mails = [];
  const versuche = new Map();
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const teil of req) body += teil;
    const mail = JSON.parse(body);
    const an = mail.to[0], n = (versuche.get(an) ?? 0) + 1;
    versuche.set(an, n);
    const antwort = (status, data) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ data }));
    // Wie das Original: Ablehnung mit Status 200.
    if (an.startsWith("fehler@")) return antwort(200, { succeeded: 0, failed: 1, failures: ["Address rejected"] });
    if (an.startsWith("spaeter@") && n === 1) return antwort(503, { error: "Service unavailable" });
    if (an.startsWith("stumm@")) return req.socket.destroy();
    mails.push(mail);
    antwort(200, { succeeded: 1, failed: 0, failures: [], email_id: `test-${mails.length}` });
  });
  await new Promise((ok, fehler) => server.once("error", fehler).listen(port, "127.0.0.1", ok));
  return { mails, versuche, stop: () => new Promise((ok) => server.close(ok)) };
}
