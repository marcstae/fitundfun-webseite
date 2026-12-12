// Browser-Test des Schutzes vor ungespeicherten Änderungen gegen das echte Next.js (CI).
// Der Zurück-Knopf-Schutz hängt am Verlaufs-Verhalten von Next.js; ein Update kann ihn still brechen.
// Aufruf: E2E=1 npm run build && npx next start -p 3100 & node tests/schutz.mjs http://localhost:3100
// Ohne Abhängigkeiten: Chrome über das DevTools-Protokoll, WebSocket aus Node.
import { writeSync } from "node:fs";
import assert from "node:assert/strict";
import { bis, browser, sleep } from "./browser.mjs";

const BASIS = process.argv[2] || "http://localhost:3100";
const log = (...a) => writeSync(1, a.join(" ") + "\n"); // sofort, auch wenn der Test abbricht

const rueckfragen = [];
let plan = [];
// Rückfragen nach Plan beantworten (ohne Plan: nein) und mitschreiben.
const b = await browser(BASIS, { dialog: (d) => { const ja = plan.shift() ?? false; rueckfragen.push(`${d.type}:${ja ? "ja" : "nein"}`); return ja; } });
const { send, js } = b;
try {
  const pfad = () => js("location.pathname");
  const leiste = () => js("[...document.querySelectorAll('[role=status]')].map((e) => e.textContent).join('|')");
  const tippen = async (sel, text) => { await js(`document.querySelector('${sel}').focus()`); await send("Input.insertText", { text }); };
  const laden = async () => {
    await send("Page.navigate", { url: `${BASIS}/e2e/ziel` });
    assert.ok(await bis(async () => (await js("document.readyState")) === "complete" && (await pfad()) === "/e2e/ziel"), "Zielseite lädt");
    await send("Page.navigate", { url: `${BASIS}/e2e/schutz` });
    assert.ok(await bis(() => js("!!Object.keys(document.querySelector('#feld-A') || {}).find((k) => k.startsWith('__react'))"), 20000), "Testseite hydriert");
  };
  const ok = (name) => log("✔", name);

  await laden();
  const l0 = await js("history.length");
  await tippen("#feld-A", "x");
  assert.ok(await bis(async () => /A nicht gespeichert/.test(await leiste())), "Leiste erscheint");
  assert.equal(await js("history.length"), l0 + 1, "genau ein Zwischeneintrag");
  ok("Tippen: Leiste, ein Zwischeneintrag");

  plan = [false];
  await js("history.back()");
  await sleep(800);
  assert.equal(await pfad(), "/e2e/schutz");
  assert.equal(await js("document.querySelector('#feld-A').value"), "x");
  ok("Zurück + bleiben: Seite und Eingabe bleiben");

  plan = [true];
  await js("history.back()");
  assert.ok(await bis(async () => (await pfad()) === "/e2e/ziel"), "Zurück + verwerfen führt weg");
  ok("Zurück + verwerfen: vorherige Seite, ohne zweite Browser-Rückfrage");

  await laden();
  const l1 = await js("history.length");
  await tippen("#feld-A", "a");
  await tippen("#feld-B", "b");
  assert.ok(await bis(async () => /B nicht gespeichert/.test(await leiste())));
  assert.equal(await js("history.length"), l1 + 1, "zwei Formulare, ein Zwischeneintrag");
  const vorher = rueckfragen.length;
  plan = [];
  await js("document.querySelector('#speichern-A').click()");
  await js("document.querySelector('#speichern-B').click()");
  assert.ok(await bis(async () => (await leiste()) === ""), "Leisten weg");
  await sleep(500);
  await js("history.back()");
  assert.ok(await bis(async () => (await pfad()) === "/e2e/ziel"), "nach dem Speichern genügt ein Zurück");
  assert.equal(rueckfragen.length, vorher, "Speichern fragt nie nach");
  ok("Zwei Formulare: eine Rückfrage-Stelle, Speichern räumt auf");

  await laden();
  await tippen("#feld-A", "x");
  assert.ok(await bis(async () => /A nicht/.test(await leiste())));
  plan = [false];
  await js("document.querySelector('#link').click()");
  await sleep(800);
  assert.equal(await pfad(), "/e2e/schutz");
  plan = [true];
  await js("document.querySelector('#link').click()");
  assert.ok(await bis(async () => (await pfad()) === "/e2e/ziel"));
  ok("Link: bleiben / verwerfen");

  await laden();
  const esc = async () => {
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(500);
  };
  const dialogOffen = () => js("!!document.querySelector('[role=dialog]')");
  const d0 = rueckfragen.length;
  await js("document.querySelector('#dialog-auf').click()");
  assert.ok(await bis(dialogOffen));
  await esc();
  assert.equal(await dialogOffen(), false);
  assert.equal(rueckfragen.length, d0, "ohne Eingabe keine Rückfrage");
  await js("document.querySelector('#dialog-auf').click()");
  assert.ok(await bis(dialogOffen));
  await tippen("#dialog-feld", "neu");
  plan = [false];
  await esc();
  assert.equal(await dialogOffen(), true);
  plan = [true];
  await esc();
  assert.equal(await dialogOffen(), false);
  ok("Dialog: still ohne Eingabe, Rückfrage mit Eingabe");

  assert.deepEqual(rueckfragen, ["confirm:nein", "confirm:ja", "confirm:nein", "confirm:ja", "confirm:nein", "confirm:ja"]);
  log("Alle Fälle bestanden. Rückfragen:", rueckfragen.join(", "));
} catch (e) {
  log("FEHLER:", e.message.split("\n")[0]);
  process.exitCode = 1;
} finally {
  await b.schliessen();
}
