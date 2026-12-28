import { test } from "node:test";
import assert from "node:assert/strict";
import { ibanFehler, LEERE_TARIFE, rappenAus, rappenText, stufeFuer, stufenFehler } from "./tarife.ts";

test("Altersstufen: Grenzen, Ausweis und Lücken", () => {
  const { lager } = LEERE_TARIFE;
  assert.deepEqual([3, 4, 6, 7, 9, 10, 20, 21, 90].map((a) => stufeFuer(lager, a)?.ab), [0, 4, 4, 7, 7, 10, 10, 21, 21]);
  const skipass = [{ name: "E", ab: 17, bis: null }, { name: "L/S", ab: 17, bis: 24, ausweis: true }, { name: "J", ab: 0, bis: 16 }];
  assert.deepEqual([stufeFuer(skipass, 20, true)?.name, stufeFuer(skipass, 20)?.name, stufeFuer(skipass, 25, true)?.name, stufeFuer(skipass, 12, true)?.name], ["L/S", "E", "E", "J"]);
  for (const t of [LEERE_TARIFE.lager, LEERE_TARIFE.skipass, LEERE_TARIFE.kurtaxe, skipass]) assert.equal(stufenFehler(t), null);
  assert.match(stufenFehler([{ name: "a", ab: 0, bis: 10 }, { name: "b", ab: 12, bis: null }])!, /11 Jahre fehlt/);
  assert.match(stufenFehler([{ name: "a", ab: 0, bis: 10 }, { name: "b", ab: 10, bis: null }])!, /10 Jahren passen zwei/);
});

test("Beträge lesen und schreiben ohne Rundungsfehler", () => {
  assert.deepEqual(["510", "510.-", "1'020.50", "0", "", "19,9", "Fr. 5.–"].map(rappenAus), [51000, 51000, 102050, 0, null, 1990, 500]);
  for (const falsch of ["abc", "-5", "1.234", "5.5.5"]) assert.equal(rappenAus(falsch), undefined, falsch);
  assert.deepEqual([51000, 1990, 0, null].map(rappenText), ["510", "19.90", "0", ""]);
});

test("IBAN: Prüfziffer und QR-IBAN", () => {
  assert.equal(ibanFehler("CH93 0076 2011 6238 5295 7"), null);
  assert.match(ibanFehler("CH93 0076 2011 6238 5295 8")!, /Tippfehler/);
  assert.match(ibanFehler("DE89 3704 0044 0532 0130 00")!, /keine Schweizer/);
  assert.match(ibanFehler("CH44 3199 9123 0008 8901 2")!, /QR-IBAN/);
});
