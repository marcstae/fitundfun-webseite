import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aeltesteSaison,
  aufbewahrungsWarnung,
  vergleichsZeitraum,
  saisonJahr,
  saisonName,
  saisons,
  zeitraum,
  zuerichTag,
} from "./zeitraum.ts";

test("zuerichTag: Schweizer Kalendertag über Jahreswechsel und Zeitumstellung", () => {
  assert.equal(zuerichTag(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
  assert.equal(zuerichTag(new Date("2027-03-27T22:30:00Z")), "2027-03-27"); // vor der Sommerzeit: 23:30
  assert.equal(zuerichTag(new Date("2027-03-28T22:30:00Z")), "2027-03-29"); // Sommerzeit: 00:30
});

test("zeitraum: gleitend bis heute, Saisons 1. Oktober bis 30. September, Unbekanntes = 30 Tage", () => {
  assert.deepEqual(zeitraum("7", "2027-01-10"), { key: "7", von: "2027-01-04", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("30", "2027-03-01"), { key: "30", von: "2027-01-31", bis: "2027-03-01" });
  assert.deepEqual(zeitraum("12m", "2027-01-10"), { key: "12m", von: "2026-01-11", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("saison-2025", "2027-01-10"), { key: "saison-2025", von: "2025-10-01", bis: "2026-09-30" });
  assert.deepEqual(zeitraum("saison-2026", "2027-01-10"), { key: "saison-2026", von: "2026-10-01", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("saison", "2026-10-01"), { key: "saison-2026", von: "2026-10-01", bis: "2026-10-01" });
  assert.deepEqual(zeitraum("saison", "2026-09-30"), { key: "saison-2025", von: "2025-10-01", bis: "2026-09-30" });
  for (const falsch of [undefined, "", "saison-2027", "saison-1999", "saison-abcd", "90"]) {
    assert.equal(zeitraum(falsch, "2027-01-10").key, "30", String(falsch));
  }
});

test("saisonJahr, saisonName und saisons: neueste zuerst, ab dem ältesten Eintrag", () => {
  assert.equal(saisonJahr("2026-09-30"), 2025);
  assert.equal(saisonJahr("2026-10-01"), 2026);
  assert.equal(saisonName(2026), "2026/27");
  assert.equal(saisonName(2099), "2099/00");
  assert.deepEqual(saisons("2024-11-13", "2027-01-10"), [2026, 2025, 2024]);
  assert.deepEqual(saisons("2026-11-13", "2027-01-10"), [2026]);
  assert.deepEqual(saisons("", "2027-01-10"), [2026], "ohne Daten nur die laufende");
});

test("aeltesteSaison: ganze Saisons, Standard 2 abgeschlossene, unbegrenzt = null", () => {
  assert.equal(aeltesteSaison("", "2027-01-10"), 2024);
  assert.equal(aeltesteSaison(undefined, "2027-09-30"), 2024, "Ende der Saison: 2024/25 und 2025/26 vollständig");
  assert.equal(aeltesteSaison("", "2027-10-01"), 2025);
  assert.equal(aeltesteSaison("1", "2027-01-10"), 2025);
  assert.equal(aeltesteSaison("5", "2027-01-10"), 2021);
  assert.equal(aeltesteSaison("unbegrenzt", "2027-01-10"), null);
});

test("Aufbewahrung warnt nur vor wirksamer Löschung am Saisonwechsel", () => {
  const heute = "2027-10-01";
  assert.match(aufbewahrungsWarnung("2", "2025-09-30", heute), /vor 2025\/26/);
  assert.equal(aufbewahrungsWarnung("2", "2025-10-01", heute), "");
  assert.equal(aufbewahrungsWarnung("unbegrenzt", "2021-01-01", heute), "");
  assert.equal(aufbewahrungsWarnung("1", "", heute), "");
});

test("zeitraum: «Alle» bis heute, Beginn vor allen Daten", () => {
  assert.deepEqual(zeitraum("alle", "2026-12-08"), { key: "alle", von: "2000-01-01", bis: "2026-12-08" });
});

test("vergleichsZeitraum: Saison mit Vorsaison bis zum gleichen Tag, sonst gleich lang davor", () => {
  assert.deepEqual(vergleichsZeitraum({ key: "saison-2026", von: "2026-10-01", bis: "2027-01-10" }), { key: "saison-2025", von: "2025-10-01", bis: "2026-01-10", label: "Vorsaison 2025/26" });
  assert.deepEqual(vergleichsZeitraum({ key: "saison-2024", von: "2024-10-01", bis: "2025-09-30" }), { key: "saison-2023", von: "2023-10-01", bis: "2024-09-29", label: "Vorsaison 2023/24" }, "Schaltjahr: 365 Tage ab 1.10.");
  assert.equal(vergleichsZeitraum({ key: "saison-2027", von: "2027-10-01", bis: "2028-09-30" }).bis, "2027-09-30", "ein Schaltjahr reicht nicht in die gewählte Saison hinein");
  assert.deepEqual(vergleichsZeitraum({ key: "30", von: "2026-12-12", bis: "2027-01-10" }), { key: "vorher", von: "2026-11-12", bis: "2026-12-11", label: "30 Tage davor" });
  assert.equal(vergleichsZeitraum({ key: "1", von: "2027-01-10", bis: "2027-01-10" }).label, "Vortag");
});

test("24 und 48 Stunden: 96 Intervalle, Vorperiode endet genau am Anfang des ersten", () => {
  const jetzt = Date.parse("2026-12-07T23:17:00Z");
  for (const [key, minuten, utc] of [["24h", 15, "2026-12-06T23:30:00Z"], ["48h", 30, "2026-12-05T23:30:00Z"]] as const) {
    const z = zeitraum(key, "2026-12-08", jetzt);
    const davor = vergleichsZeitraum(z);
    assert.equal(z.fenster?.ab, Date.parse(utc));
    assert.equal(z.fenster?.minuten, minuten);
    assert.equal(z.bis, "2026-12-08");
    assert.equal(z.von, minuten === 15 ? "2026-12-07" : "2026-12-06");
    assert.equal(davor.fenster?.ende, z.fenster?.ab);
    assert.equal(z.fenster!.ende - z.fenster!.ab, 96 * minuten * 60000);
    assert.equal(davor.fenster!.ende - davor.fenster!.ab, 96 * minuten * 60000);
  }
});
