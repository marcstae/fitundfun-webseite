// Browser-Test der Statistik gegen next start (:3100) und Test-PocketBase (:8091) mit Datenkopie.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Arbeitsordner der Testumgebung (tests/umgebung.sh): Datenkopie, Wegwerf-Konten, Logs, Screenshots.
const S = process.env.TEST_DIR ?? fileURLToPath(new URL("../.test", import.meta.url));
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
assert.ok(CHROME, "Chrome nicht gefunden (Pfad über CHROME setzen)");
const BASIS = "http://localhost:3100";
const lies = (f) => readFileSync(join(S, f), "utf8").trim();
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execFileSync("sqlite3", [join(S, "pb_data/data.db"), q], { encoding: "utf8" }).trim();
const anzahl = async (typ) => { await sleep(700); return Number(sql(`select count(*) from statistik where typ='${typ}'`)); };

const profil = mkdtempSync(join(tmpdir(), "statistik-test-"));
const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
async function bis(fn, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) { try { if (await fn()) return true; } catch {} await sleep(150); }
  return false;
}

let ws;
try {
  const portDatei = join(profil, "DevToolsActivePort");
  assert.ok(await bis(() => existsSync(portDatei) && readFileSync(portDatei, "utf8").includes("\n"), 20000), "Chrome startet");
  const port = readFileSync(portDatei, "utf8").split("\n")[0];
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, f) => { ws.onopen = r; ws.onerror = f; });
  let id = 0;
  const warten = new Map();
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; warten.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); warten.get(m.id)?.(m); };
  const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.result.value;
  const pfad = () => js("location.pathname + location.search");
  const ok = (name) => log("✔", name);
  const geh = async (p, referrer) => {
    await send("Page.navigate", { url: BASIS + p, ...(referrer ? { referrer } : {}) });
    await bis(async () => (await js("document.readyState")) === "complete");
    await sleep(600);
  };
  const hydriert = (sel) => bis(() => js(`!!Object.keys(document.querySelector(${JSON.stringify(sel)}) || {}).find((k) => k.startsWith('__react'))`), 20000);
  const tippen = async (sel, text) => { await js(`document.querySelector(${JSON.stringify(sel)}).focus()`); await send("Input.insertText", { text }); };
  const shot = async (name, breite, hoehe) => {
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: hoehe, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(600);
    const h = await js("Math.ceil(document.documentElement.scrollHeight)");
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: h, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(600);
    const { result } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(S, name), Buffer.from(result.data, "base64"));
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: hoehe, deviceScaleFactor: 1, mobile: breite < 600 });
  };
  await send("Page.enable");
  // Headless Chrome nennt sich «HeadlessChrome» und gilt zu Recht als Bot: normale Kennung setzen.
  // Wie hinter Cloudflare: Jede Anfrage trägt die Besucher-IP und den Standort.
  await send("Network.enable");
  await send("Network.setExtraHTTPHeaders", { headers: { "CF-Connecting-IP": "198.51.100.77", "CF-IPCountry": "CH", "CF-Region-Code": "GR" } });
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // --- Als Familie (nicht angemeldet) ---
  await geh("/");
  assert.equal(await anzahl("seite"), 1, "Startseite gezählt");
  assert.equal(sql("select herkunft from statistik where pfad='/'"), "Direkt");
  ok("Startseite gezählt, Herkunft «Direkt»");

  await hydriert('a[href^="/lager/"]');
  const lagerPfad = await js(`document.querySelector('a[href^="/lager/"]').getAttribute('href')`);
  await js(`document.querySelector('a[href^="/lager/"]').click()`);
  assert.ok(await bis(async () => (await pfad()).startsWith(lagerPfad)), "Client-Navigation");
  assert.equal(await anzahl("seite"), 2, "Wechsel innerhalb gezählt");
  assert.equal(sql(`select herkunft from statistik where pfad='${lagerPfad.split("#")[0]}'`), "", "interne Navigation ohne Herkunft");
  ok(`Wechsel innerhalb (${lagerPfad}) gezählt, ohne Herkunft`);
  // Je ein öffentliches und ein geschütztes Dokument dieses Lagers aus der Datenkopie.
  const jahr = /\/lager\/(\d{4})/.exec(lagerPfad)[1];
  const dokument = (sammlung) =>
    sql(`select d.id || '|' || d.name from ${sammlung} d join lager l on l.id = d.lager where l.jahr = ${jahr} and d.datei != '' order by d.sort, d.id limit 1`).split("|");
  const [PUB, PUB_NAME] = dokument("dokumente");
  const [INTERN, INTERN_NAME] = dokument("dokumente_intern");
  assert.ok(PUB && INTERN, `Die Datenkopie braucht im Lager ${jahr} ein öffentliches und ein geschütztes Dokument`);

  await geh("/kontakt", "http://www.google.ch/"); // HTTPS→HTTP liesse Chrome den Referrer weg
  assert.equal(await anzahl("seite"), 3);
  assert.equal(sql("select herkunft from statistik where pfad='/kontakt'"), "Google");
  ok("Aufruf von Google: Herkunft «Google»");

  // Geschütztes Dokument vor dem Freischalten: Passwortabfrage, kein Download
  const vorher = await js(`fetch('/api/download/dokumente_intern/${INTERN}/x.pdf', { redirect: 'manual' }).then((r) => r.type + ':' + r.status)`);
  assert.equal(await anzahl("download"), 0, `Passwortabfrage (${vorher}) zählt nicht`);
  ok("Geschütztes Dokument ohne Passwort: kein Download gezählt");

  // Freischalten mit dem Lagerpasswort (geschütztes Dokument auf der Lagerseite)
  await geh(lagerPfad.split("#")[0]);
  assert.equal(await anzahl("seite"), 4);
  await hydriert("main button");
  const knopf = `[...document.querySelectorAll('button')].find((b) => b.textContent.includes(${JSON.stringify(INTERN_NAME)}))`;
  assert.ok(await js(`!!${knopf}`), `Knopf zum geschützten Dokument «${INTERN_NAME}»`);
  await js(`${knopf}.click()`);
  assert.ok(await bis(() => js("!!document.querySelector('input[name=password]')")), "Passwortfeld");
  await tippen("input[name=password]", "falsch-falsch");
  await js("document.querySelector('input[name=password]').form.requestSubmit()");
  await sleep(1500);
  assert.equal(await anzahl("freischaltung"), 0, "Falsches Passwort zählt nicht");
  await js("document.querySelector('input[name=password]').value = ''");
  await js("(() => { const i = document.querySelector('input[name=password]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await tippen("input[name=password]", lies("lager-pw"));
  await js("document.querySelector('input[name=password]').form.requestSubmit()");
  assert.ok(await bis(async () => (await anzahl("freischaltung")) === 1, 10000), "Freischaltung gezählt");
  ok("Falsches Lagerpasswort zählt nicht, richtiges als Freischaltung");

  // Downloads im Browser
  assert.equal(await js(`fetch('/api/download/dokumente/${PUB}/x.pdf').then((r) => r.status)`), 200);
  assert.equal(await js(`fetch('/api/download/dokumente_intern/${INTERN}/x.pdf').then((r) => r.status)`), 200);
  assert.equal(await anzahl("download"), 2, "zwei Downloads");
  assert.equal(await js(`fetch('/api/download/dokumente/${PUB}/x.pdf').then((r) => r.status)`), 200);
  assert.equal(await anzahl("download"), 3, "Rohdaten: drei Abrufe");
  ok("Öffentlich und geschützt (nach Freischaltung) gezählt; Wiederholung gespeichert");

  // --- Als Lagerleitung ---
  await geh("/login");
  await hydriert("input[type=email]");
  await tippen("input[type=email]", "test-cockpit@example.invalid");
  await tippen("input[type=password]", lies("ed-pw"));
  await js("document.querySelector('form button[type=submit]').click()");
  assert.ok(await bis(async () => (await pfad()) === "/admin", 20000), "angemeldet");
  ok("Anmeldung im Cockpit");

  const seitenVorher = await anzahl("seite");
  const dlVorher = await anzahl("download");
  await geh("/kontakt");
  await js(`fetch('/api/download/dokumente/${PUB}/x.pdf').then((r) => r.status)`);
  assert.equal(await anzahl("seite"), seitenVorher, "eigener Besuch zählt nicht");
  assert.equal(await anzahl("download"), dlVorher, "eigener Download zählt nicht");
  ok("Angemeldet: eigene Seitenaufrufe und Downloads zählen nicht");

  await geh("/admin");
  await hydriert("nav[aria-label=Admin-Navigation] a");
  const gruppe1 = await js("[...document.querySelector('nav[aria-label=Admin-Navigation] [role=group]').querySelectorAll('a')].map((a) => a.textContent.trim())");
  assert.deepEqual(gruppe1, ["Übersicht", "Lager", "Statistik"]);
  await js(`[...document.querySelectorAll('nav[aria-label=Admin-Navigation] a')].find((a) => a.textContent.trim() === 'Statistik').click()`);
  assert.ok(await bis(async () => (await pfad()) === "/admin/statistik" && (await js("document.querySelector('h1')?.textContent")) === "Statistik"), "Statistik-Seite");
  assert.equal(await js("document.querySelector('nav[aria-label=Admin-Navigation] a[aria-current=page]').textContent.trim()"), "Statistik");
  ok("Navigation: «Statistik» nach «Lager», Klick öffnet den Tab, Punkt aktiv");

  const kacheln = await js("Object.fromEntries([...document.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]))");
  log("  Kacheln:", JSON.stringify(kacheln));
  assert.deepEqual(kacheln, { Besucher: "1", Seitenaufrufe: "4", Downloads: "2", Freischaltungen: "1", "Mit dem Handy": "0 %" });
  // Keine Erklärtexte mehr: weder unter den Zahlen noch ein Abschnitt «So wird gezählt».
  assert.equal(await js("[...document.querySelectorAll('dl > div')].some((d) => /pro Tag|pro Person|richtig eingegeben/.test(d.textContent))"), false);
  assert.equal(await js("document.body.innerText.includes('So wird gezählt')"), false);
  ok("Kacheln stimmen: 1 Besucher, 4 Aufrufe, 2 Downloads (Wiederholung nicht doppelt), 1 Freischaltung");

  // Lager der laufenden Saison; heruntergeladene Dokumente stehen dort oder unter «Andere Lager».
  const doks = await js("[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent.startsWith('Dokumente')).textContent");
  assert.match(doks, /Dokumente Lager \d{4}/);
  assert.ok(doks.includes(PUB_NAME) && doks.includes(INTERN_NAME), `${PUB_NAME}, ${INTERN_NAME}`);
  assert.match(doks, /geschützt/);
  ok("Downloads pro Dokument: Name, Lager, geschützt");

  const seiten = await js("[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Seiten').innerText");
  assert.match(seiten, /Startseite/);
  assert.match(seiten, /Kontakt/);
  const herkunft = await js("[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Herkunft').innerText");
  assert.match(herkunft, /Google/);
  assert.match(herkunft, /Direkt/);
  ok("Ranglisten Seiten (lesbare Namen) und Herkunft");

  // Tastatur im Diagramm «Letzte 48 Stunden»: Pfeil links springt auf die laufende Stunde (dieser Test).
  await js("document.querySelector('[role=group][aria-label^=\"Letzte 48\"]').focus()");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
  const tip = await js("document.querySelector('[role=group][aria-label^=\"Letzte 48\"] [aria-live]').textContent");
  assert.match(tip, /^Heute \d+–\d+ Uhr: 1 Besucher, \d Downloads$/, `Tooltip per Tastatur: ${tip}`);
  ok(`48-Stunden-Diagramm per Pfeiltaste: «${tip}»`);

  const zeilen = await js("document.querySelectorAll('details tbody tr').length");
  assert.equal(zeilen, 30, "30 Tage in der Tabelle");
  await js(`[...document.querySelectorAll('nav[aria-label=Zeitraum] a')].find((a) => a.textContent === '7 Tage').click()`);
  assert.ok(await bis(async () => (await pfad()) === "/admin/statistik?zeitraum=7" && (await js("document.querySelectorAll('details tbody tr').length")) === 7), "7 Tage");
  await js(`document.querySelector('[role=group][aria-label=Saison] a').click()`);
  assert.ok(await bis(async () => /^\/admin\/statistik\?zeitraum=saison-\d{4}$/.test(await pfad())), "Saison");
  await sleep(800);
  const kopf = await js("document.querySelector('details thead th').textContent");
  const saisonText = "Saison " + await js("document.querySelector('nav[aria-label=Zeitraum] a[aria-current=page]').textContent");
  ok(`Zeiträume: 30 Tage → 30 Zeilen, 7 Tage → 7, ${saisonText} → Spalte «${kopf}»`);

  // Aufbewahrung
  await geh("/admin/statistik");
  await hydriert("#statistik-aufbewahrung");
  assert.equal(await js("document.querySelector('#statistik-aufbewahrung').value"), "2");
  const waehle = (w) => js(`(() => { const s = document.querySelector('#statistik-aufbewahrung'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, '${w}'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await waehle("1");
  assert.ok(await bis(() => sql("select statistik_aufbewahrung from einstellungen") === "1"), "1 gespeichert");
  await waehle("unbegrenzt");
  assert.ok(await bis(() => sql("select statistik_aufbewahrung from einstellungen") === "unbegrenzt"), "unbegrenzt gespeichert");
  await waehle("2");
  assert.ok(await bis(() => sql("select statistik_aufbewahrung from einstellungen") === ""), "2 = leer gespeichert");
  ok("Aufbewahrung: 1, unbegrenzt, 2 (als Standard leer) gespeichert");

  // Darstellung
  await geh("/admin/statistik");
  assert.ok(await js("document.documentElement.scrollWidth <= window.innerWidth"), "Desktop ohne seitliches Scrollen");
  await shot("statistik-desktop.png", 1280, 900);
  await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await geh("/admin/statistik");
  assert.ok(await js("document.documentElement.scrollWidth <= window.innerWidth"), "Handy ohne seitliches Scrollen");
  await shot("statistik-handy.png", 375, 812);
  await geh("/kontakt");
  await shot("kontakt-handy.png", 375, 812);
  ok("Desktop und Handy ohne seitliches Scrollen; Screenshots gespeichert");
  log("ALLE TESTS BESTANDEN");
} catch (e) {
  log("✘", e.message);
  process.exitCode = 1;
} finally {
  ws?.close();
  chrome.kill();
  await sleep(300);
  rmSync(profil, { recursive: true, force: true });
}
