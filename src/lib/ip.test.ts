import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, loginHeader, netz } from "./ip.ts";

test("Cockpit-Login gibt nur eine gültige Cloudflare-IP an PocketBase weiter", () => {
  const h = new Headers({ "x-real-ip": "192.0.2.1", "x-forwarded-for": "192.0.2.2" });
  assert.deepEqual(loginHeader(h), {});
  for (const ip of ["198.51.100.3", "2001:db8::1"]) {
    h.set("cf-connecting-ip", ip);
    assert.deepEqual(loginHeader(h), { "CF-Connecting-IP": ip });
  }
  h.set("cf-connecting-ip", "192.0.2.1, 192.0.2.2");
  assert.deepEqual(loginHeader(h), {});
});

test("clientIp: CF-Connecting-IP (von Cloudflare gesetzt) hat Vorrang vor gefälschten Headern", () => {
  const h = new Headers({ "cf-connecting-ip": "203.0.113.7", "x-real-ip": "10.0.0.5", "x-forwarded-for": "1.2.3.4" });
  assert.equal(clientIp(h), "203.0.113.7");
});

test("clientIp: X-Real-IP hat Vorrang vor X-Forwarded-For", () => {
  const h = new Headers({ "x-real-ip": "10.0.0.5", "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
  assert.equal(clientIp(h), "10.0.0.5");
});

test("clientIp: Fallback auf ersten X-Forwarded-For-Eintrag", () => {
  const h = new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
  assert.equal(clientIp(h), "1.2.3.4");
});

test("clientIp: ohne Header 'unknown'", () => {
  assert.equal(clientIp(new Headers()), "unknown");
});

test("netz: ein IPv6-Anschluss zählt als einer, IPv4 bleibt einzeln", () => {
  const eins = netz("2001:db8:1:100::1");
  for (const ip of ["2001:db8:1:100:ffff:1:2:3", "2001:0DB8:0001:01ff::9", "2001:db8:1:1ab:0:0:0:1"]) assert.equal(netz(ip), eins, ip);
  for (const ip of ["2001:db8:1:200::1", "2001:db8:2:100::1", "::1"]) assert.notEqual(netz(ip), eins, ip);
  for (const ip of ["203.0.113.7", "::ffff:203.0.113.7", "unknown", ""]) assert.equal(netz(ip), ip);
});
