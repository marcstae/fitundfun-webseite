// Backup durch und durch, gegen die Test-PocketBase (:8091) mit Datenkopie und next start (:3100).
// Zugriff, Inhalt (Statistik, Daten, Dateien), Wiederherstellung samt Sicherheitsbackup, Website-Cache,
// Upload, ungültige Dateien, Zeitplan, Löschen.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Arbeitsordner der Testumgebung (tests/umgebung.sh): Datenkopie, Wegwerf-Konten, Logs, Screenshots.
const S = process.env.TEST_DIR ?? fileURLToPath(new URL("../.test", import.meta.url));
const P = "http://127.0.0.1:8091";
const W = "http://localhost:3100";
const lies = (f) => readFileSync(join(S, f), "utf8").trim();
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DB = join(S, "pb_data/data.db");
const sql = (q, db = DB) => execFileSync("sqlite3", [db, q], { encoding: "utf8" }).trim();
const arbeit = mkdtempSync(join(tmpdir(), "backup-test-"));
let token = lies("ed-token");
const fehler = [];
async function pruefe(name, fn) {
  try { await fn(); log("✔", name); } catch (e) { fehler.push(name); log("✘", name, "—", e.message.split("\n")[0]); }
}

const api = (pfad, optionen = {}) => fetch(P + pfad, { ...optionen, headers: { Authorization: token, ...(optionen.headers || {}) } });
const stand = async () => (await api("/api/backup")).json();
/** Datenstand eines pb_data-Ordners (ohne Statistik), wie beim Deploy-Vergleich. */
function datenstand(ordner) {
  const ziel = join(arbeit, `stand-${Math.random().toString(36).slice(2)}.txt`);
  execFileSync("python3", [fileURLToPath(new URL("../scripts/datenstand.py", import.meta.url)), ordner, ziel], { encoding: "utf8" });
  return readFileSync(ziel, "utf8");
}
const statistik = (db = DB) => sql("select count(*) || '|' || coalesce(sum(length(besucher)), 0) from statistik", db);
const beacon = (ip, pfad) => fetch(`${W}/api/statistik`, { method: "POST", headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "cf-connecting-ip": ip, "cf-ipcountry": "CH" }, body: JSON.stringify({ pfad, referrer: "" }) });
async function herunterladen(name) {
  const dateiToken = (await (await api("/api/files/token", { method: "POST" })).json()).token;
  const r = await fetch(`${P}/api/backup/${encodeURIComponent(name)}?token=${dateiToken}`);
  assert.equal(r.status, 200, `Download ${name}`);
  assert.match(r.headers.get("cache-control") || "", /no-store/);
  const zip = join(arbeit, name);
  writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
  const ordner = join(arbeit, name.replace(/\.zip$/, ""));
  execFileSync("unzip", ["-q", "-o", zip, "-d", ordner]);
  return { zip, ordner };
}
/** Eine Wiederherstellung meldet die Familien ab: neue Kennung in lagerpasswort, sonst ist alles gleich. */
const ohneZugang = (text) => text.replace(/^inhalt lagerpasswort .*$/m, "");
const passwortHash = (db) => sql("select password_hash, passwort from lagerpasswort", db);
async function warteAufNeustart(vorher, ms = 90000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    await sleep(1000);
    try { const s = await stand(); if (s.gestartet && s.gestartet !== vorher) return s; } catch {}
  }
  throw new Error("PocketBase nicht neu gestartet");
}
const seiteText = async (pfad) => (await fetch(W + pfad, { cache: "no-store" })).text();

