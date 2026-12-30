import { test } from "node:test";
import assert from "node:assert/strict";
import { alterUnbekannt, backupArt, cronAusZeitplan, restoreErgebnis, zeitplanAusCron, type BackupStand, type Zeitplan } from "./zeitplan.ts";

test("Zeitplan: Cockpit-Einstellung und Cron ergeben hin und zurück dasselbe", () => {
  const faelle: [Zeitplan, string][] = [
    [{ rhythmus: "taeglich", uhrzeit: "03:00", wochentag: 0 }, "0 3 * * *"],
    [{ rhythmus: "taeglich", uhrzeit: "23:59", wochentag: 0 }, "59 23 * * *"],
    [{ rhythmus: "woechentlich", uhrzeit: "04:30", wochentag: 1 }, "30 4 * * 1"],
    [{ rhythmus: "aus", uhrzeit: "03:00", wochentag: 0 }, ""],
  ];
  for (const [zeitplan, cron] of faelle) {
    assert.equal(cronAusZeitplan(zeitplan), cron);
    assert.deepEqual(zeitplanAusCron(cron), zeitplan);
  }
});

test("Zeitplan: fremde oder ungültige Cron-Ausdrücke werden nicht als Cockpit-Zeitplan gelesen", () => {
  for (const cron of ["*/30 * * * *", "0 3 1 * *", "0 24 * * *", "60 3 * * *", "0 3 * * 7"]) {
    assert.equal(zeitplanAusCron(cron), null, cron);
  }
});

test("Wiederherstellung: nur die Meldung von PocketBase zu diesem Backup gilt als sicher", () => {
  const vorher: BackupStand = { backups: [], cron: "", behalten: 1, ort: "", laeuft: false, gestartet: "A", wiederhergestellt: "", fehlgeschlagen: "" };
  const nach = (jetzt: Partial<BackupStand>) => restoreErgebnis(vorher, { ...vorher, ...jetzt }, "x.zip");
  assert.equal(nach({ laeuft: true }), null, "läuft noch");
  assert.equal(nach({ laeuft: true, gestartet: "B" }), null, "Seite war seit einem früheren Neustart offen");
  assert.equal(nach({ gestartet: "B", wiederhergestellt: "x.zip" }), "ok");
  assert.equal(nach({ fehlgeschlagen: "x.zip" }), "fehler");
  const alt = { ...vorher, fehlgeschlagen: "x.zip" };
  assert.equal(restoreErgebnis(alt, alt, "x.zip"), "unklar", "Fehler eines früheren Versuchs");
  assert.equal(nach({ gestartet: "B" }), "unklar", "Neustart aus einem anderen Grund");
  assert.equal(nach({ gestartet: "B", wiederhergestellt: "anderes.zip" }), "unklar");
  assert.equal(nach({}), "unklar", "weder gestartet noch gescheitert");
  assert.equal(nach({ wiederhergestellt: "x.zip" }), "unklar", "Meldung stammt von einem früheren Mal");
});

test("Nur Dateien, die PocketBase selbst angelegt hat, gelten als Stand ihres Datums", () => {
  assert.deepEqual(["@auto_pb_backup_x.zip", "manuell_20260101.zip", "pb_backup_fitundfun_20261230.zip", "vor_wiederherstellung_x.zip", "hochgeladen_x.zip", "kopie von gestern.zip"].map(alterUnbekannt), [false, false, false, false, true, true]);
  assert.deepEqual(["hochgeladen_x.zip", "kopie von gestern.zip"].map(backupArt), ["Hochgeladen, Stand unbekannt", "Von Hand kopiert, Stand unbekannt"]);
});
