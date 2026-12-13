import { test } from "node:test";
import assert from "node:assert/strict";
import { langzeit, letzte48, tagesnamen, anteile, heatmap, saisonKurven, verlauf } from "./auswertung.ts";
import { montag, veraenderung } from "./zeitraum.ts";

test("verlauf: Lücken mit 0 füllen; über 60 Tage Wochen ab Montag", () => {
  const tage = [
    { tag: "2027-01-05", besucher: 3, downloads: 1 },
    { tag: "2027-01-07", besucher: 2, downloads: 4 },
  ];
  const kurz = verlauf(tage, "2027-01-04", "2027-01-10");
  assert.equal(kurz.length, 7);
  assert.deepEqual(kurz.map((b) => b.besucher), [0, 3, 0, 2, 0, 0, 0]);

  const lang = verlauf(tage, "2026-10-01", "2027-01-10"); // Do bis So: 102 Tage
  assert.equal(lang[0].von, "2026-10-01");
  assert.equal(lang[0].bis, "2026-10-04"); // erste, angebrochene Woche bis Sonntag
  assert.equal(lang[1].von, "2026-10-05"); // Montag
  const woche = lang.find((b) => b.von === "2027-01-04");
  assert.deepEqual(woche, { von: "2027-01-04", bis: "2027-01-10", besucher: 5, seitenaufrufe: 0, downloads: 5, freischaltungen: 0, handy: 0 });
  assert.equal(lang.reduce((s, b) => s + b.downloads, 0), 5);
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
    { tag: "2027-01-11", stunde: 18, besucher: 3 }, // Montag 19 Uhr
    { tag: "2027-07-12", stunde: 18, besucher: 2 }, // Montag 20 Uhr (Sommerzeit)
    { tag: "2027-01-17", stunde: 23, besucher: 1 }, // Sonntag 0 Uhr (Schweizer Datum)
  ]);
  assert.equal(r[0][19], 3);
  assert.equal(r[0][20], 2);
  assert.equal(r[6][0], 1);
  assert.equal(r.flat().reduce((a, b) => a + b), 6);
});

test("montag und langzeit: Tage bis 60, darüber Wochen mit eindeutigen Besuchern der Woche", () => {
  assert.equal(montag("2026-12-08"), "2026-12-07");
  assert.equal(montag("2026-12-13"), "2026-12-07");
  assert.equal(montag("2026-12-14"), "2026-12-14");
  const tage = [{ tag: "2026-12-08", besucher: 3, downloads: 1 }, { tag: "2026-12-09", besucher: 3, downloads: 0 }];
  const kurz = langzeit({ tage, wochen: [] }, "2026-12-07", "2026-12-13");
  assert.deepEqual(kurz.map((p) => p.besucher), [0, 3, 3, 0, 0, 0, 0]);
  // Dieselben 3 Personen an zwei Tagen: Woche zählt 3, nicht 6.
  const lang = langzeit({ tage, wochen: [{ montag: "2026-12-07", besucher: 3, downloads: 1 }] }, "2026-10-01", "2026-12-13");
  assert.deepEqual(lang.find((p) => p.von === "2026-12-07"), { von: "2026-12-07", bis: "2026-12-13", besucher: 3, downloads: 1 });
});

test("tagesnamen: zu jeder Stunde «Heute», nie zwei Namen (oder Name und «jetzt») näher als 12 Stunden", () => {
  for (let h = 0; h < 24; h++) {
    for (const monat of [0, 6]) {
      const { namen, jetzt } = tagesnamen(letzte48([], new Date(Date.UTC(2026, monat, 8, h, 30))));
      const wann = `${h}:30 UTC, Monat ${monat + 1}`;
      assert.equal(namen.at(-1)?.name, "Heute", wann);
      assert.ok(namen.some((n) => n.name === "Gestern"), wann);
      assert.equal(jetzt, !namen.at(-1)!.rechts, `${wann}: entweder «jetzt» oder «Heute» rechts`);
      namen.forEach((n, i) => {
        if (!n.rechts) assert.ok((namen[i + 1]?.von ?? 48) - n.von >= 12, `${wann}: ${n.name} zu knapp`);
      });
    }
  }
});

test("letzte48: 48 Stunden bis jetzt, Schweizer Zeit, «Heute»/«Gestern», Werte an der richtigen Stunde", () => {
  const jetzt = new Date("2026-12-08T13:20:00Z"); // 14:20 Uhr in Zürich
  const s = letzte48([{ stunde: "2026-12-08 13", besucher: 4, downloads: 1 }, { stunde: "2026-12-07 23", besucher: 2, downloads: 0 }], jetzt);
  assert.equal(s.length, 48);
  assert.deepEqual(s.at(-1), { tag: "2026-12-08", stunde: 14, tagName: "Heute", label: "Heute 14–15 Uhr", besucher: 4, downloads: 1 });
  assert.equal(s.find((x) => x.besucher === 2)?.label, "Heute 0–1 Uhr", "23 UTC = 0 Uhr Schweizer Zeit");
  assert.equal(s[0].label, "Vorgestern 15–16 Uhr");
  assert.equal(s.filter((x) => x.tagName === "Gestern").length, 24);
});
