// Grenzfälle der Unterseite «Hinweise» (E-17) gegen next start (:3100) und Test-PocketBase (:8091) mit Datenkopie:
// Safari lädt PDFs doppelt, beliebte Dokumente, Mobilfunk-IP, Raten über Geräte, Sperre, Ausland allein, sehr aktive
// Personen, gelöschte Dokumente, HTML in Kennungen, Darstellung. Spielt erfundene Daten ein (IPs aus RFC 5737/3849).
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const S = process.env.TEST_DIR ?? fileURLToPath(new URL("../.test", import.meta.url));
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
const B = "http://localhost:3100";
const P = "http://127.0.0.1:8091";
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execFileSync("sqlite3", [join(S, "pb_data/data.db"), q], { encoding: "utf8", maxBuffer: 1 << 26 }).trim();
const id = () => Array.from(randomBytes(15), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const fehler = [];
const pruefe = (name, ok, ist = "") => { log(ok ? "✔" : "✘", name, ok ? "" : `→ ist: ${ist}`); if (!ok) fehler.push(name); };

// Dokumente aus der Datenkopie: zwei geschützte des neusten Lagers, ein geschütztes eines älteren, ein öffentliches.
const neu = sql("select l.jahr from dokumente_intern d join lager l on l.id = d.lager where l.status != 'entwurf' and d.datei != '' group by l.jahr having count(*) >= 2 order by l.jahr desc limit 1");
const [[A, A_NAME], [B2]] = sql(`select d.id || '|' || d.name from dokumente_intern d join lager l on l.id = d.lager where l.jahr = ${neu} and d.datei != '' order by d.sort, d.id limit 2`).split("\n").map((z) => z.split("|"));
const ALT = sql(`select d.id from dokumente_intern d join lager l on l.id = d.lager where l.jahr < ${neu} order by l.jahr desc limit 1`);
const OEFFENTLICH = sql("select id from dokumente order by sort, id limit 1");
if (!A || !B2 || !ALT || !OEFFENTLICH) throw new Error("Die Datenkopie braucht geschützte Dokumente aus zwei Lagern und ein öffentliches");

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const tag = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date(t));
const zeile = (b, typ, t, x = {}) => {
  const v = { pfad: "", sammlung: "", dokument: "", herkunft: "", geraet: "handy", system: "iOS", land: "CH", region: "CH-ZH", ip: "198.51.100.10", ua: IPHONE, ort: "Zürich", asn: "3303", ...x };
  const s = (w) => `'${String(w).replace(/'/g, "''")}'`;
  return `(${s(id())},${s(tag(t))},${s(typ)},${s(v.pfad)},${s(v.sammlung)},${s(v.dokument)},${s(v.herkunft)},${s(v.geraet)},${s(v.system)},${s(v.land)},${s(v.region)},${s(b)},${s(new Date(t).toISOString().replace("T", " "))},'',${s(v.ip)},${s(v.ua)},${s(v.ort)},${s(v.asn)})`;
};
const h = (n) => n.toString(16).padStart(16, "0");

