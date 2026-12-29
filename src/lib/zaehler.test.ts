import { test } from "node:test";
import assert from "node:assert/strict";
import { zuViele } from "./zaehler.ts";

const adresse = (i: number) => `2001:db8::${i.toString(16)}`;

test("Wechselnde IPv6-Adressen desselben Anschlusses umgehen die Grenze nicht", () => {
  const durch = Array.from({ length: 100 }, (_, i) => zuViele("a", adresse(i), 30)).filter((gesperrt) => !gesperrt);
  assert.equal(durch.length, 30);
  assert.equal(zuViele("a", "203.0.113.1", 30), false, "andere Anschlüsse bleiben frei");
});

test("Viele fremde Einträge heben eine Sperre nicht auf", () => {
  const fremde = (von: number, bis: number) => { for (let i = von; i < bis; i++) zuViele("c", `10.0.${i >> 8}.${i & 255}`, 30); };
  fremde(0, 4900);
  for (let i = 0; i < 31; i++) zuViele("b", "203.0.113.5", 30);
  fremde(4900, 5500); // über die Obergrenze von 5000
  assert.equal(zuViele("b", "203.0.113.5", 30), true);
});
