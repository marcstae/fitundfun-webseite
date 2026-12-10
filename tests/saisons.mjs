// Mehrere Saisons: Knöpfe, Zeitraum, Zahlen, Herkunft mit Favicons, Regionen, Aufbewahrung mit Rückfrage,
// nächtliches Löschen ganzer Saisons. Gegen next start (:3100) und Test-PocketBase (:8091) mit Datenkopie.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Arbeitsordner der Testumgebung (tests/umgebung.sh): Datenkopie, Wegwerf-Konten, Logs, Screenshots.
const S = process.env.TEST_DIR ?? fileURLToPath(new URL("../.test", import.meta.url));
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
assert.ok(CHROME, "Chrome nicht gefunden (Pfad über CHROME setzen)");
const B = "http://localhost:3100";
const P = "http://127.0.0.1:8091";
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lies = (f) => readFileSync(join(S, f), "utf8").trim();
const DB = join(S, "pb_data/data.db");
const sql = (q) => execFileSync("sqlite3", [DB, q], { encoding: "utf8" }).trim();
const id = () => Array.from(randomBytes(15), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const hash = () => randomBytes(8).toString("hex");

// ---- Testdaten: vier Saisons ----
sql("delete from statistik");
// Unabhängig von früheren Tests: Standard-Aufbewahrung, Website-Cache verwerfen (Einstellungen sind gecacht).
sql("update einstellungen set statistik_aufbewahrung = ''");
await fetch(`${B}/api/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: lies("rev-secret") }) });
const dok = sql("select id from dokumente limit 1");
const herkuenfte = ["Direkt", "Direkt", "Direkt", "Gmail", "Outlook", "Google", "WhatsApp", "github.com", "Microsoft Teams", "E-Mail"];
const regionen = ["CH-GR", "CH-GR", "CH-ZH", "CH-ZH", "CH-AG", "CH-BE", "CH-SG", "DE-BY"];
const zeilen = [];
const erwartet = {};
function besuche(saison, tage, besucherProTag) {
  erwartet[saison] = { besucher: 0, seiten: 0, downloads: 0 };
  for (const tag of tage) {
    for (let i = 0; i < besucherProTag; i++) {
      const b = hash();
      const ort = regionen[(i + tag.length) % regionen.length];
      const geraet = i % 3 === 0 ? "computer" : "handy";
      erwartet[saison].besucher++;
      for (const [j, pfad] of ["/", "/lager/2027", "/kontakt"].entries()) {
        zeilen.push(`('${id()}','${tag}','seite','${pfad}','','','${j === 0 ? herkuenfte[i % herkuenfte.length] : ""}','${geraet}','${geraet === "handy" ? "iOS" : "macOS"}','${ort.slice(0, 2)}','${ort}','${b}','${tag} 12:00:00.000Z')`);
        erwartet[saison].seiten++;
      }
      if (i % 2 === 0) {
        zeilen.push(`('${id()}','${tag}','download','','dokumente','${dok}','','${geraet}','iOS','CH','CH-GR','${b}','${tag} 12:01:00.000Z')`);
        erwartet[saison].downloads++;
      }
    }
  }
}
besuche(2023, ["2024-01-15"], 2);
besuche(2024, ["2024-12-10", "2025-01-08", "2025-01-09", "2025-01-20", "2025-03-02"], 6);
besuche(2025, ["2025-11-05", "2026-01-12", "2026-01-13", "2026-02-01"], 10);
besuche(2026, ["2026-11-20", "2026-12-01"], 4);
sql(`insert into statistik (id, tag, typ, pfad, sammlung, dokument, herkunft, geraet, system, land, region, besucher, created) values ${zeilen.join(",")}`);
log(`Testdaten: ${zeilen.length} Ereignisse in 4 Saisons`);

// ---- Browser ----
const profil = mkdtempSync(join(tmpdir(), "saison-"));
const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
async function bis(fn, ms = 20000) { const s = Date.now(); while (Date.now() - s < ms) { try { if (await fn()) return true; } catch {} await sleep(150); } return false; }
const fehler = [];
async function pruefe(name, fn) { try { await fn(); log("✔", name); } catch (e) { fehler.push(name); log("✘", name, "—", e.message.split("\n")[0]); } }
let ws;
try {
  const pd = join(profil, "DevToolsActivePort");
  await bis(() => existsSync(pd) && readFileSync(pd, "utf8").includes("\n"));
  const tabs = await (await fetch(`http://127.0.0.1:${readFileSync(pd, "utf8").split("\n")[0]}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let n = 0; const w = new Map(); const dialoge = []; let antwort = true;
  const send = (method, params = {}) => new Promise((r, f) => {
    const i = ++n; const uhr = setTimeout(() => f(new Error(`Zeitüberschreitung ${method}`)), 30000);
    w.set(i, (m) => { clearTimeout(uhr); r(m); }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Page.javascriptDialogOpening") { dialoge.push(m.params.message); send("Page.handleJavaScriptDialog", { accept: antwort }).catch(() => {}); }
    w.get(m.id)?.(m);
  };
  const js = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result.result?.value;
  const geh = async (p) => { await send("Page.navigate", { url: B + p }); await bis(async () => (await js("document.readyState")) === "complete"); await sleep(700); };
  const shot = async (name, breite) => {
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: 900, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(500);
    const h = await js("document.documentElement.scrollHeight");
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: h, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(1200);
    writeFileSync(join(S, name), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  };
  const ausschnitt = async (name, titel) => {
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
    await js(`[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === ${JSON.stringify(titel)}).scrollIntoView({ block: 'center' })`);
    await sleep(1200);
    const r = await js(`(() => { const b = [...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === ${JSON.stringify(titel)}).getBoundingClientRect(); return { x: b.x + scrollX - 8, y: b.y + scrollY - 8, width: b.width + 16, height: b.height + 16 }; })()`);
    writeFileSync(join(S, name), Buffer.from((await send("Page.captureScreenshot", { format: "png", clip: { ...r, scale: 1 } })).result.data, "base64"));
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  };
  await send("Page.enable");
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await geh("/login");
  await bis(() => js("!!Object.keys(document.querySelector('input[type=email]') || {}).find((k) => k.startsWith('__react'))"));
  await js("document.querySelector('input[type=email]').focus()"); await send("Input.insertText", { text: "test-cockpit@example.invalid" });
  await js("document.querySelector('input[type=password]').focus()"); await send("Input.insertText", { text: lies("ed-pw") });
  await js("document.querySelector('form button[type=submit]').click()");
  await bis(async () => (await js("location.pathname")) === "/admin");

  const saisons = () => js("[...document.querySelectorAll('[role=group][aria-label=Saison] a')].map((a) => a.textContent).join(',')");
  await pruefe("Saison-Knöpfe: alle Saisons mit Daten, neueste zuerst", async () => {
    await geh("/admin/statistik");
    assert.equal(await saisons(), "2026/27,2025/26,2024/25,2023/24");
    assert.match(await js("document.querySelector('nav[aria-label=Zeitraum] + p').textContent"), /– heute$/);
  });
  await pruefe("Abgeschlossene Saison 2024/25: Zeitraum 1. Okt. 2024 – 30. Sept. 2025, Zahlen exakt, Wochen", async () => {
    await js("[...document.querySelectorAll('[role=group][aria-label=Saison] a')].find((a) => a.textContent === '2024/25').click()");
    assert.ok(await bis(async () => (await js("location.search")) === "?zeitraum=saison-2024"));
    await sleep(800);
    assert.equal(await js("document.querySelector('nav[aria-label=Zeitraum] + p').textContent"), "1. Okt. 2024 – 30. Sept. 2025");
    assert.equal(await js("document.querySelector('nav[aria-label=Zeitraum] a[aria-current=page]').textContent"), "2024/25");
    const k = await js("Object.fromEntries([...document.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]))");
    assert.deepEqual([k.Besucher, k.Seitenaufrufe, k.Downloads].map(Number), [erwartet[2024].besucher, erwartet[2024].seiten, erwartet[2024].downloads]);
    assert.equal(await js("document.querySelector('details thead th').textContent"), "Woche");
    assert.ok((await js("document.querySelectorAll('details tbody tr').length")) >= 52, "ganzes Jahr in Wochen");
  });
  await pruefe("«Alle»: ab dem ältesten Eintrag, Summen über alle Saisons, ohne Vergleich", async () => {
    await geh("/admin/statistik");
    await js("[...document.querySelectorAll('nav[aria-label=Zeitraum] a')].find((a) => a.textContent === 'Alle').click()");
    assert.ok(await bis(async () => (await js("location.search")) === "?zeitraum=alle"));
    await sleep(800);
    assert.equal(await js("document.querySelector('nav[aria-label=Zeitraum] a[aria-current=page]').textContent"), "Alle");
    assert.equal(await js("document.querySelector('nav[aria-label=Zeitraum] + p').textContent"), "15. Jan. 2024 – heute");
    const summe = (k) => Object.values(erwartet).reduce((s, e) => s + e[k], 0);
    const k = await js("Object.fromEntries([...document.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]))");
    assert.deepEqual([k.Besucher, k.Seitenaufrufe, k.Downloads].map(Number), [summe("besucher"), summe("seiten"), summe("downloads")]);
    assert.equal(await js("document.querySelector('dl').textContent.includes('ggü.')"), false, "keine Veränderung");
    const langzeit = "[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent.startsWith('Besucher pro'))";
    assert.equal(await js(`${langzeit}.querySelector('h2').textContent`), "Besucher pro Woche");
    assert.equal(await js(`${langzeit}.querySelectorAll('polyline[class*="stroke-ink"]').length`), 0, "keine graue Vorperiode");
    assert.ok((await js(`${langzeit}.querySelectorAll('tbody tr').length`)) >= 150, "Wochen ab Januar 2024");
  });
  await pruefe("Herkunft: Webmail als eine Zeile «E-Mail» mit den Favicons der Dienste, Person über zwei Dienste zählt einmal", async () => {
    // Eine Person kommt an einem Tag über Gmail, an einem anderen über Bluewin: eine Person unter «E-Mail».
    sql(`insert into statistik (id, tag, typ, pfad, sammlung, dokument, herkunft, geraet, system, land, region, besucher, created) values
      ('${id()}','2025-11-05','seite','/','','','Gmail','handy','iOS','CH','CH-GR','mailtest00000001','2025-11-05 12:00:00.000Z'),
      ('${id()}','2026-01-12','seite','/','','','Bluewin','handy','iOS','CH','CH-GR','mailtest00000001','2026-01-12 12:00:00.000Z')`);
    await geh("/admin/statistik?zeitraum=saison-2025");
    const zeilen = await js(`[...[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Herkunft').querySelectorAll('li')].map((li) => ({
      name: li.querySelector('p > span:last-child').textContent, anzahl: Number(li.querySelector('.tabular-nums').textContent),
      bilder: [...li.querySelectorAll('img')].map((i) => i.getAttribute('src').split('/').pop()), svg: !!li.querySelector('p svg'), titel: li.querySelector('[title]')?.title ?? '' }))`);
    const z = Object.fromEntries(zeilen.map((x) => [x.name, x]));
    log("    " + zeilen.map((x) => `${x.name} ${x.anzahl} [${x.bilder.join(" ")}]`).join(" | "));
    // Je Tag 10 Besucher, davon 3 über Webmail (Gmail, Outlook, E-Mail ohne Dienst), plus die Person oben.
    assert.equal(z["E-Mail"]?.anzahl, 4 * 3 + 1, "E-Mail");
    assert.deepEqual(z["E-Mail"].bilder, ["bluewin.ch.ico", "gmail.svg", "outlook.com.ico"]);
    assert.equal(z["E-Mail"].titel, "Bluewin, Gmail, Outlook");
    assert.ok(!z.Gmail && !z.Outlook && !z.Bluewin, "keine eigenen Zeilen für Webmail");
    assert.equal(zeilen[0].name, "E-Mail", "meiste Besucher zuerst");
    assert.ok(z.Direkt?.svg && z.Direkt.anzahl === 12, "Direkt mit eigenem Symbol");
    assert.ok(z["Microsoft Teams"] && z["github.com"]?.bilder[0] === "github.com.ico", "Teams und Domains bleiben eigene Zeilen");
    await sleep(1500);
    const geladen = await js(`[...document.querySelectorAll('li img')].filter((i) => i.complete && i.naturalWidth > 0).length`);
    log(`    Favicons geladen: ${geladen}`);
  });
  await pruefe("Regionen: Kantone ausgeschrieben, Karte nur mit Daten", async () => {
    const r = await js(`[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Regionen')?.innerText || ''`);
    assert.match(r, /Graubünden/);
    assert.match(r, /Zürich/);
    assert.match(r, /Deutschland \(BY\)/);
  });
  await ausschnitt("vorschau-herkunft.png", "Herkunft");
  await geh("/admin/statistik?zeitraum=saison-2024");
  await ausschnitt("vorschau-regionen.png", "Regionen");
  await shot("vorschau-saison-desktop.png", 1280);
  await geh("/admin/statistik?zeitraum=saison-2024");
  await shot("vorschau-saison-handy.png", 390);

  await pruefe("Aufbewahrung verkleinern: Rückfrage nennt die Saisons; «Abbrechen» ändert nichts", async () => {
    await geh("/admin/statistik");
    await bis(() => js("!!Object.keys(document.querySelector('#statistik-aufbewahrung') || {}).find((k) => k.startsWith('__react'))"));
    antwort = false;
    const vorher = dialoge.length;
    await js(`(() => { const s = document.querySelector('#statistik-aufbewahrung'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '1'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(800);
    assert.equal(dialoge.length, vorher + 1, "Rückfrage");
    assert.equal(dialoge.at(-1), "Saisons vor 2025/26 werden heute Nacht endgültig gelöscht. Weiter?");
    assert.equal(sql("select statistik_aufbewahrung from einstellungen"), "", "nicht gespeichert");
    await geh("/admin/statistik");
    assert.equal(await js("document.querySelector('#statistik-aufbewahrung').value"), "2");
  });
  await pruefe("«OK» speichert; der nächtliche Lauf löscht ganze Saisons vor 2025/26 und vergangene IPs, die Knöpfe folgen", async () => {
    await bis(() => js("!!Object.keys(document.querySelector('#statistik-aufbewahrung') || {}).find((k) => k.startsWith('__react'))"));
    antwort = true;
    await js(`(() => { const s = document.querySelector('#statistik-aufbewahrung'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '1'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    assert.ok(await bis(() => sql("select statistik_aufbewahrung from einstellungen") === "1"), "gespeichert");
    // IP-Adressen (E-17): bleiben in der laufenden Saison, vergangene löscht derselbe Lauf mit dem Salz.
    sql("update statistik set ip = '198.51.100.9'");
    const su = lies("su-token");
    assert.equal((await fetch(`${P}/api/crons/statistik_aufraeumen`, { method: "POST", headers: { Authorization: su } })).status, 204);
    await sleep(800);
    assert.equal(sql("select count(*) from statistik where tag < '2025-10-01'"), "0");
    assert.ok(Number(sql("select count(*) from statistik where tag >= '2025-10-01'")) > 0);
    const jetzt = new Date();
    const saisonBeginn = `${jetzt.getUTCMonth() >= 9 ? jetzt.getUTCFullYear() : jetzt.getUTCFullYear() - 1}-10-01`;
    assert.equal(sql(`select count(*) from statistik where ip != '' and tag < '${saisonBeginn}'`), "0", "IPs vergangener Saisons gelöscht");
    assert.ok(Number(sql(`select count(*) from statistik where ip != '' and tag >= '${saisonBeginn}'`)) > 0, "IPs der laufenden Saison bleiben");
    await geh("/admin/statistik");
    assert.equal(await saisons(), "2026/27,2025/26");
    sql("update einstellungen set statistik_aufbewahrung = ''");
  });
} finally { ws?.close(); chrome.kill(); await sleep(300); rmSync(profil, { recursive: true, force: true }); }
log(fehler.length ? `\n${fehler.length} FEHLER` : "\nALLE SAISON-TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