try {
  // ---- Zugriff ----
  await pruefe("Zugriff: ohne Anmeldung 401, Familienkonto 403, Download ohne/mit falschem Token 403", async () => {
    const ohne = (pfad, o = {}) => fetch(P + pfad, o).then((r) => r.status);
    assert.equal(await ohne("/api/backup"), 401);
    assert.equal(await ohne("/api/backup", { method: "POST" }), 401);
    assert.equal(await ohne("/api/backup/x.zip", { method: "DELETE" }), 401);
    assert.equal(await ohne("/api/backup/x.zip/wiederherstellen", { method: "POST" }), 401);
    assert.equal(await ohne("/api/backup/hochladen", { method: "POST" }), 401);
    assert.equal(await ohne("/api/backup/zeitplan", { method: "PUT" }), 401);
    const fam = sql("select email from users where rolle='familie'");
    const famToken = (await (await fetch(`${P}/api/collections/users/auth-with-password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identity: fam, password: lies("fam-secret") }) })).json()).token;
    assert.ok(famToken, "Familienkonto meldet sich an");
    assert.equal(await ohne("/api/backup", { headers: { Authorization: famToken } }), 403);
    assert.equal(await ohne("/api/backup/x.zip"), 403);
    assert.equal(await ohne("/api/backup/x.zip?token=falsch"), 403);
  });
  await pruefe("Ungültige Namen (Pfad, kein .zip) → 400", async () => {
    for (const name of ["..%2Fdata.db", "x.txt", "%2E%2E%2Fx.zip", ".versteckt.zip"]) {
      assert.equal((await api(`/api/backup/${name}`, { method: "DELETE" })).status, 400, name);
    }
  });

  // ---- Ausgangslage: Statistik-Ereignisse ----
  for (let i = 1; i <= 3; i++) await beacon(`198.51.100.${i}`, "/lager");
  await sleep(800);
  const statistikB1 = statistik();
  assert.ok(Number(statistikB1.split("|")[0]) >= 3, "Statistik vorhanden");
  // Wert aus der Datenkopie (leer oder schon gesetzt); nach dem Backup auf einen anderen ändern.
  const aufbewahrungB1 = sql("select coalesce(statistik_aufbewahrung, '') from einstellungen");

  // ---- Backup anlegen und Inhalt prüfen ----
  let b1;
  await pruefe("«Jetzt sichern» legt ein Backup an, es steht in der Liste", async () => {
    const r = await api("/api/backup", { method: "POST" });
    assert.equal(r.status, 200);
    b1 = (await r.json()).name;
    assert.match(b1, /^manuell_\d{8}_\d{6}_[a-z2-9]{4}\.zip$/);
    const s = await stand();
    const eintrag = s.backups.find((b) => b.name === b1);
    assert.ok(eintrag && eintrag.groesse > 100000, `${b1} in der Liste`);
  });
  const standB1 = datenstand(join(S, "pb_data"));
  await pruefe("Datenvergleich (wie beim Deploy) meldet jede geänderte und jede neue Spalte", async () => {
    const kopie = join(arbeit, "vergleich");
    execFileSync("cp", ["-Rp", join(S, "pb_data"), kopie]);
    const vorher = datenstand(kopie).split("\n");
    // statistik_aufbewahrung war früher vom Vergleich ausgenommen; eine neue Spalte steht für eine Migration.
    sql("update einstellungen set statistik_aufbewahrung = 'x' || coalesce(statistik_aufbewahrung, ''); update lagerpasswort set passwort = passwort || 'x'; alter table links add column neu text default 'n'", join(kopie, "data.db"));
    const nachher = datenstand(kopie).split("\n");
    const anders = nachher.filter((z) => !vorher.includes(z)).map((z) => z.split(" ")[1]);
    assert.deepEqual(anders.sort(), ["einstellungen.statistik_aufbewahrung", "lagerpasswort", "links.neu"]);
    // Vor Migration 46 stand das Lagerpasswort im Klartext in einer Zeile. nie als eigene, per Wörterbuch umkehrbare Prüfsumme.
    assert.ok(!nachher.some((z) => z.startsWith("inhalt lagerpasswort.")), "keine Prüfsumme nur über das Lagerpasswort");
  });
  let inhaltB1;
  await pruefe("Backup enthält Statistik, alle Daten und alle Dateien (identisch mit dem Live-Stand)", async () => {
    inhaltB1 = await herunterladen(b1);
    assert.equal(statistik(join(inhaltB1.ordner, "data.db")), statistikB1, "Statistik im Backup");
    assert.equal(sql("select count(*) from pragma_table_info('einstellungen') where name='statistik_aufbewahrung'", join(inhaltB1.ordner, "data.db")), "1");
    assert.equal(datenstand(inhaltB1.ordner), standB1, "Daten und Dateien");
  });

  // ---- Änderungen nach dem Backup ----
  for (let i = 4; i <= 5; i++) await beacon(`198.51.100.${i}`, "/kontakt");
  const kontakt = sql("select id from seiten where slug='kontakt'");
  const editor = (m, pfad, body) => api(pfad, { method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const seitenR = kontakt
    ? await editor("PATCH", `/api/collections/seiten/records/${kontakt}`, { titel: "Nach dem Backup", vorher: JSON.stringify({ titel: sql("select titel from seiten where slug='kontakt'") }) })
    : await editor("POST", "/api/collections/seiten/records", { slug: "kontakt", titel: "Nach dem Backup" });
  assert.equal(seitenR.status, 200, "Kontakt geändert");
  assert.equal((await editor("POST", "/api/collections/links/records", { titel: "Link nach dem Backup", url: "https://example.com/nach", sort: 99 })).status, 200);
  const einst = sql("select id from einstellungen limit 1");
  assert.equal((await editor("PATCH", `/api/collections/einstellungen/records/${einst}`, { statistik_aufbewahrung: aufbewahrungB1 === "1" ? "2" : "1", vorher: JSON.stringify({ statistik_aufbewahrung: aufbewahrungB1 }) })).status, 200);
  await fetch(`${W}/api/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: lies("rev-secret") }) });
  await sleep(800);
  assert.match(await seiteText("/kontakt"), /Nach dem Backup/, "Änderung öffentlich sichtbar");
  const statistikNach = statistik();
  const standNach = datenstand(join(S, "pb_data"));

  // ---- Wiederherstellen ----
  let sicherheit;
  await pruefe("Wiederherstellen: exakt der Stand des Backups (Daten, Dateien, Statistik, Einstellungen)", async () => {
    const davor = await stand();
    const bekannt = new Set(davor.backups.map((b) => b.name));
    assert.equal((await api(`/api/backup/${encodeURIComponent(b1)}/wiederherstellen`, { method: "POST" })).status, 204);
    const neu = await warteAufNeustart(davor.gestartet);
    assert.equal(neu.wiederhergestellt, b1, "PocketBase meldet den Erfolg");
    assert.equal(ohneZugang(datenstand(join(S, "pb_data"))), ohneZugang(standB1));
    assert.equal(passwortHash(), passwortHash(join(inhaltB1.ordner, "data.db")), "Lagerpasswort aus dem Backup");
    assert.notEqual(datenstand(join(S, "pb_data")), standB1, "Familien abgemeldet");
    assert.equal(statistik(), statistikB1);
    assert.equal(sql("select count(*) from links where titel='Link nach dem Backup'"), "0");
    assert.equal(sql("select coalesce(statistik_aufbewahrung, '') from einstellungen"), aufbewahrungB1);
    // Das eben entstandene, nicht ein älteres aus früheren Läufen.
    sicherheit = neu.backups.find((b) => b.name.startsWith("vor_wiederherstellung_") && !bekannt.has(b.name))?.name;
    assert.ok(sicherheit, "Sicherheitsbackup in der Liste");
  });
  await pruefe("Sicherheitsbackup enthält den Stand direkt vor der Wiederherstellung", async () => {
    const s = await herunterladen(sicherheit);
    assert.equal(statistik(join(s.ordner, "data.db")), statistikNach);
    assert.equal(datenstand(s.ordner), standNach);
  });
  await pruefe("Website zeigt sofort den wiederhergestellten Stand (Cache beim Start verworfen)", async () => {
    assert.doesNotMatch(await seiteText("/kontakt"), /Nach dem Backup/, "Website zeigt noch den alten Stand");
    assert.match(readFileSync(join(S, "pb.log"), "utf8"), /Website-Cache nach dem Start verworfen \(200\)/);
  });
  await pruefe("Nach dem Wiederherstellen: Anmeldung der Lagerleitung gilt, Familienkonto und Statistik funktionieren", async () => {
    assert.equal((await api("/api/backup")).status, 200);
    const fam = sql("select email from users where rolle='familie'");
    const r = await fetch(`${P}/api/collections/users/auth-with-password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identity: fam, password: lies("fam-secret") }) });
    assert.equal(r.status, 200, "Familienkonto");
    const vor = Number(statistik().split("|")[0]);
    await beacon("198.51.100.9", "/");
    await sleep(800);
    assert.equal(Number(statistik().split("|")[0]), vor + 1, "Zählung läuft weiter");
  });

  // ---- Upload ----
  let hochgeladen;
  await pruefe("Upload: Sicherheitsbackup hochladen und wiederherstellen ergibt wieder den Stand davor", async () => {
    const form = new FormData();
    form.append("datei", new Blob([readFileSync(join(arbeit, sicherheit))], { type: "application/zip" }), sicherheit);
    const r = await api("/api/backup/hochladen", { method: "POST", body: form });
    assert.equal(r.status, 200);
    hochgeladen = (await r.json()).name;
    assert.match(hochgeladen, /^hochgeladen_\d{8}_\d{6}_[a-z2-9]{4}\.zip$/);
    const vorher = (await stand()).gestartet;
    assert.equal((await api(`/api/backup/${encodeURIComponent(hochgeladen)}/wiederherstellen`, { method: "POST" })).status, 204);
    await warteAufNeustart(vorher);
    assert.equal(ohneZugang(datenstand(join(S, "pb_data"))), ohneZugang(standNach));
    assert.equal(statistik(), statistikNach);
  });
  await pruefe("Upload ohne .zip → 400; ohne Datei → 400", async () => {
    const form = new FormData();
    form.append("datei", new Blob(["kein zip"], { type: "text/plain" }), "notiz.txt");
    assert.equal((await api("/api/backup/hochladen", { method: "POST", body: form })).status, 400);
    assert.equal((await api("/api/backup/hochladen", { method: "POST", body: new FormData() })).status, 400);
  });
  await pruefe("Kaputtes Backup (Zip ohne PocketBase-Daten): Wiederherstellung scheitert, Daten unverändert, PocketBase läuft", async () => {
    writeFileSync(join(arbeit, "notiz.txt"), "kein Backup");
    execFileSync("zip", ["-q", "-j", join(arbeit, "kaputt.zip"), join(arbeit, "notiz.txt")]);
    const form = new FormData();
    form.append("datei", new Blob([readFileSync(join(arbeit, "kaputt.zip"))], { type: "application/zip" }), "kaputt.zip");
    const name = (await (await api("/api/backup/hochladen", { method: "POST", body: form })).json()).name;
    const vor = datenstand(join(S, "pb_data"));
    const r = await api(`/api/backup/${encodeURIComponent(name)}/wiederherstellen`, { method: "POST" });
    log("    Antwort auf die Wiederherstellung:", r.status);
    // Warten, bis PocketBase das Scheitern meldet (backup.pb.js), statt einer festen Pause: beweist auch den Versuch.
    const start = Date.now();
    while (!readFileSync(join(S, "pb.log"), "utf8").includes(`Wiederherstellung von ${name} fehlgeschlagen`) && Date.now() - start < 30000) await sleep(200);
    assert.ok(readFileSync(join(S, "pb.log"), "utf8").includes(`Wiederherstellung von ${name} fehlgeschlagen`), "Scheitern im PocketBase-Log");
    assert.equal((await fetch(`${P}/api/health`)).status, 200, "PocketBase läuft");
    assert.equal((await stand()).fehlgeschlagen, name, "PocketBase meldet das Scheitern");
    assert.equal(datenstand(join(S, "pb_data")), vor, "Daten unverändert");
    assert.equal(statistik(), statistikNach);
    assert.equal((await api(`/api/backup/${encodeURIComponent(name)}`, { method: "DELETE" })).status, 204);
  });

  // ---- Zeitplan ----
  await pruefe("Zeitplan: gültig gespeichert, ungültig abgelehnt (Cron, Anzahl)", async () => {
    const vorher = await stand();
    const put = (body) => api("/api/backup/zeitplan", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.status);
    assert.equal(await put({ cron: "15 2 * * 0", behalten: 5 }), 200);
    const s = await stand();
    assert.deepEqual([s.cron, s.behalten], ["15 2 * * 0", 5]);
    for (const falsch of [{ cron: "*/5 * * * *", behalten: 5 }, { cron: "0 3 * * *", behalten: 0 }, { cron: "0 3 * * *", behalten: 61 }, { cron: "0 24 * * *", behalten: 5 }, { cron: 3, behalten: 5 }]) {
      assert.equal(await put(falsch), 400, JSON.stringify(falsch));
    }
    assert.equal(await put({ cron: "", behalten: 5 }), 200, "aus");
    assert.equal(await put({ cron: vorher.cron, behalten: vorher.behalten }), 200);
  });

  // ---- Gleichzeitig ----
  await pruefe("Drei «Jetzt sichern» gleichzeitig: mindestens eines gelingt, die anderen melden «bereits», nie ein anderer Fehler", async () => {
    const rs = await Promise.all([1, 2, 3].map(() => api("/api/backup", { method: "POST" })));
    const antworten = await Promise.all(rs.map(async (r) => ({ status: r.status, text: await r.text() })));
    assert.ok(antworten.some((a) => a.status === 200), "eines gelingt");
    const namen = antworten.filter((a) => a.status === 200).map((a) => JSON.parse(a.text).name);
    assert.equal(new Set(namen).size, namen.length, `verschiedene Namen: ${namen}`);
    for (const a of antworten) if (a.status !== 200) assert.match(a.text, /bereits ein Backup/, `${a.status} ${a.text.slice(0, 200)}`);
    // Die neuen Backups wieder weg, damit die Liste wie vorher ist.
    for (const n of namen) assert.equal((await api(`/api/backup/${encodeURIComponent(n)}`, { method: "DELETE" })).status, 204);
    log(`  (${antworten.filter((a) => a.status !== 200).length} von 3 abgewiesen)`);
  });

  // ---- Löschen ----
  await pruefe("Löschen: vorhandenes 204, unbekanntes 404", async () => {
    assert.equal((await api(`/api/backup/${encodeURIComponent(hochgeladen)}`, { method: "DELETE" })).status, 204);
    assert.equal((await api(`/api/backup/${encodeURIComponent(hochgeladen)}`, { method: "DELETE" })).status, 404);
    assert.ok(!(await stand()).backups.some((b) => b.name === hochgeladen));
  });
} catch (e) {
  fehler.push(`Abbruch: ${e.message}`);
  log("✘ Abbruch:", e.message);
} finally {
  rmSync(arbeit, { recursive: true, force: true });
}
log(fehler.length ? `\n${fehler.length} FEHLER:\n- ${fehler.join("\n- ")}` : "\nALLE BACKUP-TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
