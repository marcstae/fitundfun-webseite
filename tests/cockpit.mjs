// Nur nach tests/umgebung.sh. Keine Browser-Tokens oder personenbezogenen Daten im Testbericht.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const S = process.env.TEST_DIR;
const W = "http://localhost:3100";
const P = "http://127.0.0.1:8091";
const lies = (datei) => readFileSync(join(S, datei), "utf8").trim();
const sql = (q) => execFileSync("sqlite3", ["-readonly", join(S, "pb_data/data.db"), q], { encoding: "utf8" }).trim();
const headers = { Cookie: lies("ed-cookie"), Origin: W, "X-Cockpit": "1", "Content-Type": "application/json" };
const senden = (ziel, daten, extra = {}) => fetch(W + "/api/cockpit/" + ziel, {
  headers: { ...headers, ...extra }, method: "POST", body: JSON.stringify(daten),
});

assert.equal((await senden("sortieren", {}, { Cookie: "" })).status, 401);
assert.equal((await senden("sortieren", {}, { Origin: "https://example.invalid" })).status, 403);
assert.equal((await senden("sortieren", {}, { "X-Cockpit": "" })).status, 403);
assert.equal((await senden("users", {})).status, 404);
assert.equal((await fetch(W + "/api/cockpit/backup", { headers })).status, 200);
console.log("✔ Cockpit prüft Sitzung, Herkunft und erlaubte Aktion");

const passwort = P + "/api/cockpit/lagerpasswort";
assert.equal((await fetch(passwort)).status, 401);
const res = await fetch(passwort, { headers: { Authorization: lies("ed-token") } });
const klar = lies("lager-pw");
const gespeichert = sql("select passwort from lagerpasswort limit 1");
assert.ok(gespeichert && !gespeichert.includes(klar));
assert.ok((await res.json()).passwort === klar);
console.log("✔ Lagerpasswort verschlüsselt gespeichert und für die Lagerleitung lesbar");

const [id, datei] = sql("select d.id,d.datei from dokumente d join lager l on l.id=d.lager where d.sensibel=1 and l.status!='entwurf' limit 1").split("|");
assert.ok(datei);
for (const alias of ["dokumente", "dokumente_intern"]) {
  const url = W + "/api/download/" + alias + "/" + id + "/alt.pdf";
  assert.equal((await fetch(url, { method: "HEAD", redirect: "manual" })).status, 303);
  assert.equal((await fetch(url, { method: "HEAD", headers })).status, 200);
}
assert.equal((await fetch(P + "/api/files/dokumente/" + id + "/" + datei)).status, 404);
console.log("✔ Alte und neue Downloadlinks respektieren den Schutz am Dokument");

const form = new FormData();
form.set("name", "Testdokument");
form.set("lager", sql("select id from lager where status='veroeffentlicht'"));
form.set("datei", new Blob(["%PDF-1.4\nTest"], { type: "application/pdf" }), "test.pdf");
form.set("sensibel", "false");
const upload = await fetch(W + "/api/cockpit/dokumente", {
  method: "POST", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body: form,
});
assert.ok(upload.ok, "Dateiupload übers Cockpit");
const neu = await upload.json();
const link = W + "/api/download/dokumente/" + neu.id + "/test.pdf";
const status = async () => (await fetch(link, { method: "HEAD", redirect: "manual" })).status;
assert.equal(await status(), 200);
for (const sensibel of [true, false]) {
  const r = await fetch(W + "/api/cockpit/dokumente/" + neu.id, {
    method: "PATCH", headers, body: JSON.stringify({ sensibel }),
  });
  assert.ok(r.ok);
  assert.equal(await status(), sensibel ? 303 : 200);
}
assert.equal((await fetch(W + "/api/cockpit/dokumente/" + neu.id, { method: "DELETE", headers })).status, 204);
assert.equal(await status(), 404);
console.log("✔ Derselbe Link folgt dem Schutzstatus und der Löschung nach dem Upload");

const [erstes, zweites] = sql("select id from dokumente where lager=(select lager from dokumente group by lager having count(*)>1 limit 1) order by sort desc limit 2").split("\n");
const sort = () => sql("select sort from dokumente where id='" + erstes + "'");
const vorher = sort();
assert.notEqual(vorher, "1");
const sortieren = (ids) => senden("sortieren", { sammlung: "dokumente", ids });
assert.ok([400, 404].includes((await sortieren([erstes, "000000000000000"])).status));
assert.equal(sort(), vorher);
assert.equal((await sortieren([erstes, zweites])).status, 204);
assert.equal(sort(), "1");
console.log("✔ Sortierung wird ganz oder gar nicht geschrieben");

const aktiv = () => sql("select id,jahr from lager where status='veroeffentlicht'");
const alt = aktiv();
const entwurf = sql("select id from lager where status='entwurf' limit 1");
const album = () => sql("select url from fotoalben where lager='" + entwurf + "'");
const altesAlbum = album();
const daten = { jahr: Number(alt.split("|")[1]), titel: "Test", fotoUrl: "https://example.invalid/test",
  datum_von: "2027-01-01", datum_bis: "2027-01-08", beschreibung: "", aktivitaeten: [],
  teilnehmer: 0, youtube_url: "", quelle_url: "", status: "veroeffentlicht" };
assert.equal((await senden("lager/" + entwurf, daten)).status, 400);
assert.equal(aktiv(), alt);
assert.ok(album() === altesAlbum);
daten.jahr = Number(sql("select jahr from lager where status='entwurf' and id='" + entwurf + "'"));
assert.equal((await senden("lager/" + entwurf, daten)).status, 200);
assert.equal(aktiv(), entwurf + "|" + daten.jahr);
assert.equal(album(), daten.fotoUrl);
const redirect = await fetch(W + "/dokumente", { redirect: "manual" });
assert.ok(redirect.headers.get("location")?.includes("/lager/" + daten.jahr));
console.log("✔ Archivierung, Album und Veröffentlichung sind atomar und erneuern den Cache");
