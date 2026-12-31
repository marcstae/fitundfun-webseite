// Nur nach tests/umgebung.sh. Keine Browser-Tokens oder personenbezogenen Daten im Testbericht.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { join } from "node:path";

const S = process.env.TEST_DIR;
const W = "http://localhost:3100";
const P = "http://127.0.0.1:8091";
const lies = (datei) => readFileSync(join(S, datei), "utf8").trim();
const sql = (q) => execFileSync("sqlite3", ["-readonly", join(S, "pb_data/data.db"), q], { encoding: "utf8" }).trim();
const headers = { Cookie: lies("ed-cookie"), Origin: W, "X-Cockpit": "1", "Content-Type": "application/json" };
const lesen = async (sammlung, id) => {
  const r = await fetch(`${P}/api/collections/${sammlung}/records/${id}`, { headers: { Authorization: lies("ed-token") } });
  assert.equal(r.status, 200);
  return r.json();
};
const senden = (ziel, daten, extra = {}) => fetch(W + "/api/cockpit/" + ziel, {
  headers: { ...headers, ...extra }, method: "POST", body: JSON.stringify(daten),
});

const aendern = (ziel, daten) => fetch(W + "/api/cockpit/" + ziel, { method: "PATCH", headers, body: JSON.stringify(daten) });
assert.equal((await senden("sortieren", {}, { Cookie: "" })).status, 401);
assert.equal((await senden("sortieren", {}, { Origin: "https://example.invalid" })).status, 403);
assert.equal((await senden("sortieren", {}, { Origin: "https://example.invalid", "X-Forwarded-Host": "example.invalid" })).status, 403);
assert.equal((await senden("sortieren", {}, { Origin: "https://localhost:3100" })).status, 403);
assert.equal((await senden("sortieren", {}, { "X-Cockpit": "" })).status, 403);
assert.equal((await senden("users", {})).status, 404);
assert.equal((await fetch(W + "/api/cockpit/backup", { headers })).status, 200);
console.log("✔ Cockpit prüft Sitzung, Herkunft und erlaubte Aktion");

