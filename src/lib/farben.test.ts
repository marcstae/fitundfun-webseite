import { test } from "node:test";
import assert from "node:assert/strict";
import { AKZENT_DUNKEL_STANDARD, akzentfarbe, DUNKLER_GRUND, kontrast } from "./farben.ts";

test("akzentfarbe: nur gültige Farben, die auf ihrem Grund lesbar sind", () => {
  assert.ok(Math.abs(kontrast("#2563eb", "#ffffff") - 5.17) < 0.01);
  assert.equal(kontrast("#ffffff", "#2563eb"), kontrast("#2563eb", "#ffffff")); // Reihenfolge egal
  assert.equal(akzentfarbe("#2563EB"), "#2563eb");
  assert.equal(akzentfarbe("#ffeb3b"), null); // Gelb: weisse Schrift unlesbar
  assert.equal(akzentfarbe("red; background: url(x)"), null);
  assert.equal(akzentfarbe(undefined), null);
  // Orange auf Nachtblau: Standard und Gelb lesbar, Dunkelrot nicht.
  assert.equal(akzentfarbe(AKZENT_DUNKEL_STANDARD, DUNKLER_GRUND), AKZENT_DUNKEL_STANDARD);
  assert.equal(akzentfarbe("#ffeb3b", DUNKLER_GRUND), "#ffeb3b");
  assert.equal(akzentfarbe("#8b0000", DUNKLER_GRUND), null);
});
