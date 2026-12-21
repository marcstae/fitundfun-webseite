import { test } from "node:test";
import assert from "node:assert/strict";
import { skala, vergleichsPunkte, anteile, heatmap, saisonKurven, verlauf } from "./auswertung.ts";
import { montag, veraenderung, zeitraum } from "./zeitraum.ts";

const leer = { tage: [], stunden: [] };
const werte = { besucher: 3, downloads: 1, seitenaufrufe: 4, freischaltungen: 2 };

test("verlauf: genaue Tageswerte, auch für Saisons, Lücken mit null füllen", () => {
  const daten = { ...leer, tage: [{ tag: "2027-01-05", ...werte }, { tag: "2027-01-07", ...werte, besucher: 2 }] };
  const jetzt = Date.parse("2027-01-10T10:45:00Z");
  const kurz = verlauf(daten, zeitraum("30", "2027-01-10"), jetzt);
  assert.equal(kurz.length, 30);
  assert.deepEqual(kurz.slice(-7).map((b) => b.besucher), [0, 3, 0, 2, 0, 0, 0]);
  const lang = verlauf(daten, zeitraum("saison", "2027-01-10"), jetzt);
  assert.equal(lang.length, 102);
  assert.equal(lang[0].tag, "2026-10-01");
  assert.deepEqual(lang.find((p) => p.tag === "2027-01-05"), daten.tage[0]);
  assert.equal(lang.reduce((s, b) => s + b.downloads, 0), 2);
  assert.equal(verlauf(daten, zeitraum("12m", "2027-01-10"), jetzt).length, 365);
});

test("verlauf: Viertel- und Halbstunden, eine Woche pro Stunde bis zur laufenden", () => {
  const jetzt = Date.parse("2026-12-08T13:20:00Z");
  for (const key of ["24h", "48h", "7"]) {
    const zeit = Date.parse(key === "24h" ? "2026-12-08T13:15:00Z" : "2026-12-08T13:00:00Z");
    const messung = [{ zeit, ...werte }];
    const punkte = verlauf({ ...leer, ...(key === "7" ? { stunden: messung } : { fein: messung }) }, zeitraum(key, "2026-12-08", jetzt), jetzt);
    assert.equal(punkte.length, key === "7" ? 6 * 24 + 15 : 96);
    assert.deepEqual(punkte.at(-1), { tag: "2026-12-08", zeit, ...werte });
    assert.equal(punkte.at(-2)?.besucher, 0);
    assert.equal(punkte[1].zeit! - punkte[0].zeit!, (key === "7" ? 60 : key === "24h" ? 15 : 30) * 60_000);
  }
});

test("Tageszoom und Vergleich beachten die Schweizer Zeitumstellung", () => {
  const tag = (von: string) => verlauf(leer, { key: "tag", von, bis: von }, Date.parse("2027-11-01T00:00Z"));
  const sommer = tag("2027-03-28"), winter = tag("2027-10-31"), normal = tag("2027-03-27");
  assert.equal(sommer.length, 23);
  assert.equal(winter.length, 25);
  assert.equal(normal.length, 24);
  assert.equal(winter[2].zeit, Date.parse("2027-10-31T00:00Z"));
  assert.equal(winter[3].zeit, Date.parse("2027-10-31T01:00Z"));
  assert.equal(vergleichsPunkte(sommer, normal, 60)[2], normal[3]);
  assert.equal(vergleichsPunkte(normal, sommer, 60)[2], undefined);
  assert.equal(vergleichsPunkte(winter, normal, 60)[4], normal[3]);
});

test("skala: Einerschritte für kleine Mengen, sonst runde Grenzen", () => {
  assert.deepEqual(skala(0), [0, 1]);
  assert.deepEqual(skala(6), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(skala(37), [0, 10, 20, 30, 40]);
  for (const max of [1, 3, 8, 12, 15, 33, 49, 50, 100, 1208]) {
    const y = skala(max);
    assert.ok(y.at(-1)! >= max && y.length <= 8);
    assert.ok(y.every(Number.isInteger));
  }
});

test("veraenderung und anteile", () => {
  assert.equal(veraenderung(120, 100), 20);
  assert.equal(veraenderung(50, 100), -50);
  assert.equal(veraenderung(5, 0), null);
  assert.deepEqual(anteile([1, 1, 1]), [34, 33, 33]);
  assert.equal(anteile([7, 2, 1]).reduce((a, b) => a + b), 100);
  assert.deepEqual(anteile([0, 0]), [0, 0]);
});

test("saisonKurven: kumuliert je Saison, ausgerichtet auf den Lagerbeginn", () => {
  const tage = [
    { tag: "2025-12-01", besucher: 1, downloads: 2 },
    { tag: "2026-01-10", besucher: 1, downloads: 3 },
    { tag: "2026-12-01", besucher: 1, downloads: 4 },
  ];
  const kurven = saisonKurven(tage, { 2025: "2026-01-17" }, "downloads", "2026-12-05");
  assert.deepEqual(kurven.map((k) => k.jahr), [2026, 2025]);
  const k25 = kurven[1];
  assert.equal(k25.amLager, true);
  assert.deepEqual(k25.punkte.find((p) => p.tag === "2026-01-17"), { x: 0, y: 5, tag: "2026-01-17" });
  assert.equal(k25.punkte.at(-1)?.tag, "2026-09-30");
  assert.equal(kurven[0].amLager, false);
  assert.deepEqual(kurven[0].punkte.at(-1), { x: 65, y: 4, tag: "2026-12-05" }, "ohne Lager: ab 1. Oktober, bis heute");
});

test("heatmap: Schweizer Stunde im Winter (+1) und Sommer (+2), Montag = 0", () => {
  const r = heatmap([
    { zeit: Date.parse("2027-01-11T18:00Z"), besucher: 3 }, // Montag 19 Uhr
    { zeit: Date.parse("2027-07-12T18:00Z"), besucher: 2 }, // Montag 20 Uhr (Sommerzeit)
    { zeit: Date.parse("2027-01-16T23:00Z"), besucher: 1 }, // Sonntag 0 Uhr (Schweizer Datum)
  ]);
  assert.equal(r[0][19], 3);
  assert.equal(r[0][20], 2);
  assert.equal(r[6][0], 1);
  assert.equal(r.flat().reduce((a, b) => a + b), 6);
});

test("montag: Beginn der Kalenderwoche für die Hinweise", () => {
  assert.equal(montag("2026-12-08"), "2026-12-07");
  assert.equal(montag("2026-12-13"), "2026-12-07");
  assert.equal(montag("2026-12-14"), "2026-12-14");
});
