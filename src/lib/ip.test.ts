import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, loginHeader } from "./ip.ts";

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
