import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { absaetze, betragFeld, betreffZeile, empfaenger, GRUSS, knopfTeil, mailInhalt, marken, notiz, personenKarten, zeilen } from "./mail.ts";

test("Nur mit «*» gehen Mails an die echte Adresse", () => {
  assert.deepEqual(empfaenger("familie@example.ch", "Hallo", "*"), { an: "familie@example.ch", betreff: "Hallo" });
  assert.equal(empfaenger("familie@example.ch", "Hallo", "*", true), null, "auf der Testseite nie an alle");
  for (const leer of [undefined, "", "  ", ","]) assert.equal(empfaenger("familie@example.ch", "Hallo", leer), null);
  const liste = "Marc@example.ch, zwei@example.ch";
  assert.deepEqual(empfaenger("marc@example.ch", "Hallo", liste), { an: "marc@example.ch", betreff: "[Test] Hallo" });
  assert.deepEqual(empfaenger("familie@example.ch", "Hallo", liste), { an: "marc@example.ch", betreff: "[Test, eigentlich an familie@example.ch] Hallo" });
});

const BOESE = '<script>1</script>"><img src=x onerror="1">';
const karte = { name: BOESE, neben: BOESE, spalten: [["kalender", BOESE, BOESE]] as [ "kalender", string, string ][], achtung: BOESE, marken: [BOESE] };

test("Angaben aus dem Formular landen nie als HTML in der Mail", () => {
  const teile = [marken([{ text: BOESE, warnen: true }]), personenKarten(BOESE, [karte]), zeilen(BOESE, [{ symbol: "mail", text: BOESE, url: `mailto:${BOESE}` }]), notiz(BOESE, BOESE + "\nZeile 2"), betragFeld(BOESE, BOESE, [[BOESE, BOESE]])];
  // Auch aus einem Attribut wie href="mailto:…" kommt niemand heraus.
  for (const t of teile) assert.ok(!/"\s*(on\w+=|>\s*<img src=x)/i.test(t.html));
  const { html, text } = mailInhalt({ zeitraum: BOESE, titel: BOESE, vorschau: BOESE, inhalt: absaetze(BOESE), teile });
  assert.ok(!/<script|<img src=x/.test(html));
  assert.ok(html.includes("&lt;script&gt;1&lt;/script&gt;") && html.includes("<br>Zeile 2"));
  assert.ok(text.includes("<script>1</script>"));
  assert.equal(betreffZeile("Hallo\r\nBcc: x@example.ch"), "Hallo Bcc: x@example.ch");
});

test("Jedes Bild einer Mail gibt es als Datei, und der Versand erkennt es", () => {
  const { html } = mailInhalt({ zeitraum: "", titel: "x", inhalt: "", symbol: "fertig", teile: [personenKarten("P", [{ ...karte, spalten: [["kalender", "a", "b"], ["piste", "a", "b"], ["skipass", "a", "b"]] }]),
    zeilen("", (["telefon", "mail", "ort", "dokument"] as const).map((symbol) => ({ symbol, text: "x" })))] }) ;
  const namen = [...html.matchAll(/src="cid:([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(namen).size, 10);
  for (const name of [...namen, "eingang.png"]) assert.ok(/^[a-z]+\.(png|jpg)$/.test(name) && existsSync(`public/mail/${name}`), name);
});

test("Text aus dem Editor bleibt formatiert und im Nur-Text lesbar", () => {
  const { html, text } = mailInhalt({ zeitraum: "", titel: "Einladung", inhalt: '<p>Hoi zäme</p><ul><li>Eins</li><li>Zwei</li></ul><p><a href="https://fitund.fun">Website</a></p>', teile: [knopfTeil("Anmelden", "https://fitund.fun/a?b=1&c=2")] });
  assert.match(html, /<ul class="t" style=[^>]+><li>Eins<\/li>/);
  assert.match(html, /<a class="a" style="color:#1d4fc4" href="https:\/\/fitund.fun"/);
  assert.match(html, /b=1&amp;c=2/);
  assert.match(text, /Hoi zäme\n\n- Eins\n\n- Zwei/);
  assert.match(text, /Anmelden: https:\/\/fitund.fun\/a\?b=1&c=2/);
});

test("Automatische Mails enden mit dem Gruss, nach den Angaben", () => {
  const { html, text } = mailInhalt({ zeitraum: "", titel: "Rechnung", inhalt: absaetze("Hoi Petra"), teile: [betragFeld("Zu bezahlen", "CHF 10.00", [["Rechnung", "2028-001"]])], gruss: GRUSS });
  assert.ok(html.indexOf("CHF 10.00") < html.indexOf("Liebe Grüsse<br"));
  assert.ok(text.endsWith("Zu bezahlen: CHF 10.00\nRechnung: 2028-001\n\nLiebe Grüsse\nAndreas Locher"));
});

test("Kein farbiger Rahmen und keine getönte Fläche: Mailprogramme machen im Dunkelmodus grelle Farben daraus", () => {
  const { html } = mailInhalt({ zeitraum: "", titel: "x", inhalt: "", symbol: "eingang", teile: [personenKarten("P", [karte]), betragFeld("a", "b", [["c", "d"]]), notiz("a", "b"), marken([{ text: "a", warnen: true }, { text: "b" }])] });
  const flaechen = [...html.replace(/<style>.*?<\/style>/, "").matchAll(/background:(#[0-9a-f]{6})/g)].map((m) => m[1]);
  // Fast-Weiss (alle Kanäle ab 0xf0) bleibt ruhig, alles andere wäre eine getönte Fläche.
  for (const f of flaechen) assert.ok((f.match(/[0-9a-f]{2}/g) ?? []).every((k) => parseInt(k, 16) >= 0xf0), f);
});

test("Reiner Text nennt die Adresse eines Links, ausser sie steht schon da", () => {
  const { text } = mailInhalt({ zeitraum: "", titel: "x", inhalt: '<p>Die Packliste findet ihr <a href="https://fitund.fun/a?b=1&amp;c=2">hier</a>, sonst <a href="https://fitund.fun">https://fitund.fun</a>.</p>' });
  assert.match(mailInhalt({ zeitraum: "", titel: "x", inhalt: '<p>An <a href="mailto:a@example.ch">a@example.ch</a> oder <a href="mailto:b@example.ch">uns</a></p>' }).text, /An a@example\.ch oder uns \(b@example\.ch\)$/);
  assert.match(text, /ihr hier \(https:\/\/fitund\.fun\/a\?b=1&c=2\), sonst https:\/\/fitund\.fun ?\.$/);
});
