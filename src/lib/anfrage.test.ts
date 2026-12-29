import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonLesen } from "./anfrage.ts";

const anfrage = (body: BodyInit | null) => new Request("http://localhost/", { method: "POST", body, duplex: "half" } as RequestInit);

test("Anfrage lesen: JSON, Umlaute über zwei Teile, leer und kaputt", async () => {
  assert.deepEqual(await jsonLesen(anfrage('{"q":"Zürich"}'), 100), { q: "Zürich" });
  const bytes = new TextEncoder().encode('{"q":"Zürich"}'), mitten = bytes.indexOf(0xc3) + 1;
  const geteilt = new ReadableStream({ start(c) { c.enqueue(bytes.slice(0, mitten)); c.enqueue(bytes.slice(mitten)); c.close(); } });
  assert.deepEqual(await jsonLesen(anfrage(geteilt), 100), { q: "Zürich" });
  for (const falsch of [null, "", "{", "\u0000"]) assert.equal(await jsonLesen(anfrage(falsch), 100), null);
});

test("Zu grosse Anfragen ohne Längenangabe werden abgebrochen, nicht fertig gelesen", async () => {
  assert.equal((await jsonLesen(anfrage(`"${"x".repeat(98)}"`), 100) as string).length, 98, "genau die Grenze geht noch");
  assert.equal(await jsonLesen(anfrage(`"${"x".repeat(99)}"`), 100), undefined);
  let geliefert = 0, abgebrochen = false;
  const endlos = new ReadableStream({ pull(c) { geliefert++; c.enqueue(new Uint8Array(1000)); }, cancel() { abgebrochen = true; } });
  assert.equal(await jsonLesen(anfrage(endlos), 5000), undefined);
  assert.ok(abgebrochen && geliefert < 10, `${geliefert} Teile gelesen`);
});
