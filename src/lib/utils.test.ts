import { test } from "node:test";
import assert from "node:assert/strict";
import { blattSchliessen, getauscht, blattVersatz, formularNachSpeichern } from "./utils.ts";

test("Handy-Menü: Schliessen ab einem Viertel der Höhe oder bei schnellem Wisch, sonst zurückfedern", () => {
  assert.equal(blattSchliessen(200, 900, 800), true); // langsam, aber ein Viertel
  assert.equal(blattSchliessen(150, 900, 800), false); // langsam und zu kurz
  assert.equal(blattSchliessen(50, 60, 800), true); // kurzer schneller Wisch
  assert.equal(blattSchliessen(-80, 50, 800), false); // nach oben schliesst nie
});

test("Handy-Menü: nach unten 1:1, nach oben gedämpft und nie weiter als gezogen", () => {
  assert.equal(blattVersatz(120), 120);
  assert.equal(blattVersatz(-3), 0); // kleine Bewegung nach oben: keine Reaktion
  const hoch = blattVersatz(-100);
  assert.ok(hoch < 0 && hoch > -25, `gedämpft: ${hoch}`);
});

test("Beim Speichern bleiben weitere Eingaben und fremde Änderungen an anderen Feldern erhalten", () => {
  const ab = { haus: { name: "Alt", hinweis: "Erste Fassung" } };
  const jetzt = { haus: { ...ab.haus, hinweis: "Weitergetippt" } };
  const server = { haus: { ...ab.haus, name: "Vom zweiten Tab" } };
  assert.deepEqual(formularNachSpeichern(ab, jetzt, server), { haus: { name: "Vom zweiten Tab", hinweis: "Weitergetippt" } });
  assert.equal(formularNachSpeichern(ab, ab, server), server);
  assert.equal(formularNachSpeichern("A", "B", "A"), "B");
});

test("getauscht: tauscht mit dem Nachbarn, am Rand bleibt dieselbe Liste", () => {
  const liste = ["a", "b", "c"];
  assert.deepEqual(getauscht(liste, 1, -1), ["b", "a", "c"]);
  assert.deepEqual(getauscht(liste, 1, 1), ["a", "c", "b"]);
  assert.equal(getauscht(liste, 0, -1), liste);
  assert.equal(getauscht(liste, 2, 1), liste);
  assert.deepEqual(liste, ["a", "b", "c"]);
});
