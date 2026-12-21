import assert from "node:assert/strict";
import { test } from "node:test";
import { richTextToPlainText, sanitizeRichText } from "./sanitize.ts";

test("Editor-Markup (div/b/i) bleibt als Absatz, Fett und Kursiv erhalten", () => {
  assert.equal(
    sanitizeRichText("Liebe Familien<div><b>Anmeldung</b> bis <i>Dezember</i></div>"),
    "Liebe Familien<p><strong>Anmeldung</strong> bis <em>Dezember</em></p>"
  );
});

test("Absätze ohne sichtbaren Text zählen als leer", () => {
  assert.equal(sanitizeRichText("<p><br></p>"), "");
  assert.equal(richTextToPlainText("<div>&nbsp; </div>"), "");
});

test("Rich-Text wird zu lesbarem, sicherem Klartext", () => {
  assert.equal(
    richTextToPlainText("<p>fit&fun</p><script>alert(1)</script><p>Brigels &lt;3</p>"),
    "fit&fun Brigels <3"
  );
});

test("Editor behält Formatierungen, entfernt aktive Inhalte und schützt externe Links", () => {
  const text = sanitizeRichText(
    '<div onclick="x()"><b>Text</b><img src=x onerror="x()"><script>x()</script>' +
    '<a href="javascript:x()">ungültig</a><a href="https://example.org" rel="opener">Link</a></div>'
  );
  assert.equal(text, '<p><strong>Text</strong><a>ungültig</a><a href="https://example.org" rel="noopener noreferrer" target="_blank">Link</a></p>');
  assert.equal(sanitizeRichText(text), text);
});