if (process.env.TEST_DATEN === "synthetisch") {
  execFileSync("sqlite3", [join(S, "pb_data/data.db"), "delete from einstellungen"]);
  assert.equal((await senden("einstellungen", { akzentfarbe: "ungültig" })).status, 400);
  assert.equal(sql("select count(*) from einstellungen"), "0");
  const [farbe, statistik] = await Promise.all([
    senden("einstellungen", { akzentfarbe: "#225599" }),
    senden("einstellungen", { statistik_aufbewahrung: "5" }),
  ]);
  assert.ok(farbe.ok && statistik.ok, [farbe.status, statistik.status].join(", "));
  assert.equal((await farbe.json()).id, (await statistik.json()).id);
  const titel = execFileSync("curl", ["-fsS", W + "/api/cockpit/einstellungen", "-H", "Host: web:3000",
    "-H", "Origin: " + W, "-H", "X-Cockpit: 1", "-H", "Cookie: " + headers.Cookie, "-F", "hero_titel=Winterlager",
    "-F", "hero_poster=@public/hero-poster.jpg"]);
  assert.ok(JSON.parse(titel).hero_poster);
  assert.equal(JSON.parse(titel).hero_titel, "Winterlager");
  assert.equal(sql("select hero_titel,akzentfarbe,statistik_aufbewahrung from einstellungen"), "Winterlager|#225599|5");
  const stand = JSON.parse(titel);
  const ziel = "einstellungen/" + stand.id;
  const vorher = JSON.stringify(stand);
  const gleichzeitig = await Promise.all([
    aendern(ziel, { akzentfarbe: "#226677", vorher }),
    aendern(ziel, { akzentfarbe_dunkel: "#ffcd44", vorher }),
  ]);
  assert.deepEqual(gleichzeitig.map((r) => r.status), [200, 200]);
  assert.equal(sql("select akzentfarbe,akzentfarbe_dunkel from einstellungen"), "#226677|#ffcd44");
  assert.equal((await aendern(ziel, { akzentfarbe: "#225599", vorher })).status, 409);
  assert.equal((await aendern(ziel, { hero_titel: "Veraltetes Formular" })).status, 409);
  assert.equal((await senden("einstellungen", { hero_titel: "Ohne ID" })).status, 409);
  const link = await (await senden("links", { titel: "Testlink", url: "https://example.invalid" })).json();
  const linkZiel = "links/" + link.id;
  const aendereLink = (werte) => aendern(linkZiel, { ...werte, vorher: JSON.stringify(link) });
  assert.equal((await aendereLink({ titel: "Neuer Titel" })).status, 200);
  assert.equal((await aendereLink({ url: "https://example.invalid/neu" })).status, 200);
  assert.equal((await aendereLink({ titel: "Alter Tab" })).status, 409);
  assert.equal((await lesen("links", link.id)).titel, "Neuer Titel");
  const haus = await lesen("seiten", sql("select id from seiten where slug='lagerhaus'"));
  const seite = (daten) => aendern("seiten/" + haus.id, { daten, vorher: JSON.stringify(haus) });
  assert.equal((await seite({ name: "Haus A" })).status, 200);
  assert.equal((await seite({ hinweis: "Zweiter Tab" })).status, 200);
  const { daten } = await lesen("seiten", haus.id);
  assert.deepEqual([daten.name, daten.hinweis], ["Haus A", "Zweiter Tab"]);
  assert.equal((await seite({ name: "Haus B" })).status, 409);
  for (const [ziel, feld, record] of [["einstellungen/" + stand.id, "hero_poster", stand], ["seiten/" + haus.id, "bilder", haus]]) {
    const datei = new FormData();
    datei.set("vorher", JSON.stringify(record));
    datei.set(feld, new Blob(["kein Bild"], { type: "image/jpeg" }), "bild.jpg");
    const r = await fetch(W + "/api/cockpit/" + ziel, {
      method: "PATCH", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body: datei,
    });
    assert.equal(r.status, 400);
    assert.match((await r.json()).data[feld].code, /mime_type/);
  }
  assert.equal((await lesen("einstellungen", stand.id)).hero_poster, stand.hero_poster);
  // Lagerhaus-Fotos: Die Website findet eine Datei über die Kennung am Anfang ihres Namens.
  const fotos = async (record, neu, weg) => {
    const form = new FormData();
    form.set("vorher", JSON.stringify(record));
    if (neu) form.append("bilder+", new Blob([PNG], { type: "image/png" }), neu + ".png");
    for (const name of weg) form.append("bilder-", name);
    return fetch(W + "/api/cockpit/seiten/" + haus.id, {
      method: "PATCH", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body: form,
    });
  };
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const vorFoto = await lesen("seiten", haus.id);
  assert.equal((await fotos(vorFoto, "foto12", vorFoto.bilder)).status, 200);
  const mitFoto = await lesen("seiten", haus.id);
  assert.equal(mitFoto.bilder.length, 1);
  assert.match(mitFoto.bilder[0], /^foto12_\w+\.png$/);
  assert.equal((await fotos(vorFoto, "foto13", [])).status, 409);
  assert.equal((await fotos(mitFoto, "", mitFoto.bilder)).status, 200);
  assert.deepEqual((await lesen("seiten", haus.id)).bilder, []);
  console.log("✔ Einstellungen und Seiten erhalten fremde Änderungen und lehnen ungültige Bilder ab");
}

const passwort = P + "/api/cockpit/lagerpasswort";
assert.equal((await fetch(passwort)).status, 401);
const res = await fetch(passwort, { headers: { Authorization: lies("ed-token") } });
const klar = lies("lager-pw");
const gespeichert = sql("select passwort from lagerpasswort limit 1");
assert.ok(gespeichert && !gespeichert.includes(klar));
assert.ok((await res.json()).passwort === klar);
const zugang = P + "/api/collections/lagerpasswort/records/" + sql("select id from lagerpasswort limit 1");
const anzeigeSpeichern = (version) => fetch(zugang, {
  method: "PATCH", headers: { Authorization: lies("ed-token"), "Content-Type": "application/json" },
  body: JSON.stringify({ passwort: klar, vorher: JSON.stringify({ cookie_version: version }) }),
});
const version = Number(sql("select cookie_version from lagerpasswort limit 1"));
assert.equal((await anzeigeSpeichern(version)).status, 200);
assert.equal((await anzeigeSpeichern(version + 1)).status, 409, "kein alter Anzeigewert nach Passwortwechsel");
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
let dokument = neu;
for (const sensibel of [true, false]) {
  const r = await aendern("dokumente/" + neu.id, { sensibel, vorher: JSON.stringify(dokument) });
  assert.ok(r.ok);
  dokument = await r.json();
  assert.equal(await status(), sensibel ? 303 : 200);
}

