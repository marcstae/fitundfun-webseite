import { test } from "node:test";
import assert from "node:assert/strict";
import { anschliessen, ibanFehler, LEERE_TARIFE, rappenAus, rappenText, stufeFuer, stufenFehler } from "./tarife.ts";

test("Altersstufen: Grenzen, Ausweis und Lücken", () => {
  const { lager } = LEERE_TARIFE;
  assert.deepEqual([3, 4, 6, 7, 9, 10, 20, 21, 90].map((a) => stufeFuer(lager, a)?.ab), [0, 4, 4, 7, 7, 10, 10, 21, 21]);
  const skipass = [{ name: "E", ab: 17, bis: null }, { name: "L/S", ab: 17, bis: 24, ausweis: true }, { name: "J", ab: 0, bis: 16 }];
  assert.deepEqual([stufeFuer(skipass, 20, true)?.name, stufeFuer(skipass, 20)?.name, stufeFuer(skipass, 25, true)?.name, stufeFuer(skipass, 12, true)?.name], ["L/S", "E", "E", "J"]);
  for (const t of [LEERE_TARIFE.lager, LEERE_TARIFE.skipass, LEERE_TARIFE.kurtaxe, skipass]) assert.equal(stufenFehler(t), null);
  assert.match(stufenFehler([{ name: "a", ab: 0, bis: 10 }, { name: "b", ab: 12, bis: null }])!, /11 Jahre fehlt/);
  assert.match(stufenFehler([{ name: "a", ab: 0, bis: 10 }, { name: "b", ab: 10, bis: null }])!, /10 Jahren passen zwei/);
  const alle = { name: "a", ab: 0, bis: null }, mit = (ab: number, bis: number) => ({ name: "Studierende", ab, bis, ausweis: true });
  assert.equal(stufenFehler([alle, mit(16, 17), mit(18, 25)]), null, "mit Ausweis neben der gewöhnlichen Stufe");
  assert.match(stufenFehler([alle, mit(16, 23), mit(18, 25)])!, /18 Jahren passen zwei Stufen mit Ausweis/);
});

test("Alter: Eingegeben wird nur «bis», der Rest schliesst von selbst an", () => {
  const kurz = (stufen: Record<string, string>[]) => anschliessen(stufen).map((s) => `${s.ab}-${s.bis}${s.ausweis ? "A" : ""}`).join(" ");
  assert.equal(kurz([{ ab: "", bis: "3" }, { ab: "99", bis: "20" }, { ab: "", bis: "60" }]), "0-3 4-20 21-", "die letzte ist nach oben offen");
  // Skipass wie in den bisherigen Lagern: Lernende mit Ausweis gelten neben den Erwachsenen.
  assert.equal(kurz([{ ab: "0", bis: "5" }, { ab: "6", bis: "16" }, { ab: "17", bis: "64" }, { ab: "17", bis: "24", ausweis: "ja" }, { ab: "65", bis: "" }]), "0-5 6-16 17-64 17-24A 65-");
  assert.equal(kurz([{ ab: "0", bis: "3" }, { ab: "4", bis: "" }, { ab: "", bis: "" }]), "0-3 4- -", "eine neue Stufe zuunterst: Die vorige braucht jetzt ein Alter");
  assert.equal(kurz([{ ab: "0", bis: "" }]), "0-");
  assert.equal(kurz([{ ab: "17", bis: "24", ausweis: "ja" }]), "17-24A");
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
