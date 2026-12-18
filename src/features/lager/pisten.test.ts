import assert from "node:assert/strict";
import { test } from "node:test";
import { getPistenbericht, pistenInBrigels } from "./pisten.ts";

const brigels = { facetId: "breil-brigels", numberSlopes: 23, numberSlopesOpen: 17, numberLifts: 12, numberLiftsOpen: 9 };
const bericht = (gebiet = brigels, pause = false) => ({
  content: [null, {
    type: "spotsanity_reports", plugin: { isOutOfSeason: pause },
    content: { items: { liftsAndSlopes: [{ ...brigels, facetId: "obersaxen-lumnezia", numberSlopesOpen: 12 }, gebiet] } },
  }],
});

test("Nur die Summen für Brigels zählen. Geschlossen ist ein gültiger Stand, fehlende Zahlen sind keiner", () => {
  assert.deepEqual(pistenInBrigels(bericht()), { pisten: 23, pistenOffen: 17, anlagen: 12, anlagenOffen: 9 });
  assert.equal(pistenInBrigels(bericht({ ...brigels, numberSlopesOpen: 0 }))?.pistenOffen, 0);
  for (const wert of [null, {}, bericht(brigels, true), bericht({ ...brigels, facetId: "anderes-gebiet" }),
    bericht({ ...brigels, numberSlopesOpen: 24 }), bericht({ ...brigels, numberLiftsOpen: -1 }),
    bericht({ ...brigels, numberLifts: 1.5 })]) {
    assert.equal(pistenInBrigels(wert), null);
  }
});

test("Nur während der veröffentlichten Lagertage in Zürich abrufen, alle fünf Minuten und ohne alte Zahlen bei Ausfall", async (t) => {
  const lager = { status: "veroeffentlicht" as const, datum_von: "2027-02-06", datum_bis: "2027-02-13" };
  let jetzt = Date.parse("2027-02-05T22:59:59.999Z");
  t.mock.method(Date, "now", () => jetzt);
  const laden = t.mock.method(globalThis, "fetch", async () => Response.json(bericht()));
  assert.equal(await getPistenbericht(lager), null);
  jetzt++;
  assert.equal(await getPistenbericht({ ...lager, status: "archiviert" }), null);
  assert.equal(await getPistenbericht({ ...lager, status: "entwurf" }), null);
  assert.equal(await getPistenbericht({ ...lager, datum_bis: "" }), null);
  assert.equal(laden.mock.callCount(), 0);
  const [a, b] = await Promise.all([getPistenbericht(lager), getPistenbericht(lager)]);
  assert.deepEqual(a, b);
  assert.equal(a?.zahlen?.anlagenOffen, 9);
  assert.equal(a?.aktualisierenAb, jetzt + 5 * 60_000);
  jetzt += 5 * 60_000 - 1;
  assert.deepEqual(await getPistenbericht(lager), a);
  assert.equal(laden.mock.callCount(), 1);
  t.mock.method(console, "warn", () => {});
  laden.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  jetzt++;
  assert.equal((await getPistenbericht(lager))?.zahlen, null);
  jetzt = Date.parse("2027-02-13T22:59:59.999Z");
  assert.equal((await getPistenbericht(lager))?.zahlen?.pistenOffen, 17);
  jetzt++;
  assert.equal(await getPistenbericht(lager), null);
  assert.equal(laden.mock.callCount(), 3);
});
