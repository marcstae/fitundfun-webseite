import { test } from "node:test";
import assert from "node:assert/strict";
import { hausnummern, vorschlaege } from "./adressen.ts";

const antwort = (...labels: unknown[]) => ({ results: labels.map((label) => ({ attrs: { label } })) });
const kurz = (gesucht: string, ...labels: unknown[]) => vorschlaege(antwort(...labels), gesucht).map((v) => `${v.strasse}|${v.plz}|${v.ort}`);

test("Vorschläge: Strasse, PLZ und Ort getrennt, ohne Nummer zum Weitertippen", () => {
  assert.deepEqual(kurz("bahnhofstr 1", "Bahnhofstrasse 1 <b>5000 Aarau</b>", "Bahnhofstrasse # <b>1020 Renens VD</b>"), ["Bahnhofstrasse 1|5000|Aarau", "Bahnhofstrasse |1020|Renens VD"]);
  assert.deepEqual(kurz("stadtle", "Städtle 1 <b>9490 Vaduz</b>"), ["Städtle 1|9490|Vaduz"]);
  assert.deepEqual(kurz("3 rue du midi", "Rue du Midi 3 <b>1003 Lausanne</b>"), ["Rue du Midi 3|1003|Lausanne"]);
  assert.deepEqual(kurz("hintere bahn", "Hintere Bahnhofstrasse 7a <b>5000 Aarau</b>"), ["Hintere Bahnhofstrasse 7a|5000|Aarau"]);
});

test("Unpassendes, Nebengebäude, Doppeltes und Fremdes fallen weg", () => {
  assert.deepEqual(kurz("xyzqqq", "Zeisigweg 1 <b>8600 Dübendorf</b>"), []);
  assert.deepEqual(kurz("bahnhof", "Bahnhofstrasse 2.1 <b>5000 Aarau</b>", "Bahnhofstrasse 1a.1 <b>5000 Aarau</b>", "Bahnhofstrasse 2 <b>5000 Aarau</b>", "Bahnhofstrasse 2 <b>5000 Aarau</b>"), ["Bahnhofstrasse 2|5000|Aarau"]);
  assert.deepEqual(kurz("bahnhof", "Bahnhof<img src=x> 1 <b>5000 Aarau</b>", null, 5, "Bahnhofstrasse 1"), []);
  for (const kaputt of [null, {}, { results: 1 }, "x", { results: [{}] }]) assert.deepEqual(vorschlaege(kaputt, "bahn"), []);
  assert.equal(kurz("bahn", ...Array.from({ length: 45 }, (_, i) => `Bahnhofstrasse ${i} <b>5000 Aarau</b>`)).length, 30);
});

test("Der eigene Kanton zuerst, sonst bleibt die Reihenfolge", () => {
  const daten = { results: [["Zermatt", "3920", "vs"], ["Aarau", "5000", "ag"], ["Wikon", "4806", "lu"], ["Baden", "5400", "ag"]].map(([ort, plz, k]) => ({ attrs: { label: `Bahnhofstrasse 1 <b>${plz} ${ort}</b>`, detail: `bahnhofstrasse 1 ${plz} x ch ${k}` } })) };
  assert.deepEqual(vorschlaege(daten, "bahnhof", "AG").map((v) => v.ort), ["Aarau", "Baden", "Zermatt", "Wikon"]);
  assert.deepEqual(vorschlaege(daten, "bahnhof").map((v) => v.ort), ["Zermatt", "Aarau", "Wikon", "Baden"]);
});

test("Die getippte Hausnummer zählt mehr als der Kanton", () => {
  const daten = { results: [["2", "zh"], ["12", "be"], ["12a", "zh"], ["12", "zh"]].map(([nr, k]) => ({ attrs: { label: `Dorfstrasse ${nr} <b>8000 ${k}${nr}</b>`, detail: `x ch ${k}` } })) };
  assert.deepEqual(vorschlaege(daten, "dorfstr 12", "ZH").map((v) => v.ort), ["zh12", "be12", "zh2", "zh12a"]);
  assert.deepEqual(vorschlaege(daten, "dorfstr 12a", "ZH")[0].ort, "zh12a");
});

test("Nach dem Leerzeichen alle Eingänge in Zahlenfolge, mit der ersten Ziffer auch die längeren Nummern", () => {
  const eingang = (adr_number: unknown) => ({ attributes: { stn_label: "Mühlegasse", adr_number, zip_label: "8001 Zürich" } });
  const results = [
    ...antwort("Mühlegasse # <b>8001 Zürich</b>", "Mühlegasse 1 <b>8001 Zürich</b>").results,
    ...Array.from({ length: 45 }, (_, i) => eingang(String(45 - i))), eingang("12a"), eingang("1a.1"), eingang(null), null,
  ];
  const liste = vorschlaege({ results }, "Mühlegasse ");
  const nummern = (suche: string) => hausnummern(liste, suche).map((v) => v.strasse.split(" ")[1]);
  assert.equal(nummern("Mühlegasse ").length, 46);
  assert.deepEqual(nummern("muhlegasse 1"), ["1", "10", "11", "12", "12a", "13", "14", "15", "16", "17", "18", "19"]);
  assert.deepEqual(nummern("Mühlegasse 12 A"), ["12a"]);
  assert.deepEqual(nummern("Mühlegasse 92"), []);
  assert.deepEqual(hausnummern(liste, "Mühlegasse 45"), [{ strasse: "Mühlegasse 45", plz: "8001", ort: "Zürich" }]);
});
