import { test } from "node:test";
import assert from "node:assert/strict";

// Muss vor dem Modul-Import gesetzt sein: family-access liest die Env beim Laden.
process.env.FAMILY_ACCESS_SECRET = "test-geheimnis-nur-fuer-den-server";

const familyAccess = await import("./family-access.ts");
const { loginHeader } = await import("./pb.ts");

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

test("Passwort-Hash: richtig/falsch", async () => {
  const hash = await familyAccess.hashLagerpasswort("TestPasswort123");
  assert.equal(await familyAccess.pruefeLagerpasswortHash("TestPasswort123", hash), true);
  assert.equal(await familyAccess.pruefeLagerpasswortHash("falsch", hash), false);
  assert.equal(await familyAccess.pruefeLagerpasswortHash("", hash), false);
});

test("Passwort-Hash: manipulierte Werte werden abgelehnt", async () => {
  assert.equal(await familyAccess.pruefeLagerpasswortHash("x", "kaputt"), false);
});

test("clientIp: CF-Connecting-IP (von Cloudflare gesetzt) hat Vorrang vor gefälschten Headern", () => {
  const h = new Headers({ "cf-connecting-ip": "203.0.113.7", "x-real-ip": "10.0.0.5", "x-forwarded-for": "1.2.3.4" });
  assert.equal(familyAccess.clientIp(h), "203.0.113.7");
});

test("clientIp: X-Real-IP hat Vorrang vor X-Forwarded-For", () => {
  const h = new Headers({ "x-real-ip": "10.0.0.5", "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
  assert.equal(familyAccess.clientIp(h), "10.0.0.5");
});

test("clientIp: Fallback auf ersten X-Forwarded-For-Eintrag", () => {
  const h = new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
  assert.equal(familyAccess.clientIp(h), "1.2.3.4");
});

test("clientIp: ohne Header 'unknown'", () => {
  assert.equal(familyAccess.clientIp(new Headers()), "unknown");
});

test("Rate-Limit: 10 erlaubt, 11. blockiert", () => {
  for (let i = 0; i < 10; i++) familyAccess.recordUnlockFailure("test-ip");
  assert.equal(familyAccess.unlockAttemptAllowed("test-ip"), false);
});

test("Rate-Limit: andere IP bleibt unberührt", () => {
  for (let i = 0; i < 10; i++) familyAccess.recordUnlockFailure("andere-ip");
  assert.equal(familyAccess.unlockAttemptAllowed("ganz-andere-ip"), true);
});

test("Freischalten: reservierter und wieder freigegebener Versuch zählt nicht", () => {
  const ip = "198.51.100.77";
  for (let i = 0; i < 9; i++) familyAccess.recordUnlockFailure(ip);
  assert.equal(familyAccess.unlockAttemptAllowed(ip), true);
  // Gleichzeitige Anfragen: jede reserviert vor der Prüfung, die zehnte füllt das Limit.
  familyAccess.recordUnlockFailure(ip);
  assert.equal(familyAccess.unlockAttemptAllowed(ip), false, "elfte gleichzeitige Anfrage blockiert");
  // Richtiges Passwort oder technischer Fehler gibt den Versuch zurück.
  familyAccess.releaseUnlockAttempt(ip);
  assert.equal(familyAccess.unlockAttemptAllowed(ip), true);
});

test("Rate-Limit: wechselnde (gefälschte) IPs stossen an das globale Limit", () => {
  // Bisher 29 gezählte Fehlversuche (20 + 10 reserviert − 1 freigegeben); mit 20 weiteren ist das
  // globale Maximum von 50 knapp nicht erreicht, mit 21 genau erreicht.
  for (let i = 0; i < 20; i++) familyAccess.recordUnlockFailure(`10.0.0.${i}`);
  assert.equal(familyAccess.unlockAttemptAllowed("nie-gesehene-ip"), true);
  familyAccess.recordUnlockFailure("10.0.0.20");
  assert.equal(familyAccess.unlockAttemptAllowed("nie-gesehene-ip"), false);
});
