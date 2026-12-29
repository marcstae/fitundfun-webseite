// Online-Anmeldung und Rechnung von Anfang bis Ende: Formular am Handy, PDF, Ausgangskorb, Cockpit und die Grenzfälle
// dazwischen. Nur nach tests/umgebung.sh. Legt ein eigenes Lager 2098 an und räumt es wieder weg. Alle Personen
// sind erfunden, Mails gehen an tests/mailserver.mjs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bis, browser, sleep } from "./browser.mjs";
import { mailserver } from "./mailserver.mjs";

const S = process.env.TEST_DIR, W = "http://localhost:3100", P = "http://127.0.0.1:8091";
const lies = (datei) => readFileSync(join(S, datei), "utf8").trim();
const DB = join(S, "pb_data/data.db");
const sql = (q) => execFileSync("sqlite3", ["-readonly", DB, q], { encoding: "utf8" }).trim();
const schreiben = (q) => execFileSync("sqlite3", ["-cmd", ".timeout 5000", DB, q]);
const pb = async (methode, pfad, daten, kopf = { Authorization: lies("su-token") }) => {
  const r = await fetch(P + "/api/" + pfad, { method: methode, headers: { "Content-Type": "application/json", ...kopf }, body: daten && JSON.stringify(daten) });
  return { status: r.status, daten: r.status === 204 ? null : await r.json().catch(() => null) };
};
const intern = { "X-Website-Schluessel": lies("rev-secret") };
const erneuern = () => fetch(W + "/api/revalidate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: lies("rev-secret") }) });
const anstossen = () => fetch(W + "/api/post", { method: "POST", headers: intern });
const heute = (plus = 0) => new Date(Date.now() + plus * 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/Zurich" });
const ok = (text) => console.log("✔", text);

// Freigeschaltetes Gerät: dieselbe Signatur wie src/features/auth/family-access.ts.
const version = sql("select cookie_version from lagerpasswort");
const cookie = `fitundfun_family_access=${version}.${createHmac("sha256", lies("fam-secret")).update(`fitundfun-family-access-v3:${version}`).digest("base64url")}`;
const VON = "2098-02-01", BIS = "2098-02-08"; // Samstag bis Samstag
const person = (vorname, neu = {}) => ({ vorname, nachname: "Muster", geburtsdatum: "17.4.1981", anreise: VON, abreise: BIS, sport: "ski", niveau: "mittel", skipass_von: "2098-02-02", skipass_bis: "2098-02-07", ausweis: false, vegetarisch: false, allergien: "", leiter: false, ...neu });
const angaben = (email, personen = [person("Petra")], neu = {}) => ({ kontakt: { vorname: "Petra", nachname: "Muster", strasse: "Musterweg 12", plz: "5000", ort: "Aarau", email, telefon: "079 000 00 00" }, personen, bemerkung: "", ...neu });
const melden = (daten, { schluessel = randomUUID(), kopf = {}, jahr = 2098 } = {}) => fetch(W + "/api/anmeldung", {
  method: "POST", headers: { "Content-Type": "application/json", Origin: W, Cookie: cookie, ...kopf }, body: JSON.stringify({ jahr, schluessel, angaben: daten }),
});
const anzahl = (wo = "") => Number(sql(`select count(*) from anmeldungen a join lager l on l.id=a.lager where l.jahr=2098 ${wo}`));
const postZu = (an) => sql(`select status||'|'||versuche||'|'||fehler from post where an='${an}' order by created desc limit 1`).split("|");

const post = await mailserver();
let b, planung, lager, naechstes;
/** Alles zu diesem Lager im Cockpit. */
let L;
const vorher = sql("select id from lager where status='veroeffentlicht'");
const fenster = (ab, bis_) => pb("PATCH", `collections/lagerplanung/records/${planung}`, { anmeldung_ab: ab, anmeldung_bis: bis_ });
try {
  if (vorher) assert.equal((await pb("PATCH", `collections/lager/records/${vorher}`, { status: "archiviert" })).status, 200);
  const neu = await pb("POST", "collections/lager/records", { jahr: 2098, titel: "Lager 2098", datum_von: VON, datum_bis: BIS, status: "veroeffentlicht" });
  assert.equal(neu.status, 200, JSON.stringify(neu.daten));
  lager = neu.daten.id;
  L = `/admin/lager/${lager}`;
  await erneuern();

  // ---------------- Zugang und Zeitraum ----------------
  assert.equal((await melden(angaben("a@example.ch"))).status, 410, "ohne Planung geschlossen");
  planung = (await pb("POST", "collections/lagerplanung/records", { lager, anmeldung_ab: heute(1), anmeldung_bis: heute(9), mail_an: "leitung@example.ch" })).daten.id;
  assert.equal((await melden(angaben("a@example.ch"))).status, 410, "noch nicht offen");
  assert.match(await (await fetch(W + "/lager/2098/anmeldung", { headers: { Cookie: cookie } })).text(), /Die Anmeldung öffnet am/);
  await fenster(heute(-9), heute(-3));
  assert.equal((await melden(angaben("a@example.ch"))).status, 410, "schon geschlossen");
  assert.ok(!(await (await fetch(W + "/lager/2098")).text()).includes("/lager/2098/anmeldung"), "kein Knopf, wenn geschlossen");
  await fenster(heute(-1), heute());
  assert.ok((await (await fetch(W + "/lager/2098")).text()).includes("/lager/2098/anmeldung"), "Knopf am letzten Tag");
  assert.equal((await melden(angaben("a@example.ch"), { kopf: { Cookie: "" } })).status, 401);
  assert.equal((await melden(angaben("a@example.ch"), { kopf: { Cookie: cookie + "x" } })).status, 401, "altes Lagerpasswort");
  assert.equal((await melden(angaben("a@example.ch"), { kopf: { Origin: "https://example.invalid" } })).status, 403);
  assert.equal((await melden(angaben("a@example.ch"), { schluessel: "x" })).status, 400);
  assert.equal((await melden(angaben("a@example.ch"), { jahr: 2097 })).status, 404);
  // Mit curl: Der Server schliesst danach die Verbindung, fetch würde sie wiederverwenden.
  assert.equal(execFileSync("curl", ["-s", "-o", "/dev/null", "-w", "%{http_code}", "-H", "Origin: " + W, "-H", "Cookie: " + cookie, "-H", "Content-Type: application/json", "--data-binary", "@-", W + "/api/anmeldung"], { input: JSON.stringify({ jahr: 2098, x: "x".repeat(250000) }), encoding: "utf8" }), "413");
  const falsch = await melden(angaben("a@example.ch", [person("Petra", { geburtsdatum: "31.2.2000", skipass_bis: "2098-02-20" })]));
  assert.equal(falsch.status, 422);
  assert.deepEqual(Object.keys((await falsch.json()).fehler), ["personen.0.geburtsdatum", "personen.0.skipass_von"]);
  // Was PocketBase nicht annimmt, muss am Feld stehen und nicht als Ausfall erscheinen.
  assert.deepEqual(Object.keys((await (await melden(angaben("petra.@example.ch"))).json()).fehler ?? {}), ["kontakt.email"]);
  assert.equal(anzahl(), 0);
  ok("Anmeldung nur im Zeitraum, mit Lagerpasswort, von der eigenen Seite und mit gültigen Angaben");

  // ---------------- PocketBase ist öffentlich erreichbar ----------------
  const familie = { Authorization: (await pb("POST", "collections/users/auth-with-password", { identity: "familie@fitundfun.local", password: lies("fam-secret") }, {})).daten.token };
  assert.ok(familie.Authorization);
  for (const kopf of [{}, familie]) for (const sammlung of ["anmeldungen", "post", "lagerplanung", "rechnungen", "adressen", "rundmails", "exporte"]) {
    const liste = await pb("GET", `collections/${sammlung}/records`, undefined, kopf);
    assert.ok(liste.status >= 400 || liste.daten.totalItems === 0, `${sammlung} lesbar`);
    assert.ok((await pb("POST", `collections/${sammlung}/records`, { lager }, kopf)).status >= 400, `${sammlung} beschreibbar`);
  }
  for (const [m, pfad] of [["GET", `anmeldung/${lager}`], ["POST", "anmeldung"], ["PUT", `anmeldung/${lager}`], ["POST", "post/naechste"], ["PUT", `post/${lager}`], ["POST", `post/${lager}/nochmals`], ["POST", `post/${lager}/angekommen`], ["GET", `post/${lager}/pdf`], ["POST", "rechnung"], ["PUT", `rechnung/${lager}`], ["DELETE", `rechnung/${lager}`], ["POST", `rechnung/${lager}/nummer`], ["POST", `rechnung/${lager}/senden`], ["POST", `anmeldung/${lager}/bestaetigen`], ["POST", `anmeldung/${lager}/status`], ["POST", `export/${lager}`], ["POST", `rechnung/${lager}/status`], ["POST", `rundmail/${lager}/senden`]]) {
    assert.equal((await pb(m, pfad, m === "GET" ? undefined : {}, familie)).status, 403, `${m} ${pfad}`);
  }
  assert.equal((await fetch(W + "/api/post", { method: "POST" })).status, 401);
  ok("Fremde und das Familienkonto kommen an keine Anmeldung, Mail oder Planung");

  // ---------------- Doppelt senden ----------------
  const schluessel = randomUUID();
  const zugleich = await Promise.all(Array.from({ length: 6 }, () => melden(angaben("petra@example.ch"), { schluessel })));
  assert.deepEqual(zugleich.map((r) => r.status), Array(6).fill(200));
  assert.equal(anzahl(), 1);
  assert.ok(await bis(() => post.mails.length === 2));
  await sleep(800);
  assert.deepEqual(post.mails.map((m) => m.to[0]).sort(), ["leitung@example.ch", "petra@example.ch"]);
  const [zurFamilie, zurLeitung] = ["petra@", "leitung@"].map((a) => post.mails.find((m) => m.to[0].startsWith(a)));
  assert.equal(zurFamilie.antwort_an, undefined, "Antworten gehen an die fitundfun-Adresse, keine private Adresse in der Mail");
  assert.equal(zurLeitung.antwort_an, "petra@example.ch");
  assert.match(zurFamilie.from, /<anmeldung@fitund\.fun>$/);
  assert.deepEqual([zurFamilie, zurLeitung].map((m) => m.text_body.endsWith("Liebe Grüsse\nAndreas Locher")), [true, false]);
  assert.match(zurFamilie.text_body, /Hoi Petra\n\nDie Anmeldung ist eingegangen\. Die definitive Bestätigung folgt/);
  assert.match(zurLeitung.text_body, /^Petra Muster\n\nPrüfen und bestätigen: http:\/\/localhost:3100\/admin\/anmeldungen\/[a-z0-9]{15}\n/);
  assert.equal(zurLeitung.subject, "Anmeldung 2098: Petra Muster, 1 Person");
  // Der Knopf in der Mail führt angemeldet ins richtige Lager, sonst über das Login wieder hierher.
  const kurzlink = zurLeitung.text_body.match(/\/admin\/anmeldungen\/([a-z0-9]{15})/), folge = async (pfad, cookie = "") => { const r = await fetch(W + pfad, { redirect: "manual", headers: { Cookie: cookie } }); return [r.status, r.headers.get("location")]; };
  assert.deepEqual(await folge(kurzlink[0], lies("ed-cookie")), [307, `${L}/anmeldungen/${kurzlink[1]}`]);
  assert.deepEqual(await folge(kurzlink[0]), [307, `/login?redirect=${kurzlink[0]}`]);
  assert.deepEqual(await folge("/admin/anmeldungen/abcdefghijklmno", lies("ed-cookie")), [307, "/admin"]);
  for (const m of post.mails) {
    assert.equal(m.attachments[0].filename, "Anmeldung-2098-Muster.pdf");
    assert.ok(Buffer.from(m.attachments[0].fileblob, "base64").subarray(0, 5).equals(Buffer.from("%PDF-")));
    assert.ok(m.html_body.includes(`cid:${m.inlines[0].cid.slice(1, -1)}`));
  }
  assert.equal((await melden(angaben("petra@example.ch", [person("Petra"), person("Reto")]), { schluessel })).status, 409, "geänderte Angaben nicht still verwerfen");
  ok("Sechsmal gleichzeitig gesendet: eine Anmeldung, zwei Mails mit PDF. Geändertes unter derselben Kennung wird gemeldet");

  // ---------------- Grosse Familie, Sonderzeichen, Formeln ----------------
  const wild = angaben("gross@example.ch", Array.from({ length: 15 }, (_, i) => person(`Maximiliane-Alexandra ${i} 🎿`, { nachname: "Petrović-Şahin", allergien: '=HYPERLINK("https://example.invalid")' })), { bemerkung: "<script>alert(1)</script>\nZweite Zeile" });
  assert.equal((await melden(wild)).status, 200);
  assert.ok(await bis(() => post.mails.length === 4));
  assert.ok(post.mails.slice(2).every((m) => !m.html_body.includes("<script>")));
  const editor = { Cookie: lies("ed-cookie") };
  const csv = Buffer.from(await (await fetch(`${W}/api/anmeldung/export?lager=${lager}`, { headers: editor })).arrayBuffer()).toString("utf8");
  assert.equal(csv.split("\r\n").length, 17, "Kopf, eine und fünfzehn Personen");
  assert.ok(csv.includes(`"'=HYPERLINK(""https://example.invalid"")"`) && csv.startsWith("\uFEFF"));
  assert.ok((await fetch(`${W}/api/anmeldung/export?lager=${lager}`, { redirect: "manual" })).status !== 200);
  // Excel-Version: gleicher Inhalt, gleiche Nummer. Jede Änderung ergibt eine neue.
  const version = async () => (await fetch(`${W}/api/anmeldung/export?lager=${lager}`, { headers: editor })).headers.get("content-disposition").match(/Anmeldungen-2098-Version-(\d+)\.csv/)?.[1];
  assert.deepEqual([await version(), await version()], ["1", "1"]);
  assert.equal((await melden(angaben("version@example.ch", [person("Vera")]))).status, 200);
  assert.deepEqual(await Promise.all([version(), version(), version()]), ["2", "2", "2"], "auch gleichzeitig");
  schreiben("delete from post where an='version@example.ch' or betreff like '%Vera%'; delete from anmeldungen where json_extract(kontakt,'$.email')='version@example.ch'");
  assert.equal(await version(), "3", "auch wenn jemand wegfällt");
  ok("15 Personen mit langen Namen und Sonderzeichen. Mail ohne fremdes HTML, Export ohne Formeln");

  // ---------------- Mailversand ----------------
  assert.equal((await melden(angaben("fehler@example.ch"))).status, 200, "abgelehnte Adresse verhindert die Anmeldung nicht");
  assert.ok(await bis(() => postZu("fehler@example.ch")[0] === "fehler"));
  assert.match(postZu("fehler@example.ch")[2], /Address rejected/);
  assert.equal((await melden(angaben("spaeter@example.ch"))).status, 200);
  assert.ok(await bis(() => postZu("spaeter@example.ch")[0] === "wartend" && postZu("spaeter@example.ch")[1] === "1"));
  await anstossen();
  await sleep(700);
  assert.equal(post.versuche.get("spaeter@example.ch"), 1, "nicht vor der Wartezeit nochmals");
  schreiben("update post set naechster='2020-01-01 00:00:00.000Z' where an='spaeter@example.ch'");
  await Promise.all([anstossen(), anstossen(), anstossen()]);
  assert.ok(await bis(() => postZu("spaeter@example.ch")[0] === "gesendet"));
  assert.equal(post.mails.filter((m) => m.to[0] === "spaeter@example.ch").length, 1);
  assert.equal((await melden(angaben("stumm@example.ch"))).status, 200);
  assert.ok(await bis(() => postZu("stumm@example.ch")[0] === "unklar"));
  await anstossen();
  await sleep(700);
  assert.equal(post.versuche.get("stumm@example.ch"), 1, "Unklares nie von selbst nochmals");
  // Falsches Passwort in der .env: Alles wartet, bis es stimmt.
  post.passwortFalsch = true;
  assert.equal((await melden(angaben("passwort@example.ch"))).status, 200);
  assert.ok(await bis(() => postZu("passwort@example.ch")[0] === "wartend" && /lehnt Benutzer oder Passwort ab/.test(postZu("passwort@example.ch")[2])));
  post.passwortFalsch = false;
  schreiben("update post set naechster='2020-01-01 00:00:00.000Z' where status='wartend'");
  await anstossen();
  assert.ok(await bis(() => postZu("passwort@example.ch")[0] === "gesendet"));
  // Der Webserver fällt mitten im Versand aus.
  schreiben("update post set status='sendet', updated='2020-01-01 00:00:00.000Z' where an='petra@example.ch'");
  await anstossen();
  assert.ok(await bis(() => postZu("petra@example.ch")[0] === "unklar"));
  ok("Versand: Ablehnung, späterer Versuch, keine Antwort und Absturz. Nichts geht verloren oder doppelt hinaus");

  // ---------------- Cockpit ----------------
  const eintrag = sql("select a.id from anmeldungen a join lager l on l.id=a.lager where l.jahr=2098 order by a.created limit 1");
  const stand = sql(`select updated from anmeldungen where id='${eintrag}'`);
  const aendern = (daten) => { const f = new FormData(); f.set("daten", JSON.stringify(daten)); f.set("pdf", new Blob(["%PDF-1.4\n%%Test\n"], { type: "application/pdf" }), "neu.pdf"); return fetch(`${P}/api/anmeldung/${eintrag}`, { method: "PUT", headers: intern, body: f }); };
  assert.equal((await aendern({ stand, notiz: "Erste" })).status, 204);
  assert.equal((await aendern({ stand, notiz: "Zweite" })).status, 409, "veralteter Stand");
  assert.equal(sql(`select notiz from anmeldungen where id='${eintrag}'`), "Erste");
  const loeschen = await fetch(`${W}/api/cockpit/lager/${lager}`, { method: "DELETE", headers: { ...editor, Origin: W, "X-Cockpit": "1" } });
  assert.ok(loeschen.status >= 400, "Lager mit Anmeldungen nicht löschbar");
  assert.equal(sql(`select count(*) from lager where id='${lager}'`), "1");
  assert.equal((await fetch(`${W}/api/pdf/anmeldungen/${eintrag}`, { headers: editor })).headers.get("content-type"), "application/pdf");
  assert.equal((await fetch(`${W}/api/pdf/users/${eintrag}`, { headers: editor })).status, 404);
  assert.notEqual((await fetch(`${W}/api/pdf/anmeldungen/${eintrag}`, { redirect: "manual" })).status, 200);
  ok("Cockpit: veralteter Stand überschreibt nichts, ein Lager mit Anmeldungen lässt sich nicht löschen, PDFs nur mit Login");

  // ---------------- Formular am Handy ----------------
  b = await browser(W);
  const { js, geh, send, konsole, groesse } = b;
  const setze = (id, wert) => js(`(() => { const e = document.getElementById(${JSON.stringify(id)}); const p = { SELECT: HTMLSelectElement, TEXTAREA: HTMLTextAreaElement }[e.tagName] || HTMLInputElement; Object.getOwnPropertyDescriptor(p.prototype, 'value').set.call(e, ${JSON.stringify(wert)}); e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); })()`);
  const wert = (id) => js(`document.getElementById(${JSON.stringify(id)})?.value ?? null`);
  const klick = async (text) => { await js(`(() => { const e = [...document.querySelectorAll('button, a, label')].filter((x) => x.offsetParent).find((x) => x.textContent.trim() === ${JSON.stringify(text)} || x.getAttribute('aria-label') === ${JSON.stringify(text)}); if (!e) throw new Error('fehlt: ${text}'); e.click(); })()`); await sleep(150); };
  const text = () => js("document.body.innerText");
  const passt = async (wo) => { for (const breite of [320, 390, 430]) { await groesse(breite, 720); await sleep(120); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `${wo} bei ${breite} px`); } await groesse(390, 720); };
  await groesse(390, 720);
  await geh("/lager/2098/anmeldung");
  assert.match(await text(), /Mit Lagerpasswort/);
  const [cname, cwert] = cookie.split("=");
  await send("Network.setCookie", { name: cname, value: cwert, url: W });
  await geh("/lager/2098/anmeldung");
  assert.ok(await bis(() => js("!!document.getElementById('kontakt.vorname')")));
  await klick("Weiter");
  assert.equal(await js("document.querySelectorAll('[aria-invalid=true]').length"), 7);
  assert.ok(await bis(() => js("document.activeElement.id === 'kontakt.vorname'")), "Fokus auf dem ersten Fehler");
  await passt("Kontakt mit Fehlern");
  // Adressvorschläge, mit nachgestellter Antwort: Tests brauchen kein Internet.
  assert.equal((await fetch(W + "/api/adresse", { method: "POST", headers: { Origin: "https://example.invalid" }, body: '{"q":"Musterweg"}' })).status, 403);
  assert.deepEqual(await (await fetch(W + "/api/adresse", { method: "POST", headers: { Origin: W }, body: '{"q":"M"}' })).json(), []);
  await js(`(() => { const echt = window.fetch; window.fetch = (u, o) => String(u) !== "/api/adresse" ? echt(u, o) : window.adresseAus ? Promise.reject(new TypeError("weg")) : new Promise((r) => setTimeout(r, window.adresseMs || 0)).then(() => Response.json([{ strasse: "Musterweg ", plz: "5000", ort: "Aarau" }, { strasse: "Musterweg 12", plz: "8000", ort: "Zürich" }])); })()`);
  const tippe = async (t) => { await js("document.getElementById('kontakt.strasse').focus()"); for (const z of t) await send("Input.insertText", { text: z }); };
  const vorschlaege = () => js("document.querySelectorAll('[role=option]').length"), adresse = () => js("['strasse', 'plz', 'ort'].map((n) => document.getElementById('kontakt.' + n).value).join('|')");
  await js("window.adresseMs = 400");
  for (const z of "Musterw") { await tippe(z); await sleep(260); }
  assert.equal(await vorschlaege(), 2, "Vorschläge schon beim Tippen, auch wenn die Antwort länger dauert als der nächste Buchstabe");
  await passt("Adressvorschläge");
  assert.match(await text(), /© swisstopo/, "Quellenangabe bei offener Liste");
  await tippe("e");
  assert.equal(await vorschlaege(), 2, "beim Weitertippen bleibt die Liste stehen, bis die neue da ist");
  await js("document.querySelectorAll('[role=option]')[0].click()");
  assert.ok(await bis(async () => (await adresse()) === "Musterweg |5000|Aarau" && (await vorschlaege()) === 0));
  assert.doesNotMatch(await text(), /swisstopo/, "sonst steht sie nirgends");
  // Das iPhone verlässt das Feld manchmal schon, bevor der Tipp auf den Vorschlag ankommt.
  await setze("kontakt.plz", ""); await setze("kontakt.ort", "");
  await js("document.getElementById('kontakt.strasse').select()");
  await tippe("Musterw");
  assert.ok(await bis(async () => (await vorschlaege()) === 2));
  await js("(async () => { const v = document.querySelectorAll('[role=option]')[1]; document.activeElement.blur(); await new Promise((r) => setTimeout(r, 50)); v.click(); })()");
  assert.ok(await bis(async () => (await adresse()) === "Musterweg 12|8000|Zürich"), "Antippen füllt PLZ und Ort aus, auch wenn das Feld den Fokus schon verloren hat");
  await js("document.activeElement.blur()");
  assert.ok(await bis(async () => (await vorschlaege()) === 0));
  // Wort aus der iPhone-Tastatur: kein Tastendruck, trotzdem Vorschläge. Danach stimmt die Adresse genau: still.
  const ersetze = (w) => js(`(() => { const e = document.getElementById("kontakt.strasse"); e.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, ${JSON.stringify(w)}); e.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" })); })()`);
  await ersetze("Musterstrasse");
  assert.ok(await bis(async () => (await vorschlaege()) === 2), "Wortvorschlag der Tastatur");
  await setze("kontakt.plz", "8000");
  await ersetze("Musterweg 12");
  assert.ok(await bis(async () => (await vorschlaege()) === 0), "genau diese Adresse steht schon da");
  await setze("kontakt.plz", "5000"); await setze("kontakt.ort", "Aarau");
  await ersetze("Musterweg ");
  await js("window.adresseAus = true");
  await tippe("7");
  await sleep(500);
  assert.deepEqual([await adresse(), await vorschlaege()], ["Musterweg 7|5000|Aarau", 0], "fällt der Dienst aus, tippt man einfach weiter");
  for (const [k, v] of Object.entries(angaben("formular@example.ch").kontakt)) await setze("kontakt." + k, v);
  await klick("Weiter");
  assert.equal(await wert("personen.0.vorname"), "Petra", "erste Person vorausgefüllt");
  for (const ziffern of ["1", "17", "17.0", "17.04", "17.04.1", "17.04.1981"]) await setze("personen.0.geburtsdatum", ziffern);
  assert.doesNotMatch(await text(), /\d+ Jahre/, "kein Alter im Formular");
  await klick("Weiter");
  assert.match(await text(), /Niveau wählen/);
  await klick("Mittel");
  await geh("/lager/2098/anmeldung");
  assert.ok(await bis(async () => (await wert("personen.0.geburtsdatum")) === "17.04.1981"), "Neuladen behält Eingaben und Schritt");
  await klick("Weitere Person");
  assert.equal(await wert("personen.1.nachname"), "Muster");
  await setze("personen.1.vorname", "Ben");
  await setze("personen.1.geburtsdatum", "30.06.2010");
  await klick("Weder noch");
  await setze("personen.1.allergien", "Haselnüsse");
  await klick("Nur teilweise");
  await setze("personen.1.anreise", "2098-02-04");
  await passt("Personen");
  await klick("Weiter");
  assert.match(await text(), /Di 4\. – Sa 8\. Februar, ohne Skipass/);
  await passt("Absenden");
  await js("history.back()");
  assert.ok(await bis(() => js("!!document.querySelector('[aria-label=Bearbeiten]')")), "Zurück-Taste führt zu den Personen");
  await klick("Weiter");
  assert.equal(await js("document.querySelectorAll('input[type=checkbox]').length"), 0, "Allergien brauchen keine Zustimmung");
  const vorDemSenden = anzahl();
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await klick("Anmeldung absenden");
  assert.ok(await bis(async () => /Keine Verbindung\. Deine Eingaben bleiben gespeichert/.test(await text())));
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  konsole.length = 0; // der gewollte Netzfehler
  await js("(() => { const k = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Anmeldung absenden'); k.click(); k.click(); })()");
  assert.ok(await bis(async () => /Hoi Familie Muster, die Anmeldung ist eingegangen/.test(await text())));
  assert.equal(anzahl(), vorDemSenden + 1, "Doppelklick zählt einmal");
  assert.equal(await js("localStorage.length"), 0, "nach dem Absenden bleibt nichts auf dem Gerät");
  // Die Antwort kam nie an, dann etwas geändert und nochmals gesendet: Das Formular darf nicht hängen bleiben.
  const alt = sql("select schluessel from anmeldungen where json_extract(kontakt,'$.email')='formular@example.ch'");
  const geaendert = angaben("formular@example.ch", [person("Petra", { geburtsdatum: "17.04.1981" })], { bemerkung: "Neu" });
  await js(`localStorage.setItem("fitundfun-anmeldung-2098", ${JSON.stringify(JSON.stringify({ schluessel: alt, ...geaendert, schritt: 2, offen: -1 }))})`);
  await geh("/lager/2098/anmeldung");
  assert.ok(await bis(async () => /Anmeldung absenden/.test(await text())));
  await klick("Anmeldung absenden");
  assert.ok(await bis(async () => /ist schon angekommen/.test(await text())));
  assert.equal(await wert("bemerkung"), "Neu", "die Änderung bleibt lesbar, damit man sie mailen kann");
  await passt("Schon angekommen");
  await setze("bemerkung", "Neuer");
  await sleep(150);
  assert.equal(await js("localStorage.length"), 0, "die verbrauchte Kennung kommt nicht zurück");
  await klick("Ändern: Kontakt");
  assert.match(await text(), /ist schon angekommen/, "Hinweis und Ausweg bleiben auch bei einem anderen Schritt");
  await klick("Weitere Familie anmelden");
  assert.ok(await bis(async () => (await wert("kontakt.vorname")) === ""));
  const frisch = () => js("JSON.parse(localStorage.getItem('fitundfun-anmeldung-2098'))?.schluessel ?? ''");
  assert.ok(await bis(async () => /^[0-9a-f-]{36}$/.test(await frisch()) && (await frisch()) !== alt));
  assert.equal(anzahl(), vorDemSenden + 1);
  assert.equal(konsole.filter((z) => !/409/.test(JSON.stringify(z))).length, 0);
  konsole.length = 0; // die gewollte Ablehnung
  assert.deepEqual(konsole, []);
  ok("Formular: Fehler, Neuladen, Zurück-Taste, Funkloch und Doppelklick bei 320 bis 430 px");

  const [name, ...rest] = lies("ed-cookie").split("=");
  await send("Network.setCookie", { name, value: rest.join("="), url: W });
  await groesse(1280, 900);
  await geh(`${L}/anmeldungen`);
  const liste = await text();
  for (const teil of ["Die Anmeldung ist offen bis", "Mail nicht angekommen", `${anzahl()} Anmeldungen warten auf deine Bestätigung`, "Allergien"]) assert.ok(liste.includes(teil), teil);
  await b.hydriert("[aria-controls=zahlen-einzelheiten]");
  await js("[...document.querySelectorAll('[aria-controls=zahlen-einzelheiten]')].at(-1).click()");
  assert.ok(await bis(async () => /Haselnüsse\nBen Muster/.test(await text())), "Allergien mit Namen erst auf Tippen");
  await geh(`${L}/anmeldungen/${eintrag}?aendern=1`);
  await b.hydriert("#notiz");
  await setze("kontakt.ort", "Baden");
  await klick("Speichern");
  assert.ok(await bis(() => sql(`select json_extract(kontakt,'$.ort') from anmeldungen where id='${eintrag}'`) === "Baden"));
  assert.equal(Number(sql(`select json_array_length(pdf) from anmeldungen where id='${eintrag}'`)), 3, "Original und zwei neue Fassungen");
  assert.deepEqual(konsole, []);
  ok("Cockpit-Liste und Korrektur: Hinweise sichtbar, das Original des PDFs bleibt");

  // ---------------- Nächstes Lager einrichten ----------------
  naechstes = (await pb("POST", "collections/lager/records", { jahr: 2099, titel: "Lager 2099", datum_von: "2099-02-07", datum_bis: "2099-02-14", status: "entwurf" })).daten.id;
  const N = `/admin/lager/${naechstes}`, statusVon = (id) => sql(`select status from lager where id='${id}'`), planungNeu = (feld) => sql(`select ${feld} from lagerplanung where lager='${naechstes}'`);
  await geh("/admin");
  const karte = await js(`document.querySelector('section:has(a[href="${N}"])').innerText`);
  assert.match(karte, /Anmeldezeitraum eintragen/);
  assert.doesNotMatch(karte, /Veröffentlichen/, "keine Aufgabe, solange das Lager 2098 noch nicht vorbei ist");
  await js(`[...document.querySelectorAll('a[href^="${N}?schritt=anmeldung"]')][0].click()`);
  assert.ok(await bis(() => js("!!document.getElementById('mail_an')")), "führt direkt zum offenen Abschnitt");
  await b.hydriert("#mail_an");
  assert.equal(await wert("mail_an"), "leitung@example.ch", "Adresse vom letzten Lager vorgeschlagen");
  await setze("mail_an", "leitung@example");
  await setze("ab", "2098-11-01"); await setze("bis", "2098-12-19");
  await klick("Speichern");
  assert.ok(await bis(async () => /Stimmt die E-Mail-Adresse/.test(await text())), "beim ersten Speichern den richtigen Grund nennen");
  await setze("mail_an", "leitung@example.ch");
  await klick("Speichern");
  assert.ok(await bis(() => planungNeu("anmeldung_ab||mail_an") === "2098-11-01leitung@example.ch"));
  assert.ok(await bis(async () => /1\. November – 19\. Dezember 2098, an leitung/.test(await text())));
  assert.equal(planungNeu("coalesce(tarife,'null')"), "null", "vorgeschlagene Preise gelten erst, wenn jemand sie gespeichert hat");
  konsole.length = 0; // die gewollte Ablehnung
  assert.equal(sql(`select count(*) from lagerplanung where lager='${lager}' and anmeldung_ab='${heute(-1)}'`), "1", "das laufende Lager bleibt unberührt");
  // Veröffentlichen warnt vor dem laufenden Lager. «Nein» ändert nichts, «Ja» archiviert es.
  const veroeffentlichen = async (antwort) => { await js(`window.gefragt = ""; window.confirm = (t) => { window.gefragt = t; return ${antwort}; }`); await klick("Lager 2099 veröffentlichen"); return js("window.gefragt"); };
  await geh(N);
  await b.hydriert("#veroeffentlichung button");
  assert.match(await veroeffentlichen(false), /noch keine Dokumente[^]*Das Lager 2098 ist noch nicht vorbei[^]*sofort ins Archiv/);
  await sleep(400);
  assert.deepEqual([statusVon(naechstes), statusVon(lager)], ["entwurf", "veroeffentlicht"]);
  await veroeffentlichen(true);
  assert.ok(await bis(() => statusVon(naechstes) === "veroeffentlicht" && statusVon(lager) === "archiviert"));
  assert.ok(await bis(() => js(`document.querySelector('nav[aria-label=Admin-Navigation] a[href="${N}"]')?.textContent.includes('Aktuell')`)), "das Menü zieht nach");
  assert.equal((await pb("PATCH", `collections/lager/records/${naechstes}`, { status: "entwurf" })).status, 200);
  assert.equal((await pb("PATCH", `collections/lager/records/${lager}`, { status: "veroeffentlicht" })).status, 200);
  await erneuern();
  ok("Nächstes Lager: eigene Abschnitte, Vorschläge erst nach dem Speichern gültig, Veröffentlichen warnt vor dem laufenden");

  // ---------------- Definitive Zusage ----------------
  const bestaetigt = () => Number(sql(`select count(*) from anmeldungen where lager='${lager}' and bestaetigt!=''`)), wartend = () => sql(`select id from anmeldungen where lager='${lager}' and status='angemeldet' and bestaetigt='' order by created`).split("\n").filter(Boolean);
  assert.ok(await bis(() => js("location.search === ''")), "nach dem Speichern zurück zur Ansicht");
  await geh(`${L}/anmeldungen`);
  assert.ok(!(await js("[...document.querySelectorAll('button')].some((x) => /bestätigen/i.test(x.textContent))")), "kein Knopf, der alles auf einmal bestätigt");
  await js("[...document.querySelectorAll('a')].find((x) => x.textContent.trim() === 'Jetzt prüfen').click()");
  const reihe = wartend();
  assert.equal(reihe[0], eintrag);
  assert.ok(await bis(() => js(`location.pathname === '${L}/anmeldungen/${eintrag}'`)));
  const knopf = (t) => `[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '${t}')`;
  assert.ok(await bis(() => js(`!!${knopf("Bestätigen")}`)));
  await b.hydriert("main button");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Prüfen bei ${breite} px`); }
  const vorZusage = post.mails.length;
  await js(`(() => { const k = ${knopf("Bestätigen")}; k.click(); k.click(); })()`);
  assert.ok(await bis(() => post.mails.length === vorZusage + 1));
  assert.deepEqual([post.mails.at(-1).to[0], post.mails.at(-1).subject, post.mails.at(-1).attachments.length, bestaetigt()], ["petra@example.ch", "Bestätigt: Lager 2098", 0, 1]);
  assert.match(post.mails.at(-1).text_body, /^Du bist dabei\n\nHoi Petra\n\nDie Anmeldung ist bestätigt\./);
  assert.ok(await bis(() => js(`location.pathname === '${L}/anmeldungen/${reihe[1]}'`)), "danach gleich die nächste");
  const standVon = (id) => sql(`select updated from anmeldungen where id='${id}'`);
  assert.equal((await pb("POST", `anmeldung/${eintrag}/bestaetigen`, { stand: standVon(eintrag), mail: {} }, intern)).status, 409, "nur einmal");
  // Jemand korrigiert, während die Seite offen ist: Zugesagt wird nur, was man gesehen hat.
  assert.ok(await bis(() => js(`!!${knopf("Bestätigen")} && !${knopf("Bestätigen")}.disabled`)));
  await b.hydriert("main button");
  schreiben(`update anmeldungen set updated='2098-01-01 00:00:00.000Z' where id='${reihe[1]}'`);
  await klick("Bestätigen");
  assert.ok(await bis(async () => /inzwischen geändert\. Bitte nochmals prüfen/.test(await text())));
  assert.deepEqual([bestaetigt(), post.mails.length], [1, vorZusage + 1]);
  await geh(`${L}/anmeldungen/${reihe[1]}`);
  // Stornieren führt ebenfalls weiter und verschickt nichts. Wieder angemeldet, braucht es eine neue Zusage.
  assert.ok(await bis(() => js(`!!${knopf("Stornieren")} && !${knopf("Stornieren")}.disabled`)));
  await b.hydriert("main button");
  await klick("Stornieren");
  assert.ok(await bis(() => sql(`select status from anmeldungen where id='${reihe[1]}'`) === "storniert"));
  assert.ok(await bis(() => js(`location.pathname === '${L}/anmeldungen/${reihe[2]}'`)));
  assert.equal((await pb("POST", `anmeldung/${reihe[1]}/bestaetigen`, { stand: standVon(reihe[1]), mail: {} }, intern)).status, 409, "Storniertes bekommt keine Zusage");
  assert.equal((await pb("POST", `anmeldung/${reihe[1]}/status`, { status: "angemeldet", stand: "alt" }, intern)).status, 409);
  // Zugesagt, der Mailserver ist weg, dann storniert: «Du bist dabei» darf nicht nachträglich ankommen. Was
  // vielleicht schon ankam, bleibt sichtbar, lässt sich aber nicht nochmals senden.
  const zusagen = () => sql(`select status from post where bezug='${eintrag}' order by status`).split("\n"), standE = () => sql(`select updated from anmeldungen where id='${eintrag}'`);
  schreiben(`update post set status='unklar' where bezug='${eintrag}'; update post set status='wartend', naechster='2099-01-01 00:00:00.000Z' where bezug='${eintrag}' and betreff like 'Best%'`);
  assert.equal((await pb("POST", `anmeldung/${eintrag}/status`, { status: "storniert", stand: standE() }, intern)).status, 204);
  assert.ok(zusagen().length && zusagen().every((s) => s === "unklar"), zusagen().join());
  assert.equal((await pb("POST", `post/${sql(`select id from post where bezug='${eintrag}' limit 1`)}/nochmals`, { an: "petra@example.ch" }, intern)).status, 409);
  // Storniert, während der Versand läuft, und der scheitert vorübergehend: auch dann kein weiterer Versuch,
  // selbst wenn die Anmeldung inzwischen wieder gilt.
  const wieder = (status) => pb("POST", `anmeldung/${eintrag}/status`, { status, stand: standE() }, intern);
  assert.equal((await wieder("angemeldet")).status, 204);
  schreiben(`insert into post (id,an,betreff,html,text,bezug_art,bezug,status,versuche,naechster,created,updated) values ('unterwegsstorno','petra@example.ch','x','x','x','anmeldungen','${eintrag}','sendet',1,'2020-01-01 00:00:00.000Z',strftime('%Y-%m-%d %H:%M:%fZ','now'),strftime('%Y-%m-%d %H:%M:%fZ','now'))`);
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal((await wieder("angemeldet")).status, 204);
  assert.equal((await pb("PUT", "post/unterwegsstorno", { status: "wartend", warten: 1, fehler: "später" }, intern)).status, 204);
  assert.equal(sql("select count(*) from post where id='unterwegsstorno'"), "0");
  assert.equal((await wieder("storniert")).status, 204);
  // Übersicht: Storniertes zählt nicht mehr als Aufgabe, Unklares lässt sich abhaken.
  const unklareMails = () => js(`fetch('/admin').then((r) => r.text()).then((t) => Number([...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('a[href="${L}/anmeldungen"]')].map((a) => a.textContent.match(/^(\\d+) Mails? zu/)?.[1]).find(Boolean) ?? 0))`);
  const offeneMails = () => Number(sql(`select count(*) from post p join anmeldungen a on a.id=p.bezug where a.lager='${lager}' and a.status='angemeldet' and p.status in ('fehler','unklar')`));
  assert.ok(sql(`select count(*) from post where bezug='${eintrag}' and status='unklar'`) !== "0");
  assert.equal(await unklareMails(), offeneMails());
  assert.equal((await wieder("angemeldet")).status, 204);
  assert.equal(await unklareMails(), offeneMails());
  await geh(`${L}/anmeldungen/${eintrag}`);
  await b.hydriert("aside button");
  const vorAbhaken = offeneMails();
  await klick("Ist angekommen");
  assert.ok(await bis(() => offeneMails() === vorAbhaken - 1));
  assert.equal(await unklareMails(), vorAbhaken - 1);
  assert.equal((await pb("POST", `post/${sql(`select id from post where bezug='${eintrag}' and status='gesendet' limit 1`)}/angekommen`, undefined, intern)).status, 409, "nur Unklares");
  schreiben(`update post set status='gesendet' where bezug='${eintrag}'`);
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal((await pb("POST", `anmeldung/${eintrag}/status`, { status: "angemeldet", stand: standE() }, intern)).status, 204);
  await geh(`${L}/anmeldungen/${reihe[1]}`);
  await b.hydriert("main button");
  await klick("Wieder anmelden");
  assert.ok(await bis(() => wartend().includes(reihe[1])));
  await sleep(700);
  assert.equal(post.mails.length, vorZusage + 1);
  ok("Zusage: eine nach der andern, jede genau einmal. Storniertes bekommt keine Mail und braucht danach eine neue Zusage");

  // ---------------- Rechnungen ----------------
  const stufe = (name, ab, bis_, mehr) => ({ name, ab, bis: bis_, ...mehr });
  const tarife = { lager: [stufe("Alle", 0, null, { woche: 51000, nacht: null })], skipass: [stufe("Alle", 0, null, { ausweis: false, tage: [null, null, null, null, null, 24800, null, null] })], kurtaxe: [stufe("Alle", 0, null, { nacht: 200 })], kartendepot: 500 };
  const rechnung = (feld, email) => sql(`select ${feld} from rechnungen where email='${email}' and lager='${lager}' order by created desc limit 1`);
  const rufe = (pfad, daten, m = "POST") => pb(m, "rechnung" + pfad, daten, intern);
  await geh(`${L}/rechnungen`);
  assert.match(await text(), /Zuerst braucht es Preise/);
  assert.equal((await pb("PATCH", `collections/lagerplanung/records/${planung}`, { tarife, zahlbar_bis: "2098-01-15" })).status, 200);
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  const aktive = anzahl("and a.status='angemeldet'");
  await js(`(() => { const k = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '${aktive} Entwürfe erstellen'); k.click(); k.click(); })()`);
  assert.ok(await bis(() => Number(sql(`select count(*) from rechnungen where lager='${lager}'`)) === aktive));
  assert.ok(await bis(async () => /Es fehlt das Konto unter «Einrichten»/.test(await text())), "ohne Konto nicht sendbar");
  assert.equal(rechnung("total", "petra@example.ch"), String(51000 + 24800 + 1400 + 500));
  const petra = rechnung("id", "petra@example.ch");
  assert.equal((await fetch(`${W}/api/pdf/rechnungen/${petra}`, { headers: editor })).status, 409, "keine Vorschau ohne Konto");
  // Das Konto unter «Einrichten»: Speichert ein Abschnitt, bleiben die anderen unberührt.
  const planungJetzt = (felder) => sql(`select ${felder} from lagerplanung where id='${planung}'`), uebrige = planungJetzt("anmeldung_ab||anmeldung_bis||mail_an||tarife");
  await geh(`${L}?schritt=konto`);
  await b.hydriert("#konto-iban");
  for (const [k, v] of Object.entries({ name: "Lager Beispiel", strasse: "Beispielstrasse 1", plz: "8000", ort: "Zürich", iban: "CH93 0076 2011 6238 5295 8" })) await setze(`konto-${k}`, v);
  await klick("Speichern");
  assert.ok(await bis(async () => /Die IBAN hat einen Tippfehler/.test(await js("document.querySelector('[role=alert] p')?.textContent ?? ''"))), "der Fehler bleibt beim Formular stehen");
  await setze("konto-iban", "CH93 0076 2011 6238 5295 7");
  await klick("Speichern");
  assert.ok(await bis(() => planungJetzt("json_extract(konto,'$.iban')") === "CH9300762011623852957"));
  assert.ok(await bis(async () => /Lager Beispiel, zahlbar bis/.test(await text()) && !(await js("!!document.getElementById('konto-iban')"))), "zugeklappt mit neuem Stand");
  assert.equal(planungJetzt("anmeldung_ab||anmeldung_bis||mail_an||tarife"), uebrige);
  // Fürs nächste Lager ist es ein Vorschlag. Unverändert übernommen klappt er zu, auch mit einem alten Schutz-Eintrag im Verlauf.
  await geh(`/admin/lager/${naechstes}?schritt=konto`);
  await b.hydriert("#konto-iban");
  assert.equal(await wert("konto-iban"), "CH9300762011623852957");
  await js("history.replaceState({ ...history.state, leaveGuard: true }, '')");
  await klick("Speichern");
  assert.ok(await bis(() => js("!document.getElementById('konto-iban')")), "zugeklappt");
  assert.equal(sql(`select json_extract(konto,'$.name') from lagerplanung where lager='${naechstes}'`), "Lager Beispiel");
  assert.ok(await bis(() => js("document.activeElement?.getAttribute('aria-label')?.startsWith('Konto für Rechnungen')")), "Fokus zurück beim Knopf");
  assert.equal((await fetch(`${W}/api/pdf/rechnungen/${petra}`, { headers: editor })).headers.get("content-type"), "application/pdf");
  assert.notEqual((await fetch(`${W}/api/pdf/rechnungen/${petra}`, { redirect: "manual" })).status, 200);
  ok("Entwürfe: Doppelklick erstellt keine doppelten, ohne Tarife oder Konto geht nichts hinaus");

  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  const feld = (label, w) => js(`(() => { const e = document.querySelector('[aria-label=${JSON.stringify(label)}]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(w)}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await klick("Betrag");
  await js("[...document.querySelectorAll('[aria-label=\"Weiterer Betrag, Beschreibung\"]')].at(-1).focus()");
  await send("Input.insertText", { text: "Anzahlung" });
  await feld("Betrag, Anzahlung", "-100");
  await feld("Lager, Petra Muster", "4x0");
  assert.ok(await js("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Senden').disabled"), "erst speichern, dann senden");
  await klick("Speichern");
  assert.ok(await bis(async () => /«4x0» ist kein Betrag/.test(await text())));
  await feld("Lager, Petra Muster", "480.50");
  await klick("Speichern");
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === String(48050 + 24800 + 1400 + 500 - 10000)));
  assert.equal((await rufe(`/${petra}`, { stand: "alt", total: 1 }, "PUT")).status, 409);
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Rechnung bei ${breite} px`); }
  // Jemand speichert, während das PDF entsteht: Es zeigt eine alte Fassung und darf nicht hinaus.
  const standJetzt = () => sql(`select updated from rechnungen where id='${petra}'`);
  const reserviert = (await rufe(`/${petra}/nummer`, { stand: standJetzt() }, "POST")).daten;
  assert.deepEqual(reserviert, { nummer: "2098-001", stand: standJetzt() });
  assert.equal((await rufe(`/${petra}`, { stand: reserviert.stand, frist: "2098-01-20" }, "PUT")).status, 204);
  const paket = new FormData();
  paket.set("daten", JSON.stringify({ stand: reserviert.stand, mail: { an: "petra@example.ch", betreff: "alt" } }));
  paket.set("pdf", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "alt.pdf");
  assert.equal((await fetch(`${P}/api/rechnung/${petra}/senden`, { method: "POST", headers: intern, body: paket })).status, 409);
  assert.equal(rechnung("status", "petra@example.ch"), "entwurf");
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  const vorMail = post.mails.length;
  await klick("Senden");
  assert.ok(await bis(() => post.mails.length === vorMail + 1));
  const mail = post.mails.at(-1);
  assert.deepEqual([mail.to[0], mail.attachments[0].filename, rechnung("status", "petra@example.ch")], ["petra@example.ch", "Rechnung-2098-001.pdf", "gesendet"]);
  assert.match(mail.text_body, /CHF 647\.50/);
  assert.equal((await rufe(`/${petra}`, { stand: sql(`select updated from rechnungen where id='${petra}'`), total: 1 }, "PUT")).status, 409, "Verschicktes bleibt, wie es ist");
  assert.equal((await rufe(`/${petra}`, undefined, "DELETE")).status, 409);
  ok("Rechnung ändern und senden: Beträge geprüft, PDF in der Mail, danach unveränderlich");

  // Alle übrigen: Es fehlt der Preis für kürzere Skipässe nur dort, wo jemand kürzer fährt.
  // Eine Anmeldung wurde seither korrigiert: Dieser Entwurf bleibt liegen, bis ihn jemand anschaut.
  const spaeter = rechnung("id", "spaeter@example.ch"), gesendete = () => Number(sql(`select count(*) from rechnungen where lager='${lager}' and status='gesendet'`));
  const kurtaxe = `update anmeldungen set personen=json_set(personen,'$[0].ausweis',json('WERT')) where id=(select anmeldung from rechnungen where id='${spaeter}')`;
  schreiben(kurtaxe.replace("WERT", "true"));
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  await klick(`${aktive - 2} Rechnungen senden`);
  assert.ok(await bis(() => gesendete() === aktive - 1, 40000));
  assert.ok(await bis(async () => /Nicht verschickt: Petra Muster: Die Anmeldung wurde seither geändert\./.test(await text()), 20000));
  assert.deepEqual([rechnung("status", "spaeter@example.ch"), rechnung("nummer", "spaeter@example.ch")], ["entwurf", ""]);
  schreiben(kurtaxe.replace("WERT", "false"));
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  await klick("1 Rechnung senden");
  assert.ok(await bis(() => gesendete() === aktive, 40000));
  assert.deepEqual(sql(`select nummer from rechnungen where lager='${lager}' order by nummer`).split("\n"), Array.from({ length: aktive }, (_, i) => `2098-${String(i + 1).padStart(3, "0")}`), "lückenlos und einmalig");
  assert.ok(await bis(() => postZu("fehler@example.ch")[0] === "fehler"));
  const falschePost = sql(`select id from post where an='fehler@example.ch' and bezug_art='rechnungen'`);
  assert.equal((await pb("POST", `post/${falschePost}/nochmals`, { an: "keine-adresse" }, intern)).status, 400);
  assert.equal((await pb("POST", `post/${falschePost}/nochmals`, { an: "richtig@example.ch" }, intern)).status, 204);
  await anstossen();
  assert.ok(await bis(() => postZu("richtig@example.ch")[0] === "gesendet"));
  ok("Alle senden: jede Rechnung einmal, Nummern lückenlos. Eine falsche Adresse lässt sich beim erneuten Senden berichtigen");

  await geh(`${L}/rechnungen`);
  await b.hydriert("input[type=checkbox]");
  await js("document.querySelector('[aria-label=\"Bezahlt, Petra Muster\"]').click()");
  assert.ok(await bis(() => Number(sql(`select count(*) from rechnungen where lager='${lager}' and status='bezahlt'`)) === 1));
  const bezahlte = sql(`select id from rechnungen where lager='${lager}' and status='bezahlt'`);
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "storniert" })).status, 409, "Bezahltes nicht stornieren");
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "gesendet" })).status, 204);
  const petraPost = sql(`select id from post where bezug='${petra}'`), postStand = (s) => schreiben(`update post set status='${s}', naechster='2099-01-01 00:00:00.000Z' where id='${petraPost}'`);
  postStand("wartend");
  assert.equal((await rufe(`/${petra}/status`, { status: "storniert" })).status, 204);
  assert.equal(sql(`select count(*) from post where bezug='${petra}'`), "0", "Storniert, bevor der Mailserver wieder da war: Die Mail geht nicht mehr hinaus");
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  await klick("1 Entwurf erstellen");
  assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "entwurf"));
  // Das Senden brach nach der Nummer ab: Der Entwurf lässt sich nicht löschen, aber stornieren. Die Familie hat ihn
  // nie bekommen, also nennt ihn die nächste Rechnung nicht.
  const halb = rechnung("id", "petra@example.ch"), entwurfStatus = (status) => rufe(`/${halb}/status`, { status });
  assert.equal((await entwurfStatus("storniert")).status, 409, "ohne Nummer löschen statt stornieren");
  const halbeNummer = (await rufe(`/${halb}/nummer`, { stand: sql(`select updated from rechnungen where id='${halb}'`) })).daten.nummer;
  assert.equal((await rufe(`/${halb}`, undefined, "DELETE")).status, 409);
  assert.equal((await entwurfStatus("bezahlt")).status, 409);
  await geh(`${L}/rechnungen/${halb}`);
  await b.hydriert("#frist");
  await klick("Stornieren");
  assert.ok(await bis(() => sql(`select status from rechnungen where id='${halb}'`) === "storniert"));
  assert.ok(await bis(async () => (await text()).includes(`Storniert, Nr. ${halbeNummer}`)));
  assert.doesNotMatch(await text(), /Rechnung öffnen/, "ohne PDF kein Link");
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  await klick("1 Entwurf erstellen");
  assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "entwurf"));
  await geh(`${L}/rechnungen/${rechnung("id", "petra@example.ch")}`);
  await b.hydriert("#frist");
  await klick("Senden");
  assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "gesendet"));
  assert.ok(await bis(() => /Sie ersetzt die Rechnung 2098-001/.test(post.mails.at(-1).text_body)));
  assert.deepEqual(konsole, []);
  ok("Bezahlt, wieder offen, storniert und neu: Die neue Rechnung nennt die ersetzte");

  // ---------------- Adressen und Rundmails ----------------
  await geh("/admin/adressen");
  await b.hydriert("main button");
  await klick("Adressen");
  await bis(() => js("!!document.getElementById('einfuegen')"));
  await setze("einfuegen", '"Neu, Nina" <NINA@example.ch>; petra@example.ch\nOtto Offen\totto@example.ch\notto@example.ch');
  await klick("3 hinzufügen");
  assert.ok(await bis(() => sql("select group_concat(email) from (select email from adressen order by email)") === "nina@example.ch,otto@example.ch,petra@example.ch"));
  assert.equal(sql("select name from adressen where email='nina@example.ch'"), "Nina Neu");
  const cockpitRuf = (pfad, methode, daten) => fetch(`${W}/api/cockpit/${pfad}`, { method: methode, headers: { ...editor, Origin: W, "X-Cockpit": "1", "Content-Type": "application/json" }, body: JSON.stringify(daten) });
  assert.equal((await cockpitRuf("adressen", "POST", { email: "Nina@Example.ch", aktiv: true })).status, 400, "gleiche Adresse in anderer Schreibweise");
  assert.equal((await cockpitRuf("rundmails", "POST", { lager, status: "gesendet", betreff: "x", gruppe: "alle" })).status, 400, "nicht am Versand vorbei");
  ok("Adressen: aus Outlook und Excel eingefügt, jede einmal");

  await geh(`${L}/emails/neu`);
  await b.hydriert("#betreff");
  await setze("betreff", "Einladung <Lager>");
  await js("document.querySelector('[contenteditable]').focus()");
  await send("Input.insertText", { text: "Bald ist Lager. " });
  await klick("Zur Anmeldung");
  await klick("Noch nicht Angemeldete");
  assert.ok(await bis(() => js("document.querySelector('iframe').contentDocument.documentElement.innerHTML.includes('/lager/2098/anmeldung') && document.querySelector('iframe').contentDocument.documentElement.innerHTML.includes('Bald ist Lager') && document.querySelector('iframe').contentDocument.documentElement.innerHTML.includes('Liebe Grüsse<br')")), "Vorschau folgt den Eingaben, der Gruss steht schon da");
  await klick("Speichern");
  assert.ok(await bis(() => js(`location.pathname.startsWith("${L}/emails/") && /\\/[a-z0-9]{15}$/.test(location.pathname)`)));
  const rund = await js("location.pathname.split('/').pop()");
  await b.hydriert("#betreff");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `E-Mail bei ${breite} px`); }
  // Zwei Kennungen in der Adresse: Ein Eintrag erscheint nur unter seinem eigenen Lager.
  for (const teil of [`anmeldungen/${eintrag}`, `rechnungen/${petra}`, `emails/${rund}`]) assert.deepEqual(await Promise.all([L, `/admin/lager/${naechstes}`].map(async (o) => (await fetch(`${W}${o}/${teil}`, { redirect: "manual", headers: editor })).status)), [200, 404], teil);
  await js("window.prompt = () => 'leitung@example.ch'");
  const vorTest = post.mails.length;
  await klick("Testmail");
  assert.ok(await bis(() => post.mails.length === vorTest + 1));
  assert.deepEqual([post.mails.at(-1).to[0], post.mails.at(-1).subject], ["leitung@example.ch", "Test: Einladung <Lager>"]);
  assert.equal(sql(`select status from rundmails where id='${rund}'`), "entwurf");
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("#betreff");
  // Während die Seite offen ist, kommt eine Adresse dazu: zuerst zeigen, nicht einfach mitschicken.
  await pb("POST", "collections/adressen/records", { name: "Spät", email: "spaeter2@example.ch", aktiv: true });
  await klick("An 2 Personen senden");
  assert.ok(await bis(async () => /es sind jetzt 3/.test(await text())));
  assert.equal(post.mails.length, vorTest + 1);
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("#betreff");
  // Eine Adresse wird berichtigt: gleich viele, aber nicht dieselben.
  const spaet = sql("select id from adressen where email='spaeter2@example.ch'"), umbenennen = (email) => pb("PATCH", `collections/adressen/records/${spaet}`, { email });
  await umbenennen("berichtigt@example.ch");
  await klick("An 3 Personen senden");
  assert.ok(await bis(async () => /haben sich geändert, es sind jetzt 3/.test(await text())));
  assert.equal(post.mails.length, vorTest + 1);
  await umbenennen("spaeter2@example.ch");
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("#betreff");
  await js("(() => { const k = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'An 3 Personen senden'); k.click(); k.click(); })()");
  assert.ok(await bis(() => post.mails.length === vorTest + 4));
  await sleep(800);
  assert.deepEqual(post.mails.slice(-3).map((m) => m.to.join()).sort(), ["nina@example.ch", "otto@example.ch", "spaeter2@example.ch"], "je Person eine Mail, Angemeldete nicht dabei");
  assert.ok(post.mails.at(-1).html_body.includes("Einladung &lt;Lager&gt;"));
  assert.ok((await cockpitRuf(`rundmails/${rund}`, "PATCH", { betreff: "Neu", vorher: "{}" })).status >= 400, "Verschicktes bleibt, wie es ist");
  assert.ok((await cockpitRuf(`rundmails/${rund}`, "DELETE")).status >= 400);
  assert.ok(await bis(async () => /3 von 3 verschickt/.test(await text())));
  // Eine abgelehnte Testmail ist keine Aufgabe, eine abgelehnte Rundmail schon.
  const rundPost = (betreff, status) => schreiben(`update post set status='${status}' where id=(select id from post where bezug='${rund}' and betreff='${betreff}' order by id limit 1)`);
  const inListe = async () => { await geh(`${L}/emails`); return /1 nicht angekommen/.test(await text()); };
  rundPost("Test: Einladung <Lager>", "fehler");
  assert.equal(await inListe(), false);
  rundPost("Einladung <Lager>", "fehler");
  assert.equal(await inListe(), true);
  schreiben(`update post set status='gesendet' where bezug='${rund}'`);
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("main button");
  await klick("Als neue E-Mail verwenden");
  assert.ok(await bis(() => js(`location.pathname.startsWith("${L}/emails/") && !location.pathname.endsWith("${rund}") && !!document.getElementById("betreff")`)));
  await b.hydriert("#betreff");
  await klick("Löschen");
  assert.ok(await bis(() => js(`location.pathname === "${L}/emails"`)), "nach dem Löschen zurück zur Liste dieses Lagers");
  konsole.length = 0; // abgelehnte Zugriffe sind gewollt
  ok("Rundmail: Vorschau, Testmail, geänderte Empfänger und Doppelklick. Jede Person bekommt genau eine eigene Mail");

  // Tageslimit: Rundmails warten, Bestätigungen gehen weiter hinaus.
  schreiben(`with recursive n(i) as (select 1 union all select i+1 from n where i<180) insert into post (id,an,betreff,html,text,bezug_art,bezug,status,gesendet,created,updated) select 'limit'||printf('%010d',i),'x@example.ch','limit','x','x','rundmails','${rund}','gesendet',strftime('%Y-%m-%d %H:%M:%fZ','now'),'2098-01-01 00:00:00.000Z','2098-01-01 00:00:00.000Z' from n`);
  schreiben(`insert into post (id,an,betreff,html,text,bezug_art,bezug,status,naechster,created,updated) values ('limitrundmail01','rundmail@example.ch','x','x','x','rundmails','${rund}','wartend','2020-01-01 00:00:00.000Z','2020-01-01 00:00:00.000Z','2020-01-01 00:00:00.000Z')`);
  await anstossen();
  await sleep(600);
  assert.equal(postZu("rundmail@example.ch")[0], "wartend");
  schreiben("update post set gesendet='2020-01-01 00:00:00.000Z' where betreff='limit'");
  await anstossen();
  assert.ok(await bis(() => postZu("rundmail@example.ch")[0] === "gesendet"));
  ok("Tageslimit: Der Rest einer Rundmail wartet, bis wieder Platz ist");

  // ---------------- Altes Backup ----------------
  assert.ok((await cockpitRuf("backup", "POST")).ok);
  assert.ok(await bis(async () => (await (await cockpitRuf("backup", "GET")).json()).backups.length > 0, 30000));
  const neuestes = "[...document.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Wiederherstellen' && !x.disabled)[0]";
  await geh("/admin/backups");
  assert.ok(await bis(() => js(`!!${neuestes}`)));
  await js(`${neuestes}.click()`);
  assert.ok(await bis(async () => /Backup wiederherstellen\?/.test(await text())));
  assert.doesNotMatch(await text(), /Neuer als dieses Backup/);
  await sleep(1100);
  assert.equal((await melden(angaben("nach-backup@example.ch"))).status, 200);
  await geh("/admin/backups");
  assert.ok(await bis(() => js(`!!${neuestes}`)));
  await js(`${neuestes}.click()`);
  assert.ok(await bis(async () => /Neuer als dieses Backup und danach weg: Anmeldungen \(1\)\./.test(await text())));
  ok("Backups: Vor dem Wiederherstellen steht, wie viele Anmeldungen verloren gingen");

  // ---------------- Löschfristen ----------------
  const aufraeumen = async (ende) => {
    schreiben(`update lager set datum_bis='${ende} 00:00:00.000Z' where id='${lager}'`);
    assert.equal((await pb("POST", "crons/anmeldungen_aufraeumen")).status, 204);
    await sleep(700);
  };
  const allergien = () => Number(sql(`select count(*) from anmeldungen where lager='${lager}' and personen like '%Haseln%'`));
  const rechnungen = sql(`select count(*) from rechnungen where lager='${lager}'`);
  const zuAnmeldungen = () => Number(sql(`select count(*) from post where bezug in (select id from anmeldungen where lager='${lager}')`));
  assert.ok(allergien() && zuAnmeldungen());
  await aufraeumen(heute(-59));
  assert.ok(allergien() && zuAnmeldungen(), "vor Ablauf bleibt alles");
  await aufraeumen(heute(-62));
  assert.deepEqual([allergien(), zuAnmeldungen(), anzahl("and a.pdf!='[]'")], [0, 0, 0]);
  assert.ok(anzahl() > 0 && Number(sql(`select count(*) from post where bezug in (select id from rechnungen where lager='${lager}')`)) > 0);
  await aufraeumen(heute(-735));
  assert.deepEqual([anzahl(), sql(`select count(*) from rechnungen where lager='${lager}'`)], [0, rechnungen], "Rechnungen bleiben");
  await geh(`${L}/rechnungen/${petra}`);
  assert.match(await text(), /Storniert, Nr\. 2098-001/);
  await geh(`${L}/emails/${rund}`);
  assert.ok(await bis(() => js("!!document.querySelector('iframe')?.contentDocument?.documentElement?.innerHTML.includes('Bald ist Lager')")), "verschickte Rundmail bleibt lesbar");
  ok("Löschfristen: nach 60 Tagen keine Allergien, PDFs und Mails mehr, nach zwei Jahren keine Anmeldung. Rechnungen bleiben");
} finally {
  await b?.schliessen();
  await post.stop();
  if (lager) schreiben(`delete from adressen where email like '%@example.ch'; delete from post where bezug in (select id from anmeldungen where lager='${lager}' union select id from rechnungen where lager='${lager}' union select id from rundmails where lager='${lager}'); delete from rechnungen where lager='${lager}'; delete from anmeldungen where lager='${lager}'`);
  for (const id of [naechstes, lager].filter(Boolean)) await pb("DELETE", `collections/lager/records/${id}`);
  if (vorher) await pb("PATCH", `collections/lager/records/${vorher}`, { status: "veroeffentlicht" });
  await erneuern();
}
console.log("ALLE TESTS BESTANDEN");