// Ein Tab kennt das Dokument noch als öffentlich, inzwischen ist es geschützt.
const alterTab = JSON.stringify(dokument);
assert.ok((await aendern("dokumente/" + neu.id, { sensibel: true, vorher: alterTab })).ok);
assert.equal((await aendern("dokumente/" + neu.id, { name: "Umbenannt", sensibel: false })).status, 409, "Cockpit von vor dem Deploy");
assert.equal((await aendern("dokumente/" + neu.id, { sensibel: false, vorher: alterTab })).status, 409);
const fassung = new FormData();
fassung.set("vorher", alterTab);
fassung.set("datei", form.get("datei"));
assert.equal((await fetch(W + "/api/cockpit/dokumente/" + neu.id, {
  method: "PATCH", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body: fassung,
})).status, 409, "neue Fassung mit falscher Annahme zum Schutz");
const umbenannt = await (await aendern("dokumente/" + neu.id, { name: "Umbenannt", vorher: alterTab })).json();
assert.deepEqual([umbenannt.name, umbenannt.sensibel, umbenannt.datei], ["Umbenannt", true, dokument.datei]);
assert.equal(await status(), 303);
// Mit aktuellem Stand geht die neue Fassung durch, und der Schutz bleibt.
fassung.set("vorher", JSON.stringify(umbenannt));
const ersetzt = await fetch(W + "/api/cockpit/dokumente/" + neu.id, {
  method: "PATCH", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body: fassung,
});
assert.equal(ersetzt.status, 200);
assert.notEqual((await ersetzt.json()).datei, umbenannt.datei);
assert.equal(await status(), 303);

assert.equal((await senden("kontakte", { name: "Ungültige Nummer", telefon: "------", gruppe: sql("select id from kontaktgruppen limit 1") })).status, 400);
const kontakt = await (await senden("kontakte", { name: "Testkontakt", telefon: "079 000 00 00", telefon_geschuetzt: true,
  gruppe: sql("select id from kontaktgruppen limit 1"), sort: 99 })).json();
assert.ok((await aendern("kontakte/" + kontakt.id, { telefon_geschuetzt: false, vorher: JSON.stringify(kontakt) })).ok);
const direkt = await fetch(P + "/api/collections/kontakte/records/" + kontakt.id, { method: "PATCH",
  headers: { Authorization: lies("ed-token"), "Content-Type": "application/json" },
  body: JSON.stringify({ telefon: "079 111 11 11", vorher: JSON.stringify(kontakt) }) });
assert.equal(direkt.status, 409, "private Nummer würde öffentlich");
assert.match((await direkt.json()).message, /inzwischen geändert/);
const aktuell = { ...kontakt, telefon_geschuetzt: false };
const parallel = await Promise.all(["079 222 22 22", "079 333 33 33"].map((telefon) =>
  aendern("kontakte/" + kontakt.id, { telefon, vorher: JSON.stringify(aktuell) })));
assert.deepEqual(parallel.map((r) => r.status).sort(), [200, 409], "nur eine gleichzeitige Änderung gilt");
assert.equal((await fetch(W + "/api/cockpit/kontakte/" + kontakt.id, { method: "DELETE", headers })).status, 204);
console.log("✔ Ein veralteter Tab ändert weder Schutz noch geschützte Angaben, Umbenennen lässt den Schutz stehen");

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
for (const falsch of [{ jahr: 2028.5 }, { teilnehmer: "abc" }, { teilnehmer: -1 }, { teilnehmer: 1.5 }, { datum_von: "2033-01-04" },
  { datum_von: "2033-02-30", datum_bis: "2033-02-31" }, { datum_von: "2033-01-10", datum_bis: "2033-01-09" }, { datum_von: "2034-01-01", datum_bis: "2034-01-09" }]) {
  assert.equal((await senden("lager", { jahr: 2033, titel: "Test", status: "entwurf", ...falsch })).status, 400);
}
const vorherLager = JSON.stringify(await lesen("lager", entwurf));
const daten = { jahr: Number(alt.split("|")[1]), titel: "Test", fotoUrl: "https://example.invalid/test",
  datum_von: "2027-01-01", datum_bis: "2027-01-08", beschreibung: "", aktivitaeten: [],
  teilnehmer: 0, youtube_url: "", quelle_url: "", status: "veroeffentlicht", vorher: vorherLager, fotoUrlVorher: altesAlbum };
