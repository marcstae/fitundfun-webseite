import { test } from "node:test";
import assert from "node:assert/strict";

// Muss vor dem Modul-Import gesetzt sein: family-access liest die Env beim Laden.
process.env.FAMILY_ACCESS_SECRET = "test-geheimnis-nur-fuer-den-server";

const familyAccess = await import("./family-access.ts");

test("Passwort-Hash: richtig/falsch", async () => {
  const hash = await familyAccess.hashLagerpasswort("TestPasswort123");
  assert.equal(await familyAccess.pruefeLagerpasswortHash("TestPasswort123", hash), true);
  assert.equal(await familyAccess.pruefeLagerpasswortHash("falsch", hash), false);
  assert.equal(await familyAccess.pruefeLagerpasswortHash("", hash), false);
});

test("Passwort-Hash: manipulierte Werte werden abgelehnt", async () => {
  assert.equal(await familyAccess.pruefeLagerpasswortHash("x", "kaputt"), false);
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
