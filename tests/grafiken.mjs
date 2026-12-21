// Grafiken der Statistik-Seite mit Daten aus vier Saisons (Test-PocketBase :8091, next start :3100).
import { execFileSync } from "node:child_process";
import { readFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { bis, browser, sleep } from "./browser.mjs";

// Arbeitsordner der Testumgebung (tests/umgebung.sh): Datenkopie, Wegwerf-Konten, Logs, Screenshots.
const S = process.env.TEST_DIR ?? fileURLToPath(new URL("../.test", import.meta.url));
const B = "http://localhost:3100";
const log = (...a) => writeSync(1, a.join(" ") + "\n");
const lies = (f) => readFileSync(join(S, f), "utf8").trim();
const DB = join(S, "pb_data/data.db");
const sql = (q) => execFileSync("sqlite3", [DB, q], { encoding: "utf8" }).trim();
const id = () => Array.from(randomBytes(15), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const hash = () => randomBytes(8).toString("hex");

// ---- Testdaten (wie saison-test): 2023/24 bis 2026/27, 12:00 UTC = 13 Uhr Schweizer Winterzeit ----
sql("delete from statistik");
sql("update einstellungen set statistik_aufbewahrung = ''");
const dok = sql("select d.id from dokumente d join lager l on l.id = d.lager where d.sensibel=0 and l.jahr=2026 order by d.sort, d.id limit 1");
assert.ok(dok, "Testdaten für Saison 2025/26 brauchen ein öffentliches Dokument des Lagers 2026");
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

const fehler = [];
async function pruefe(name, fn) { try { await fn(); log("✔", name); } catch (e) { fehler.push(name); log("✘", name, "—", e.message.split("\n")[0]); } }
const b = await browser(B);
const { send, js, geh, hydriert, konsole } = b;
try {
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
  const shot = async (name, breite) => { await b.shot(join(S, name), breite); await b.groesse(1280, 900); };
  await geh("/login");
  await hydriert("input[type=email]");
  await js("document.querySelector('input[type=email]').focus()"); await send("Input.insertText", { text: "test-cockpit@example.invalid" });
  await js("document.querySelector('input[type=password]').focus()"); await send("Input.insertText", { text: lies("ed-pw") });
  await js("document.querySelector('form button[type=submit]').click()");
  await bis(async () => (await js("location.pathname")) === "/admin");

  const haupt = abschnitt("Aktivität");
  const g = "[role=group][aria-label^=Aktivität]";
  const oeffneTabelle = async () => {
    await hydriert(g);
    await js(`${haupt}.querySelector('summary').click()`);
    assert.ok(await bis(() => js(`!!${haupt}.querySelector('tbody tr')`)), "Tabelle geöffnet");
  };
  const tabelle = () => js(`[...${haupt}.querySelectorAll('tbody tr')].map((r) => [...r.cells].map((c) => c.textContent))`);
  const taste = async (key, modifiers = 0) => {
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code: key, modifiers });
  };
  const klick = async (r) => {
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, ...r, button: "left", clickCount: 1 });
  };
  await pruefe("Zeitfenster einschliesslich Anfang, ohne Ende, dieselben Grenzen für Zahlen und Ranglisten", async () => {
    const ab = Date.parse("2026-01-12T12:00:00Z");
    const api = (minuten, ende) => fetch(`http://127.0.0.1:8091/api/statistik?von=2026-01-12&bis=2026-01-13&ab=${ab}&ende=${ende}&minuten=${minuten}`, {
      headers: { Authorization: lies("ed-token") },
    });
    const ende = ab + 86400000;
    assert.equal((await api(1, ende)).status, 400);
    assert.equal((await api(15, ende + 1)).status, 400);
    const daten = await (await api(15, ende)).json();
    assert.deepEqual(daten.fein, [{ zeit: ab, besucher: 10, seitenaufrufe: 30, downloads: 5, freischaltungen: 0 }]);
    assert.equal(daten.summen.besucher, 10);
    assert.equal(daten.dokumente[0].personen, 5);
    assert.equal(daten.seiten[0].anzahl, 10);
    assert.equal(daten.herkunft.find((h) => h.quellen === '["Direkt"]').anzahl, 3);
    assert.equal(daten.laender[0].anzahl, 10);
    assert.equal(daten.stunden.length, 1);
  });
  await pruefe("Vier Kennzahlen mit Vorwert und Veränderung, ohne Mini-Kurven", async () => {
    konsole.length = 0;
    await geh("/admin/statistik?zeitraum=saison-2025");
    assert.deepEqual(await js("[...document.querySelectorAll('dl dt')].map((d) => d.textContent)"), ["Besucher", "Seitenaufrufe", "Downloads", "Freischaltungen"]);
    const k = await js("[...document.querySelectorAll('dl > div')].map((d) => [...d.querySelectorAll('dd')].map((x) => x.textContent.trim()))");
    const werte = (a, b) => [String(a), `+${Math.round(((a - b) / b) * 100)} %Vorsaison 2024/25 · ${b}`];
    assert.deepEqual(k[0], werte(soll[2025].besucher, soll[2024].besucher));
    assert.deepEqual(k[1], werte(3 * soll[2025].besucher, 3 * soll[2024].besucher));
    assert.deepEqual(k[2], werte(soll[2025].downloads, soll[2024].downloads));
    assert.deepEqual(k[3], ["0", "Vorsaison 2024/25 · 0"], "kein Prozentsatz bei Basis null");
    assert.equal(await js("document.querySelectorAll('dl svg polyline').length"), 0);
  });
  await pruefe("Ohne vollständige Vorsaison weder Vorwert noch Vergleichslinie", async () => {
    await geh("/admin/statistik?zeitraum=saison-2023");
    assert.equal(await js("document.querySelectorAll('dl dd').length"), 4);
    assert.ok(await js(`!${haupt}.querySelector('input[type=checkbox]')`));
  });
  await pruefe("Saison in Tagen, gestrichelte Vorsaison zuschaltbar, Tabelle mit allen Kennzahlen", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    await oeffneTabelle();
    assert.match(await js(`${haupt}.innerText`), /Saison 2025\/26 · pro Tag[\s\S]*Vorsaison 2024\/25/);
    assert.deepEqual(await js(`[...${haupt}.querySelectorAll('button[aria-pressed=true]')].map(b => b.textContent)`), ["Besucher", "Downloads"]);
    assert.equal(await js(`${haupt}.querySelectorAll('polyline').length`), 2);
    await js(`${haupt}.querySelectorAll('button[aria-pressed]')[2].click()`);
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('polyline').length === 1`)), "Downloads ausblenden");
    assert.equal(await js(`${haupt}.querySelectorAll('path[stroke-dasharray]').length`), 0);
    const zeilen = await tabelle();
    assert.equal(zeilen.length, 365);
    assert.deepEqual(zeilen[103].slice(0, 5), ["12. Jan. 2026", "10", "30", "5", "0"]);
    assert.equal(zeilen.reduce((s, r) => s + Number(r[1]), 0), soll[2025].besucher);
    await js(`${haupt}.querySelector('input[type=checkbox]').click()`);
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('tbody tr').length === 730`)));
    assert.equal(await js(`${haupt}.querySelectorAll('path[stroke-dasharray]').length`), 1);
    const vorher = (await tabelle()).filter((_, i) => i % 2);
    assert.equal(vorher.reduce((s, r) => s + Number(r[1]), 0), soll[2024].besucher);
    assert.equal(vorher[103][0], "Davor · 12. Jan. 2025");
    await js(`${haupt}.querySelectorAll('button[aria-pressed]')[2].click()`);
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('polyline').length === 2 && ${haupt}.querySelectorAll('path[stroke-dasharray]').length === 2`)), "zwei Messreihen");
    await js(`${haupt}.querySelector('button[aria-pressed]').click()`);
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('polyline').length === 1 && ${haupt}.querySelector('button:disabled').textContent === "Downloads"`)), "Downloads allein");
  });
  await pruefe("Maus und Tastatur zeigen alle Werte und den Vergleich, Bereich wählen und zurück", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    await hydriert(g);
    await js(`${haupt}.querySelector('input[type=checkbox]').click()`);
    const r = await maus(g, 103 / 364);
    const werte = await js(`document.querySelector('${g} [aria-live]').textContent`);
    assert.match(werte, /12\. Jan\. 2026, Besucher 10, Seitenaufrufe 30, Downloads 5, Freischaltungen 0.*Davor, 12\. Jan\. 2025, Besucher 0/);
    const breite = await js(`document.querySelector('${g}').getBoundingClientRect().width`);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...r, button: "left", clickCount: 1 });
    for (const type of ["mouseMoved", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: r.x + breite * 10 / 364, y: r.y, button: "left", buttons: type === "mouseMoved" ? 1 : 0 });
    await oeffneTabelle();
    assert.equal((await tabelle()).length, 22, "11 Tage im Zoom und 11 zum Vergleich");
    await js(`document.querySelector('${g}').focus()`);
    await taste("Home");
    await taste("ArrowRight");
    assert.ok(await bis(() => js(`document.querySelector('${g} [aria-live]').textContent.startsWith("13. Jan. 2026, Besucher 10")`)));
    await taste("ArrowRight", 8);
    await taste("Enter");
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('tbody tr').length === 4`)), "Umschalt-Pfeil und Enter zoomen");
    await taste("Escape");
    assert.ok(await bis(() => js(`${haupt}.querySelectorAll('tbody tr').length === 730`)), "Zoom zurücksetzen");
  });
  await pruefe("Tageszoom mit Dokumentmarke, danach zur richtigen Schweizer Stunde im Zeitstrahl", async () => {
    const alt = sql(`select updated from dokumente where id='${dok}'`);
    sql(`update dokumente set updated='2026-01-12 12:01:00.000Z' where id='${dok}'`);
    try {
      await geh("/admin/statistik?zeitraum=saison-2025");
      await hydriert(g);
      const r = await maus(g, 103 / 364);
      assert.ok((await js(`document.querySelector('${g} [aria-live]').textContent`)).includes(sql(`select name from dokumente where id='${dok}'`)));
      await klick(r);
      assert.ok(await bis(() => js(`${haupt}.innerText.includes('12. Jan. 2026 · pro Stunde')`)));
      await oeffneTabelle();
      const zeilen = await tabelle();
      assert.equal(zeilen.length, 24);
      assert.deepEqual(zeilen[13].slice(0, 5), ["12. Jan. 13:00–14:00", "10", "30", "5", "0"]);
      assert.ok(zeilen[13][5].length > 0, "Änderung in der richtigen Stunde");
      await klick(await maus(g, 13 / 23));
      assert.ok(await bis(() => js("location.pathname + location.search === '/admin/statistik/besucher?tag=2026-01-12&stunde=13'")));
    } finally { sql(`update dokumente set updated='${alt}' where id='${dok}'`); }
  });
  await pruefe("Umstellung aufs Saison-Salz: Tageswerte vergleichbar, Besuchersumme nicht", async () => {
    sql("update einstellungen set statistik_eindeutig_ab = '2026-01-01'");
    try {
      for (const saison of [2025, 2026]) {
        await geh("/admin/statistik?zeitraum=saison-" + saison);
        assert.equal(await js("document.querySelector('dl > div').querySelectorAll('dd').length"), 1);
        assert.match(await js("document.body.innerText"), /Vor dem 1\. Jan\. 2026/);
        assert.ok(await js(`!!${haupt}.querySelector('input[type=checkbox]')`));
      }
    } finally { sql("update einstellungen set statistik_eindeutig_ab = '2023-01-01'"); }
  });
  await pruefe("30 Tage und 12 Monate bleiben tagesgenau, Antippen zeigt Details, ein zweiter Schritt öffnet", async () => {
    await geh("/admin/statistik?zeitraum=12m");
    await oeffneTabelle();
    assert.equal((await tabelle()).length, 365);
    await b.groesse(390, 844);
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    try {
      await geh("/admin/statistik?zeitraum=30");
      await oeffneTabelle();
      assert.equal((await tabelle()).length, 30);
      const r = await maus(g, 0.5);
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [r] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.ok(await bis(() => js(`${haupt}.innerText.includes('Stunden anzeigen')`)), "Tipp zeigt Details");
      assert.match(await js(`${haupt}.querySelector('[aria-live]').textContent`), /Besucher .* Seitenaufrufe .* Downloads .* Freischaltungen /);
      await js(`[...${haupt}.querySelectorAll('button')].find((b) => b.textContent.includes('Stunden anzeigen')).click()`);
      assert.ok(await bis(() => js(`${haupt}.querySelectorAll('tbody tr').length === 24`)));
      await js(`[...${haupt}.querySelectorAll('button')].find((b) => b.textContent.includes('Zurück')).click()`);
      assert.ok(await bis(() => js(`${haupt}.querySelectorAll('tbody tr').length === 30`)));
      const wischen = async (dx, dy) => {
        const punkt = await maus(g, 0.25);
        const oben = await js("scrollY");
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [punkt] });
        for (let i = 1; i <= 5; i++) {
          await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: punkt.x + dx * i / 5, y: punkt.y + dy * i / 5 }] });
        }
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        return oben;
      };
      await wischen(120, 0);
      assert.ok(await bis(() => js(`${haupt}.innerText.includes('Zoom zurücksetzen') && ${haupt}.querySelectorAll('tbody tr').length < 30`)), "waagrecht zoomen");
      await js(`[...${haupt}.querySelectorAll('button')].find((b) => b.textContent.includes('Zoom zurücksetzen')).click()`);
      const oben = await wischen(0, -120);
      assert.ok(await bis(async () => await js("scrollY") > oben + 30), "senkrecht über der Grafik scrollen");
      assert.equal(await js(`${haupt}.querySelectorAll('tbody tr').length`), 30);
    } finally {
      await send("Emulation.setTouchEmulationEnabled", { enabled: false });
      await b.groesse(1280, 900);
    }
  });
  await pruefe("Letzte 48 Stunden: 96 Halbstunden, Besuch vor 2 Stunden an der richtigen Stelle, Umami-Import zählt mit", async () => {
    const vor2 = new Date(Math.floor(Date.now() / 1800e3) * 1800e3 - 2 * 3600e3);
    const zeit = vor2.toISOString().replace("T", " ");
    const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(vor2);
    const z = (typ, herkunft, b, quelle) => `('${id()}','${tag}','${typ}','${typ === "seite" ? "/" : ""}','${typ === "seite" ? "" : "dokumente"}','${typ === "seite" ? "" : dok}','${herkunft}','handy','iOS','CH','CH-GR','${b}','${zeit}','${quelle}')`;
    sql(`insert into statistik (id, tag, typ, pfad, sammlung, dokument, herkunft, geraet, system, land, region, besucher, created, quelle) values
      ${z("seite", "Direkt", "stunde0000000001", "")}, ${z("download", "", "stunde0000000001", "")}, ${z("download", "", "stunde0000000001", "")}, ${z("seite", "Direkt", "umami00000000001", "umami")}`);
    try {
      await geh("/admin/statistik?zeitraum=7");
      const g = "[role=group][aria-label^='Letzte 48']";
      const hoehen = await js(`[...document.querySelectorAll("${g} svg rect")].map((d) => Number(d.getAttribute('height')))`);
      assert.equal(hoehen.length, 96);
      assert.deepEqual(hoehen.flatMap((h, i) => (h > 0 ? [i] : [])), [91], "nur die halbe Stunde vor 2 Stunden");
      assert.equal(hoehen[91], 100, "2 Besucher (einer aus dem Umami-Import), Achse bis 2");
      await hydriert(g);
      await maus(g, 91.5 / 96);
      const tip = await js(`document.querySelector("${g} [aria-live]").textContent`);
      assert.match(tip, /\d\d:\d\d–\d\d:\d\d, Besucher 2, Seitenaufrufe 2, Downloads 1, Freischaltungen 0/, tip);
      await oeffneTabelle();
      const stunden = await tabelle();
      assert.ok(stunden.length >= 144 && stunden.length <= 169);
      assert.ok(stunden.some((r) => r[1] === "2" && r[3] === "1"));
      for (const [zeitraum, minuten] of [["24h", 15], ["48h", 30]]) {
        await geh("/admin/statistik?zeitraum=" + zeitraum);
        await oeffneTabelle();
        const zeilen = await tabelle();
        assert.equal(zeilen.length, 96);
        assert.equal(zeilen.filter((r) => r[1] === "2" && r[3] === "1").length, 1);
        assert.match(await js(`${haupt}.innerText`), new RegExp("pro " + minuten + " Minuten"));
      }
      for (const [breite, hoehe] of [[320, 568], [390, 844], [667, 375], [844, 390], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]]) {
        await b.groesse(breite, hoehe);
        await sleep(150);
        for (const grafik of [haupt, abschnitt("Letzte 48")]) {
          assert.equal(await ueberlappt(`${grafik}.querySelectorAll('[role=group] + div > span')`), "", `Zeitachse bei ${breite} px`);
          assert.ok(await js(`[...${grafik}.querySelectorAll("button[aria-pressed]")].every(b => b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth)`), `Schalter bei ${breite} px`);
          assert.ok(await js(`${grafik}.querySelector('[role=group]').clientHeight <= innerHeight / 2`), `Grafikhöhe bei ${hoehe} px`);
        }
        assert.ok(await js(`${haupt}.querySelector("table").scrollWidth <= ${haupt}.querySelector("table").parentElement.clientWidth`), `Tabellenbreite bei ${breite} px`);
        assert.ok(await js("document.documentElement.scrollWidth") <= breite, `Überbreite bei ${breite} px`);
        assert.equal(await ueberlappt(`${abschnitt("Saisonvergleich")}.querySelectorAll('.relative.w-16 span')`), "", `Saisonnamen bei ${breite} px`);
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
    const voll = await js(`[...${abschnitt("Besuchszeiten")}.querySelectorAll('.grid span.h-5')].map((z, i) => z.classList.contains('bg-accent') ? i % 24 : -1).filter((h) => h >= 0)`);
    assert.ok(voll.length > 0 && voll.every((h) => h === 13), `Stunden: ${voll}`);
    const legende = await js(`[...${abschnitt("Geräte")}.querySelectorAll('ul li')].map((l) => l.textContent)`);
    const summe = legende.map((t) => Number(/\((\d+) %\)/.exec(t)?.[1] ?? 0)).reduce((a, b) => a + b, 0);
    assert.equal(summe, 100, legende.join(" | "));
    await maus("[role=group][aria-label^='Besucher nach Wochentag'] .grid", 0.6, 0.07);
    const tip = await js(`${abschnitt("Besuchszeiten")}.querySelector('.bg-ink.rounded-lg')?.innerText || ''`);
    assert.match(tip, /^(Mo|Di|Mi|Do|Fr|Sa|So) \d+–\d+ Uhr: \d+ Besucher$/, tip);
  });
  await pruefe("Dokumente des Lagers: Balken nach Personen, nicht geöffnete markiert, «seit Änderung»", async () => {
    await geh("/admin/statistik?zeitraum=saison-2025");
    const text = await js(`${abschnitt("Dokumente")}.innerText`);
    assert.match(text, /seit Änderung am/);
    assert.match(text, /im Zeitraum nicht geöffnet/);
    const erste = await js(`${abschnitt("Dokumente")}.querySelector('ul > li .tabular-nums').textContent`);
    assert.equal(Number(erste), soll[2025].downloads);
    assert.equal(await js(`${abschnitt("Dokumente")}.querySelector('ul > li a').getAttribute('href')`), "/admin/statistik/besucher?dokument=" + dok);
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
} finally { await b.schliessen(); sql(`update einstellungen set statistik_eindeutig_ab = '${eindeutigVorher}'`); }
log(fehler.length ? `\n${fehler.length} FEHLER` : "\nALLE GRAFIK-TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