assert.equal((await senden("lager/" + entwurf, daten)).status, 400);
assert.equal(aktiv(), alt);
assert.ok(album() === altesAlbum);
daten.jahr = Number(sql("select jahr from lager where status='entwurf' and id='" + entwurf + "'"));
// Zwei Tabs veröffentlichen nacheinander: Der zweite warnte vor einem anderen Lager, als jetzt ins Archiv käme.
for (const verdraengt of [undefined, "", entwurf]) assert.equal((await senden("lager/" + entwurf, { ...daten, verdraengt })).status, 409);
assert.deepEqual([aktiv(), album()], [alt, altesAlbum]);
daten.verdraengt = alt.split("|")[0];
assert.equal((await senden("lager/" + entwurf, daten)).status, 200);
assert.equal(aktiv(), entwurf + "|" + daten.jahr);
assert.equal(album(), daten.fotoUrl);
const redirect = await fetch(W + "/dokumente", { redirect: "manual" });
assert.ok(redirect.headers.get("location")?.includes("/lager/" + daten.jahr));
console.log("✔ Archivierung, Album und Veröffentlichung sind atomar und erneuern den Cache");

// Ein Tab mit dem bisherigen Lager, das inzwischen archiviert ist, veröffentlicht es nicht wieder.
assert.equal((await senden("lager/" + alt.split("|")[0], { ...daten, jahr: Number(alt.split("|")[1]), fotoUrl: "", fotoUrlVorher: "", vorher: JSON.stringify({ status: "veroeffentlicht" }) })).status, 409);
assert.equal(aktiv(), entwurf + "|" + daten.jahr);
daten.vorher = JSON.stringify(await lesen("lager", entwurf));
assert.equal((await senden("lager/" + entwurf, { ...daten, fotoUrl: "" })).status, 409, "alter Tab löscht kein neues Album");
assert.equal(album(), daten.fotoUrl);
daten.fotoUrlVorher = daten.fotoUrl;
console.log("✔ Ein veralteter Tab veröffentlicht kein archiviertes Lager");

const speichern = (felder) => senden("lager/" + entwurf, { fotoUrl: daten.fotoUrl, fotoUrlVorher: daten.fotoUrl, vorher: daten.vorher, ...felder });
for (const falsch of [{ jahr: daten.jahr + 1 }, { teilnehmer: -1 }, { teilnehmer: 0.5 }, { datum_bis: "" }]) {
  assert.equal((await speichern(falsch)).status, 400);
}
assert.equal((await speichern({ titel: "Vom Desktop" })).status, 200);
assert.equal((await speichern({ teilnehmer: 81 })).status, 200);
assert.equal((await speichern({ titel: "Aus altem Tab" })).status, 409);
assert.equal(sql("select titel,teilnehmer from lager where status='veroeffentlicht'"), "Vom Desktop|81");
console.log("✔ Regeln für neue und bestehende Lager, disjunkte Änderungen und Konflikte");

// Anmeldezeitraum, Preise und Konto teilen sich einen Eintrag je Lager, speichern aber einzeln (planung/abschnitte.tsx).
const leer = { anmeldung_ab: "", anmeldung_bis: "", mail_an: "", tarife: null, konto: null, zahlbar_bis: "" };
const angelegt = await senden("lagerplanung", { lager: entwurf, anmeldung_ab: "2027-11-01", anmeldung_bis: "2027-12-19", mail_an: "leitung@example.ch" });
assert.equal(angelegt.status, 200);
const { id: planung } = await angelegt.json();
const doppelt = await senden("lagerplanung", { lager: entwurf, tarife: {} });
assert.deepEqual([doppelt.status, (await doppelt.json()).data.lager.code], [400, "validation_not_unique"], "zweites Fenster: erkennbar, nicht mit einem Tippfehler verwechselt");
const planungAendern = async (felder, vorher = leer) => (await aendern("lagerplanung/" + planung, { ...felder, vorher: JSON.stringify(vorher) })).status;
assert.equal(await planungAendern({ tarife: { kartendepot: 500 } }), 200, "beim Öffnen gab es den Eintrag noch nicht");
assert.equal(await planungAendern({ konto: { name: "Lager Beispiel" }, zahlbar_bis: "2028-01-15" }), 200);
assert.equal(await planungAendern({ tarife: { kartendepot: 900 } }), 409, "dieselben Preise wurden inzwischen gespeichert");
const { anmeldung_ab, mail_an, tarife, konto, zahlbar_bis } = await lesen("lagerplanung", planung);
assert.deepEqual({ anmeldung_ab, mail_an, tarife, konto, zahlbar_bis }, { anmeldung_ab: "2027-11-01", mail_an: "leitung@example.ch", tarife: { kartendepot: 500 }, konto: { name: "Lager Beispiel" }, zahlbar_bis: "2028-01-15" });
assert.equal((await fetch(`${P}/api/collections/lagerplanung/records/${planung}`, { method: "DELETE", headers: { Authorization: lies("su-token") } })).status, 204);
console.log("✔ Abschnitte der Planung speichern einzeln, ohne einander zu überschreiben");