sql("delete from statistik; delete from statistik_gesehen");
// Zwei Stunden vor jetzt, damit alles am selben Schweizer Tag liegt (ausser kurz nach Mitternacht).
const t0 = Math.max(Date.now() - 2 * 3600e3, Date.parse(`${tag(Date.now())}T00:30:00+01:00`));
const z = [];
const intern = (d) => ({ sammlung: "dokumente_intern", dokument: d });
// Safari: 3 Dokumente, jedes doppelt abgerufen (0,4 s), dazu zwei erneut geöffnet, alles in 40 s.
z.push(zeile(h(1), "seite", t0, { pfad: `/lager/${neu}`, herkunft: "Direkt" }), zeile(h(1), "freischaltung", t0 + 2000));
[A, B2, ALT, A, B2].forEach((d, i) => z.push(zeile(h(1), "download", t0 + 5000 + i * 8000, intern(d)), zeile(h(1), "download", t0 + 5400 + i * 8000, intern(d))));
// Zwölf Familien laden am selben Abend dasselbe aktuelle Dokument.
for (let i = 2; i <= 13; i++) {
  const t = t0 + i * 120e3, ip = `198.51.100.${20 + i}`;
  z.push(zeile(h(i), "seite", t, { pfad: `/lager/${neu}`, herkunft: "Gmail", ip }), zeile(h(i), "freischaltung", t + 3000, { ip }), zeile(h(i), "download", t + 6000, { ...intern(A), ip }));
}
// Sehr aktive Person: 2100 Seitenaufrufe, die erste über Gmail auf die Lagerseite (Einstieg liegt vor den neuesten 2000).
const aktiv = { ip: "198.51.100.14", geraet: "computer", system: "Windows", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36" };
z.push(zeile(h(14), "seite", t0 - 7201e3, { ...aktiv, pfad: `/lager/${neu}`, herkunft: "Gmail" }));
for (let i = 1; i < 2100; i++) z.push(zeile(h(14), "seite", t0 - 7200e3 + i * 1000, { ...aktiv, pfad: "/" }));
// Gelöschtes Dokument; HTML in Kennung und Ort mit 3 Fehlversuchen; Passwort erst richtig, später falsch.
z.push(zeile(h(15), "download", t0, { ...intern("geloeschtesdok1"), ip: "198.51.100.15", herkunft: "Direkt" }));
const boese = { ua: '<img src=x onerror="window.__xss=1">' + ANDROID, ort: "<b>Ort</b> 🏔️ Sehrlangerortsnameohneleerzeichenxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", ip: "2001:db8::16", system: "Android" };
z.push(zeile(h(16), "seite", t0, { pfad: `/lager/${neu}`, ...boese }));
for (let i = 0; i < 3; i++) z.push(zeile(h(16), "fehlversuch", t0 + 10000 + i * 5000, boese));
z.push(zeile(h(17), "seite", t0, { pfad: `/lager/${neu}`, ip: "198.51.100.17" }), zeile(h(17), "freischaltung", t0 + 2000, { ip: "198.51.100.17" }));
for (let i = 0; i < 3; i++) z.push(zeile(h(17), "fehlversuch", t0 + 600e3 + i * 5000, { ip: "198.51.100.17" }));
// Nur ein öffentliches Dokument.
z.push(zeile(h(18), "download", t0, { sammlung: "dokumente", dokument: OEFFENTLICH, ip: "198.51.100.18", herkunft: "Direkt" }));
// Mobilfunk-IP: Bern gestern, Genf heute (fremd); Genf heute mit zweitem Gerät (zusammengehörig).
z.push(zeile(h(19), "download", t0 - 26 * 3600e3, { ...intern(ALT), ip: "203.0.113.99", region: "CH-BE", ort: "Bern" }));
z.push(zeile(h(20), "download", t0, { ...intern(ALT), ip: "203.0.113.99", region: "CH-GE", ort: "Genf", system: "Android", ua: ANDROID }));
z.push(zeile(h(21), "seite", t0 + 60e3, { pfad: "/", ip: "203.0.113.99", region: "CH-GE", ort: "Genf", geraet: "computer", system: "Windows" }));
// Raten über 6 Geräte, je 2 falsch, aus einem Rechenzentrum.
for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) z.push(zeile(h(30 + i), "fehlversuch", t0 + i * 30e3 + k * 5000, { ip: `192.0.2.${30 + i}`, region: "DE-BY", land: "DE", ort: "Nürnberg", asn: "24940", geraet: "computer", system: "Linux" }));
// Ferien in Italien: Passwort, Mail-Link, ein Dokument.
z.push(zeile(h(40), "seite", t0, { pfad: `/lager/${neu}`, herkunft: "Direkt", ip: "203.0.113.40", land: "IT", region: "IT-25", ort: "Milano", asn: "3269" }), zeile(h(40), "freischaltung", t0 + 3000, { ip: "203.0.113.40", land: "IT", region: "IT-25", ort: "Milano", asn: "3269" }), zeile(h(40), "download", t0 + 6000, { ...intern(A), ip: "203.0.113.40", land: "IT", region: "IT-25", ort: "Milano", asn: "3269" }));
// Gestern zweimal falsch, heute (später als die Ratenden) nur eine Seite: gehört nicht zu den falschen Eingaben von heute.
z.push(zeile(h(50), "fehlversuch", t0 - 26 * 3600e3, { ip: "198.51.100.50" }), zeile(h(50), "fehlversuch", t0 - 26 * 3600e3 + 5000, { ip: "198.51.100.50" }));
z.push(zeile(h(50), "seite", t0 + 900e3, { pfad: "/", ip: "198.51.100.50" }));
for (let i = 0; i < z.length; i += 400) sql(`insert into statistik (id,tag,typ,pfad,sammlung,dokument,herkunft,geraet,system,land,region,besucher,created,quelle,ip,ua,ort,asn) values ${z.slice(i, i + 400).join(",")}`);
log(`Grenzfall-Daten: ${z.length} Ereignisse (Lager ${neu})`);

