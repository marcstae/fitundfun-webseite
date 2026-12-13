import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("Statistik: ohne verlässliche Aufbewahrung keine Löschung", () => {
  const code = readFileSync(new URL("../../../pb/pb_hooks/statistik.js", import.meta.url), "utf8");
  let geloescht = 0;
  const $app = {
    findRecordsByFilter: () => [{ getString: () => "" }],
    db: () => ({ newQuery: () => ({ bind: () => ({ execute: () => ({ rowsAffected: () => ++geloescht }) }) }) }),
  };
  const bereinigen = runInNewContext(code + "\naufraeumen", { $app, module: {} });
  for (const lesen of [
    () => { throw Error("Datenbank"); },
    () => [],
    () => [{ getString: () => "" }, { getString: () => "unbegrenzt" }],
    () => [{ getString: () => "unbekannt" }],
  ]) {
    $app.findRecordsByFilter = lesen;
    assert.throws(bereinigen);
  }
  $app.findRecordsByFilter = () => [{ getString: () => "unbegrenzt" }];
  bereinigen();
  assert.equal(geloescht, 0);
  $app.findRecordsByFilter = () => [{ getString: () => "" }];
  bereinigen();
  assert.equal(geloescht, 1);
});
