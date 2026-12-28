import { test } from "node:test";
import assert from "node:assert/strict";
import { absaetze, betreffZeile, empfaenger, GRUSS, mailInhalt } from "./mail.ts";

test("Nur mit «*» gehen Mails an die echte Adresse", () => {
  assert.deepEqual(empfaenger("familie@example.ch", "Hallo", "*"), { an: "familie@example.ch", betreff: "Hallo" });
  for (const leer of [undefined, "", "  ", ","]) assert.equal(empfaenger("familie@example.ch", "Hallo", leer), null);
  const liste = "Marc@example.ch, zwei@example.ch";
  assert.deepEqual(empfaenger("marc@example.ch", "Hallo", liste), { an: "marc@example.ch", betreff: "[Test] Hallo" });
  assert.deepEqual(empfaenger("familie@example.ch", "Hallo", liste), { an: "marc@example.ch", betreff: "[Test, eigentlich an familie@example.ch] Hallo" });
});

test("Angaben aus dem Formular landen nie als HTML in der Mail", () => {
  const { html, text } = mailInhalt({ zeitraum: "5. – 12. Februar 2028", titel: "<b>Lager</b>", inhalt: absaetze('Hoi <img src=x onerror="1">'), fakten: [["Name", "<script>1</script>\nZeile 2"]] });
  assert.ok(!/<script|<img src=x|<b>Lager/.test(html));
  assert.ok(html.includes("&lt;script&gt;1&lt;/script&gt;<br>Zeile 2"));
  assert.ok(text.includes("Name: <script>1</script>, Zeile 2"));
  assert.equal(betreffZeile("Hallo\r\nBcc: x@example.ch"), "Hallo Bcc: x@example.ch");
});

test("Text aus dem Editor bleibt formatiert und im Nur-Text lesbar", () => {
  const { html, text } = mailInhalt({ zeitraum: "", titel: "Einladung", inhalt: '<p>Hoi zäme</p><ul><li>Eins</li><li>Zwei</li></ul><p><a href="https://fitund.fun">Website</a></p>', knopf: { text: "Anmelden", url: "https://fitund.fun/a?b=1&c=2" } });
  assert.match(html, /<ul style=[^>]+><li>Eins<\/li>/);
  assert.match(html, /<a style="color:#1d4fc4" href="https:\/\/fitund.fun"/);
  assert.match(html, /b=1&amp;c=2/);
  assert.match(text, /Hoi zäme\n\n- Eins\n\n- Zwei/);
  assert.match(text, /Anmelden: https:\/\/fitund.fun\/a\?b=1&c=2/);
});

test("Automatische Mails enden mit dem Gruss, nach den Angaben", () => {
  const { html, text } = mailInhalt({ zeitraum: "", titel: "Rechnung", inhalt: absaetze("Hoi Petra"), fakten: [["Betrag", "CHF 10.00"]], gruss: GRUSS });
  assert.ok(html.indexOf("CHF 10.00") < html.indexOf("Liebe Grüsse<br"));
  assert.ok(text.endsWith("Betrag: CHF 10.00\n\nLiebe Grüsse\nAndreas Locher"));
});
