// Online-Anmeldung und Rechnung von Anfang bis Ende: Formular am Handy, PDF, Ausgangskorb, Cockpit und die Grenzfälle
// dazwischen. Nur nach tests/umgebung.sh. Legt ein eigenes Lager 2098 an und räumt es wieder weg. Alle Personen
// sind erfunden, Mails gehen an tests/mailserver.mjs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { copyFileSync, readdirSync, readFileSync } from "node:fs";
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
  method: "POST", headers: { "Content-Type": "application/json", Origin: W, Cookie: cookie, "CF-Connecting-IP": "198.51.100.8", ...kopf }, body: JSON.stringify({ jahr, schluessel, angaben: daten }),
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

  const lagerSetzen = async (daten) => { assert.equal((await pb("PATCH", `collections/lager/records/${lager}`, daten)).status, 200); await erneuern(); };

  // ---------------- Zugang und Zeitraum ----------------
  assert.equal((await melden(angaben("a@example.ch"))).status, 410, "ohne Planung geschlossen");
  planung = (await pb("POST", "collections/lagerplanung/records", { lager, anmeldung_ab: heute(1), anmeldung_bis: heute(9), mail_an: "leitung@example.ch" })).daten.id;
  assert.equal((await melden(angaben("a@example.ch"))).status, 410, "noch nicht offen");
  assert.match(await (await fetch(W + "/lager/2098/anmeldung", { headers: { Cookie: cookie } })).text(), /Die Anmeldung öffnet am/);
  await lagerSetzen({ datum_bis: VON });
  assert.match(await (await fetch(W + "/lager/2098/anmeldung", { headers: { Cookie: cookie } })).text(), /Die Anmeldung ist geschlossen/, "ohne Nacht auch keine angekündigte Öffnung");
  await lagerSetzen({ datum_bis: BIS });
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
  const riesig = (pfad, ...kopf) => execFileSync("curl", ["-s", "-o", "/dev/null", "-w", "%{http_code}", "-H", "Origin: " + W, "-H", "Content-Type: application/json", "-H", "CF-Connecting-IP: 198.51.100.9", ...kopf.flatMap((k) => ["-H", k]), "--data-binary", "@-", W + pfad], { input: JSON.stringify({ jahr: 2098, q: "x".repeat(250000), pfad: "/" }), encoding: "utf8" });
  // Auch ohne Längenangabe («chunked»), und ohne Zugang gar nicht erst lesen.
  const gestueckelt = "Transfer-Encoding: chunked";
  assert.deepEqual([riesig("/api/anmeldung", "Cookie: " + cookie), riesig("/api/anmeldung", "Cookie: " + cookie, gestueckelt), riesig("/api/anmeldung", gestueckelt)], ["413", "413", "401"]);
  assert.deepEqual([riesig("/api/statistik", gestueckelt), riesig("/api/revalidate", gestueckelt), riesig("/api/adresse", gestueckelt)], ["413", "401", "200"]);
  const falsch = await melden(angaben("a@example.ch", [person("Petra", { geburtsdatum: "31.2.2000", skipass_bis: "2098-02-20" })]));
  assert.equal(falsch.status, 422);
  assert.deepEqual(Object.keys((await falsch.json()).fehler), ["personen.0.geburtsdatum", "personen.0.skipass_von"]);
  // Was PocketBase nicht annimmt, muss am Feld stehen und nicht als Ausfall erscheinen.
  for (const email of ["petra.@example.ch", "familie." + "a".repeat(43) + "@" + "b".repeat(57) + ".example.com"]) {
    const antwort = await melden(angaben(email));
    assert.equal(antwort.status, 422);
    assert.deepEqual(Object.keys((await antwort.json()).fehler), ["kontakt.email"]);
  }
  assert.equal(anzahl(), 0);
  ok("Anmeldung nur im Zeitraum, mit Lagerpasswort, von der eigenen Seite und mit gültigen Angaben");

  // ---------------- PocketBase ist öffentlich erreichbar ----------------
  const familie = { Authorization: (await pb("POST", "collections/users/auth-with-password", { identity: "familie@fitundfun.local", password: lies("fam-secret") }, {})).daten.token };
  assert.ok(familie.Authorization);
  const fremdeAbgewiesen = async () => { for (const kopf of [{}, familie]) for (const sammlung of ["anmeldungen", "post", "lagerplanung", "rechnungen", "adressen", "rundmails", "exporte"]) {
    const liste = await pb("GET", `collections/${sammlung}/records`, undefined, kopf);
    assert.ok(liste.status >= 400 || liste.daten.totalItems === 0, `${sammlung} lesbar`);
    assert.ok((await pb("POST", `collections/${sammlung}/records`, { lager }, kopf)).status >= 400, `${sammlung} beschreibbar`);
  } };
  await fremdeAbgewiesen();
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
  assert.ok(csv.includes('"+41 79 000 00 00"') && !csv.includes('"079'), "Excel lässt bei «0791234567» die Null weg");
  assert.deepEqual(await folge(`/api/anmeldung/export?lager=${lager}`), [307, "/login?redirect=/admin"], "ohne Sitzung zum Login");
  assert.equal((await fetch(`${W}/api/anmeldung/export?lager=abcdefghijklmno`, { headers: editor })).status, 404);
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
  // Der Mailserver bricht vor der Begrüssung ab: Sicher ist nichts hinausgegangen, also später nochmals.
  post.abweisen = 2;
  assert.equal((await melden(angaben("abgewiesen@example.ch"))).status, 200);
  assert.ok(await bis(() => postZu("abgewiesen@example.ch")[0] === "wartend" && /nicht erreichbar/.test(postZu("abgewiesen@example.ch")[2])));
  assert.ok(await bis(() => post.abweisen === 0));
  schreiben("update post set naechster='2020-01-01 00:00:00.000Z' where status='wartend'");
  await anstossen();
  assert.ok(await bis(() => postZu("abgewiesen@example.ch")[0] === "gesendet"));
  assert.equal(post.mails.filter((m) => m.to[0] === "abgewiesen@example.ch").length, 1);
  // Der Webserver fällt mitten im Versand aus.
  schreiben("update post set status='sendet', updated='2020-01-01 00:00:00.000Z' where an='petra@example.ch'");
  await anstossen();
  assert.ok(await bis(() => postZu("petra@example.ch")[0] === "unklar"));
  ok("Versand: Ablehnung, späterer Versuch, keine Antwort und Absturz. Nichts geht verloren oder doppelt hinaus");

  // ---------------- Cockpit ----------------
  const eintrag = sql("select a.id from anmeldungen a join lager l on l.id=a.lager where l.jahr=2098 order by a.created limit 1");
  const stand = sql(`select updated from anmeldungen where id='${eintrag}'`);
  const aendern = (daten, id = eintrag) => { const f = new FormData(); f.set("daten", JSON.stringify(daten)); f.set("pdf", new Blob(["%PDF-1.4\n%%Test\n"], { type: "application/pdf" }), "neu.pdf"); return fetch(`${P}/api/anmeldung/${id}`, { method: "PUT", headers: intern, body: f }); };
  assert.equal((await aendern({ stand, notiz: "Erste" })).status, 204);
  assert.equal((await aendern({ stand, notiz: "Zweite" })).status, 409, "veralteter Stand");
  assert.equal(sql(`select notiz from anmeldungen where id='${eintrag}'`), "Erste");
  assert.equal((await melden(angaben("petra@example.ch"), { schluessel })).status, 200, "Eine Notiz der Lagerleitung macht den zweiten Versuch der Familie nicht zum Fehler");
  // Von Hand erfasst, die Antwort kam nie an, dann eine Notiz ergänzt: Sie darf nicht still verloren gehen.
  const vonHand = randomUUID(), erfassen = async (notiz) => { const f = new FormData(); f.set("daten", JSON.stringify({ ...angaben("hand@example.ch"), lager, schluessel: vonHand, quelle: "cockpit", notiz, post: [] })); f.set("pdf", new Blob(["%PDF-1.4\n%%Test\n"], { type: "application/pdf" }), "neu.pdf"); return (await fetch(`${P}/api/anmeldung`, { method: "POST", headers: intern, body: f })).status; };
  assert.deepEqual([await erfassen(""), await erfassen(""), await erfassen("Kommt später")], [200, 200, 409]);
  schreiben("delete from anmeldungen where json_extract(kontakt,'$.email')='hand@example.ch'");
  // Die Mails warten noch, da berichtigt die Lagerleitung die Adresse: Sie gehen an die neue, mit dem PDF, zu dem ihr Text gehört.
  const zuSpaet = sql("select id from anmeldungen where json_extract(kontakt,'$.email')='spaeter@example.ch'"), standS = () => sql(`select updated from anmeldungen where id='${zuSpaet}'`), mailsS = (feld) => sql(`select ${feld} from post where bezug='${zuSpaet}' order by antwort_an`).split("\n");
  const kontaktS = JSON.parse(sql(`select kontakt from anmeldungen where id='${zuSpaet}'`)), originalS = sql(`select json_extract(pdf,'$[0]') from anmeldungen where id='${zuSpaet}'`), pdfZu = async (id) => (await (await fetch(`${P}/api/post/${id}/pdf`, { headers: intern })).arrayBuffer()).byteLength;
  // Die Leitung hat für die Familie ihre eigene Adresse eingetragen. Die Korrektur ändert nur das Antwortziel der Leitungskopie.
  schreiben(`update post set status=case when antwort_an='' then 'fehler' else 'wartend' end, naechster='2099-01-01 00:00:00.000Z', an='spaeter@example.ch' where bezug='${zuSpaet}'`);
  const alterStand = mailsS("updated")[0];
  assert.equal((await aendern({ stand: standS(), kontakt: { ...kontaktS, email: "richtig-spaeter@example.ch" } }, zuSpaet)).status, 204);
  assert.equal((await pb("POST", `post/${mailsS("id")[0]}/nochmals`, { stand: alterStand, an: "spaeter@example.ch" }, intern)).status, 409, "ein altes Fenster setzt die Adresse nicht zurück");
  assert.deepEqual([mailsS("an"), mailsS("antwort_an").at(-1), mailsS("datei")], [["richtig-spaeter@example.ch", "spaeter@example.ch"], "richtig-spaeter@example.ch", [originalS, originalS]]);
  schreiben(`update post set status='wartend', an='leitung@example.ch' where bezug='${zuSpaet}' and antwort_an!=''`);
  assert.ok(await pdfZu(mailsS("id")[0]) > 5000, "nicht die neue Fassung, hier ein paar Bytes");
  // Oder gerade während des Versands: Scheitert er vorübergehend, geht der nächste Versuch an die neue Adresse. Ging sie hinaus, bleibt stehen, wohin.
  const nachVersand = async (status) => {
    schreiben(`update post set status='sendet', an='spaeter@example.ch', naechster='2099-01-01 00:00:00.000Z' where id='${mailsS("id")[0]}'`);
    assert.equal((await aendern({ stand: standS(), kontakt: kontaktS }, zuSpaet)).status, 204);
    assert.equal((await aendern({ stand: standS(), kontakt: { ...kontaktS, email: "richtig-spaeter@example.ch" } }, zuSpaet)).status, 204);
    assert.equal((await pb("PUT", `post/${mailsS("id")[0]}`, { status, warten: 9999999, an: "spaeter@example.ch" }, intern)).status, 204);
    return sql(`select status||' '||an from post where id='${mailsS("id")[0]}'`);
  };
  assert.deepEqual([await nachVersand("wartend"), await nachVersand("unklar")], ["wartend richtig-spaeter@example.ch", "unklar spaeter@example.ch"]);
  schreiben(`update post set datei='' where id='${mailsS("id")[0]}'`);
  assert.ok(await pdfZu(mailsS("id")[0]) < 100, "Mails von vor dieser Regel: neueste Fassung");
  schreiben(`update post set status='gesendet' where bezug='${zuSpaet}'`);
  assert.equal((await aendern({ stand: standS(), kontakt: kontaktS }, zuSpaet)).status, 204);
  assert.equal(mailsS("an")[0], "spaeter@example.ch", "Verschicktes zeigt weiterhin, wohin es ging");
  schreiben(`update post set an='spaeter@example.ch' where id='${mailsS("id")[0]}'`);
  const loeschen = await fetch(`${W}/api/cockpit/lager/${lager}`, { method: "DELETE", headers: { ...editor, Origin: W, "X-Cockpit": "1" } });
  assert.ok(loeschen.status >= 400, "Lager mit Anmeldungen nicht löschbar");
  assert.equal(sql(`select count(*) from lager where id='${lager}'`), "1");
  // Ohne Datum stimmten weder Alter noch Rechnung: ändern geht, leeren nicht, solange es Anmeldungen gibt.
  const datumSetzen = async (datum_von, datum_bis) => {
    const jetzt = (await pb("GET", `collections/lager/records/${lager}`)).daten;
    const r = await fetch(`${W}/api/cockpit/lager/${lager}`, { method: "POST", headers: { ...editor, Origin: W, "X-Cockpit": "1", "Content-Type": "application/json" }, body: JSON.stringify({ datum_von, datum_bis, vorher: JSON.stringify(jetzt), fotoUrl: "", fotoUrlVorher: "" }) });
    return [r.status, (await r.json()).message];
  };
  assert.equal((await pb("PATCH", `collections/lager/records/${lager}`, { status: "archiviert" })).status, 200);
  assert.deepEqual(await datumSetzen("", ""), [409, "Für dieses Lager gibt es Anmeldungen. Das Datum lässt sich ändern, aber nicht leeren."]);
  assert.equal((await datumSetzen("2098-02-02", "2098-02-09"))[0], 200);
  // Verschoben: Liste, Anmeldung und Formular sagen, dass die Tage nicht mehr passen.
  for (const [pfad, soll] of [["", /Tage passen nicht mehr zum Lager/], [`/${eintrag}`, /die Tage passen nicht mehr/], [`/${eintrag}?aendern=1`, /Neuer Zeitraum des Lagers/]]) assert.match(await (await fetch(`${W}${L}/anmeldungen${pfad}`, { headers: editor })).text(), soll);
  assert.equal((await datumSetzen(VON, BIS))[0], 200);
  assert.equal((await pb("PATCH", `collections/lager/records/${lager}`, { status: "veroeffentlicht" })).status, 200);
  await erneuern();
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
  await js(`(() => {
    const echt = window.fetch;
    window.fetch = async (u, o) => {
      if (String(u) !== "/api/adresse") return echt(u, o);
      if (window.adresseAus) throw new TypeError("weg");
      const { q, plz } = JSON.parse(o.body);
      await new Promise((r) => setTimeout(r, window.adresseMs || 0));
      if (plz === "5000" && q.startsWith("Musterweg ")) {
        return Response.json(["1", "2", "10", "12a"].map(n => ({ strasse: "Musterweg " + n, plz, ort: "Aarau" })));
      }
      return Response.json([{ strasse: "Musterweg ", plz: "5000", ort: "Aarau" }, { strasse: "Musterweg 12", plz: "8000", ort: "Zürich" }]);
    };
  })()`);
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
  assert.ok(await bis(async () => (await adresse()) === "Musterweg |5000|Aarau" && (await vorschlaege()) === 4), "Strasse ohne Nummer öffnet gleich alle Eingänge im gewählten Ort");
  await tippe("1");
  assert.equal(await vorschlaege(), 3, "1, 10 und 12a sofort, auch bei langsamer Antwort");
  await sleep(600);
  assert.equal(await vorschlaege(), 3, "eine getippte 1 schliesst die Liste nicht");
  await js("window.adresseMs = 0");
  await setze("kontakt.strasse", "Musterweg");
  await tippe(" ");
  assert.ok(await bis(async () => (await vorschlaege()) === 4), "auch das getippte Leerzeichen genügt");
  await js("document.querySelectorAll('[role=option]')[3].click()");
  assert.ok(await bis(async () => (await adresse()) === "Musterweg 12a|5000|Aarau" && (await vorschlaege()) === 0));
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
  assert.ok(await bis(async () => (await vorschlaege()) === 4));
  await ersetze("Musterweg 1");
  await sleep(300);
  assert.equal(await vorschlaege(), 3, "die iPhone-Tastatur kann auch die erste Ziffer als Ersetzung melden");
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
  assert.match(await text(), /Potenzieller Ski- \/ Board-Leiter/, "Wortlaut des bisherigen Anmeldeformulars");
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
  assert.deepEqual(await js("[...document.querySelectorAll('main select')].map((s) => { const st = getComputedStyle(s); return [st.appearance, st.backgroundImage.includes('svg'), parseFloat(st.paddingRight) >= 32]; })"), [["none", true, true], ["none", true, true]], "Auswahlfelder: eigener Pfeil mit Platz");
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
  // «Ganze Woche» gewählt, dann verschiebt die Lagerleitung das Lager: Der gemerkte Entwurf sagt, was fehlt, statt stehen zu bleiben.
  const verschoben = { ...person("Petra", { geburtsdatum: "17.04.1981", anreise: "2098-01-25", abreise: VON, skipass_von: "2098-01-26", skipass_bis: "2098-01-31" }), teilweise: false };
  await js(`localStorage.setItem("fitundfun-anmeldung-2098", ${JSON.stringify(JSON.stringify({ schluessel: randomUUID(), ...angaben("formular@example.ch", [verschoben]), schritt: 1, offen: 0 }))})`);
  await geh("/lager/2098/anmeldung");
  assert.ok(await bis(async () => (await wert("personen.0.vorname")) === "Petra"));
  await klick("Weiter");
  assert.ok(await bis(async () => /An- und Abreise wählen/.test(await text())));
  assert.ok(await bis(() => js("document.activeElement.id === 'personen.0.anreise'")), "Fokus auf der Anreise");
  await klick("Ganze Woche");
  await klick("Weiter");
  assert.match(await text(), /Ganze Woche, Ski, Skipass 6 Tage/);
  const eigeneTage = { ...verschoben, andereTage: true, skipass_bis: "2098-01-28" };
  await js(`localStorage.setItem("fitundfun-anmeldung-2098", ${JSON.stringify(JSON.stringify({ schluessel: randomUUID(), ...angaben("formular@example.ch", [eigeneTage]), schritt: 1, offen: 0 }))})`);
  await geh("/lager/2098/anmeldung");
  assert.ok(await bis(async () => (await wert("personen.0.vorname")) === "Petra"));
  await klick("Ganze Woche");
  await klick("Weiter");
  assert.ok(await bis(async () => /Skipass-Tage wählen/.test(await text())), "die individuell gewählten Tage entfallen nicht unbemerkt");
  await klick("Keiner");
  await klick("Weiter");
  assert.match(await text(), /ohne Skipass/);
  // Bereit zum Absenden, mit eigener Kennung. Danach ändert sich etwas, während das Formular offen ist.
  const bereitMit = async (email) => {
    await js(`localStorage.setItem("fitundfun-anmeldung-2098", ${JSON.stringify(JSON.stringify({ schluessel: randomUUID(), ...angaben(email, [person("Petra", { geburtsdatum: "17.04.1981" })]), schritt: 2, offen: -1 }))})`);
    await geh("/lager/2098/anmeldung");
    assert.ok(await bis(async () => /Anmeldung absenden/.test(await text())));
    await b.hydriert("form");
  };
  const angekommen = async (email) => { assert.ok(await bis(async () => /die Anmeldung ist eingegangen/.test(await text())), email); assert.ok(await bis(() => postZu(email)[0] === "gesendet")); };
  // Neues Lagerpasswort: Die Familie gibt es im Formular ein und kann absenden.
  await bereitMit("zugang@example.ch");
  await send("Network.setCookie", { name: cname, value: "alt", url: W });
  await klick("Anmeldung absenden");
  assert.ok(await bis(async () => /Bitte gib das Lagerpasswort nochmals ein/.test(await text())));
  await klick("Lagerpasswort eingeben");
  assert.ok(await bis(() => js("!!document.querySelector('[role=dialog] input[name=password]')")));
  await b.tippen("[role=dialog] input[name=password]", "falsch");
  await klick("Freischalten");
  assert.ok(await bis(async () => /Das Lagerpasswort ist nicht korrekt/.test(await text())), "es wird wirklich geprüft");
  await b.ersetzen("[role=dialog] input[name=password]", lies("lager-pw"));
  await klick("Freischalten");
  assert.ok(await bis(async () => !(await js("!!document.querySelector('[role=dialog]')")) && !/Lagerpasswort/.test(await text())), "danach verschwindet die Aufforderung");
  assert.equal(anzahl("and json_extract(a.kontakt,'$.email')='zugang@example.ch'"), 0, "Freischalten sendet nichts ab");
  // Während des Sendens ist das Formular gesperrt: Was dann noch dazukäme, ginge verloren.
  await js("(() => { const echt = window.fetch; window.fetch = async (u, o) => { if (String(u) === '/api/anmeldung') await new Promise((r) => { window.weiterSenden = r; }); return echt(u, o); }; })()");
  await klick("Anmeldung absenden");
  assert.ok(await bis(() => js("!!window.weiterSenden")));
  assert.ok(await js("(() => { const e = document.getElementById('bemerkung'); e.focus(); return document.activeElement !== e; })()"), "gesperrt");
  await js("window.weiterSenden()");
  await angekommen("zugang@example.ch");
  // «Zurück» nach «Weitere Familie anmelden»: Es gibt noch keine Personen, also beginnt es beim Kontakt.
  await bereitMit("zurueck@example.ch");
  await klick("Ändern: 1 Person"); await klick("Weiter");
  await klick("Anmeldung absenden");
  await angekommen("zurueck@example.ch");
  await klick("Weitere Familie anmelden");
  await js("history.back()"); await sleep(400);
  assert.ok(await js("!!document.getElementById('kontakt.vorname')"));
  // Das Lager wird kürzer: Das Formular zeigt den neuen Zeitraum und sagt, was zu prüfen ist.
  await bereitMit("kuerzer@example.ch");
  await lagerSetzen({ datum_bis: "2098-02-07" });
  await klick("Anmeldung absenden");
  assert.ok(await bis(async () => /Einige Angaben passen nicht mehr/.test(await text()) && /An- und Abreise wählen/.test(await text())));
  assert.ok(await bis(() => js("(() => { const r = document.activeElement.id === 'personen.0.anreise' && document.activeElement.getBoundingClientRect(); return r && r.top >= 0 && r.bottom <= innerHeight; })()")), "springt zum Feld, sobald es da ist");
  await klick("Ganze Woche"); await klick("Weiter");
  await js("history.back()");
  assert.ok(await bis(() => js("!!document.querySelector('[aria-label=Bearbeiten], [id^=\"personen.\"]')")), "Zurück-Taste führt trotz Neuladen zu den Personen");
  await klick("Weiter");
  await klick("Anmeldung absenden");
  await angekommen("kuerzer@example.ch");
  await lagerSetzen({ datum_bis: BIS });
  // Zurück in den Entwurf: Die Anmeldung ist geschlossen, das ist kein Netzfehler.
  await bereitMit("entwurf@example.ch");
  await lagerSetzen({ status: "entwurf" });
  await klick("Anmeldung absenden");
  assert.ok(await bis(async () => /Die Anmeldung ist inzwischen geschlossen/.test(await text())));
  await lagerSetzen({ status: "veroeffentlicht" });
  for (const email of ["zugang", "zurueck", "kuerzer"]) schreiben(`delete from post where bezug in (select id from anmeldungen where json_extract(kontakt,'$.email')='${email}@example.ch'); delete from anmeldungen where json_extract(kontakt,'$.email')='${email}@example.ch'`);
  await js("localStorage.clear()");
  assert.equal(konsole.filter((z) => !/40[149]|422/.test(JSON.stringify(z))).length, 0);
  konsole.length = 0; // die gewollten Ablehnungen
  ok("Formular: Fehler, Neuladen, Zurück-Taste, Funkloch, Doppelklick, neues Lagerpasswort und geändertes Lager");

  const [name, ...rest] = lies("ed-cookie").split("=");
  await send("Network.setCookie", { name, value: rest.join("="), url: W });
  await groesse(1280, 900);
  await geh(`${L}/anmeldungen`);
  const liste = await text();
  for (const teil of ["Die Anmeldung ist offen bis", "Mail nicht angekommen", "1 Allergie"]) assert.ok(liste.includes(teil), teil);
  assert.match(liste, new RegExp(`Zu bestätigen\\s+${anzahl()}\\s`), "alle ohne Zusage zuoberst in einer Gruppe");
  assert.doesNotMatch(liste, /\nBestätigt|Personen pro Nacht/, "leere Gruppen fehlen, die Zahlen haben ihre eigene Ansicht");
  await js("[...document.querySelectorAll('nav[aria-label=Ansicht] a')].at(-1).click()");
  assert.ok(await bis(() => js("location.search === '?ansicht=zahlen' && !!document.querySelector('[aria-controls=zahlen-einzelheiten]')")));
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
  // Das Lager wird kürzer, und die gekürzten Tage stimmen schon: Speichern geht trotzdem, sonst bliebe die Rechnung blockiert.
  const vorKuerzen = sql(`select personen from anmeldungen where id='${eintrag}'`), abreiseE = () => sql(`select json_extract(personen,'$[0].abreise') from anmeldungen where id='${eintrag}'`);
  await lagerSetzen({ datum_bis: "2098-02-07" });
  schreiben(`update anmeldungen set personen=json_set(personen,'$[0].skipass_bis','2098-02-06') where id='${eintrag}'`);
  await geh(`${L}/anmeldungen/${eintrag}?aendern=1`);
  await b.hydriert("#notiz");
  assert.match(await text(), /Neuer Zeitraum des Lagers/);
  await setze("notiz", "Telefonat am Freitag");
  await js("window.bestaetige = window.confirm; window.confirm = (frage) => { window.frage = frage; return false; }");
  await klick("Speichern");
  assert.match(await js("window.frage"), /08\.02\.2098/);
  assert.equal(abreiseE(), BIS, "die Notiz allein kürzt keine Tage");
  assert.equal(await wert("notiz"), "Telefonat am Freitag");
  await js("window.confirm = window.bestaetige");
  await klick("Speichern");
  assert.ok(await bis(() => abreiseE() === "2098-02-07"));
  assert.ok(await bis(() => js("location.search === ''")));
  await lagerSetzen({ datum_bis: BIS });
  schreiben(`update anmeldungen set personen='${vorKuerzen.replace(/'/g, "''")}' where id='${eintrag}'`);
  // Die Sitzung läuft ab, während jemand tippt: Die Eingaben bleiben, und nach dem Anmelden in einem anderen Tab geht es weiter.
  await geh(`${L}/anmeldungen/${eintrag}?aendern=1`);
  await b.hydriert("#notiz");
  await setze("notiz", "Lange getippt");
  await send("Network.deleteCookies", { name, url: W });
  await klick("Speichern");
  assert.ok(await bis(async () => /Du bist nicht mehr angemeldet\. Deine Eingaben sind noch da/.test(await text())));
  assert.deepEqual([await js("location.pathname"), await wert("notiz")], [`${L}/anmeldungen/${eintrag}`, "Lange getippt"]);
  await send("Network.setCookie", { name, value: rest.join("="), url: W });
  // Nach dem Speichern bleibt das Formular gesperrt, bis die Ansicht da ist: Nachgetragenes ginge sonst still verloren.
  await js("(() => { window.offenGesehen = 0; const uhr = setInterval(() => { const e = document.getElementById('notiz'); if (!e) return clearInterval(uhr); if (document.body.innerText.includes('Gespeichert ✓') && !e.closest('[inert]')) window.offenGesehen++; }, 40); })()");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: -1, uploadThroughput: -1 });
  await klick("Speichern");
  assert.ok(await bis(() => sql(`select notiz from anmeldungen where id='${eintrag}'`) === "Lange getippt"));
  assert.ok(await bis(() => js("location.search === ''")));
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  assert.ok((await js("window.offenGesehen")) <= 2, "höchstens einen Augenblick offen");
  konsole.length = 0;
  ok("Cockpit-Liste und Korrektur: Hinweise sichtbar, das Original des PDFs bleibt, abgelaufene Sitzung verliert nichts");

  // ---------------- Nächstes Lager einrichten ----------------
  naechstes = (await pb("POST", "collections/lager/records", { jahr: 2099, titel: "Lager 2099", datum_von: "2099-02-07", datum_bis: "2099-02-14", status: "entwurf" })).daten.id;
  const N = `/admin/lager/${naechstes}`, statusVon = (id) => sql(`select status from lager where id='${id}'`), planungNeu = (feld) => sql(`select ${feld} from lagerplanung where lager='${naechstes}'`);
  await geh("/admin");
  const karte = await js(`document.querySelector('section:has(a[href="${N}"])').innerText`);
  assert.match(karte, /Einrichten\nAnmeldezeitraum/);
  assert.doesNotMatch(karte, /Veröffentlich/, "keine Aufgabe, solange das Lager 2098 noch nicht vorbei ist");
  // Jede Karte hat dieselben Zeilen in derselben Reihenfolge, und jede führt zum Reiter mit demselben Namen.
  const zeilen = await js(`[...document.querySelectorAll('main section')].map((s) => [...s.querySelectorAll(':scope > a')].map((a) => a.querySelector('span > span').textContent + ' ' + a.getAttribute('href').split('/').slice(4).join('/')).join())`);
  assert.deepEqual([...new Set(zeilen)], ["Einrichten ,Dokumente dokumente,Anmeldungen anmeldungen,Rechnungen rechnungen,E-Mail an Familien emails"]);
  await js(`document.querySelector('main a[href="${N}"]').click()`);
  assert.ok(await bis(() => js(`location.pathname === '${N}' && !!document.querySelector('nav[aria-label="Bereiche des Lagers"]')`)));
  await geh(`${N}?schritt=anmeldung`);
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
  const standVon = (id) => sql(`select updated from anmeldungen where id='${id}'`);
  const vorZusage = post.mails.length;
  const zeitraumJetzt = () => sql(`select datum_von||datum_bis from lager where id='${lager}'`);
  const vorVerlaengerung = zeitraumJetzt();
  await lagerSetzen({ datum_bis: "2098-02-09" });
  assert.equal((await pb("POST", `anmeldung/${eintrag}/bestaetigen`, { stand: standVon(eintrag), zeitraum: vorVerlaengerung, mail: {} }, intern)).status, 409, "der Zeitraum gilt bis zum Einreihen");
  await klick("Bestätigen");
  assert.ok(await bis(async () => /Lagerzeitraum wurde inzwischen geändert/.test(await text())));
  assert.deepEqual([bestaetigt(), post.mails.length], [0, vorZusage], "auch beim Verlängern muss die neue Woche zuerst sichtbar sein");
  await lagerSetzen({ datum_von: "2098-02-02", datum_bis: BIS });
  await geh(`${L}/anmeldungen/${eintrag}`);
  assert.ok(await js(`${knopf("Bestätigen")}.disabled`), "die Tage müssen zum Lager passen");
  await lagerSetzen({ datum_von: VON });
  await geh(`${L}/anmeldungen/${eintrag}`);
  await b.hydriert("main button");
  await js(`(() => { const k = ${knopf("Bestätigen")}; k.click(); k.click(); })()`);
  assert.ok(await bis(() => post.mails.length === vorZusage + 1));
  assert.deepEqual([post.mails.at(-1).to[0], post.mails.at(-1).subject, post.mails.at(-1).attachments.length, bestaetigt()], ["petra@example.ch", "Bestätigt: Lager 2098", 0, 1]);
  assert.match(post.mails.at(-1).text_body, /^Du bist dabei\n\nHoi Petra\n\nDie Anmeldung ist bestätigt\./);
  assert.ok(await bis(() => js(`location.pathname === '${L}/anmeldungen/${reihe[1]}'`)), "danach gleich die nächste");
  assert.equal((await pb("POST", `anmeldung/${eintrag}/bestaetigen`, { stand: standVon(eintrag), zeitraum: zeitraumJetzt(), mail: {} }, intern)).status, 409, "nur einmal");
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
  assert.equal((await pb("POST", `anmeldung/${reihe[1]}/bestaetigen`, { stand: standVon(reihe[1]), zeitraum: zeitraumJetzt(), mail: {} }, intern)).status, 409, "Storniertes bekommt keine Zusage");
  assert.equal((await pb("POST", `anmeldung/${reihe[1]}/status`, { status: "angemeldet", stand: "alt" }, intern)).status, 409);
  // Zugesagt, der Mailserver ist weg, dann storniert: «Du bist dabei» darf nicht nachträglich ankommen. Was
  // vielleicht schon ankam, bleibt sichtbar, lässt sich aber nicht nochmals senden.
  const zusagen = () => sql(`select status from post where bezug='${eintrag}' order by status`).split("\n"), standE = () => sql(`select updated from anmeldungen where id='${eintrag}'`);
  schreiben(`update post set status='unklar' where bezug='${eintrag}'; update post set status='wartend', naechster='2099-01-01 00:00:00.000Z' where bezug='${eintrag}' and betreff like 'Best%'`);
  assert.equal((await pb("POST", `anmeldung/${eintrag}/status`, { status: "storniert", stand: standE() }, intern)).status, 204);
  assert.ok(zusagen().length && zusagen().every((s) => s === "unklar"), zusagen().join());
  const storniert = sql(`select id from post where bezug='${eintrag}' limit 1`);
  assert.equal((await pb("POST", `post/${storniert}/nochmals`, { stand: sql(`select updated from post where id='${storniert}'`), an: "petra@example.ch" }, intern)).status, 409);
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
  const unklareMails = () => js(`fetch('/admin').then((r) => r.text()).then((t) => Number([...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('a[href="${L}/anmeldungen"]')].map((a) => a.textContent.match(/(\\d+) Mail nicht angekommen/)?.[1]).find(Boolean) ?? 0))`);
  const offeneMails = () => Number(sql(`select count(*) from post p join anmeldungen a on a.id=p.bezug where a.lager='${lager}' and a.status='angemeldet' and p.status in ('fehler','unklar')`));
  /** Die Übersicht zählt Anmeldungen, nicht Mails: So viele Einträge stehen auf der Seite dahinter. */
  const betroffen = () => Number(sql(`select count(distinct p.bezug) from post p join anmeldungen a on a.id=p.bezug where a.lager='${lager}' and a.status='angemeldet' and p.status in ('fehler','unklar')`));
  assert.ok(sql(`select count(*) from post where bezug='${eintrag}' and status='unklar'`) !== "0");
  assert.equal(await unklareMails(), betroffen());
  assert.equal((await wieder("angemeldet")).status, 204);
  assert.equal(await unklareMails(), betroffen());
  await geh(`${L}/anmeldungen/${eintrag}`);
  await b.hydriert("aside button");
  const vorAbhaken = offeneMails();
  await klick("Ist angekommen");
  assert.ok(await bis(() => offeneMails() === vorAbhaken - 1));
  assert.equal(await unklareMails(), betroffen());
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

  // ---------------- Ausnahmen: jeder Tag einzeln, eigener Preis ----------------
  const besuch = reihe[2], personVon = (id) => JSON.parse(sql(`select json_extract(personen,'$[0]') from anmeldungen where id='${id}'`));
  await geh(`${L}/anmeldungen/${besuch}?aendern=1`);
  await b.hydriert("#notiz");
  await js("[...document.querySelectorAll('button[aria-expanded=false]')].at(-1).click()");
  assert.ok(await bis(() => js("!!document.querySelector('[aria-label=\"Tagsüber da, Samstag\"]')")));
  assert.ok(!(await js("[...document.querySelectorAll('legend, label')].some((x) => /^(Im Lager|Nur teilweise|Andere Tage)$/.test(x.textContent.trim()))")), "nur ein Ort für die Tage");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Tage bei ${breite} px`); }
  const tagTippen = (name, n = 0) => js(`document.querySelectorAll('[aria-label="${name}"]')[${n}].click()`);
  // Nur am Mittwoch zu Besuch: alle anderen Tage weg.
  for (const tag of ["Sonntag", "Montag", "Dienstag", "Donnerstag", "Freitag"]) await tagTippen(`Tagsüber da, ${tag}`);
  await tagTippen("Tagsüber da, Samstag"); await tagTippen("Tagsüber da, Samstag", 1);
  assert.ok(await js("document.querySelector('[aria-label=\"Schläft im Haus, Mittwoch auf Donnerstag\"]').disabled"), "ohne den nächsten Tag keine Nacht");
  assert.match(await text(), /Mi 5\. Feb, ohne Übernachtung, Skipass 1 Tag/);
  await tagTippen("Skipass, Mittwoch");
  await tagTippen("Tagsüber da, Mittwoch");
  await klick("Speichern");
  assert.ok(await bis(async () => /Mindestens einen Tag wählen/.test(await text())), "ganz ohne Tag geht es nicht");
  await tagTippen("Tagsüber da, Mittwoch");
  await setze("personen.0.preis.lager", "abc");
  await klick("Speichern");
  assert.ok(await bis(async () => /Lager: Betrag prüfen/.test(await text())));
  await setze("personen.0.preis.lager", "30");
  await klick("Speichern");
  assert.ok(await bis(() => personVon(besuch).preis?.lager === 3000));
  assert.deepEqual((({ anreise, abreise, skipass_von, weg }) => [anreise, abreise, skipass_von, weg])(personVon(besuch)), ["2098-02-05", "2098-02-05", "", undefined]);
  assert.ok(await bis(async () => /Mi 5\. Feb, ohne Übernachtung\s+ohne Skipass/.test(await text()) && /Eigener Preis: Lager 30\.00/.test(await text())), "die Ansicht zeigt es");
  // Zwischendurch weg: Lücke und Nächte bleiben auch nach dem erneuten Öffnen.
  await geh(`${L}/anmeldungen/${besuch}?aendern=1`);
  await b.hydriert("#notiz");
  await js("[...document.querySelectorAll('button[aria-expanded=false]')].at(-1).click()");
  await bis(() => js("!!document.querySelector('[aria-label=\"Tagsüber da, Samstag\"]')"));
  assert.equal(await wert("personen.0.preis.lager"), "30");
  await klick("Ganze Woche");
  assert.match(await text(), /Ganze Woche\n/); assert.doesNotMatch(await js("document.querySelector('fieldset p').textContent"), /Skipass/, "wer keinen Skipass hatte, bekommt keinen");
  for (const tag of ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag"]) await tagTippen(`Skipass, ${tag}`);
  // Aus Versehen abgewählt: Nochmals tippen stellt Nächte und Skipass her.
  await tagTippen("Tagsüber da, Dienstag"); await tagTippen("Tagsüber da, Dienstag");
  assert.match(await js("document.querySelector('fieldset p').textContent"), /^Ganze Woche, Skipass 6 Tage$/);
  // «Eigener Preis» bleibt beim Leeren offen.
  await setze("personen.0.preis.lager", "");
  assert.ok(await js("document.getElementById('personen.0.preis.lager').closest('details').open"));
  // «Weder noch» und zurück, während jemand am Mittwoch weg ist: kein Skipass an einem Tag, an dem er nicht da ist.
  await tagTippen("Tagsüber da, Mittwoch"); await klick("Weder noch"); await klick("Ski");
  assert.deepEqual(await js("(() => { const e = document.querySelector('[aria-label=\"Skipass, Mittwoch\"]'); return [e.checked, e.disabled]; })()"), [false, true]);
  await tagTippen("Tagsüber da, Mittwoch");
  await klick("Mittel");
  await tagTippen("Tagsüber da, Dienstag");
  await tagTippen("Schläft im Haus, Mittwoch auf Donnerstag");
  await setze("personen.0.preis.lager", "");
  await klick("Speichern");
  assert.ok(await bis(() => personVon(besuch).weg?.[0] === "2098-02-04"));
  assert.deepEqual((({ anreise, abreise, weg, ohne_nacht, pause, preis }) => ({ anreise, abreise, weg, ohne_nacht, pause, preis }))(personVon(besuch)), { anreise: VON, abreise: BIS, weg: ["2098-02-04"], ohne_nacht: ["2098-02-05"], pause: ["2098-02-04"], preis: undefined });
  assert.ok(await bis(async () => /Sa 1\. – Sa 8\. Februar, 4 Nächte\s+5 Tage Skipass/.test(await text())));
  assert.equal((await fetch(`${W}/api/pdf/anmeldungen/${besuch}`, { headers: editor })).headers.get("content-type"), "application/pdf");
  // Eine Familie kann nichts davon mitschicken.
  const frech = await melden(angaben("frech@example.ch", [person("Frech", { preis: { lager: 0 }, weg: ["2098-02-04"], ohne_nacht: ["2098-02-02"], pause: ["2098-02-03"] })]));
  assert.equal(frech.status, 200);
  assert.deepEqual(Object.keys(JSON.parse(sql("select json_extract(personen,'$[0]') from anmeldungen where json_extract(kontakt,'$.email')='frech@example.ch'"))).filter((k) => ["preis", "weg", "ohne_nacht", "pause"].includes(k)), []);
  schreiben("delete from post where bezug in (select id from anmeldungen where json_extract(kontakt,'$.email')='frech@example.ch'); delete from anmeldungen where json_extract(kontakt,'$.email')='frech@example.ch'");
  konsole.length = 0;
  ok("Ausnahmen: Tagesbesuch, Lücken, einzelne Nächte und eigener Preis, nur im Cockpit");

  // ---------------- Rechnungen ----------------
  const stufe = (name, ab, bis_, mehr) => ({ name, ab, bis: bis_, ...mehr });
  const tarife = { lager: [stufe("Alle", 0, null, { woche: 51000, nacht: null })], skipass: [stufe("Alle", 0, null, { ausweis: false, tage: [null, null, null, null, null, 24800, null, null] })], kurtaxe: [stufe("Alle", 0, null, { nacht: 200 })], kartendepot: 500 };
  const rechnung = (feld, email) => sql(`select ${feld} from rechnungen where email='${email}' and lager='${lager}' order by created desc limit 1`), zahl = (wo = "") => Number(sql(`select count(*) from rechnungen where lager='${lager}' ${wo}`));
  const rufe = (pfad, daten, m = "POST") => pb(m, "rechnung" + pfad, daten, intern), standVon_ = (id) => sql(`select updated from rechnungen where id='${id}'`);
  const planungSetzen = async (daten) => assert.equal((await pb("PATCH", `collections/lagerplanung/records/${planung}`, daten)).status, 200);
  // Alle zugesagt bis auf eine: Für sie darf noch keine Rechnung entstehen.
  schreiben(`update anmeldungen set bestaetigt='2026-01-01 00:00:00.000Z' where lager='${lager}' and status='angemeldet' and bestaetigt='' and id!='${reihe[1]}'`);
  const zugesagte = anzahl("and a.status='angemeldet' and a.bestaetigt!=''");
  await geh(`${L}/rechnungen`);
  assert.match(await text(), /Zuerst braucht es Preise[^]*1 Anmeldung ist noch nicht bestätigt/);
  assert.equal(zahl(), 0);
  await planungSetzen({ tarife, zahlbar_bis: "2098-01-15" });
  // Die Übersicht zählt schon, was beim Öffnen entsteht.
  assert.match(await js(`fetch('/admin').then((r) => r.text()).then((t) => [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('main a[href="${L}/rechnungen"]')][0].textContent)`), new RegExp(`${zugesagte} zu prüfen`));
  assert.equal(zahl(), 0, "Lesen allein schreibt nichts");
  await geh(`${L}/rechnungen`);
  assert.ok(await bis(() => zahl() === zugesagte), "Entwürfe entstehen von selbst");
  assert.ok(await bis(async () => new RegExp(`Zu prüfen\\s+${zugesagte}\\s`).test(await text())));
  await geh(`${L}/rechnungen`); await sleep(700);
  assert.deepEqual([zahl(), zahl(`and anmeldung='${reihe[1]}'`)], [zugesagte, 0], "nochmals öffnen verdoppelt nichts");
  assert.ok(!(await js("[...document.querySelectorAll('button')].some((x) => /senden$/.test(x.textContent.trim()))")), "ungeprüft gibt es keinen Knopf zum Senden");
  assert.match(await text(), /Vor dem Senden braucht es ein Konto/);
  assert.equal(rechnung("total", "petra@example.ch"), String(51000 + 24800 + 1400 + 500));
  const petra = rechnung("id", "petra@example.ch");
  assert.equal((await fetch(`${W}/api/pdf/rechnungen/${petra}`, { headers: editor })).status, 409, "keine Vorschau ohne Konto");
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  assert.ok(await js(`${knopf("Geprüft")}.disabled`), "ohne Konto lässt sich nichts freigeben");
  // Auch an der Oberfläche vorbei geht nichts Ungeprüftes hinaus.
  assert.equal((await rufe(`/${petra}/nummer`, { stand: standVon_(petra) })).status, 409);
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
  // Neue Preise: Unberührte Entwürfe ziehen beim Öffnen nach.
  const teurer = structuredClone(tarife); teurer.lager[0].woche = 52000;
  await planungSetzen({ tarife: teurer });
  await geh(`${L}/rechnungen`);
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === String(52000 + 24800 + 1400 + 500)));
  await planungSetzen({ tarife });
  await geh(`${L}/rechnungen/${petra}`);
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === String(51000 + 24800 + 1400 + 500)), "auch wenn man direkt die Rechnung öffnet");
  assert.equal(zahl(), zugesagte);
  ok("Entwürfe: von selbst mit der Zusage, genau einmal, folgen den Preisen, ohne Prüfung geht nichts hinaus");

  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  const feldSetzen = (label, w) => js(`(() => { const e = document.querySelector('[aria-label=${JSON.stringify(label)}]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(w)}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await feldSetzen("Skipass, Petra Muster", "0");
  await klick("Speichern");
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === "52400"), "ohne Skipass fällt auch das automatische Depot weg");
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  await feldSetzen("Skipass, Petra Muster", "248");
  await klick("Speichern");
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === "77700"), "ein positiver Preis holt das Depot auch nach dem Speichern zurück");
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  await klick("Betrag");
  await js("[...document.querySelectorAll('[aria-label=\"Weiterer Betrag, Beschreibung\"]')].at(-1).focus()");
  await send("Input.insertText", { text: "Anzahlung" });
  await feldSetzen("Betrag, Anzahlung", "-100");
  await feldSetzen("Lager, Petra Muster", "4x0");
  assert.ok(!(await js(`!!${knopf("Geprüft")}`)), "erst speichern, dann prüfen");
  await klick("Speichern");
  assert.ok(await bis(async () => /«4x0» ist kein Betrag/.test(await text())));
  await feldSetzen("Lager, Petra Muster", "480.50");
  await klick("Speichern");
  assert.ok(await bis(() => rechnung("total", "petra@example.ch") === String(48050 + 24800 + 1400 + 500 - 10000)));
  assert.equal((await rufe(`/${petra}`, { stand: "alt", total: 1 }, "PUT")).status, 409);
  for (const stand of ["alt", undefined]) assert.equal((await rufe(`/${petra}`, { stand }, "DELETE")).status, 409, "das Aufräumen löscht keinen inzwischen bearbeiteten Entwurf");
  // In einem zweiten Fenster ändert jemand die Frist: «Neu berechnen» verwirft nur, was auf dem Bildschirm steht.
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  assert.equal((await rufe(`/${petra}`, { stand: standVon_(petra), frist: "2098-01-18" }, "PUT")).status, 204);
  await klick("Neu berechnen");
  assert.ok(await bis(async () => /Diese Rechnung wurde inzwischen geändert/.test(await text())));
  assert.deepEqual([rechnung("total", "petra@example.ch"), rechnung("frist", "petra@example.ch")], ["64750", "2098-01-18"]);
  assert.equal((await rufe(`/${petra}`, { stand: standVon_(petra), frist: "2098-01-15" }, "PUT")).status, 204);
  // Von Hand Geändertes bleibt stehen, auch wenn die Preise wechseln: Es steht da, und die Lagerleitung entscheidet.
  await planungSetzen({ tarife: teurer });
  await geh(`${L}/rechnungen`); await sleep(900);
  assert.equal(rechnung("total", "petra@example.ch"), "64750");
  assert.match(await text(), /Anmeldung oder Preise seither geändert/);
  await planungSetzen({ tarife });
  await geh(`${L}/rechnungen`);
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Rechnung bei ${breite} px`); }
  // Preise ändern, während jemand prüft: Die Freigabe gilt nur für das, was auf dem Bildschirm stand.
  await planungSetzen({ tarife: teurer });
  await klick("Geprüft");
  assert.ok(await bis(async () => /Anmeldung oder Preise wurden inzwischen geändert/.test(await text())));
  assert.equal(rechnung("geprueft", "petra@example.ch"), "");
  await planungSetzen({ tarife });
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  await klick("Geprüft");
  assert.ok(await bis(() => rechnung("geprueft", "petra@example.ch") !== ""));
  assert.ok(await bis(() => js(`location.pathname !== '${L}/rechnungen/${petra}' && /rechnungen\\/[a-z0-9]{15}$/.test(location.pathname)`)), "danach gleich die nächste");
  await geh(`${L}/rechnungen`);
  assert.match(await text(), /Bereit zum Senden\s+1\s/);
  // Ein anderes, ebenfalls gültiges Konto: Das hat niemand geprüft.
  const kontoJetzt = JSON.parse(planungJetzt("konto"));
  await planungSetzen({ konto: { ...kontoJetzt, iban: "CH5604835012345678009" } });
  await geh(`${L}/rechnungen`);
  assert.doesNotMatch(await text(), /Bereit zum Senden/);
  await planungSetzen({ konto: kontoJetzt });
  await geh(`${L}/rechnungen`);
  assert.ok(await js(`${knopf("1 Rechnung senden")}.disabled`), "alle zusammen erst, wenn jede geprüft ist");
  // Jemand speichert, während das PDF entsteht: Es zeigt eine alte Fassung und darf nicht hinaus. Geprüft ist die neue auch nicht mehr.
  const reserviert = (await rufe(`/${petra}/nummer`, { stand: standVon_(petra) }, "POST")).daten;
  assert.deepEqual(reserviert, { nummer: "2098-001", stand: standVon_(petra) });
  const fassungJetzt = () => ({ planung: planungJetzt("updated"), zeitraum: zeitraumJetzt() });
  let fassungen = fassungJetzt();
  const paket = (stand, anmeldung = standE()) => { const f = new FormData(); f.set("daten", JSON.stringify({ stand, anmeldung, ...fassungen, mail: { an: "petra@example.ch", betreff: "alt" } })); f.set("pdf", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "alt.pdf"); return f; };
  const hinaus = async (...stand) => (await fetch(`${P}/api/rechnung/${petra}/senden`, { method: "POST", headers: intern, body: paket(...stand) })).status;
  // Oder jemand storniert in diesem Moment die Anmeldung: Die Rechnung ist unverändert, darf aber auch nicht hinaus.
  const vorWechsel = fassungen;
  await planungSetzen({ konto: { ...kontoJetzt, iban: "CH5604835012345678009" } });
  assert.equal(await hinaus(reserviert.stand), 409, "Konto gewechselt, während das PDF entstand");
  await planungSetzen({ konto: kontoJetzt });
  fassungen = { ...fassungJetzt(), zeitraum: "alt" };
  assert.equal(await hinaus(reserviert.stand), 409, "Lager geändert");
  fassungen = fassungJetzt();
  assert.notEqual(fassungen.planung, vorWechsel.planung);
  const vorStorno = standE(), zusageVon = sql(`select bestaetigt from anmeldungen where id='${eintrag}'`);
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal(await hinaus(reserviert.stand, vorStorno), 409);
  assert.equal((await wieder("angemeldet")).status, 204);
  assert.equal(await hinaus(reserviert.stand, vorStorno), 409, "auch nicht, wenn sie danach wieder gilt, aber ohne Zusage");
  schreiben(`update anmeldungen set bestaetigt='${zusageVon}' where id='${eintrag}'`);
  assert.equal((await rufe(`/${petra}`, { stand: reserviert.stand, frist: "2098-01-20" }, "PUT")).status, 204);
  assert.equal(rechnung("geprueft", "petra@example.ch"), "");
  for (const stand of [reserviert.stand, standVon_(petra)]) assert.equal(await hinaus(stand), 409);
  assert.equal(rechnung("status", "petra@example.ch"), "entwurf");
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  assert.ok(!(await js(`!!${knopf("Senden")}`)));
  await klick("Geprüft");
  assert.ok(await bis(() => rechnung("geprueft", "petra@example.ch") !== ""));
  await geh(`${L}/rechnungen/${petra}`);
  await b.hydriert("#frist");
  const vorMail = post.mails.length;
  await js(`(() => { const k = ${knopf("Senden")}; k.click(); k.click(); })()`);
  assert.ok(await bis(() => post.mails.length === vorMail + 1));
  const mail = post.mails.at(-1);
  assert.deepEqual([mail.to[0], mail.attachments[0].filename, rechnung("status", "petra@example.ch")], ["petra@example.ch", "Rechnung-2098-001.pdf", "gesendet"]);
  assert.match(mail.text_body, /CHF 647\.50/);
  assert.equal((await rufe(`/${petra}`, { stand: standVon_(petra), total: 1 }, "PUT")).status, 409, "Verschicktes bleibt, wie es ist");
  assert.equal((await rufe(`/${petra}`, undefined, "DELETE")).status, 409);
  assert.equal((await rufe(`/${petra}/geprueft`, { stand: standVon_(petra), stand_anmeldung: "x" })).status, 409);
  ok("Rechnung ändern, prüfen und senden: Beträge geprüft, PDF in der Mail, danach unveränderlich");

  // Die übrigen einzeln prüfen, wie die Lagerleitung: Nach jeder folgt die nächste, am Schluss die Liste.
  // Der Skipass für fünf Tage mit Lücke hat keinen Preis: Diese Rechnung lässt sich erst prüfen, wenn einer abgemacht ist.
  const offene = () => zahl("and status='entwurf' and geprueft=''"), ohnePreis = sql(`select id from rechnungen where anmeldung='${besuch}'`);
  await geh(`${L}/rechnungen/${ohnePreis}`);
  await b.hydriert("#frist");
  assert.match(await text(), /Es fehlt noch ein Preis/);
  assert.ok(await js(`${knopf("Geprüft")}.disabled`));
  const mitFuenf = structuredClone(tarife); mitFuenf.skipass[0].tage = mitFuenf.skipass[0].tage.map((x) => x ?? 21000);
  await planungSetzen({ tarife: mitFuenf });
  await geh(`${L}/rechnungen`); await sleep(900);
  assert.equal(sql(`select json_extract(zeilen,'$[0].skipass.rappen') is null from rechnungen where id='${ohnePreis}'`), "1", "ein Skipass mit Lücke bleibt offen, auch wenn fünf Tage am Stück einen Preis haben");
  schreiben(`update anmeldungen set personen=json_set(personen,'$[0].preis',json('{"skipass":21000}')) where id='${besuch}'`);
  await geh(`${L}/rechnungen`);
  // 4 Nächte zu 80 statt der Woche, 5 Tage Skipass, 4 Nächte Kurtaxe und das Depot.
  assert.ok(await bis(() => sql(`select total from rechnungen where id='${ohnePreis}'`) === String(4 * 8000 + 21000 + 4 * 200 + 500)), "Lücken im Aufenthalt rechnen richtig");
  await bis(async () => !/nachgeführt/.test(await text()));
  await js("[...document.querySelectorAll('main a')].find((x) => x.textContent.trim() === 'Jetzt prüfen').click()");
  for (let n = offene(); n; n--) {
    assert.ok(await bis(() => js(`/rechnungen\\/[a-z0-9]{15}$/.test(location.pathname) && !!${knopf("Geprüft")} && !${knopf("Geprüft")}.disabled`)), `noch ${n} zu prüfen`);
    const hier = await js("location.pathname");
    await b.hydriert("#frist");
    await klick("Geprüft");
    assert.ok(await bis(async () => offene() === n - 1 && (await js("location.pathname")) !== hier), `${hier} geprüft`);
  }
  assert.equal(await js("location.pathname"), `${L}/rechnungen`, "zuletzt zurück zur Liste");
  // Eine Anmeldung wird danach korrigiert: Ihre Freigabe verfällt, und damit geht auch «alle senden» nicht mehr.
  const spaeter = rechnung("id", "spaeter@example.ch"), gesendete = () => zahl("and status='gesendet'"), bereit = zahl("and status='entwurf'");
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  assert.ok(await js(`!${knopf(`${bereit} Rechnungen senden`)}.disabled`));
  const abreise = (tag) => schreiben(`update anmeldungen set personen=json_set(personen,'$[0].abreise','${tag}','$[0].skipass_bis','2098-02-05') where id=(select anmeldung from rechnungen where id='${spaeter}')`), vorher_ = sql(`select personen from anmeldungen where id=(select anmeldung from rechnungen where id='${spaeter}')`);
  abreise("2098-02-06");
  await klick(`${bereit} Rechnungen senden`);
  assert.ok(await bis(async () => /Zuerst jede Rechnung prüfen\. Es ist nichts hinausgegangen/.test(await text())), "auch wenn die Seite noch den alten Stand zeigt");
  assert.equal(gesendete(), 1);
  assert.ok(await bis(() => sql(`select geprueft from rechnungen where id='${spaeter}'`) === ""), "nachgeführt und wieder zu prüfen");
  schreiben(`update anmeldungen set personen='${vorher_.replace(/'/g, "''")}' where id=(select anmeldung from rechnungen where id='${spaeter}')`);
  await geh(`${L}/rechnungen`); await sleep(900);
  await geh(`${L}/rechnungen/${spaeter}`);
  await b.hydriert("#frist");
  await klick("Geprüft");
  assert.ok(await bis(() => js(`location.pathname === '${L}/rechnungen'`)));
  // Eine Familie braucht keine Rechnung: Der Entwurf kommt nicht von selbst wieder, lässt sich aber neu erstellen.
  const gratis = ohnePreis;
  await geh(`${L}/rechnungen/${gratis}`);
  await b.hydriert("#frist");
  await klick("Keine Rechnung");
  assert.ok(await bis(() => sql(`select status from rechnungen where id='${gratis}'`) === "storniert"));
  await geh(`${L}/rechnungen`); await sleep(900);
  assert.equal(zahl(`and anmeldung='${besuch}'`), 1);
  await geh(`${L}/rechnungen/${gratis}`);
  await b.hydriert("main button");
  await js(`(() => { const k = ${knopf("Neue Rechnung erstellen")}; k.click(); k.click(); })()`);
  assert.ok(await bis(() => zahl(`and anmeldung='${besuch}' and status='entwurf'`) === 1));
  // Wer leitet oder kocht, kommt gratis: ein Tipp und ein Grund, alles auf 0, auch das Kartendepot.
  const frei = sql(`select id from rechnungen where anmeldung='${besuch}' and status='entwurf'`), freiJetzt = () => sql(`select total||'|'||coalesce(json_extract(zeilen,'$[0].gratis'),'')||'|'||zusatz from rechnungen where id='${frei}'`);
  const lagerpreis = () => js("document.querySelector('[aria-label=\"Lager, Petra Muster\"]').value");
  await geh(`${L}/rechnungen/${frei}`);
  await b.hydriert("#frist");
  const [vorGratis, preisVorher] = [freiJetzt(), await lagerpreis()];
  assert.match(vorGratis, /^[1-9]\d+\|\|.*Kartendepot, 1 × 5\.00/);
  await klick("Petra Muster kommt gratis");
  await klick("Speichern");
  assert.ok(await bis(async () => /Bitte angeben, warum Petra Muster gratis kommt/.test(await text())), "nie ohne Grund");
  await klick("Ski-Leiter");
  for (const breite of [320, 390, 1280]) { await groesse(breite, 800); await sleep(150); assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Gratis bei ${breite} px`); }
  await klick("Speichern");
  assert.ok(await bis(() => freiJetzt() === "0|Ski-Leiter|[]"));
  // Auch bei «Gratis» zählt der aktuelle Skipasspreis. «Doch nicht gratis» berechnet das Depot nicht doppelt.
  await geh(`${L}/rechnungen/${frei}`);
  await b.hydriert("#frist");
  await feldSetzen("Skipass, Petra Muster", "248");
  await klick("Speichern");
  assert.ok(await bis(() => freiJetzt().startsWith("25300|Ski-Leiter|")));
  await geh(`${L}/rechnungen/${frei}`);
  await b.hydriert("#frist");
  await klick("Doch nicht gratis");
  assert.equal(await lagerpreis(), preisVorher);
  await klick("Speichern");
  assert.ok(await bis(() => freiJetzt() === vorGratis));
  await geh(`${L}/rechnungen/${frei}`);
  await b.hydriert("#frist");
  // Die Depotzeile umbenannt, dann gratis und doch nicht: Sie steht einmal da, nicht zweimal.
  await feldSetzen("Weiterer Betrag, Beschreibung", "Kartenpfand");
  await klick("Petra Muster kommt gratis");
  await klick("Doch nicht gratis");
  assert.deepEqual(await js("[...document.querySelectorAll('[aria-label=\"Weiterer Betrag, Beschreibung\"]')].map((e) => e.value)"), ["Kartenpfand"]);
  await feldSetzen("Weiterer Betrag, Beschreibung", "Kartendepot, 1 × 5.00");
  await klick("Petra Muster kommt gratis");
  await feldSetzen("Grund, Petra Muster", "Ski-Leiter, halbe Woche");
  await klick("Speichern");
  assert.ok(await bis(() => freiJetzt() === "0|Ski-Leiter, halbe Woche|[]"));
  assert.equal((await fetch(`${W}/api/pdf/rechnungen/${frei}`, { headers: editor })).headers.get("content-type"), "application/pdf");
  await geh(`${L}/rechnungen`); await sleep(900);
  assert.equal(freiJetzt(), "0|Ski-Leiter, halbe Woche|[]", "bleibt beim Nachführen stehen");
  assert.match(await text(), /Petra Muster gratis \(Ski-Leiter, halbe Woche\)/);
  assert.ok(await js(`${knopf(`${bereit - 1} Rechnungen senden`)}.disabled`));
  await geh(`${L}/rechnungen/${frei}`);
  await b.hydriert("#frist");
  await klick("Geprüft");
  assert.ok(await bis(() => js(`location.pathname === '${L}/rechnungen'`)));
  await b.hydriert("main button");
  // Während die Liste offen ist, ändert jemand eine Rechnung und prüft sie neu: gleich viele, aber nicht dieselben.
  const [vorschlagS, fuerS] = sql(`select stand_anmeldung||'~'||geprueft_fuer from rechnungen where id='${spaeter}'`).split("~");
  assert.equal((await rufe(`/${spaeter}`, { stand: standVon_(spaeter), frist: "2098-01-15" }, "PUT")).status, 204);
  assert.equal((await rufe(`/${spaeter}/geprueft`, { stand: standVon_(spaeter), stand_anmeldung: vorschlagS, geprueft_fuer: fuerS })).status, 204);
  await klick(`${bereit} Rechnungen senden`);
  assert.ok(await bis(async () => /Die Liste hat sich inzwischen geändert[^]*nichts hinausgegangen/.test(await text())));
  assert.equal(gesendete(), 1);
  await geh(`${L}/rechnungen`);
  await b.hydriert("main button");
  await js(`(() => { const k = ${knopf(`${bereit} Rechnungen senden`)}; k.click(); k.click(); })()`);
  assert.ok(await bis(() => gesendete() === zugesagte, 60000));
  assert.deepEqual(sql(`select nummer from rechnungen where lager='${lager}' and nummer!='' order by nummer`).split("\n"), Array.from({ length: zugesagte }, (_, i) => `2098-${String(i + 1).padStart(3, "0")}`), "lückenlos und einmalig");
  assert.ok(await bis(() => postZu("fehler@example.ch")[0] === "fehler"));
  const falschePost = sql(`select id from post where an='fehler@example.ch' and bezug_art='rechnungen'`);
  const postStand = sql(`select updated from post where id='${falschePost}'`);
  assert.equal((await pb("POST", `post/${falschePost}/nochmals`, { stand: postStand, an: "keine-adresse" }, intern)).status, 400);
  await geh(`${L}/rechnungen/${sql(`select bezug from post where id='${falschePost}'`)}`);
  await b.hydriert("main button");
  schreiben(`update post set an='neu@example.ch', updated=strftime('%Y-%m-%d %H:%M:%fZ','now') where id='${falschePost}'`);
  await js("window.prompt = (_, ziel) => { window.ziel = ziel; return ziel; }");
  await klick("Nochmals senden");
  assert.equal(await js("window.ziel"), "fehler@example.ch");
  assert.ok(await bis(async () => /Versandziel nochmals prüfen/.test(await text()) && /neu@example.ch/.test(await text())), "der alte Dialog zeigt die aktuelle Adresse an");
  assert.equal(postZu("neu@example.ch")[0], "fehler");
  await js("window.prompt = (_, ziel) => { window.ziel = ziel; return 'richtig@example.ch'; }");
  await klick("Nochmals senden");
  assert.equal(await js("window.ziel"), "neu@example.ch");
  assert.ok(await bis(() => postZu("richtig@example.ch")[0] === "gesendet"));
  assert.match(post.mails.at(-1).text_body, /CHF 0\.00/);
  // Über 0 Franken verschickt: Darauf wartet niemand mehr.
  await geh(`${L}/rechnungen`);
  assert.match(await text(), /Bezahlt\s+1\s[^]*nichts zu bezahlen/);
  ok("Alle senden: erst wenn jede einzeln geprüft ist, jede einmal, Nummern lückenlos. Eine falsche Adresse lässt sich berichtigen");

  // Die letzte Zusage kommt nach dem Versand: Ihr Entwurf entsteht, und ohne Zusage verschwindet er wieder.
  const spaetZusage = (wert) => schreiben(`update anmeldungen set bestaetigt='${wert}' where id='${reihe[1]}'`), derSpaete = () => zahl(`and anmeldung='${reihe[1]}'`);
  spaetZusage("2026-01-02 00:00:00.000Z");
  await geh(`${L}/rechnungen`);
  assert.ok(await bis(() => derSpaete() === 1));
  spaetZusage("");
  await geh(`${L}/rechnungen`);
  assert.ok(await bis(() => derSpaete() === 0));

  await geh(`${L}/rechnungen`);
  await b.hydriert("input[type=checkbox]");
  await js("document.querySelector('[aria-label=\"Bezahlt, Petra Muster\"]').click()");
  assert.ok(await bis(() => zahl("and status='bezahlt'") === 1));
  const bezahlte = sql(`select id from rechnungen where lager='${lager}' and status='bezahlt'`);
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "storniert", von: "bezahlt" })).status, 409, "Bezahltes nicht stornieren");
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "storniert", von: "entwurf" })).status, 409, "ein altes Fenster storniert nichts Verschicktes");
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "gesendet", von: "bezahlt" })).status, 204);
  assert.equal((await rufe(`/${bezahlte}/status`, { status: "storniert", von: "entwurf" })).status, 409, "auch nicht, wenn sie noch offen ist");
  assert.equal((await rufe(`/${petra}/status`, { status: "storniert", von: "gesendet" })).status, 204);
  assert.equal(sql(`select count(*) from post where bezug='${petra}'`), "1", "Was ankam, bleibt sichtbar");
  // Von selbst entsteht kein Ersatz, ein Storno ist ein Entscheid.
  await geh(`${L}/rechnungen`); await sleep(900);
  assert.equal(rechnung("status", "petra@example.ch"), "storniert");
  const ersatz = async (id) => { await geh(`${L}/rechnungen/${id}`); await b.hydriert("main button"); await klick("Neue Rechnung erstellen"); assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "entwurf")); return rechnung("id", "petra@example.ch"); };
  // Das Senden brach nach der Nummer ab: Der Entwurf lässt sich nicht löschen, aber stornieren. Die Familie hat ihn
  // nie bekommen, also nennt ihn die nächste Rechnung nicht.
  const halb = await ersatz(petra), vorPruefung = standVon_(halb);
  assert.equal((await rufe(`/${halb}/geprueft`, { stand: standVon_(halb), stand_anmeldung: sql(`select stand_anmeldung from rechnungen where id='${halb}'`), geprueft_fuer: "x" })).status, 204);
  const halbeNummer = (await rufe(`/${halb}/nummer`, { stand: standVon_(halb) })).daten.nummer;
  assert.equal((await rufe(`/${halb}`, undefined, "DELETE")).status, 409);
  assert.equal((await rufe(`/${halb}/status`, { status: "bezahlt", von: "entwurf", stand: standVon_(halb) })).status, 409);
  assert.equal((await rufe(`/${halb}/status`, { status: "storniert", von: "entwurf", stand: vorPruefung })).status, 409, "ein alter Entwurf storniert keinen neu geprüften");
  await geh(`${L}/rechnungen/${halb}`);
  await b.hydriert("#frist");
  await klick("Keine Rechnung");
  assert.ok(await bis(() => sql(`select status from rechnungen where id='${halb}'`) === "storniert"));
  await geh(`${L}/rechnungen/${halb}`);
  assert.match(await text(), new RegExp(`Storniert\\s+Nr\\. ${halbeNummer}`));
  assert.doesNotMatch(await text(), /Rechnung öffnen/, "ohne PDF kein Link");
  const letzte = await ersatz(halb);
  // Von Hand angepasst, danach berichtigt die Lagerleitung die E-Mail-Adresse: Die Rechnung geht an die neue.
  const adresseSetzen = (email) => schreiben(`update anmeldungen set kontakt=json_set(kontakt,'$.email','${email}') where id='${eintrag}'`);
  schreiben(`update rechnungen set zusatz='[{"text":"Rabatt","rappen":-1000}]' where id='${letzte}'`);
  adresseSetzen("neu-petra@example.ch");
  await geh(`${L}/rechnungen/${letzte}`);
  await b.hydriert("#frist");
  assert.match(await text(), /Geht an neu-petra@example\.ch/);
  await klick("Geprüft");
  assert.ok(await bis(() => rechnung("geprueft", "petra@example.ch") !== ""));
  await geh(`${L}/rechnungen/${letzte}`);
  await b.hydriert("#frist");
  await klick("Senden");
  assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "gesendet"));
  assert.ok(await bis(() => /Sie ersetzt die Rechnung 2098-001/.test(post.mails.at(-1).text_body) && post.mails.at(-1).to[0] === "neu-petra@example.ch"));
  adresseSetzen("petra@example.ch");
  await geh(`${L}/rechnungen/${letzte}`);
  assert.doesNotMatch(await text(), /seither geändert/, "nur die E-Mail-Adresse berichtigt: An der Rechnung ändert das nichts");
  // Die Mail wartet noch auf den Mailserver, da sagt die Familie ab: Sie geht nicht mehr hinaus, und die Rechnung gilt nicht als verschickt.
  const neuZugesagt = async () => { assert.equal((await wieder("angemeldet")).status, 204); schreiben(`update anmeldungen set bestaetigt=strftime('%Y-%m-%d %H:%M:%fZ','now','+1 second') where id='${eintrag}'`); };
  schreiben(`update post set status='wartend', naechster='2099-01-01 00:00:00.000Z' where bezug='${letzte}'`);
  assert.equal((await wieder("storniert")).status, 204);
  assert.deepEqual([sql(`select count(*) from post where bezug='${letzte}'`), sql(`select status||'|'||gesendet from rechnungen where id='${letzte}'`)], ["0", "storniert|"]);
  // Dasselbe, wenn gerade ein Versuch läuft, der danach scheitert.
  schreiben(`update rechnungen set status='gesendet', gesendet='2098-01-01 00:00:00.000Z' where id='${letzte}'; insert into post (id,an,betreff,html,text,bezug_art,bezug,status,versuche,naechster,created,updated) values ('unterwegsrechng','petra@example.ch','x','x','x','rechnungen','${letzte}','sendet',1,'2020-01-01 00:00:00.000Z',strftime('%Y-%m-%d %H:%M:%fZ','now'),strftime('%Y-%m-%d %H:%M:%fZ','now'))`);
  assert.equal((await wieder("angemeldet")).status, 204);
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal(sql(`select status from rechnungen where id='${letzte}'`), "gesendet", "noch offen, ob sie ankommt");
  assert.equal((await pb("PUT", "post/unterwegsrechng", { status: "wartend", warten: 1, fehler: "später" }, intern)).status, 204);
  assert.deepEqual([sql(`select count(*) from post where bezug='${letzte}'`), sql(`select status||'|'||gesendet from rechnungen where id='${letzte}'`)], ["0", "storniert|"]);
  // Kommt sie doch, entsteht mit der neuen Zusage ein Entwurf. Er ersetzt die letzte Rechnung, welche die Familie wirklich bekam.
  await neuZugesagt();
  await geh(`${L}/rechnungen`);
  assert.ok(await bis(() => rechnung("status", "petra@example.ch") === "entwurf"));
  const doch = rechnung("id", "petra@example.ch");
  await geh(`${L}/rechnungen/${doch}`);
  await b.hydriert("#frist");
  await klick("Geprüft");
  assert.ok(await bis(() => rechnung("geprueft", "petra@example.ch") !== ""));
  await geh(`${L}/rechnungen/${doch}`);
  await b.hydriert("#frist");
  await klick("Senden");
  assert.ok(await bis(() => /Sie ersetzt die Rechnung 2098-001/.test(post.mails.at(-1).text_body) && sql(`select status from post where bezug='${doch}'`) === "gesendet"));
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal(sql(`select status from rechnungen where id='${doch}'`), "gesendet", "Angekommenes storniert nur die Lagerleitung");
  await neuZugesagt();
  schreiben(`update post set status='wartend', naechster='2099-01-01 00:00:00.000Z' where bezug='${doch}'`);
  assert.equal((await rufe(`/${doch}/status`, { status: "bezahlt", von: "gesendet" })).status, 204);
  assert.equal((await wieder("storniert")).status, 204);
  assert.equal(sql(`select count(*) from post where bezug='${doch}'`), "0", "auch die wartende Mail einer bezahlten Rechnung entfällt");
  assert.equal(sql(`select status from rechnungen where id='${doch}' and bezahlt!=''`), "bezahlt");
  await neuZugesagt();
  assert.deepEqual(konsole, []);
  ok("Bezahlt, wieder offen, storniert und neu: Die neue Rechnung nennt die ersetzte, eine abgesagte Familie bekommt keine mehr");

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
  // Den Knopf in der Vorschau ausprobieren: Er führt nirgends hin, sonst bliebe das Speichern danach hängen.
  const verlauf = await js("history.length");
  await js("document.querySelector('iframe').contentDocument.querySelector('a[href*=\"/anmeldung\"]').click()"); await sleep(500);
  assert.deepEqual([await js("history.length"), await js("document.querySelector('iframe').contentDocument?.body.innerText.includes('Bald ist Lager')")], [verlauf, true]);
  // Während des Speicherns ist das Formular gesperrt, sonst entstünde ein zweiter Entwurf.
  const rundmails = () => sql(`select count(*) from rundmails where lager='${lager}'`), gesperrt = () => js("!!document.getElementById('betreff')?.closest('[inert]')");
  await js("(() => { const echt = window.fetch; window.fetch = async (u, o) => { if (String(u).includes('/api/cockpit/rundmails')) await new Promise((r) => { window.weiterSpeichern = r; }); return echt(u, o); }; })()");
  await klick("Speichern");
  assert.ok(await bis(gesperrt));
  await js("window.weiterSpeichern()");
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
  assert.equal(rundmails(), "1");
  // Die Testmail kam nicht an, jemand tippt weiter und versucht es ohne Netz nochmals: Der Text bleibt.
  schreiben(`update post set status='fehler' where bezug='${rund}'`);
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("#betreff");
  await setze("betreff", "Noch nicht gespeichert");
  await js("window.prompt = () => 'leitung@example.ch'");
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await klick("Nochmals senden");
  assert.ok(await bis(async () => /Keine Verbindung/.test(await text())));
  assert.equal(await wert("betreff"), "Noch nicht gespeichert");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  schreiben(`update post set status='gesendet' where bezug='${rund}'`);
  await geh(`${L}/emails/${rund}`);
  await b.hydriert("#betreff");
  const vorRundmail = zeitraumJetzt();
  await lagerSetzen({ datum_bis: "2098-02-09" });
  const standRund = sql(`select updated from rundmails where id='${rund}'`);
  assert.equal((await pb("POST", `rundmail/${rund}/senden`, { stand: standRund, zeitraum: vorRundmail, an: ["test@example.ch"], mail: {}, test: true }, intern)).status, 409, "auch bei einer Testmail muss der Zeitraum noch stimmen");
  await klick("An 2 Personen senden");
  assert.ok(await bis(async () => /Lagerzeitraum hat sich geändert/.test(await text())));
  assert.equal(post.mails.length, vorTest + 1, "kein Versand mit anderem Kopf als in der Vorschau");
  await lagerSetzen({ datum_bis: BIS });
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
  // In einem zweiten Fenster ändert jemand den Text: Er geht nicht ungesehen an alle hinaus, sondern erscheint zuerst.
  schreiben(`update rundmails set betreff='Von jemand anderem', updated='2098-01-01 00:00:00.000Z' where id='${rund}'`);
  await klick("An 3 Personen senden");
  assert.ok(await bis(async () => /Diese E-Mail wurde inzwischen geändert/.test(await text())));
  assert.ok(await bis(async () => (await wert("betreff")) === "Von jemand anderem"));
  assert.deepEqual([post.mails.length, sql(`select status from rundmails where id='${rund}'`)], [vorTest + 1, "entwurf"]);
  // Ändern, speichern und ohne Neuladen gleich senden: Der eigene neue Stand gilt.
  await b.hydriert("#betreff");
  await setze("betreff", "Einladung <Lager>");
  await klick("Speichern");
  assert.ok(await bis(() => js(`!!${knopf("An 3 Personen senden")} && !${knopf("An 3 Personen senden")}.disabled`)));
  await js(`(() => { const k = ${knopf("An 3 Personen senden")}; k.click(); k.click(); })()`);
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

  // Falsches Lager erwischt und gelöscht: Was noch wartet, geht nicht mehr hinaus. Verschicktes zählt bis in die Nacht fürs Tageslimit.
  const falsches = (await pb("POST", "collections/lager/records", { jahr: 2097, titel: "Lager 2097", status: "entwurf" })).daten.id;
  const falscheMail = (await pb("POST", "collections/rundmails/records", { lager: falsches, status: "gesendet", betreff: "Falsch", gruppe: "alle" })).daten.id, zuFalsch = () => sql(`select group_concat(status) from (select status from post where bezug='${falscheMail}' order by status)`);
  for (const [i, s] of ["wartend", "fehler", "sendet", "gesendet"].entries()) schreiben(`insert into post (id,an,betreff,html,text,bezug_art,bezug,status,naechster,created,updated) values ('falschrundmail${i}','x@example.ch','Falsch','x','x','rundmails','${falscheMail}','${s}','2099-01-01 00:00:00.000Z',strftime('%Y-%m-%d %H:%M:%fZ','now'),strftime('%Y-%m-%d %H:%M:%fZ','now'))`);
  assert.ok((await cockpitRuf(`lager/${falsches}`, "DELETE")).ok);
  assert.equal(sql(`select count(*) from rundmails where id='${falscheMail}'`), "0");
  assert.equal(zuFalsch(), "gesendet,sendet");
  assert.equal((await pb("PUT", "post/falschrundmail2", { status: "wartend", warten: 1, fehler: "später" }, intern)).status, 204);
  assert.equal(zuFalsch(), "gesendet", "auch kein zweiter Versuch");
  schreiben("update post set updated='2020-01-01 00:00:00.000Z' where id='falschrundmail3'");
  const uebrigeRundpost = () => sql(`select count(*) from post where bezug='${rund}'`), vorNacht = uebrigeRundpost();
  assert.equal((await pb("POST", "crons/anmeldungen_aufraeumen")).status, 204);
  assert.ok(await bis(() => zuFalsch() === ""), "danach bleibt keine Adresse übrig");
  assert.equal(uebrigeRundpost(), vorNacht);
  ok("Lager gelöscht: Seine wartenden Rundmails gehen nicht mehr hinaus");

  // Jetzt gibt es überall Einträge: Lesen darf sie weiterhin niemand von aussen.
  assert.ok(["anmeldungen", "post", "lagerplanung", "rechnungen", "adressen", "rundmails", "exporte"].every((s) => sql(`select count(*) from ${s}`) !== "0"));
  await fremdeAbgewiesen();
  ok("Auch mit Einträgen in jeder Sammlung kommen Fremde und das Familienkonto an nichts heran");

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
  // Im Backup noch ein Entwurf, erst danach verschickt: Eingespielt ginge die Rechnung ein zweites Mal hinaus.
  schreiben(`update rechnungen set gesendet=strftime('%Y-%m-%d %H:%M:%fZ','now') where id='${petra}'`);
  await geh("/admin/backups");
  assert.ok(await bis(() => js(`!!${neuestes}`)));
  await js(`${neuestes}.click()`);
  assert.ok(await bis(async () => /Neuer als dieses Backup und danach weg: Anmeldungen \(1\), Rechnungen \(1\)\./.test(await text())));
  // Dieselbe Datei hochgeladen: neues Datum, alter Inhalt. Die Liste darf sie nicht für aktuell halten.
  const ordner = join(S, "pb_data/backups"), datei = readdirSync(ordner).find((n) => n.startsWith("manuell_"));
  copyFileSync(join(ordner, datei), join(ordner, "hochgeladen_20980101_000000_test.zip"));
  await geh("/admin/backups");
  assert.ok(await bis(async () => /Hochgeladen, Stand unbekannt/.test(await text())));
  assert.match(await text(), /Letztes Backup\s+[^\n]*Manuell/, "zählt nicht als letztes Backup");
  await js(`${neuestes}.click()`);
  assert.ok(await bis(async () => /Dazugekommen am [^]*Wie alt der Inhalt ist, zeigt diese Liste nicht/.test(await text())));
  await cockpitRuf("backup/hochgeladen_20980101_000000_test.zip", "DELETE");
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
  assert.match(await text(), /Storniert\s+Nr\. 2098-001/);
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
