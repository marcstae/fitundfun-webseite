// Grafiken der Statistik-Seite mit Daten aus vier Saisons (Test-PocketBase :8091, next start :3100).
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
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lies = (f) => readFileSync(join(S, f), "utf8").trim();
const DB = join(S, "pb_data/data.db");
const sql = (q) => execFileSync("sqlite3", [DB, q], { encoding: "utf8" }).trim();
const id = () => Array.from(randomBytes(15), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const hash = () => randomBytes(8).toString("hex");

// ---- Testdaten (wie saison-test): 2023/24 bis 2026/27, 12:00 UTC = 13 Uhr Schweizer Winterzeit ----
sql("delete from statistik");
sql("update einstellungen set statistik_aufbewahrung = ''");
const dok = sql("select d.id from dokumente d join lager l on l.id = d.lager order by l.jahr desc limit 1");
const herkuenfte = ["Direkt", "Direkt", "Direkt", "Gmail", "Outlook", "Google", "WhatsApp", "github.com", "Microsoft Teams", "E-Mail"];
const zeilen = [];
const soll = {};
function besuche(saison, tage, n) {
  soll[saison] = { besucher: 0, downloads: 0 };
  for (const tag of tage) for (let i = 0; i < n; i++) {
    const b = hash();
    const geraet = i % 3 === 0 ? "computer" : i % 7 === 0 ? "tablet" : "handy";
    soll[saison].besucher++;
    for (const [j, pfad] of ["/", "/lager/2027", "/kontakt"].entries()) {
      zeilen.push(`('${id()}','${tag}','seite','${pfad}','','','${j === 0 ? herkuenfte[i % herkuenfte.length] : ""}','${geraet}','iOS','CH','CH-GR','${b}','${tag} 12:00:00.000Z','')`);
    }
    if (i % 2 === 0) { zeilen.push(`('${id()}','${tag}','download','','dokumente','${dok}','','${geraet}','iOS','CH','CH-GR','${b}','${tag} 12:01:00.000Z','')`); soll[saison].downloads++; }
  }
}
besuche(2023, ["2024-01-15"], 2);
besuche(2024, ["2024-12-10", "2025-01-08", "2025-01-09", "2025-01-20", "2025-03-02"], 6);
besuche(2025, ["2025-11-05", "2026-01-12", "2026-01-13", "2026-02-01"], 10);
besuche(2026, ["2026-11-20", "2026-12-01"], 4);
sql(`insert into statistik (id, tag, typ, pfad, sammlung, dokument, herkunft, geraet, system, land, region, besucher, created, quelle) values ${zeilen.join(",")}`);
await fetch(`${B}/api/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: lies("rev-secret") }) });
log(`Testdaten: ${zeilen.length} Ereignisse`);
// Umstellung aufs Saison-Salz vor allen Testdaten: Besucher sind überall vergleichbar (eigener Test unten).
const eindeutigVorher = sql("select statistik_eindeutig_ab from einstellungen");
sql("update einstellungen set statistik_eindeutig_ab = '2023-01-01'");

const profil = mkdtempSync(join(tmpdir(), "grafik-"));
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
  let n = 0; const w = new Map(); const konsole = [];
  const send = (method, params = {}) => new Promise((r, f) => {
    const i = ++n; const uhr = setTimeout(() => f(new Error(`Zeitüberschreitung ${method}`)), 30000);
    w.set(i, (m) => { clearTimeout(uhr); r(m); }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") konsole.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/favicon|icons\.duckduckgo/.test(m.params.entry.url || "")) konsole.push(m.params.entry.text);
    w.get(m.id)?.(m);
  };
  const js = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result.result?.value;
  const geh = async (p) => { await send("Page.navigate", { url: B + p }); await bis(async () => (await js("document.readyState")) === "complete"); await sleep(900); };
  const hydriert = (sel) => bis(() => js(`!!Object.keys(document.querySelector(${JSON.stringify(sel)}) || {}).find((k) => k.startsWith('__react'))`));
  const abschnitt = (titel) => `[...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent.startsWith(${JSON.stringify(titel)}))`;
  // Text der ersten zwei sich überlappenden Elemente, leer wenn keine.
  const ueberlappt = (liste) => js(`(() => { const r = [...${liste}].map((e) => [e.textContent, e.getBoundingClientRect()]);
    for (const [i, [ta, a]] of r.entries()) for (const [tb, b] of r.slice(i + 1)) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) return ta + " / " + tb;
    return ""; })()`);
  const maus = async (sel, anteilX, anteilY = 0.5) => {
    await js(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center' })`);
    await sleep(300);
    const r = await js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + b.width * ${anteilX}, y: b.y + b.height * ${anteilY} }; })()`);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y });
    await sleep(300);
    return r;
  };
  const shot = async (name, breite) => {
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: 900, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(500);
    const h = await js("document.documentElement.scrollHeight");
    await send("Emulation.setDeviceMetricsOverride", { width: breite, height: h, deviceScaleFactor: 2, mobile: breite < 600 });
    await sleep(1500);
    writeFileSync(join(S, name), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  };
  await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await geh("/login");
  await hydriert("input[type=email]");
  await js("document.querySelector('input[type=email]').focus()"); await send("Input.insertText", { text: "test-cockpit@example.invalid" });
  await js("document.querySelector('input[type=password]').focus()"); await send("Input.insertText", { text: lies("ed-pw") });
  await js("document.querySelector('form button[type=submit]').click()");
  await bis(async () => (await js("location.pathname")) === "/admin");

  await pruefe("Kennzahlen 2025/26: fünf Kacheln ohne Hinweise, Veränderung ggü. Vorsaison stimmt, je ein Mini-Verlauf", async () => {
    konsole.length = 0;
    await geh("/admin/statistik?zeitraum=saison-2025");
    assert.deepEqual(await js("[...document.querySelectorAll('dl dt')].map((d) => d.textContent)"), ["Besucher", "Seitenaufrufe", "Downloads", "Freischaltungen", "Mit dem Handy"]);
    const k = await js("[...document.querySelectorAll('dl > div')].map((d) => [...d.querySelectorAll('dd')].map((x) => x.textContent.trim()))");
    const prozent = (a, b) => `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)} % ggü. Vorsaison 2024/25`;
    const hat = (zeile, t) => zeile.some((x) => x.replace(/\s+/g, " ") === t);
    assert.equal(k[0][0], String(soll[2025].besucher));
    assert.ok(hat(k[0], prozent(soll[2025].besucher, soll[2024].besucher)), JSON.stringify(k[0]));
    assert.equal(k[1][0], String(3 * soll[2025].besucher), "drei Seiten je Besucher");
    assert.ok(hat(k[1], prozent(3 * soll[2025].besucher, 3 * soll[2024].besucher)), JSON.stringify(k[1]));
    assert.ok(hat(k[2], prozent(soll[2025].downloads, soll[2024].downloads)), JSON.stringify(k[2]));
    // Mini-Verlauf: Besucher, Seitenaufrufe, Downloads, Handy; «Freischaltungen» ohne Daten als graue Grundlinie.
    assert.equal(await js("document.querySelectorAll('dl > div svg polyline').length"), 4);
  });
  await pruefe("Ohne volle Vergleichsdaten keine Veränderung (2023/24 hat keine Vorsaison)", async () => {
    await geh("/admin/statistik?zeitraum=saison-2023");
    assert.equal(await js("[...document.querySelectorAll('dl > div')].some((d) => d.textContent.includes('ggü.'))"), false);
  });
  const langzeit = abschnitt("Besucher pro");
  await pruefe("Besucher pro Woche 2025/26: Linie, Vorsaison grau auf denselben Wochen, Tabelle mit beiden Spalten", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    assert.equal(await js(`${langzeit}.querySelector('h2').textContent`), "Besucher pro Woche");
    assert.equal(await js(`${langzeit}.querySelectorAll('polyline.stroke-accent').length`), 1);
    assert.equal(await js(`${langzeit}.querySelectorAll('polyline[class*="stroke-ink"]').length`), 1, "Vorsaison grau");
    assert.match(await js(`${langzeit}.innerText`), /Saison 2025\/26[\s\S]*Vorsaison 2024\/25/, "Legende");
    assert.deepEqual(await js(`[...${langzeit}.querySelectorAll('thead th')].map((t) => t.textContent)`), ["Woche", "Besucher", "Vorsaison 2024/25"]);
    const tabelle = await js(`[...${langzeit}.querySelectorAll('tbody tr')].map((r) => [...r.cells].map((c) => c.textContent))`);
    assert.equal(tabelle.length, 53, "1. Okt. bis 30. Sept. in Wochen ab Montag");
    // Jede Testperson kommt an einem einzigen Tag: Summe der Wochen = Besucher der Saison.
    const summe = (j) => tabelle.reduce((s, r) => s + (Number(r[j]) || 0), 0);
    assert.equal(summe(1), soll[2025].besucher);
    assert.equal(summe(2), soll[2024].besucher);
    assert.deepEqual(tabelle[15], ["12. Jan. – 18. Jan.", "20", "0"]);
  });
  await pruefe("Langzeit: Fadenkreuz per Maus und Pfeiltasten nennt beide Werte", async () => {
    const g = "[role=group][aria-label^='Saison 2025/26']";
    await hydriert(g);
    await maus(g, 15 / 52);
    const tip = await js(`${langzeit}.querySelector('.bg-ink.rounded-lg')?.innerText || ''`);
    assert.match(tip, /20[\s\S]*12\. Jan\. – 18\. Jan\.[\s\S]*0[\s\S]*13\. Jan\. – 19\. Jan\./, tip);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }); // Fadenkreuz weg, Tastatur beginnt vorn
    await js(`document.querySelector("${g}").focus()`);
    for (let n = 0; n < 16; n++) {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
    }
    await sleep(200);
    assert.equal(await js(`document.querySelector("${g} [aria-live]").textContent`), "12. Jan. – 18. Jan.: 20 Besucher; Vorsaison 2024/25 13. Jan. – 19. Jan.: 0");
  });
  await pruefe("Umstellung mitten in der Saison: pro Woche ohne graue Vorsaison und mit Erklärung, pro Tag mit; Kachel ohne Veränderung", async () => {
    sql("update einstellungen set statistik_eindeutig_ab = '2026-01-01'");
    try {
      await geh("/admin/statistik?zeitraum=saison-2025");
      assert.equal(await js(`${langzeit}.querySelectorAll('polyline[class*="stroke-ink"]').length`), 0, "keine graue Linie");
      assert.deepEqual(await js(`[...${langzeit}.querySelectorAll('thead th')].map((t) => t.textContent)`), ["Woche", "Besucher"]);
      assert.equal(await js(`${langzeit}.querySelector('p').textContent`), "Im gewählten Zeitraum. Bis 1. Jan. 2026 zählte dieselbe Person an jedem Tag neu, die Wochen davor sind darum höher; darum noch ohne Vergleich.");
      assert.equal(await js("[...document.querySelectorAll('dl > div')][0].textContent.includes('ggü.')"), false, "Besucher-Kachel");
      // Saison 2026/27 ganz nach der Umstellung, die Vorsaison nicht: nur «ohne Vergleich».
      await geh("/admin/statistik?zeitraum=saison-2026");
      assert.match(await js(`${langzeit}.querySelector('p').textContent`), /^Im gewählten Zeitraum\. Bis 1\. Jan\. 2026 zählte dieselbe Person an jedem Tag neu; darum noch ohne Vergleich\.$/);
      // Pro Tag zählen altes und neues Salz dasselbe (Personen pro Tag): Vergleich bleibt.
      await geh("/admin/statistik?zeitraum=30");
      assert.equal(await js(`${langzeit}.querySelectorAll('polyline[class*="stroke-ink"]').length`), 1, "graue Linie pro Tag");
      assert.equal(await js(`${langzeit}.querySelector('p').textContent`), "Im gewählten Zeitraum; grau zum Vergleich 30 Tage davor.");
    } finally {
      sql("update einstellungen set statistik_eindeutig_ab = '2023-01-01'");
    }
  });
  await pruefe("Kurze Zeiträume pro Tag: 30 Tage, Titel «Besucher pro Tag», grau «30 Tage davor»", async () => {
    await geh("/admin/statistik?zeitraum=30");
    assert.equal(await js(`${langzeit}.querySelector('h2').textContent`), "Besucher pro Tag");
    assert.equal(await js(`${langzeit}.querySelectorAll('tbody tr').length`), 30);
    assert.match(await js(`${langzeit}.innerText`), /30 Tage[\s\S]*30 Tage davor/);
  });
  await pruefe("Letzte 48 Stunden: 48 Säulen, Besuch vor 2 Stunden an der richtigen Stelle, Umami-Import zählt mit", async () => {
    const vor2 = new Date(Date.now() - 2 * 3600e3);
    const zeit = vor2.toISOString().replace("T", " ");
    const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(vor2);
    const z = (typ, herkunft, b, quelle) => `('${id()}','${tag}','${typ}','${typ === "seite" ? "/" : ""}','${typ === "seite" ? "" : "dokumente"}','${typ === "seite" ? "" : dok}','${herkunft}','handy','iOS','CH','CH-GR','${b}','${zeit}','${quelle}')`;
    sql(`insert into statistik (id, tag, typ, pfad, sammlung, dokument, herkunft, geraet, system, land, region, besucher, created, quelle) values
      ${z("seite", "Direkt", "stunde0000000001", "")}, ${z("download", "", "stunde0000000001", "")}, ${z("download", "", "stunde0000000001", "")}, ${z("seite", "Direkt", "umami00000000001", "umami")}`);
    try {
      await geh("/admin/statistik?zeitraum=7");
      const g = "[role=group][aria-label^='Letzte 48']";
      const hoehen = await js(`[...document.querySelectorAll("${g} .flex-1 > div")].map((d) => parseFloat(d.style.height))`);
      assert.equal(hoehen.length, 48);
      assert.deepEqual(hoehen.flatMap((h, i) => (h > 0 ? [i] : [])), [45], "nur die Stunde vor 2 Stunden");
      assert.equal(hoehen[45], 100, "2 Besucher (einer aus dem Umami-Import), Achse bis 2");
      await hydriert(g);
      await maus(g, 45.5 / 48);
      const tip = (await js(`${abschnitt("Letzte 48")}.querySelector('.bg-ink.rounded-lg')?.innerText || ''`)).replace(/\s+/g, " ");
      // Mit Besuchern führt ein Klick zum Zeitstrahl der Stunde (/admin/statistik/besuche).
      assert.match(tip, /^(Heute|Gestern) \d+–\d+ Uhr 2 Besucher · 1 Downloads Klicken: wer und was$/, tip);
      assert.match(await js(`${abschnitt("Letzte 48")}.innerText`), /Gestern[\s\S]*Heute/);
      for (const breite of [1280, 390]) {
        await send("Emulation.setDeviceMetricsOverride", { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 600 });
        await sleep(400);
        assert.equal(await ueberlappt(`${abschnitt("Letzte 48")}.querySelectorAll('.relative.mt-2.h-4 span')`), "", `Tagesnamen bei ${breite} px`);
        assert.equal(await ueberlappt(`${abschnitt("Saisonvergleich")}.querySelectorAll('.relative.h-48.w-16 span')`), "", `Saisonnamen bei ${breite} px`);
      }
      await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    } finally {
      sql("delete from statistik where besucher in ('stunde0000000001', 'umami00000000001')");
    }
  });
  await pruefe("Saisonvergleich: eine Linie je Saison, gewählte hervorgehoben, Fadenkreuz nennt alle Saisons", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    const linien = await js(`${abschnitt("Saisonvergleich")}.querySelectorAll('polyline').length`);
    assert.equal(linien, 4);
    assert.equal(await js(`${abschnitt("Saisonvergleich")}.querySelectorAll('polyline.stroke-accent').length`), 1);
    assert.match(await js(`${abschnitt("Saisonvergleich")}.innerText`), /2025\/26[\s\S]*Lagerbeginn|Lagerbeginn[\s\S]*2025\/26/);
    await hydriert("[role=group][aria-label^=Downloads]");
    await maus("[role=group][aria-label^=Downloads]", 0.9);
    const tip = await js(`${abschnitt("Saisonvergleich")}.querySelector('.bg-ink.rounded-lg')?.innerText || ''`);
    assert.match(tip, /2024\/25/, tip);
    assert.match(tip, /Tage (vor|nach) Lagerbeginn|Lagerbeginn/, tip);
  });
  await pruefe("Heatmap: Besuche um 13 Uhr (12 UTC, Winter), Tooltip; Geräte-Balken mit 100 %", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    const voll = await js(`[...${abschnitt("Wann")}.querySelectorAll('.grid span.h-5')].map((z, i) => z.classList.contains('bg-accent') ? i % 24 : -1).filter((h) => h >= 0)`);
    assert.ok(voll.length > 0 && voll.every((h) => h === 13), `Stunden: ${voll}`);
    const legende = await js(`[...${abschnitt("Wann")}.querySelectorAll('ul li')].map((l) => l.textContent)`);
    const summe = legende.map((t) => Number(/\((\d+) %\)/.exec(t)?.[1] ?? 0)).reduce((a, b) => a + b, 0);
    assert.equal(summe, 100, legende.join(" | "));
    await maus("[role=group][aria-label^='Besucher nach Wochentag'] .grid", 0.6, 0.07);
    const tip = await js(`${abschnitt("Wann")}.querySelector('.bg-ink.rounded-lg')?.innerText || ''`);
    assert.match(tip, /^(Mo|Di|Mi|Do|Fr|Sa|So) \d+–\d+ Uhr: \d+ Besucher$/, tip);
  });
  await pruefe("Dokumente des Lagers: alle mit Verlauf, nicht geöffnete markiert, «seit Änderung»", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    const text = await js(`${abschnitt("Dokumente")}.innerText`);
    assert.match(text, /seit Änderung am/);
    const zeilen = await js(`${abschnitt("Dokumente")}.querySelectorAll('ul > li').length`);
    assert.ok(zeilen >= 2, `${zeilen} Dokumente`);
    log(`    ${zeilen} Dokumente, davon markiert: ${(text.match(/im Zeitraum nicht geöffnet/g) || []).length}`);
  });
  await pruefe("Keine Konsolenfehler; Handy 390 px ohne seitliches Scrollen", async () => {
    assert.deepEqual(konsole.filter((t) => !/ERR_ABORTED/.test(t)), []);
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await geh("/admin/statistik?zeitraum=saison-2025");
    assert.ok(await js("document.documentElement.scrollWidth <= window.innerWidth"));
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  });
  await geh("/admin/statistik?zeitraum=saison-2025");
  await shot("grafik-desktop.png", 1280);
  await geh("/admin/statistik?zeitraum=saison-2025");
  await shot("grafik-handy.png", 390);
} finally { ws?.close(); chrome.kill(); await sleep(300); rmSync(profil, { recursive: true, force: true }); sql(`update einstellungen set statistik_eindeutig_ab = '${eindeutigVorher}'`); }
log(fehler.length ? `\n${fehler.length} FEHLER` : "\nALLE GRAFIK-TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
