import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchneehoehe, letzteSchneemessung } from "./schnee.ts";

const jetzt = Date.parse("2027-02-01T10:00:00Z");
const messung = (vorMinuten: number, HS: number | null) => ({
  station_code: "TUM2", measure_date: new Date(jetzt - vorMinuten * 60_000).toISOString(), HS,
});

test("Nur gültige Messungen aus Val Miez zählen, unabhängig von Reihenfolge und Lücken", () => {
  const werte = [
    messung(30, 42.6), messung(0, null), messung(-30, 111), messung(0, -999), messung(0, Infinity),
    { ...messung(0, 91), station_code: "DAV2" }, { ...messung(0, 99), measure_date: "kaputt" },
    messung(180, 12), messung(150, 13), null,
  ];
  assert.deepEqual(letzteSchneemessung(werte, jetzt), { cm: 43, zeit: jetzt - 30 * 60_000 });
  assert.equal(letzteSchneemessung([messung(0, -0.4)], jetzt)?.cm, 0);
  assert.equal(letzteSchneemessung([messung(211, 45)], jetzt), null);
  assert.equal(letzteSchneemessung([], jetzt), null);
  assert.equal(letzteSchneemessung({}, jetzt), null);
});

test("Auch der erste Besuch nach einer Pause bekommt den neuen Stand, Ausfälle überbrücken höchstens 210 Minuten", async (t) => {
  let zeit = jetzt;
  t.mock.method(Date, "now", () => zeit);
  let antwort = () => Response.json([messung(0, 66)]);
  const abruf = t.mock.method(globalThis, "fetch", async () => antwort());
  assert.equal((await getSchneehoehe()).messung?.cm, 66);
  zeit += 60 * 60_000;
  antwort = () => Response.json([messung(-60, 71)]);
  const beide = await Promise.all([getSchneehoehe(), getSchneehoehe()]);
  assert.deepEqual(beide.map((s) => s.messung?.cm), [71, 71]);
  assert.equal(beide[0].aktualisierenAb, zeit + 30 * 60_000);
  assert.equal(abruf.mock.callCount(), 2);
  zeit += 30 * 60_000;
  antwort = () => Response.json([messung(0, 66)]);
  assert.equal((await getSchneehoehe()).messung?.cm, 71);
  t.mock.method(console, "warn", () => {});
  antwort = () => new Response(null, { status: 503 });
  zeit += 180 * 60_000;
  const ausfall = await getSchneehoehe();
  assert.equal(ausfall.messung?.cm, 71);
  assert.equal(ausfall.aktualisierenAb, zeit + 1);
  zeit++;
  assert.equal((await getSchneehoehe()).messung, null);
});