// Ohne Statistik ist der älteste Eintrag unbekannt, und die Warnung vor dem Löschen fehlte.
const aufbewahrung = async () => (await (await fetch(W + "/admin/statistik", { headers })).text()).includes('id="statistik-aufbewahrung"');
const tabelle = (von, nach) => execFileSync("sqlite3", [join(S, "pb_data/data.db"), `alter table ${von} rename to ${nach}`]);
assert.equal(await aufbewahrung(), true);
for (const name of ["statistik", "einstellungen"]) {
  tabelle(name, name + "_weg");
  try {
    assert.equal(await aufbewahrung(), false, name);
  } finally {
    tabelle(name + "_weg", name);
  }
}
assert.equal(await aufbewahrung(), true);
console.log("✔ Aufbewahrung lässt sich nur mit geladener Statistik und geladenen Einstellungen ändern");

tabelle("statistik_gesehen", "statistik_gesehen_weg");
try {
  for (const pfad of ["", "/besucher", "/hinweise"]) {
    const html = await (await fetch(W + "/admin/statistik" + pfad, { headers })).text();
    assert.match(html, /Stand der Hinweise ist momentan nicht verfügbar/);
    assert.doesNotMatch(html, /Keine neuen Hinweise\./);
  }
} finally {
  tabelle("statistik_gesehen_weg", "statistik_gesehen");
}
console.log("✔ Nicht lesbare Markierungen sind kein leerer Bearbeitungsstand");

const gesperrt = await fetch(W + "/fotos", { redirect: "manual" });
assert.equal(gesperrt.status, 200);
const formular = await gesperrt.text();
assert.match(formular, /name="password"/);
assert.ok(!formular.includes(daten.fotoUrl));
const freigegeben = await fetch(W + "/fotos", { headers, redirect: "manual" });
assert.equal(freigegeben.headers.get("location"), daten.fotoUrl);
console.log("✔ /fotos fragt ohne Albumlink nach dem Passwort und leitet mit Zugang direkt zum Album");

// Freischaltung wie aus familien-freischalten.ts, signiert mit der jeweiligen Kennung.
const kennung = () => sql("select cookie_version from lagerpasswort");
const freischaltung = (v) => `fitundfun_family_access=${v}.${createHmac("sha256", lies("fam-secret")).update("fitundfun-family-access-v3:" + v).digest("base64url")}`;
const geschuetzt = async (cookie) => (await fetch(W + "/api/download/dokumente/" + id + "/x.pdf", { method: "HEAD", redirect: "manual", headers: { Cookie: cookie } })).status;
const stand = async () => (await fetch(W + "/api/cockpit/backup", { headers })).json();
const wiederherstellen = async (name) => {
  const { gestartet } = await stand();
  assert.equal((await senden("backup/" + name + "/wiederherstellen", {})).status, 204);
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 250));
    const jetzt = await stand().catch(() => null);
    if (jetzt && !jetzt.laeuft && (jetzt.gestartet !== gestartet || jetzt.fehlgeschlagen)) return jetzt;
  }
  throw new Error("Wiederherstellung ohne Ergebnis");
};
const entzogen = freischaltung(kennung());
assert.equal(await geschuetzt(entzogen), 200);

