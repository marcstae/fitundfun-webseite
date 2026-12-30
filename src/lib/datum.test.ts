import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDateRange, formatDateRangeWithDays, formatZeitpunkt, isoToDateInput, lagerzeitFehler, tageBis } from "./datum.ts";

test("isoToDateInput: gespeicherte UTC-Mitternacht bleibt derselbe Kalendertag", () => {
  assert.equal(isoToDateInput("2027-02-06 00:00:00.000Z"), "2027-02-06");
  assert.equal(isoToDateInput(new Date("2027-02-13").toISOString()), "2027-02-13");
});

test("formatDateRange: gleiches Jahr", () => {
  assert.equal(formatDateRange("2026-01-31", "2026-02-07"), "31. Jan – 7. Feb 2026");
});

test("Lagerjahr und Zeitraum stimmen überein, auch bei historischen und jahresübergreifenden Lagern", () => {
  assert.equal(lagerzeitFehler(1999, "", ""), null);
  assert.equal(lagerzeitFehler(2027, "2026-12-28", "2027-01-03", true), null);
  assert.equal(lagerzeitFehler(2026, "2026-12-28", "2027-01-03"), null);
  assert.ok(lagerzeitFehler(2027.5, "", ""));
  assert.ok(lagerzeitFehler(2027, "", "", true));
  assert.ok(lagerzeitFehler(2027, "2027-01-01", ""));
  assert.ok(lagerzeitFehler(2027, "2027-01-08", "2027-01-01"));
  assert.ok(lagerzeitFehler(2028, "2027-01-01", "2027-01-08"));
});

test("formatDateRange: Jahreswechsel mit beiden Jahreszahlen", () => {
  assert.equal(
    formatDateRange("2025-12-28", "2026-01-03"),
    "28. Dez 2025 – 3. Jan 2026"
  );
});

test("Lagerpass nennt den gemeinsamen Monat einmal und zeigt Jahreswechsel an", () => {
  assert.equal(
    formatDateRangeWithDays("2027-02-06 00:00:00.000Z", "2027-02-13 00:00:00.000Z"),
    "Sa 6. – Sa 13. Februar"
  );
  assert.equal(formatDateRangeWithDays("2026-01-31", "2026-02-07"), "Sa 31. Jan – Sa 7. Feb");
  assert.equal(formatDateRangeWithDays("2026-12-26", "2027-01-02"), "Sa 26. Dez 2026 – Sa 2. Jan 2027");
});

test("tageBis: Zürcher Kalendertag, auch kurz vor Mitternacht", () => {
  const datum = "2027-02-06 00:00:00.000Z";
  // 5. Feb 2027, 23:30 in Zürich (22:30 UTC) ist noch «1 Tag vorher».
  assert.equal(tageBis(datum, new Date("2027-02-05T22:30:00Z")), 1);
  assert.equal(tageBis(datum, new Date("2027-02-06T08:00:00Z")), 0);
  assert.equal(tageBis(datum, new Date("2026-11-12T12:00:00Z")), 86);
  assert.equal(tageBis(datum, new Date("2027-02-14T12:00:00Z")), -8);
});

test("Zeitpunkte aus der Datenbank zeigen den Schweizer Tag, auch kurz nach Mitternacht", () => {
  assert.deepEqual(["2026-12-28 22:59:00.000Z", "2026-12-28 23:30:00.000Z", "2027-07-01 22:30:00.000Z"].map(formatZeitpunkt), ["Montag, 28. Dezember", "Dienstag, 29. Dezember", "Freitag, 2. Juli"]);
});