// ---- Schnittstelle ----
const token = readFileSync(join(S, "ed-token"), "utf8").trim();
const api = async (pfad) => (await fetch(P + pfad, { headers: { Authorization: token } })).json();
const daten = await api("/api/statistik/hinweise");
const pers = Object.fromEntries(daten.personen.map((p) => [p.besucher, p]));
pruefe("Safari-Doppelladen: verschiedene Dokumente pro Minute (3), keine Tempo-Warnung", pers[h(1)].proMinute === 3, `proMinute ${pers[h(1)].proMinute}`);
pruefe("Geschützte Downloads je Dokument und Tag (3), wie die Übersicht", pers[h(1)].downloads === 3 && pers[h(1)].alleDownloads === 3, `downloads ${pers[h(1)].downloads}, alle ${pers[h(1)].alleDownloads}`);
const d19 = await api(`/api/statistik/besucher/${h(19)}`);
const d20 = await api(`/api/statistik/besucher/${h(20)}`);
pruefe("Mobilfunk-IP: Bern gestern und Genf heute gehören nicht zusammen", d19.gleicheIp.length === 0, `${d19.gleicheIp.length}`);
pruefe("Gleiche IP am selben Tag im selben Kanton (zweites Gerät) bleibt sichtbar", d20.gleicheIp.map((g) => g.besucher).join() === h(21), d20.gleicheIp.map((g) => g.besucher).join());
const tagHeute = daten.passwortTage.find((t) => t.tag === tag(t0));
pruefe("Passwort-Tag: falsche Eingaben, Geräte, davon mit richtiger Eingabe", tagHeute && tagHeute.falsch === 18 && tagHeute.geraete === 8 && tagHeute.mitRichtig === 1, JSON.stringify(tagHeute));
const falschHeute = (tagHeute?.falschVon ?? "").split(",").sort().join();
pruefe("Passwort-Tag: wer an diesem Tag falsch eingab (nicht wer gestern)", falschHeute === [16, 17, 30, 31, 32, 33, 34, 35].map(h).sort().join(), falschHeute);
pruefe("Personenliste nicht gekürzt", daten.gekuerzt === false, String(daten.gekuerzt));
const uebersicht = await api(`/api/statistik?von=${tag(t0)}&bis=${tag(t0)}`);
const kurz = await api(`/api/statistik?von=${tag(t0)}&bis=${tag(t0)}&teil=kurz`);
pruefe("teil=kurz (Vergleich, Wochen-Hinweis): nur die fünf Teile, Summen wie die volle Auswertung", Object.keys(kurz).sort().join() === "herkunft,seiten,summen,tage,wochen" && JSON.stringify(kurz.summen) === JSON.stringify(uebersicht.summen), Object.keys(kurz).join());
pruefe("Übersicht: Raten ohne Seitenaufruf zählt nicht als Besucher (kein DE, kein Linux)", !uebersicht.laender.some((l) => l.name === "DE") && !uebersicht.systeme.some((s) => s.name === "Linux"), JSON.stringify([uebersicht.laender, uebersicht.systeme]));

