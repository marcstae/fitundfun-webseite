// Gemeinsamer Browser der Browser-Tests: headless Chrome über das DevTools-Protokoll, ohne Abhängigkeiten.
// Ein hängender Befehl wird nach 30 s zum Fehler, eine Ausnahme im Seiten-JavaScript wirft in js(), und
// Konsolenfehler der Seite landen in «konsole» (Favicons und abgebrochene Ladevorgänge ausgenommen).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function bis(fn, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) { try { if (await fn()) return true; } catch {} await sleep(150); }
  return false;
}
// Headless Chrome nennt sich «HeadlessChrome»; die Statistik zählt Bots zu Recht nicht.
export const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
export const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
const LAERM = /favicon|icons\.duckduckgo|ERR_ABORTED/;

/**
 * Startet Chrome (Desktop 1280×900, normale Browser-Kennung) für die Website unter «basis».
 * dialog(params): Antwort auf alert/confirm/prompt, Standard ja. Am Ende schliessen() aufrufen.
 */
export async function browser(basis, { dialog = () => true } = {}) {
  if (!CHROME) throw new Error("Chrome nicht gefunden (Pfad über CHROME setzen)");
  const profil = mkdtempSync(join(tmpdir(), "test-browser-"));
  const args = ["--headless=new", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profil}`];
  const chrome = spawn(CHROME, [...args, ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });
  let ws;
  const schliessen = async () => { ws?.close(); chrome.kill(); await sleep(300); rmSync(profil, { recursive: true, force: true }); };
  try {
    const portDatei = join(profil, "DevToolsActivePort");
    if (!(await bis(() => existsSync(portDatei) && readFileSync(portDatei, "utf8").includes("\n"), 20000))) throw new Error("Chrome startet nicht");
    const tabs = await (await fetch(`http://127.0.0.1:${readFileSync(portDatei, "utf8").split("\n")[0]}/json`)).json();
    ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r, f) => { ws.onopen = r; ws.onerror = f; });
  } catch (e) {
    await schliessen();
    throw e;
  }

  let id = 0;
  const warten = new Map();
  const konsole = [];
  const dialoge = [];
  const send = (method, params = {}) => new Promise((r, f) => {
    const i = ++id;
    const uhr = setTimeout(() => { warten.delete(i); f(new Error(`Zeitüberschreitung: ${method}`)); }, 30000);
    warten.set(i, (m) => { clearTimeout(uhr); warten.delete(i); r(m); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const fehler = (t) => { if (t && !LAERM.test(t)) konsole.push(t.slice(0, 300)); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) return warten.get(m.id)?.(m);
    if (m.method === "Runtime.exceptionThrown") fehler(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") fehler(m.params.args.map((a) => a.value ?? a.description).join(" "));
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") fehler(`${m.params.entry.text} ${m.params.entry.url || ""}`);
    if (m.method === "Page.javascriptDialogOpening") {
      dialoge.push(m.params.message);
      send("Page.handleJavaScriptDialog", { accept: dialog(m.params) }).catch(() => {});
    }
  };
  const js = async (expression) => {
    const r = (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result;
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  // Fertig, wenn das Dokument geladen ist; was danach im Browser nachlädt, wartet der Test mit bis() ab.
  const geh = async (p, referrer) => {
    await send("Page.navigate", { url: p.startsWith("http") ? p : basis + p, ...(referrer ? { referrer } : {}) });
    await bis(async () => (await js("document.readyState")) === "complete");
  };
  const hydriert = async (sel) => {
    const bereit = await bis(() => js(`Object.keys(document.querySelector(${JSON.stringify(sel)}) || {}).some((k) => k.startsWith('__react'))`), 20000);
    if (!bereit) throw new Error(`Element nicht bereit: ${sel} auf ${await js("location.pathname")}`);
    return true;
  };
  const tippen = async (sel, text) => {
    await js(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.focus(); i.select?.(); })()`);
    await send("Input.insertText", { text });
  };
  const ersetzen = async (sel, text) => {
    await js(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); const set = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await tippen(sel, text);
  };
  const groesse = (width, height, deviceScaleFactor = 1) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: width < 600 });
  /** Ganze Seite als PNG in «datei», danach wieder breite×hoehe. */
  const shot = async (datei, breite, hoehe = 900) => {
    await groesse(breite, hoehe, 2);
    await sleep(300);
    await groesse(breite, await js("Math.ceil(document.documentElement.scrollHeight)"), 2);
    await sleep(300);
    writeFileSync(datei, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
    await groesse(breite, hoehe);
  };

  try {
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Network.enable");
    await send("Emulation.setUserAgentOverride", { userAgent: UA });
    await groesse(1280, 900);
  } catch (e) {
    await schliessen();
    throw e;
  }
  return { send, js, geh, hydriert, tippen, ersetzen, groesse, shot, konsole, dialoge, schliessen };
}
