import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDateRange, formatDateRangeWithDays, isoToDateInput, tageBis } from "./datum.ts";

test("isoToDateInput: gespeicherte UTC-Mitternacht bleibt derselbe Kalendertag", () => {
  assert.equal(isoToDateInput("2027-02-06 00:00:00.000Z"), "2027-02-06");
  assert.equal(isoToDateInput(new Date("2027-02-13").toISOString()), "2027-02-13");
});

test("formatDateRange: gleiches Jahr", () => {
  assert.equal(formatDateRange("2026-01-31", "2026-02-07"), "31. Jan – 7. Feb 2026");
});

test("formatDateRange: Jahreswechsel (bestehendes Format: Endjahr)", () => {
  assert.equal(
    formatDateRange("2025-12-28", "2026-01-03"),
    "28. Dez – 3. Jan 2026"
  );
});

test("formatDateRangeWithDays: Wochentage für Samstag-Lager", () => {
  assert.equal(
    formatDateRangeWithDays("2027-02-06 00:00:00.000Z", "2027-02-13 00:00:00.000Z"),
    "Sa 6. Februar – Sa 13. Februar 2027"
  );
});

test("tageBis: Zürcher Kalendertag, auch kurz vor Mitternacht", () => {
  const datum = "2027-02-06 00:00:00.000Z";
  // 5. Feb 2027, 23:30 in Zürich (22:30 UTC) ist noch «1 Tag vorher».
  assert.equal(tageBis(datum, new Date("2027-02-05T22:30:00Z")), 1);
  assert.equal(tageBis(datum, new Date("2027-02-06T08:00:00Z")), 0);
  assert.equal(tageBis(datum, new Date("2026-11-12T12:00:00Z")), 86);
  assert.equal(tageBis(datum, new Date("2027-02-14T12:00:00Z")), -8);
});