// ---- Seiten im Browser ----
const profil = mkdtempSync(join(tmpdir(), "hinweise-test-"));
const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
async function bis(fn, ms = 20000) { const s = Date.now(); while (Date.now() - s < ms) { try { if (await fn()) return true; } catch {} await sleep(150); } return false; }
let ws;
try {
  const pd = join(profil, "DevToolsActivePort");
  await bis(() => existsSync(pd) && readFileSync(pd, "utf8").includes("\n"));
  const tabs = await (await fetch(`http://127.0.0.1:${readFileSync(pd, "utf8").split("\n")[0]}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let n = 0; const w = new Map(); const konsole = []; const dialoge = [];
  const send = (method, params = {}) => new Promise((r, f) => {
    const i = ++n;
    // Ohne Antwort nach 30 s scheitern statt den ganzen Testlauf (alle.sh) zu blockieren, wie in website.mjs.
    const uhr = setTimeout(() => { w.delete(i); f(new Error(`Zeitüberschreitung: ${method}`)); }, 30000);
    w.set(i, (m) => { clearTimeout(uhr); w.delete(i); r(m); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) return w.get(m.id)?.(m);
    if (m.method === "Runtime.exceptionThrown") konsole.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? "Ausnahme");
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") konsole.push(m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200));
    if (m.method === "Page.javascriptDialogOpening") { dialoge.push(m.params.message); send("Page.handleJavaScriptDialog", { accept: true }); }
  };
  const js = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result.result?.value;
  const geh = async (p) => { await send("Page.navigate", { url: B + p }); await bis(async () => (await js("document.readyState")) === "complete"); await sleep(1200); };
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });

  // Sperre: 12 falsche Lagerpasswörter von einer IP, 10 geprüft und 2 gesperrt, alle gezählt.
  const ipSperre = `198.51.100.${200 + Math.floor(Math.random() * 50)}`;
  await send("Network.setExtraHTTPHeaders", { headers: { "CF-Connecting-IP": ipSperre, "CF-IPCountry": "CH", "CF-Region-Code": "BE" } });
  await geh(`/lager/${neu}`);
  await bis(() => js("!!Object.keys(document.querySelector('main button') || {}).find((k) => k.startsWith('__react'))"));
  const knopf = await js(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(${JSON.stringify(A_NAME)})); b?.click(); return !!b; })()`);
  pruefe("Lagerseite hat einen Knopf zu einem geschützten Dokument", knopf);
  await bis(() => js("!!document.querySelector('input[name=password]')"));
  let meldung = "";
  for (let i = 1; i <= 12; i++) {
    await js("(() => { const f = document.querySelector('input[name=password]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(f, ''); f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); })()");
    await send("Input.insertText", { text: `falsch-${i}` });
    await js("document.querySelector('input[name=password]').form.requestSubmit()");
    // Warten, bis der Versuch gezählt ist (statt fester Pause), beim 11. auf die Meldung der Sperre.
    await bis(() => Number(sql(`select count(*) from statistik where typ = 'fehlversuch' and ip = '${ipSperre}'`)) >= i, 8000);
    // Die Zeile schreibt der Server nach seiner Antwort: auch warten, bis der Browser sie verarbeitet und das Formular
    // zurückgesetzt hat, sonst leert React das nächste Passwort wieder.
    await bis(() => js("!/Wird geprüft/.test(document.querySelector('form button[type=submit]')?.textContent ?? '')"), 8000);
    if (i === 11) { await bis(() => js("/Zu viele Versuche/.test(document.querySelector('form')?.textContent ?? '')"), 5000); meldung = await js("document.querySelector('form')?.textContent ?? ''"); }
  }
  await bis(() => Number(sql(`select count(*) from statistik where typ = 'fehlversuch' and ip = '${ipSperre}'`)) === 12, 8000);
  pruefe("Nach der Sperre zählen weitere Versuche (12 von 12)", Number(sql(`select count(*) from statistik where typ = 'fehlversuch' and ip = '${ipSperre}'`)) === 12, sql(`select count(*) from statistik where typ = 'fehlversuch' and ip = '${ipSperre}'`));
  pruefe("Nach 10 Versuchen sieht die Person die Sperre", /Zu viele Versuche/.test(meldung), meldung.slice(0, 80));
  await send("Network.setExtraHTTPHeaders", { headers: {} });

  await geh("/login");
  await bis(() => js("!!Object.keys(document.querySelector('input[type=email]') || {}).find((k) => k.startsWith('__react'))"));
  await js("document.querySelector('input[type=email]').focus()"); await send("Input.insertText", { text: "test-cockpit@example.invalid" });
  await js("document.querySelector('input[type=password]').focus()"); await send("Input.insertText", { text: readFileSync(join(S, "ed-pw"), "utf8").trim() });
  await js("document.querySelector('form button[type=submit]').click()");
  await bis(async () => (await js("location.pathname")) === "/admin");

  await geh("/admin/statistik/hinweise");
  const karten = await js("[...document.querySelectorAll('section[aria-labelledby=hinweise-titel] details > summary')].map((s) => s.querySelector('.font-semibold')?.textContent ?? '')");
  log("  Karten:", JSON.stringify(karten));
  pruefe("Passwort erst richtig, später falsch: ohne behauptete Reihenfolge", karten.includes("Lagerpasswort 3-mal falsch eingegeben, einmal richtig"), karten.join(" | "));
  pruefe("Raten über 6 Geräte gibt eine Karte für den Tag", karten.some((k) => /^Lagerpasswort am .+ \d+-mal falsch eingegeben, von \d+ Geräten$/.test(k)), karten.join(" | "));
  const verlauf = await js(`(() => {
    const personen = [...document.querySelectorAll("section[aria-labelledby=hinweise-titel] details")].filter((d) => !d.parentElement.closest("details") && [...d.querySelectorAll("a")].some((a) => a.textContent.includes("Alle Einzelheiten")));
    return [personen.length, personen.filter((d) => d.textContent.includes("Letzte Schritte")).length];
  })()`);
  pruefe("Letzte Schritte für die ersten 5 Personen (Raten- und Wochen-Hinweise zählen nicht mit)", verlauf[1] === Math.min(5, verlauf[0]), JSON.stringify(verlauf));
  pruefe("Ferien in Italien allein geben keine Karte", !karten.some((k) => /Italien/.test(k)));
  const ratenLinks = await js("[...document.querySelectorAll('section[aria-labelledby=hinweise-titel] details')].find((d) => /von \\d+ Geräten/.test(d.querySelector('summary')?.textContent ?? ''))?.querySelectorAll('a[href*=\"/besucher/\"]').length ?? -1");
  pruefe("Raten-Hinweis: nur Geräte mit falscher Eingabe an diesem Tag", ratenLinks === 8 && !(await js(`!!document.querySelector('section[aria-labelledby=hinweise-titel] a[href$="${h(50)}"]')`)), `${ratenLinks} Geräte`);
  pruefe("Safari-Familie bekommt keine Tempo-Karte", !karten.some((k) => /innerhalb einer Minute/.test(k)));
  pruefe("HTML in Kennung und Ort wird nicht ausgeführt", !(await js("window.__xss")) && !dialoge.length);
  pruefe("Desktop ohne seitliches Scrollen", await js("document.documentElement.scrollWidth <= innerWidth"));
  await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await geh("/admin/statistik/hinweise");
  pruefe("Handy ohne seitliches Scrollen (langer Ortsname)", await js("document.documentElement.scrollWidth <= innerWidth"), `${await js("document.documentElement.scrollWidth")}`);
  await send("Emulation.clearDeviceMetricsOverride");
  await geh(`/admin/statistik/besucher?dokument=${OEFFENTLICH}`);
  const liste = await js("document.querySelector('main section')?.textContent ?? ''");
  pruefe("Öffentliches Dokument: «Lagerpasswort nicht eingegeben»", /Lagerpasswort nicht eingegeben/.test(liste) && !/schon freigeschaltet/.test(liste), liste.slice(0, 160));
  await geh(`/admin/statistik/besucher/${h(15)}`);
  pruefe("Gelöschtes Dokument erscheint ohne Fehler", (await js("document.body.textContent")).includes("Gelöschtes Dokument"));
  await geh(`/admin/statistik/besucher/${h(14)}`);
  const seiten = await js("[...document.querySelectorAll('main dl > div')].find((d) => d.textContent.includes('Seiten angeschaut'))?.querySelector('dd')?.textContent");
  pruefe("Sehr aktive Person: alle 2100 Seiten gezählt, Verlauf als gekürzt markiert", seiten === "2100" && (await js("document.body.textContent")).includes("neuesten 2000"), `zeigt ${seiten}`);
  const einstieg = await js("[...document.querySelectorAll('main p')].find((p) => p.textContent.trim().startsWith('Einstieg'))?.textContent ?? ''");
  pruefe("Sehr aktive Person: Einstieg ist die erste Seite, nicht die älteste der neuesten 2000", einstieg.includes(`/lager/${neu}`) && einstieg.includes("Gmail"), einstieg);
  for (const [pfad, name] of [["/admin/statistik/besucher/0000000000000000", "unbekannte"], ["/admin/statistik/besucher/GROSS", "ungültige"]]) {
    await geh(pfad);
    pruefe(`${name[0].toUpperCase()}${name.slice(1)} Kennung: «nicht gefunden»`, /404|nicht gefunden|could not be found/i.test(await js("document.title + document.body.textContent")));
  }
  await geh("/admin/statistik/besucher?dokument=%3Cscript%3E");
  pruefe("Ungültiger Dokument-Parameter wird ignoriert (Tagesansicht)", await js("!!document.querySelector('nav[aria-label=Tag]')"));
  // Besuche (Zeitstrahl): Grenzfälle der Parameter, leerer Tag, sehr aktive Person, Handy.
  await geh("/admin/statistik/besucher?tag=2999-01-01&stunde=99");
  pruefe("Besuche: Tag in der Zukunft und unsinnige Stunde fallen auf heute zurück", (await js("document.querySelectorAll('li:has(> [id^=\"b-\"])').length")) > 0 && !(await js("document.body.textContent.includes('99–100 Uhr')")));
  const aktivZeile = await js(`document.querySelector('li:has(> [id="b-${h(14)}"])')?.textContent ?? ''`);
  pruefe("Besuche: 2099 gleiche Seitenaufrufe nach dem Einstieg stehen als ein Schritt «2099×»", /Startseite\s*2099×/.test(aktivZeile), aktivZeile.slice(0, 120));
  pruefe("Besuche: Desktop ohne seitliches Scrollen", await js("document.documentElement.scrollWidth <= innerWidth"));
  const haus = await js(`document.querySelector('li:has(> [id="b-${h(20)}"])')?.textContent ?? ''`);
  pruefe("Besuche: zwei Geräte mit gleicher IP im selben Kanton sind ein Haushalt", /Haushalt/.test(haus) && /2 Geräte aus Genf GE/.test(haus), haus.slice(0, 120));
  const kachel = await js("[...document.querySelectorAll('main dl > div')].find((d) => d.querySelector('dt')?.textContent.trim() === 'Besucher')?.querySelector('dd')?.textContent");
  const uebersichtHeute = (await api(`/api/statistik?von=${tag(t0)}&bis=${tag(t0)}`)).summen.besucher;
  pruefe("Besuche: Kachel «Besucher» zählt wie die Übersicht (Ratende ohne Seitenaufruf nicht)", Number(kachel) === uebersichtHeute, `${kachel} statt ${uebersichtHeute}`);
  pruefe("Besuche: jedes Gerät eines Haushalts hat seinen Anker (Links von Person und Tag)", await js(`!!document.getElementById("b-${h(20)}") && !!document.getElementById("b-${h(21)}")`));
  // Markiert (ring) wird nur das angesprungene Ereignis, beim Sprung zu einem Gerät keine Zeile.
  const markiert = async (ziel) => { await js(`location.hash = ${JSON.stringify(ziel)}`); await sleep(200); return js(`[...document.querySelectorAll("details")].filter((d) => getComputedStyle(d).boxShadow !== "none").length`); };
  const ereignis = await js(`document.querySelector('li:has(> [id="b-${h(20)}"]) [id^="e-"]')?.id`);
  pruefe("Besuche: Sprung zu einem Gerät markiert keine Zeile, Sprung zu einem Ereignis genau eine", (await markiert(`#b-${h(21)}`)) === 0 && (await markiert(`#${ereignis}`)) === 1, ereignis);
  pruefe("Besuche: Bern (gestern) gehört nicht dazu", !(await js(`!!document.querySelector('li:has(> [id="b-${h(19)}"])')`)));
  await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await geh("/admin/statistik/besucher");
  pruefe("Besuche: Handy ohne seitliches Scrollen", await js("document.documentElement.scrollWidth <= innerWidth"), `${await js("document.documentElement.scrollWidth")}`);
  await send("Emulation.clearDeviceMetricsOverride");
  await geh("/admin/statistik/besucher?tag=2000-01-01");
  pruefe("Besuche: leerer Tag mit Hinweis und Weg zum nächsten Tag", (await js("document.body.textContent")).includes("An diesem Tag gab es keine Besuche.") && (await js("!!document.querySelector('nav[aria-label=Tag] a[href*=\"tag=\"]')")));
  await geh(`/admin/statistik/besucher?stunde=${Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Zurich" }).format(new Date(t0)))}`);
  pruefe("Besuche: eine Stunde zeigt nur, wer in dieser Stunde aktiv war", (await js("document.querySelectorAll('li:has(> [id^=\"b-\"])').length")) > 0 && (await js("document.body.textContent.includes('Ganzer Tag')")));
  // Obergrenze: 500 ältere Personen, die Dokument A geladen haben; beide Listen sind dann gekürzt und die Seiten sagen es.
  const alt = Array.from({ length: 500 }, (_, i) => zeile(h(1000 + i), "download", t0 - 40 * 86400e3 + i * 1000, { ...intern(A), ip: `198.51.100.${i % 250}` }));
  for (let i = 0; i < alt.length; i += 250) sql(`insert into statistik (id,tag,typ,pfad,sammlung,dokument,herkunft,geraet,system,land,region,besucher,created,quelle,ip,ua,ort,asn) values ${alt.slice(i, i + 250).join(",")}`);
  const voll = await api("/api/statistik/hinweise");
  pruefe("Mehr als 500 Personen: Liste gekürzt und als gekürzt gemeldet", voll.gekuerzt === true && voll.personen.length === 500 && voll.personen.some((p) => p.besucher === h(1)), `${voll.gekuerzt}, ${voll.personen.length}`);
  await geh("/admin/statistik/hinweise");
  pruefe("Gekürzte Liste: die Seite sagt es", /nur die 500 zuletzt aktiven Personen/.test(await js("document.querySelector('main')?.textContent ?? ''")));
  const mitDokument = await api(`/api/statistik/hinweise?dokument=${A}`);
  pruefe("«Wer hat es geladen» mit über 500 Personen: als gekürzt gemeldet", mitDokument.dokumentGekuerzt === true && mitDokument.dokument.length === 500, `${mitDokument.dokumentGekuerzt}, ${mitDokument.dokument?.length}`);
  await geh(`/admin/statistik/besucher?dokument=${A}`);
  pruefe("«Wer hat es geladen»: die Seite sagt, dass gekürzt ist", /Nur die 500 zuletzt aktiven Personen/.test(await js("document.querySelector('main')?.textContent ?? ''")));
  // Rate-Skript: 20 000 Fehlversuche einer Person. Abfragen je Zeile (EXISTS) brauchten dafür 78 s statt 0,02 s.
  const raten = Array.from({ length: 20000 }, (_, i) => zeile(h(60), "fehlversuch", t0 + i * 10, { ip: "192.0.2.60" }));
  for (let i = 0; i < raten.length; i += 400) sql(`insert into statistik (id,tag,typ,pfad,sammlung,dokument,herkunft,geraet,system,land,region,besucher,created,quelle,ip,ua,ort,asn) values ${raten.slice(i, i + 400).join(",")}`);
  const start = Date.now();
  await api("/api/statistik/hinweise");
  pruefe("20 000 Fehlversuche einer Person: Hinweis-Daten bleiben unter 5 s", Date.now() - start < 5000, `${Date.now() - start} ms`);
  pruefe("Keine Fehler in der Browser-Konsole", konsole.length === 0, konsole.slice(0, 3).join(" | "));
} catch (e) {
  pruefe(`Ablauf: ${e.message}`, false);
} finally { ws?.close(); chrome.kill(); await sleep(300); rmSync(profil, { recursive: true, force: true }); }
log(fehler.length ? `\n${fehler.length} FEHLER` : "\nALLE HINWEIS-TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