if (process.env.TEST_DATEN === "synthetisch") {
  const archiv = await senden("seiten", { slug: "archiv", titel: "Unsere Winter", inhalt: "Schnee und Sonne", daten: { vergangen: "Damals" } });
  assert.ok(archiv.ok);
  const archivseite = await archiv.json();
  const inhalt = await (await fetch(W + "/lager")).text();
  for (const wort of ["Unsere Winter", "Schnee und Sonne", "Damals"]) assert.ok(inhalt.includes(wort));
  const leeren = { inhalt: "", vorher: JSON.stringify(archivseite) };
  assert.ok((await aendern("seiten/" + archivseite.id, leeren)).ok);
  assert.ok(!(await (await fetch(W + "/lager")).text()).includes("Schnee und Sonne"));
  console.log("✔ Archivtexte erscheinen nach dem Speichern, eine gelöschte Einleitung bleibt leer");

  const hochladen = (lager) => {
    const body = new FormData();
    body.set("lager", lager);
    body.set("bild", new Blob([readFileSync("public/hero-poster.jpg")], { type: "image/jpeg" }), "test.jpg");
    return fetch(W + "/api/cockpit/archivfotos", {
      method: "POST", headers: { Cookie: headers.Cookie, Origin: W, "X-Cockpit": "1" }, body,
    });
  };
  const jahr2023 = sql("select id from lager where jahr=2023 and status='archiviert'");
  assert.ok(jahr2023);
  assert.equal((await hochladen(jahr2023)).status, 400, "ab 2023 bleiben auch archivierte Lager bei Immich");
  assert.equal((await hochladen(entwurf)).status, 400, "kein Upload beim aktiven Lager");
  const jahr2009 = sql("select id from lager where jahr=2009");
  const bild = await (await hochladen(jahr2009)).json();
  assert.ok(bild.id);
  assert.ok((await lesen("lager", jahr2009)).quelle_url.includes("jimdofree.com"));
  assert.ok(!(await (await fetch(P + "/api/collections/lager/records/" + jahr2009)).json()).quelle_url);
  const gast = await (await fetch(W + "/lager/2009")).text();
  assert.ok(gast.includes("Lagerfotos ansehen") && !gast.includes(bild.id) && !gast.includes("jimdofree.com"));
  const familie = { headers: { Cookie: entzogen } };
  const url = W + "/api/archivfoto/" + bild.id;
  for (const klein of [false, true]) {
    const ziel = url + (klein ? "?klein" : "");
    const direkt = P + "/api/files/archivfotos/" + bild.id + "/" + bild.bild + (klein ? "?thumb=320x240" : "");
    assert.equal((await fetch(direkt)).status, 404);
    assert.equal((await fetch(ziel)).status, 404);
    const foto = await fetch(ziel, familie);
    assert.equal(foto.status, 200);
    assert.match(foto.headers.get("cache-control"), /private, no-store/);
    assert.equal((await fetch(ziel, { headers })).status, 200);
  }
  assert.equal((await fetch(W + "/api/cockpit/archivfotos/" + bild.id, { method: "DELETE", headers })).status, 204);
  assert.equal((await fetch(url, familie)).status, 404);
  console.log("✔ Archivfotos nur in alten Lagern, auch Vorschauen geschützt und gelöschte Bilder nicht mehr abrufbar");
}

const { name: backup } = await (await senden("backup", {})).json();
// Zwei Passwortwechsel später: Der alte Zugang ist entzogen, das Backup kennt ihn noch.
execFileSync("sqlite3", [join(S, "pb_data/data.db"), "update lagerpasswort set cookie_version = 123456789012345"]);
assert.equal(await geschuetzt(entzogen), 303);
const ergebnis = await wiederherstellen(backup);
assert.deepEqual([ergebnis.wiederhergestellt, ergebnis.fehlgeschlagen], [backup, ""]);
assert.equal(await geschuetzt(entzogen), 303, "entzogener Zugang bleibt nach der Wiederherstellung entzogen");
assert.equal(await geschuetzt(freischaltung("123456789012345")), 303);
const neueKennung = kennung();
assert.equal(await geschuetzt(freischaltung(neueKennung)), 200);

// Ein Zip ohne Datenbank: gemeldeter Fehlschlag, gleiche Daten, Familien bleiben angemeldet.
execFileSync("zip", ["-qj", join(S, "pb_data/backups/kaputt.zip"), "package.json"]);
const gescheitert = await wiederherstellen("kaputt.zip");
assert.deepEqual([gescheitert.fehlgeschlagen, gescheitert.gestartet], ["kaputt.zip", ergebnis.gestartet]);
assert.equal(kennung(), neueKennung);
assert.ok(!existsSync(join(S, "pb_data/backups/.wiederhergestellt")), "keine Markierung für den nächsten Start");
console.log("✔ Wiederherstellen meldet Erfolg und Fehlschlag und lässt entzogene Familienzugänge entzogen");

// Vor dem nächsten Lesen startet der Webserver neu (integration.sh).
assert.equal((await speichern({ beschreibung: "Aktualisierte Lagerbeschreibung" })).status, 200);
