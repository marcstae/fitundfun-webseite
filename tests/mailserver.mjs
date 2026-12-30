// Nachgebauter Mailserver (SMTP) für die Tests. Verschickt nichts, merkt sich alles.
// Verhalten je Empfänger, damit sich Ausfälle gezielt auslösen lassen: fehler@, spaeter@, stumm@. `abweisen`: So viele
// Verbindungen bricht er vor der Begrüssung ab.
import { createServer } from "node:net";

const hex = (s) => s.replace(/=([0-9A-F]{2})/gi, (_, z) => String.fromCharCode(parseInt(z, 16)));
const utf8 = (s) => Buffer.from(s, "latin1").toString("utf8");
const wort = (s) => utf8(s.replace(/\?=\s+=\?/g, "?==?").replace(/=\?utf-8\?([qb])\?(.*?)\?=/gi, (_, art, t) =>
  art.toLowerCase() === "b" ? Buffer.from(t, "base64").toString("latin1") : hex(t.replace(/_/g, " "))));

/** Eine MIME-Nachricht in ihre Teile zerlegen, soweit unsere Mails es brauchen. */
function teile(roh) {
  const i = roh.indexOf("\r\n\r\n"), kopf = {};
  for (const zeile of roh.slice(0, i).replace(/\r\n[ \t]+/g, " ").split("\r\n")) kopf[zeile.slice(0, zeile.indexOf(":")).toLowerCase()] = wort(zeile.slice(zeile.indexOf(":") + 1).trim());
  const inhalt = roh.slice(i + 4), typ = kopf["content-type"] ?? "text/plain";
  const grenze = typ.match(/boundary="?([^";]+)/)?.[1];
  if (grenze) return [{ kopf }, ...inhalt.split("--" + grenze).slice(1, -1).flatMap((t) => teile(t.replace(/^\r\n/, "").replace(/\r\n$/, "")))];
  const art = kopf["content-transfer-encoding"];
  const daten = Buffer.from(art === "base64" ? Buffer.from(inhalt, "base64") : Buffer.from(art === "quoted-printable" ? hex(inhalt.replace(/=\r\n/g, "")) : inhalt, "latin1"));
  return [{ kopf, typ, daten, name: kopf["content-disposition"]?.match(/filename="?([^";]+)/)?.[1] }];
}

function lesen(roh, to) {
  const [{ kopf }, ...rest] = teile(roh);
  const text = (typ) => rest.find((t) => t.typ?.startsWith(typ))?.daten.toString("utf8").replace(/\r\n/g, "\n").trimEnd();
  const dateien = (art) => rest.filter((t) => t.kopf["content-disposition"]?.startsWith(art)).map((t) => ({ filename: t.name, cid: t.kopf["content-id"], fileblob: t.daten.toString("base64") }));
  return { to, from: kopf.from, subject: kopf.subject, antwort_an: kopf["reply-to"], kennung: kopf["message-id"], html_body: text("text/html"), text_body: text("text/plain"), attachments: dateien("attachment"), inlines: dateien("inline") };
}

export async function mailserver(port = 8025) {
  const mails = [], versuche = new Map(), offen = new Set(), stand = { mails, versuche, passwortFalsch: false, abweisen: 0 };
  const server = createServer((socket) => {
    if (stand.abweisen > 0) { stand.abweisen--; return socket.on("error", () => {}).destroy(); }
    offen.add(socket);
    socket.on("close", () => offen.delete(socket)).on("error", () => {}).setEncoding("latin1");
    let puffer = "", an = [], daten = false, anmelden = false;
    const sag = (zeile) => socket.write(zeile + "\r\n");
    const befehl = (zeile) => {
      const was = zeile.toUpperCase();
      if (was.startsWith("EHLO")) return sag("250-test\r\n250 AUTH PLAIN");
      if (was === "AUTH PLAIN") { anmelden = true; return sag("334 "); } // curl schickt die Angaben erst danach
      if (anmelden || was.startsWith("AUTH PLAIN ")) { const angaben = anmelden ? zeile : zeile.slice(11); anmelden = false; return sag(Buffer.from(angaben, "base64").toString().endsWith("\0test") && !stand.passwortFalsch ? "235 ok" : "535 Incorrect authentication data"); }
      if (was.startsWith("RCPT TO:")) {
        const adresse = zeile.match(/<(.*)>/)[1], n = (versuche.get(adresse) ?? 0) + 1;
        versuche.set(adresse, n);
        if (adresse.startsWith("fehler@")) return sag("550 Address rejected");
        if (adresse.startsWith("spaeter@") && n === 1) return sag("451 Service unavailable");
        an.push(adresse);
      }
      if (was === "DATA") { daten = true; return sag("354 los"); }
      if (was === "QUIT") { sag("221 tschüss"); return socket.end(); }
      sag("250 ok");
    };
    sag("220 test");
    socket.on("data", (neu) => {
      puffer += neu;
      for (;;) {
        const ende = puffer.indexOf(daten ? "\r\n.\r\n" : "\r\n");
        if (ende < 0) return;
        const stueck = puffer.slice(0, ende);
        puffer = puffer.slice(ende + (daten ? 5 : 2));
        if (!daten) { befehl(stueck); continue; }
        daten = false;
        // Angenommen, aber keine Antwort: Der Absender weiss nicht, ob die Mail hinausging.
        if (an[0].startsWith("stumm@")) return socket.destroy();
        mails.push(lesen(stueck.replace(/\r\n\.\./g, "\r\n."), an));
        an = [];
        sag("250 angenommen");
      }
    });
  });
  await new Promise((ok, fehler) => server.once("error", fehler).listen(port, "127.0.0.1", ok));
  return Object.assign(stand, { stop: () => new Promise((ok) => { server.close(ok); for (const s of offen) s.destroy(); }) });
}
