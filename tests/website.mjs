// E2E-Test der ganzen Website im echten Browser: öffentliche Seiten, Downloads, Lagerpasswort,
// Statistik und Cockpit, mit Grenzfällen. Läuft nur gegen eine Testumgebung mit Datenkopie (nie gegen
// echte Daten): Er ändert Titel und Links und setzt sie zurück, legt ein Backup an und zählt Statistik.
// Hat die Kontaktseite noch keinen eigenen Datensatz, legt das erste Speichern ihn mit den Standardwerten an.
// Aufruf: E2E_EDITOR_EMAIL=… E2E_EDITOR_PASSWORT=… E2E_LAGERPASSWORT=… node tests/website.mjs http://localhost:3100
// (bequemer: bash tests/alle.sh, legt die Testumgebung samt Konten an)
// Ohne Abhängigkeiten: Chrome über das DevTools-Protokoll (wie schutz.mjs).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const BASIS = process.argv[2] || "http://localhost:3100";
const { E2E_EDITOR_EMAIL: EMAIL, E2E_EDITOR_PASSWORT: PASSWORT, E2E_LAGERPASSWORT: LAGERPASSWORT } = process.env;
assert.ok(EMAIL && PASSWORT && LAGERPASSWORT, "E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORT und E2E_LAGERPASSWORT setzen");
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
assert.ok(CHROME, "Chrome nicht gefunden (Pfad über CHROME setzen)");
// Headless Chrome nennt sich «HeadlessChrome»; die Statistik zählt Bots zu Recht nicht.
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const profil = mkdtempSync(join(tmpdir(), "e2e-website-"));
const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profil}`, ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: "ignore" });
async function bis(fn, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) { try { if (await fn()) return true; } catch {} await sleep(150); }
  return false;
}

const fehler = [];
async function pruefe(name, fn) {
  try {
    await fn();
    log("✔", name);
  } catch (e) {
    fehler.push(name);
    log("✘", name, "—", e.message.split("\n")[0]);
  }
}

let ws;
try {
  const portDatei = join(profil, "DevToolsActivePort");
  assert.ok(await bis(() => existsSync(portDatei) && readFileSync(portDatei, "utf8").includes("\n"), 20000), "Chrome startet nicht");
  const port = readFileSync(portDatei, "utf8").split("\n")[0];
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, f) => { ws.onopen = r; ws.onerror = f; });

  let id = 0;
  const warten = new Map();
  const konsole = [];
  let dialogAntwort = true;
  const dialoge = [];
  // Mit Zeitlimit: Ein hängender Befehl wird zum Fehler mit Namen, statt den Lauf endlos zu blockieren.
  const send = (method, params = {}) => new Promise((r, f) => {
    const i = ++id;
    const uhr = setTimeout(() => { warten.delete(i); f(new Error(`Zeitüberschreitung: ${method} ${JSON.stringify(params).slice(0, 120)}`)); }, 30000);
    warten.set(i, (m) => { clearTimeout(uhr); warten.delete(i); r(m); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") konsole.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") konsole.push(`${m.params.entry.text} ${m.params.entry.url || ""}`);
    if (m.method === "Page.javascriptDialogOpening") { dialoge.push(m.params.message); send("Page.handleJavaScriptDialog", { accept: dialogAntwort }).catch(() => {}); }
    warten.get(m.id)?.(m);
  };
  const js = async (expression) => {
    const r = (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result;
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const pfad = () => js("location.pathname + location.search");
  const text = () => js("document.body.innerText");
  const geh = async (p) => {
    await send("Page.navigate", { url: p.startsWith("http") ? p : BASIS + p });
    await bis(async () => (await js("document.readyState")) === "complete");
    await sleep(500);
  };
  const hydriert = (sel) => bis(() => js(`!!Object.keys(document.querySelector(${JSON.stringify(sel)}) || {}).find((k) => k.startsWith('__react'))`), 20000);
  const tippen = async (sel, wert) => {
    await js(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.focus(); i.select?.(); })()`);
    await send("Input.insertText", { text: wert });
  };
  const ersetzen = async (sel, wert) => {
    await js(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); const set = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await tippen(sel, wert);
  };
  const klick = (selOderText, tag = "button, a") => js(`(() => {
    // Text wie «7 Tage» ist kein gültiger Selektor: matches() würde werfen.
    const passt = (e) => { try { return e.matches(${JSON.stringify(selOderText)}); } catch { return false; } };
    const el = [...document.querySelectorAll(${JSON.stringify(tag)})].find((e) => passt(e) || e.textContent.trim() === ${JSON.stringify(selOderText)} || e.getAttribute('aria-label') === ${JSON.stringify(selOderText)});
    if (!el) throw new Error('nicht gefunden: ' + ${JSON.stringify(selOderText)});
    el.click();
  })()`);
  // Speichern, sobald der Knopf bereit ist; fertig, wenn die Speicherleiste verschwindet.
  const speichern = async () => {
    const knopf = "[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Speichern' && !b.disabled)";
    assert.ok(await bis(() => js(`!!${knopf}`)), "Speichern-Knopf");
    await js(`${knopf}.click()`);
    if (!(await bis(() => js(`![...document.querySelectorAll('button')].some((b) => /^Speicher(n|t…)$/.test(b.textContent.trim()))`), 15000))) {
      const lage = await js("JSON.stringify({ meldungen: [...document.querySelectorAll('[data-sonner-toast]')].map((t) => t.textContent.trim()), knoepfe: [...document.querySelectorAll('button')].filter((b) => /Speicher/.test(b.textContent)).map((b) => b.textContent.trim() + (b.disabled ? ' (aus)' : '')), pfad: location.pathname })");
      throw new Error(`nicht gespeichert: ${lage}`);
    }
  };
  const status = (p, optionen = "{}") => js(`fetch(${JSON.stringify(p)}, Object.assign({ redirect: 'manual', cache: 'no-store' }, ${optionen})).then((r) => r.type === 'opaqueredirect' ? 'umleitung' : r.status)`);
  const ohneKonsolenfehler = (wo) => {
    const echte = konsole.splice(0).filter((t) => !/favicon|ERR_ABORTED/.test(t));
    assert.deepEqual(echte, [], `Konsolenfehler auf ${wo}`);
  };
  const handy = () => send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  const desktop = () => send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Network.enable");
  await send("Emulation.setUserAgentOverride", { userAgent: UA });
  await desktop();

  // ---------------- Öffentliche Seiten ----------------
  await geh("/lager");
  const jahre = await js("[...new Set([...document.querySelectorAll('a[href^=\"/lager/\"]')].map((a) => a.getAttribute('href').split('#')[0]))]");
  const aktuell = (await js("fetch('/dokumente', { redirect: 'follow' }).then((r) => new URL(r.url).pathname)")) || jahre[0];
  log(`  Lagerjahre: ${jahre.length}, aktuelles Lager: ${aktuell}`);

  for (const seite of ["/", "/lager", aktuell, "/lagerhaus", "/kontakt"]) {
    await pruefe(`${seite}: 200, genau eine h1, Bilder mit alt, keine Konsolenfehler`, async () => {
      assert.equal(await status(seite), 200);
      konsole.length = 0;
      await geh(seite);
      assert.equal(await js("document.querySelectorAll('h1').length"), 1);
      assert.deepEqual(await js("[...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src)"), []);
      assert.ok((await js("document.title")).length > 3, "Seitentitel");
      ohneKonsolenfehler(seite);
    });
    await pruefe(`${seite}: Handy 375 px ohne seitliches Scrollen`, async () => {
      await handy();
      await geh(seite);
      assert.ok(await js("document.documentElement.scrollWidth <= window.innerWidth"));
      await desktop();
    });
  }

  await pruefe("Sicherheits-Header: CSP, nosniff, Frame-Schutz, Referrer-Policy", async () => {
    const h = await js("fetch('/', { cache: 'no-store' }).then((r) => Object.fromEntries(r.headers))");
    assert.match(h["content-security-policy"] || "", /default-src 'self'/);
    assert.equal(h["x-content-type-options"], "nosniff");
    assert.equal(h["x-frame-options"], "SAMEORIGIN");
    assert.equal(h["referrer-policy"], "strict-origin-when-cross-origin");
  });

  await pruefe("Startseite: Knopf zum aktuellen Lager", async () => {
    await geh("/");
    assert.ok(await js(`!!document.querySelector('a[href^="${aktuell}"]')`));
  });

  await pruefe("Handy-Menü: öffnet, zeigt Lagerjahre/Lagerhaus/Kontakt, Escape schliesst", async () => {
    await handy();
    await geh("/kontakt");
    await hydriert("header button");
    await klick("header button[aria-haspopup], header button[aria-label*='Menü'], header button", "header button");
    assert.ok(await bis(() => js("!!document.querySelector('[role=dialog]')")), "Dialog offen");
    const links = await js("[...document.querySelectorAll('[role=dialog] a')].map((a) => a.getAttribute('href'))");
    for (const ziel of ["/lager", "/lagerhaus", "/kontakt"]) assert.ok(links.includes(ziel), `Link ${ziel}`);
    assert.equal(await js("document.querySelector('[role=dialog] a[aria-current=page]')?.getAttribute('href')"), "/kontakt");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    assert.ok(await bis(() => js("!document.querySelector('[role=dialog]')")), "Dialog zu");
    await desktop();
  });

  await pruefe("/dokumente leitet zum aktuellen Lager, /fotos landet nicht auf 404", async () => {
    assert.equal(await status("/dokumente"), "umleitung");
    const ziel = await js("fetch('/fotos', { redirect: 'follow' }).then((r) => r.status)").catch(() => 200);
    assert.notEqual(ziel, 404);
  });

  await pruefe("Unbekannte Seiten: 404 mit Link zur Startseite", async () => {
    for (const p of ["/gibts-nicht", "/lager/9999", "/lager/abc", "/admin/inhaltsseiten/gibts-nicht"]) {
      assert.equal(await status(p), p.startsWith("/admin") ? "umleitung" : 404, p);
    }
    await geh("/gibts-nicht");
    assert.match(await text(), /Seite nicht gefunden/);
    assert.ok(await js("!!document.querySelector('a[href=\"/\"]')"));
  });

  await pruefe("robots.txt sperrt /api/ und /login, sitemap.xml listet Seiten", async () => {
    const robots = await js("fetch('/robots.txt').then((r) => r.text())");
    assert.match(robots, /Disallow: \/api\//);
    assert.match(robots, /Disallow: \/login/);
    const sitemap = await js("fetch('/sitemap.xml').then((r) => r.text())");
    assert.match(sitemap, /<loc>/);
  });

  // ---------------- Dokumente und Lagerpasswort ----------------
  await geh(aktuell);
  const oeffentlich = await js("document.querySelector('a[href^=\"/api/download/dokumente/\"]')?.getAttribute('href')");

  await pruefe("Öffentliches Dokument: 200, PDF/DOCX, als Anhang mit Namen", async () => {
    assert.ok(oeffentlich, "Link auf öffentliches Dokument");
    const h = await js(`fetch(${JSON.stringify(oeffentlich)}).then((r) => ({ s: r.status, t: r.headers.get('content-type'), d: r.headers.get('content-disposition') }))`);
    assert.equal(h.s, 200);
    assert.match(h.t, /pdf|wordprocessingml/);
    assert.match(h.d, /filename/);
  });

  await pruefe("Download-Pfad: fremde Sammlung, unbekannte ID und Pfad-Tricks geben 404", async () => {
    for (const p of ["/api/download/lager/abc/x.pdf", "/api/download/dokumente/aaaaaaaaaaaaaaa/x.pdf", "/api/download/dokumente/..%2F..%2Fetc/passwd", "/api/download/users/abc/x"]) {
      assert.equal(await status(p), 404, p);
    }
  });

  const internLink = await js(`(async () => {
    const html = await fetch(location.pathname, { cache: 'no-store' }).then((x) => x.text());
    return (html.match(/\\/api\\/download\\/dokumente_intern\\/[a-z0-9]{15}\\/[^"?#\\\\]+/) || [])[0] || null;
  })()`);

  await pruefe("Geschützter Link ohne Passwort (z. B. aus einer Mail) → Passwortabfrage auf der Lagerseite", async () => {
    assert.ok(internLink, "geschützter Link im HTML");
    assert.equal(await status(internLink), "umleitung");
    await geh(internLink);
    assert.match(await pfad(), new RegExp(`^${aktuell}\\?weiter=`));
    assert.ok(await bis(() => js("!!document.querySelector('input[name=password]')")), "Passwortfeld öffnet sich von selbst");
  });

  await pruefe("Manipuliertes ?weiter= (fremde Adresse) öffnet keine Abfrage und leitet nicht weg", async () => {
    await geh(`${aktuell}?weiter=${encodeURIComponent("https://example.com/boese")}`);
    await sleep(800);
    assert.equal(await js("!!document.querySelector('input[name=password]')"), false);
    assert.equal(new URL(await js("location.href")).host, new URL(BASIS).host);
  });

  await pruefe("Falsches Lagerpasswort: Fehlermeldung, kein Zugang", async () => {
    await geh(internLink);
    assert.ok(await bis(() => js("!!document.querySelector('input[name=password]')")));
    await hydriert("input[name=password]");
    await tippen("input[name=password]", "ganz-falsch");
    await js("document.querySelector('input[name=password]').form.requestSubmit()");
    assert.ok(await bis(() => js("!!document.querySelector('[role=alert]')")), "Fehlermeldung");
    assert.equal(await status(internLink), "umleitung");
  });

  await pruefe("Richtiges Lagerpasswort: Zugang per Cookie, Datei lädt, Cookie bleibt über Neuladen", async () => {
    await geh(internLink);
    assert.ok(await bis(() => js("!!document.querySelector('input[name=password]')")));
    await hydriert("input[name=password]");
    await tippen("input[name=password]", LAGERPASSWORT);
    await js("document.querySelector('input[name=password]').form.requestSubmit()");
    assert.ok(await bis(async () => (await status(internLink)) === 200, 10000), "geschütztes Dokument lädt");
    await geh(aktuell);
    assert.equal(await status(internLink), 200);
  });

  await pruefe("Kontaktseite: Notfallnummer als tel:-Link, dezenter Statistik-Hinweis", async () => {
    await geh("/kontakt");
    assert.ok(await js("!!document.querySelector('a[href^=\"tel:\"]')"), "tel:-Link");
    assert.match(await text(), /Besucherstatistik: Wir zählen Seitenaufrufe und Downloads ohne Cookies/);
    assert.equal(await js("getComputedStyle([...document.querySelectorAll('p')].find((p) => p.textContent.startsWith('Besucherstatistik'))).fontSize"), "12px");
  });

  // ---------------- Cockpit ----------------
  await pruefe("Cockpit ohne Anmeldung → Login", async () => {
    for (const p of ["/admin", "/admin/statistik", "/admin/inhaltsseiten/kontakt", "/admin/backups"]) {
      assert.equal(await status(p), "umleitung", p);
    }
  });

  await pruefe("Login mit falschem Passwort: Meldung, bleibt auf /login", async () => {
    await geh("/login");
    await hydriert("input[type=email]");
    await tippen("input[type=email]", EMAIL);
    await tippen("input[type=password]", "falsch-falsch-falsch");
    await js("document.querySelector('form button[type=submit]').click()");
    assert.ok(await bis(async () => /Anmeldung fehlgeschlagen/.test(await text())), "Meldung");
    assert.equal(await pfad(), "/login");
  });

  await pruefe("Login richtig → Übersicht", async () => {
    await geh("/login");
    await hydriert("input[type=email]");
    await tippen("input[type=email]", EMAIL);
    await tippen("input[type=password]", PASSWORT);
    await js("document.querySelector('form button[type=submit]').click()");
    assert.ok(await bis(async () => (await pfad()) === "/admin", 20000));
  });

  const cockpit = [
    ["Übersicht", "/admin"], ["Lager", "/admin/lager"], ["Statistik", "/admin/statistik"], ["Startseite", "/admin/website"],
    ["Kontakt", "/admin/inhaltsseiten/kontakt"], ["Nützliche Links", "/admin/inhaltsseiten/links"],
    ["Lagerhaus", "/admin/inhaltsseiten/lagerhaus"], ["Konto", "/admin/konto"], ["Backups", "/admin/backups"],
  ];
  for (const [label, ziel] of cockpit) {
    await pruefe(`Cockpit «${label}»: per Klick, aktiv, eine h1, keine Konsolenfehler, Handy ohne seitliches Scrollen`, async () => {
      await hydriert("nav[aria-label=Admin-Navigation] a");
      konsole.length = 0;
      await klick(label, "nav[aria-label=Admin-Navigation] a");
      assert.ok(await bis(async () => (await pfad()) === ziel), `Pfad ${await pfad()}`);
      await sleep(800);
      assert.equal(await js("document.querySelector('nav[aria-label=Admin-Navigation] a[aria-current=page]')?.textContent.trim()"), label);
      assert.equal(await js("document.querySelectorAll('h1').length"), 1);
      ohneKonsolenfehler(ziel);
      await handy();
      await sleep(300);
      assert.ok(await js("document.documentElement.scrollWidth <= window.innerWidth"), "Handy");
      await desktop();
    });
  }

  await pruefe("Kontakt-Überschrift ändern → öffentlich sichtbar → zurücksetzen", async () => {
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    const alt = await js("document.querySelector('#ko-titel').value");
    await ersetzen("#ko-titel", "E2E Kontakt");
    await speichern();
    assert.ok(await bis(async () => (await js("fetch('/kontakt', { cache: 'no-store' }).then((r) => r.text())")).includes("E2E Kontakt"), 10000), "öffentlich");
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    await ersetzen("#ko-titel", alt);
    await speichern();
    assert.ok(await bis(async () => !(await js("fetch('/kontakt', { cache: 'no-store' }).then((r) => r.text())")).includes("E2E Kontakt"), 10000), "zurück");
  });

  await pruefe("Ungespeichert: Klick auf anderen Punkt fragt nach, Abbrechen bleibt", async () => {
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    await tippen("#ko-titel", " x");
    await sleep(300);
    dialogAntwort = false;
    const vorher = dialoge.length;
    await klick("Lagerhaus", "nav[aria-label=Admin-Navigation] a");
    await sleep(800);
    assert.equal(dialoge.length, vorher + 1, "eine Rückfrage");
    assert.equal(await pfad(), "/admin/inhaltsseiten/kontakt");
    dialogAntwort = true;
    await klick("Lagerhaus", "nav[aria-label=Admin-Navigation] a");
    assert.ok(await bis(async () => (await pfad()) === "/admin/inhaltsseiten/lagerhaus"));
  });

  await pruefe("Nützlichen Link anlegen → auf der Lagerseite → löschen", async () => {
    await geh("/admin/inhaltsseiten/links");
    await hydriert("main button");
    await klick("Hinzufügen");
    assert.ok(await bis(() => js("!!document.querySelector('#lnk-titel')")));
    await tippen("#lnk-titel", "E2E Testlink");
    await tippen("#lnk-url", "https://example.com/e2e");
    await speichern();
    assert.ok(await bis(async () => (await js(`fetch(${JSON.stringify(aktuell)}, { cache: 'no-store' }).then((r) => r.text())`)).includes("E2E Testlink"), 10000), "auf Lagerseite");
    await geh("/admin/inhaltsseiten/links");
    await hydriert("main button");
    await klick("E2E Testlink löschen");
    await sleep(500);
    if (await js("!!document.querySelector('[role=alertdialog], [role=dialog]')")) await klick("Löschen", "[role=alertdialog] button, [role=dialog] button");
    assert.ok(await bis(async () => !(await js(`fetch(${JSON.stringify(aktuell)}, { cache: 'no-store' }).then((r) => r.text())`)).includes("E2E Testlink"), 10000), "gelöscht");
  });

  await pruefe("Startseiten-Titel ändern → Startseite zeigt ihn → zurücksetzen", async () => {
    await geh("/admin/website");
    await hydriert("#hero-title");
    const alt = await js("document.querySelector('#hero-title').value");
    await ersetzen("#hero-title", "E2E Titel");
    await speichern();
    assert.ok(await bis(async () => (await js("fetch('/', { cache: 'no-store' }).then((r) => r.text())")).includes("E2E Titel"), 10000), "öffentlich");
    await geh("/admin/website");
    await hydriert("#hero-title");
    await ersetzen("#hero-title", alt);
    await speichern();
    assert.ok(await bis(async () => !(await js("fetch('/', { cache: 'no-store' }).then((r) => r.text())")).includes("E2E Titel"), 10000), "zurück");
  });

  await pruefe("Lager-Titel ändern und zurücksetzen", async () => {
    await geh("/admin/lager");
    const editor = await js("document.querySelector('main a[href^=\"/admin/lager/\"]')?.getAttribute('href')");
    assert.ok(editor, "Lager im Cockpit");
    await geh(editor);
    await hydriert("#lager-titel");
    const alt = await js("document.querySelector('#lager-titel').value");
    await ersetzen("#lager-titel", `${alt} E2E`);
    await speichern();
    assert.ok(await bis(async () => { await geh(editor); return (await js("document.querySelector('#lager-titel')?.value")) === `${alt} E2E`; }, 15000), "gespeichert");
    await hydriert("#lager-titel");
    await ersetzen("#lager-titel", alt);
    await speichern();
    assert.ok(await bis(async () => { await geh(editor); return (await js("document.querySelector('#lager-titel')?.value")) === alt; }, 15000), "zurück");
  });

  await pruefe("Backup «Jetzt sichern» erscheint in der Liste", async () => {
    await geh("/admin/backups");
    await hydriert("main button");
    const vorher = await js("document.querySelectorAll('main li').length");
    await klick("Jetzt sichern");
    assert.ok(await bis(async () => (await js("document.querySelectorAll('main li').length")) > vorher, 60000), "neues Backup");
  });

  await pruefe("Wiederherstellen im Cockpit: Änderung nach dem Backup ist weg, öffentlich und im Editor; Speichern geht danach", async () => {
    // Das oberste Backup ist das eben angelegte; danach eine Änderung, die verschwinden muss.
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    const alt = await js("document.querySelector('#ko-titel').value");
    await ersetzen("#ko-titel", "E2E nach dem Backup");
    await speichern();
    assert.ok(await bis(async () => (await js("fetch('/kontakt', { cache: 'no-store' }).then((r) => r.text())")).includes("E2E nach dem Backup"), 10000), "Änderung öffentlich");
    await geh("/admin/backups");
    await hydriert("main li button");
    await js("[...document.querySelector('main ul li').querySelectorAll('button')].find((b) => b.textContent.trim() === 'Wiederherstellen').click()");
    assert.ok(await bis(() => js("!!document.querySelector('[role=dialog]')")), "Rückfrage");
    await klick("Wiederherstellen", "[role=dialog] button");
    assert.ok(await bis(async () => /Wiederhergestellt\. Die Website zeigt jetzt diesen Stand/.test(await text()), 90000), "Meldung «Wiederhergestellt»");
    assert.ok(await bis(async () => /Vor Wiederherstellung/.test(await text()), 10000), "Sicherheitsbackup in der Liste");
    assert.doesNotMatch(await js("fetch('/kontakt', { cache: 'no-store' }).then((r) => r.text())"), /E2E nach dem Backup/, "öffentlich zurück");
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    assert.equal(await js("document.querySelector('#ko-titel').value"), alt, "Editor zeigt den Stand des Backups");
    // Speichern geht (kein veralteter Datensatz im Cache); das Leerzeichen kürzt der Editor weg.
    await ersetzen("#ko-titel", `${alt} `);
    await speichern();
    assert.equal(await js("document.querySelector('#ko-titel').value"), alt);
  });

  await pruefe("Statistik-Tab zeigt Zahlen und alle Ranglisten", async () => {
    await geh("/admin/statistik");
    const titel = await js("[...document.querySelectorAll('main h2')].map((h) => h.textContent)");
    for (const t of ["Letzte 48 Stunden", "Besucher pro Tag", "Saisonvergleich", "Wann und womit", "Seiten", "Herkunft", "Systeme", "Länder", "Aufbewahrung"]) {
      assert.ok(titel.includes(t), t);
    }
    assert.ok(titel.some((t) => t.startsWith("Dokumente")), "Dokumente des Lagers");
    assert.ok(Number(await js("document.querySelector('dl dd').textContent")) >= 1, "mindestens ein Besucher (dieser Test)");
    // Saison-Knöpfe hängen nicht vom gewählten Zeitraum ab; genau ein Knopf ist gewählt.
    const saisons = () => js("[...document.querySelectorAll('[role=group][aria-label=Saison] a')].map((a) => a.textContent).join(',')");
    const erwartet = await saisons();
    assert.ok(erwartet.length >= 7, `Saison-Knöpfe: ${erwartet}`);
    for (const label of ["7 Tage", "30 Tage", "12 Monate", erwartet.split(",")[0]]) {
      await klick(label, "nav[aria-label=Zeitraum] a");
      assert.ok(await bis(async () => (await js("[...document.querySelectorAll('nav[aria-label=Zeitraum] a[aria-current=page]')].map((a) => a.textContent).join()")) === label), label);
      assert.equal(await saisons(), erwartet, `Saisons bei «${label}»`);
    }
  });

  // Jedes Auswahlfeld: eigener Pfeil mit Abstand zum Rand, gewählter Text passt neben den Pfeil.
  const auswahlfelder = () => js(`[...document.querySelectorAll('select')].filter((s) => s.offsetParent).map((s) => {
    const st = getComputedStyle(s);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = st.font;
    const platz = s.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
    const text = s.selectedOptions[0]?.textContent || '';
    return { id: s.id || s.getAttribute('aria-label'), appearance: st.appearance, rechts: parseFloat(st.paddingRight),
      pfeil: st.backgroundImage.includes('svg'), position: st.backgroundPosition, passt: ctx.measureText(text).width <= platz, text };
  })`);
  await pruefe("Auswahlfelder: Pfeil mit Abstand zum Rand, Text passt (Desktop und Handy)", async () => {
    const editor = await (async () => { await geh("/admin/lager"); return js("document.querySelector('main a[href^=\"/admin/lager/\"]')?.getAttribute('href')"); })();
    const seiten = ["/admin/statistik", editor, "/admin/backups", "/admin/inhaltsseiten/lagerhaus", "/admin/inhaltsseiten/kontakt"];
    let gesehen = 0;
    for (const breite of ["desktop", "handy"]) {
      await (breite === "handy" ? handy() : desktop());
      for (const seite of seiten) {
        await geh(seite);
        await sleep(500);
        if (seite.endsWith("/kontakt")) {
          // Gruppe wählen gibt es nur im Dialog für Kontaktpersonen.
          await hydriert("main button");
          await klick("Hinzufügen");
          assert.ok(await bis(() => js("!!document.querySelector('#k-gruppe')")), "Dialog mit Gruppe");
        }
        for (const f of await auswahlfelder()) {
          gesehen++;
          assert.equal(f.appearance, "none", `${seite} ${f.id}: nativer Pfeil`);
          // Chrome meldet «right 16px center» als «calc(100% - 16px) 50%».
          assert.ok(f.pfeil && /right 16px|calc\(100% - 16px\)/.test(f.position) && f.rechts >= 40, `${seite} ${f.id}: Pfeil/Abstand ${f.position} ${f.rechts}`);
          assert.ok(f.passt, `${seite} ${f.id} (${breite}): «${f.text}» passt nicht neben den Pfeil`);
        }
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      }
    }
    await desktop();
    assert.ok(gesehen >= 10, `nur ${gesehen} Auswahlfelder gefunden`);
  });

  await pruefe("Abmelden → Login, Cockpit wieder gesperrt", async () => {
    await geh("/admin");
    await hydriert("aside button");
    await klick("Abmelden");
    assert.ok(await bis(async () => (await pfad()).startsWith("/login")));
    assert.equal(await status("/admin"), "umleitung");
  });
} catch (e) {
  fehler.push(`Abbruch: ${e.message}`);
  log("✘ Abbruch:", e.message);
} finally {
  ws?.close();
  chrome.kill();
  await sleep(300);
  rmSync(profil, { recursive: true, force: true });
}
log(fehler.length ? `\n${fehler.length} FEHLER:\n- ${fehler.join("\n- ")}` : "\nALLE TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
