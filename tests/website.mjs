// E2E-Test der ganzen Website im echten Browser: öffentliche Seiten, Downloads, Lagerpasswort,
// Statistik und Cockpit, mit Grenzfällen. Läuft nur gegen eine Testumgebung mit Datenkopie (nie gegen
// echte Daten): Er ändert Titel und Links und setzt sie zurück, legt ein Backup an und zählt Statistik.
// Hat die Kontaktseite noch keinen eigenen Datensatz, legt das erste Speichern ihn mit den Standardwerten an.
// Aufruf: E2E_EDITOR_EMAIL=… E2E_EDITOR_PASSWORT=… E2E_LAGERPASSWORT=… node tests/website.mjs http://localhost:3100
// (bequemer: bash tests/alle.sh, legt die Testumgebung samt Konten an)
// Ohne Abhängigkeiten: Chrome über das DevTools-Protokoll (wie schutz.mjs).
import { writeSync } from "node:fs";
import assert from "node:assert/strict";
import { bis, browser, sleep } from "./browser.mjs";

const BASIS = process.argv[2] || "http://localhost:3100";
const { E2E_EDITOR_EMAIL: EMAIL, E2E_EDITOR_PASSWORT: PASSWORT, E2E_LAGERPASSWORT: LAGERPASSWORT } = process.env;
assert.ok(EMAIL && PASSWORT && LAGERPASSWORT, "E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORT und E2E_LAGERPASSWORT setzen");
const log = (...a) => writeSync(1, a.join(" ") + "\n");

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

let dialogAntwort = true;
const b = await browser(BASIS, { dialog: () => dialogAntwort });
const { send, js, geh, hydriert, tippen, ersetzen, konsole, dialoge } = b;
try {
  const pfad = () => js("location.pathname + location.search");
  const text = () => js("document.body.innerText");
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
      assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"));
      await desktop();
    });
  }

  if (process.env.TEST_DATEN === "synthetisch") {
    await pruefe("Lagerpass: Monatswechsel, vollständige Downloadlinks und schmales Archiv", async () => {
      await geh("/lager/2026");
      assert.match(await js("document.querySelector('article header').textContent"), /Sa 31\. Jan – Sa 7\. Feb/);
      assert.equal(await js(`document.querySelector('#dokumente a[href$="/Programm-2026.pdf"] .sr-only')?.textContent`), "2026");
      await send("Emulation.setDeviceMetricsOverride", { width: 320, height: 680, deviceScaleFactor: 1, mobile: true });
      await geh("/lager/2010");
      assert.equal(await js("document.querySelector('h1').textContent"), "Lager 2010");
      assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"));
      await desktop();
    });
  }

  await pruefe("Lagerhaus: Route und einzeln aufklappbare Hinweise", async () => {
    await geh("/lagerhaus");
    assert.ok(await js(`!document.querySelector('main a[href="#lagerhaus"]')`));
    const route = await js(`document.querySelector('main a[href^="https://www.google.com/maps/"]')?.href`);
    assert.ok(new URL(route).searchParams.get("query")?.includes(await js("document.querySelector('h1').textContent")));
    const anzahl = await js("document.querySelectorAll('main details').length");
    if (process.env.TEST_DATEN === "synthetisch") {
      assert.equal(anzahl, 4);
      assert.ok(await js(`!document.querySelector('main .richtext a, main details a, main footer a')`));
      assert.doesNotMatch(await js("document.querySelector('main').textContent"), /\b20\d{2}\b/);
    }
    // Die Lagerleitung darf alle Hinweise entfernen oder nur einzelne behalten.
    if (!anzahl) return;
    assert.ok(await js("document.querySelector('main details').open"));
    // Sonst scheint beim Öffnen kurz das Bild des ersten Hinweises durch.
    const bilder = "[...document.querySelectorAll('main details img[src^=\"/lagerhaus/\"]')]";
    assert.ok(await bis(() => js(`${bilder}.every((i) => i.complete && i.naturalWidth && i.currentSrc.endsWith('.avif'))`)), "Bilder zugeklappter Hinweise laden im Voraus");
    if (anzahl > 1) {
      await js("document.querySelectorAll('main summary')[1].click()");
      assert.deepEqual(await js("[...document.querySelectorAll('main details')].slice(0, 2).map(d => d.open)"), [false, true]);
    }
    await klick("main details[open] summary", "main summary");
    assert.equal(await js("document.querySelectorAll('main details[open]').length"), 0);
  });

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

  async function hochwischen(selector) {
    const element = `document.querySelector('${selector}')`;
    assert.ok(await bis(() => js(`${element}.getAnimations().every(a => a.playState === 'finished')`)));
    const oben = `${element}.getBoundingClientRect().top`;
    const vorher = await js(oben);
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 150, y: 560 }] });
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 150, y: 460 }] });
    const folgt = await bis(() => js(`${oben} < ${vorher - 5} && ${oben} > ${vorher - 25}`), 1500);
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    assert.ok(folgt, `${selector} gibt leicht nach`);
    assert.ok(await bis(() => js(`Math.abs(${oben} - ${vorher}) < 1`)), "wieder am Ausgangspunkt");
  }

  await pruefe("Handy: Startseite und Menü federn beim Hochwischen zurück, Escape schliesst", async () => {
    await handy();
    await geh("/");
    await hydriert("main");
    await hochwischen(".camp-hero-bottom");
    // Tippen, sobald React den Knopf kennt: Das Menü darf sich nach dem Laden nicht gleich wieder schliessen.
    const { identifier } = (await send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        const knopf = document.querySelector("header button");
        if (knopf && Object.keys(knopf).some((k) => k.startsWith("__react"))) knopf.click(); else port2.postMessage(0);
      };
      port2.postMessage(0);
    })()` })).result;
    await geh("/kontakt");
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    assert.ok(await bis(() => js("!!document.querySelector('[role=dialog]')")), "Dialog offen");
    assert.ok(await bis(() => js(`!document.querySelector('header img').checkVisibility({ opacityProperty: true })
      && document.querySelector('[role=dialog] img').checkVisibility({ opacityProperty: true })`)), "Nur das Logo im Menü ist sichtbar");
    assert.ok(await js("document.querySelector('[role=dialog]').offsetTop >= document.querySelector('body > header').offsetHeight"));
    const links = await js("[...document.querySelectorAll('[role=dialog] a')].map((a) => a.getAttribute('href'))");
    for (const ziel of [aktuell, "/lager", "/lagerhaus", "/kontakt"]) assert.ok(links.includes(ziel), `Link ${ziel}`);
    assert.ok(!links.some(link => link.endsWith("#dokumente")));
    await hochwischen("[role=dialog]");
    assert.equal(await js("document.querySelector('[role=dialog] a[aria-current=page]')?.getAttribute('href')"), "/kontakt");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    assert.ok(await bis(() => js("!document.querySelector('[role=dialog]')")), "Dialog zu");
    const menue = () => js("document.querySelector('header button').click()"), offen = (pfad, ja) => bis(() => js(`location.pathname === '${pfad}' && !!document.querySelector('[role=dialog]') === ${ja}`));
    await menue();
    assert.ok(await offen("/kontakt", true));
    await js("document.querySelector('[role=dialog] a[href=\"/lagerhaus\"]').click()");
    assert.ok(await offen("/lagerhaus", false), "Link schliesst das Menü");
    await menue();
    assert.ok(await offen("/lagerhaus", true));
    await js("history.back()");
    assert.ok(await offen("/kontakt", false), "Zurück-Geste schliesst das Menü");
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
    assert.match(robots, /User-Agent: Google-Extended\nDisallow: \/\n/);
    const sitemap = await js("fetch('/sitemap.xml').then((r) => r.text())");
    for (const pfad of ["/", "/lager", "/lagerhaus", "/kontakt", ...jahre]) {
      assert.ok(sitemap.includes(`<loc>${BASIS}${pfad}</loc>`), pfad);
    }
    assert.doesNotMatch(sitemap, /<lastmod>/);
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
    await geh(internLink, "http://email.bluewin.ch/appsuite/");
    assert.match(await pfad(), new RegExp(`^${aktuell}\\?weiter=`));
    assert.ok(await bis(() => js("!!document.querySelector('input[name=password]')")), "Passwortfeld öffnet sich von selbst");
  });

  await pruefe("Manipuliertes ?weiter= (fremde Adresse) öffnet keine Abfrage und leitet nicht weg", async () => {
    await geh(`${aktuell}?weiter=${encodeURIComponent("https://example.com/boese")}`);
    await sleep(800);
    assert.equal(await js("!!document.querySelector('input[name=password]')"), false);
    assert.equal(new URL(await js("location.href")).host, new URL(BASIS).host);
  });

  await pruefe("Lagerpasswort bleibt über der Handytastatur bedienbar", async () => {
    await handy();
    await geh(internLink);
    await hydriert("input[name=password]");
    // Wie beim Fokussieren unter iOS wird der sichtbare Bereich kleiner und verschiebt sich.
    await js(`Object.defineProperty(visualViewport, 'height', { value: 380, configurable: true });
      visualViewport.dispatchEvent(new Event('resize'));
      Object.defineProperty(visualViewport, 'offsetTop', { value: 40, configurable: true });
      visualViewport.dispatchEvent(new Event('scroll'))`);
    assert.ok(await bis(() => js(`(() => {
      const dialog = document.querySelector('[role=dialog]').getBoundingClientRect();
      const knopf = document.querySelector('[role=dialog] button[type=submit]').getBoundingClientRect();
      return dialog.top >= 40 && Math.abs(dialog.bottom - 420) < 1 && knopf.bottom <= 404;
    })()`)));
    await desktop();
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

  const zaehleSeitenabrufe = () => js(`(() => { const echt = window.fetch; window.geladen = 0; window.fetch = (ziel, init) => {
    const h = new Headers(init?.headers);
    if (h.has('rsc') && !h.has('next-router-prefetch')) window.geladen++;
    return echt(ziel, init);
  }; })()`);

  await pruefe("Schneehöhe: Zurück nach 31 Minuten erneuert den Lagerpass auch bei nachgehender Uhr", async () => {
    await geh("/lager");
    const pass = `main a[href="${aktuell}"]`;
    await hydriert(pass);
    await js("const uhr = Date.now; Date.now = () => uhr() - 60 * 60_000");
    await klick(pass);
    await hydriert("article header");
    await klick('article a[href="/lager"]');
    assert.ok(await bis(async () => (await pfad()) === "/lager"));
    await zaehleSeitenabrufe();
    await js("Date.now = () => uhr() - 29 * 60_000; history.back()");
    assert.ok(await bis(() => js("geladen > 0")), "Lagerpass erneuert");
    await js("Date.now = uhr");
    assert.equal(await pfad(), aktuell);
  });

  await pruefe("Zurück aus einem Dokument (Back-Forward-Cache): die Seite lädt ihren Stand genau einmal neu", async () => {
    await geh(aktuell);
    await hydriert("button[aria-label='Menü öffnen'], header button");
    await zaehleSeitenabrufe();
    await js("window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))");
    assert.ok(await bis(() => js("geladen > 0")), "neu geladen");
    await sleep(1000);
    assert.equal(await js("geladen"), 1);
  });

  await pruefe("Kontaktseite: Notfallnummer als tel:-Link, kein Statistik-Hinweis (an der GV beschlossen)", async () => {
    await geh("/kontakt");
    assert.ok(await js("!!document.querySelector('a[href^=\"tel:\"]')"), "tel:-Link");
    assert.doesNotMatch(await text(), /Besucherstatistik/);
  });

  // ---------------- Cockpit ----------------
  await pruefe("Cockpit ohne Anmeldung → Login", async () => {
    for (const p of ["/admin", "/admin/lager", "/admin/lager/abcdefghijklmno/anmeldungen", "/admin/adressen", "/admin/anmeldungen/abcdefghijklmno", "/admin/statistik", "/admin/inhaltsseiten/kontakt", "/admin/backups"]) {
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
    assert.equal(await js("localStorage.getItem('pocketbase_auth')"), null);
    assert.equal(await js("document.cookie.includes('pb_auth=')"), false);
    const { cookies } = (await send("Network.getCookies", { urls: [BASIS] })).result;
    assert.ok(cookies.some((c) => c.name === "pb_auth" && c.httpOnly && c.sameSite === "Lax"));
  });

  const cockpit = [
    ["Übersicht", "/admin"], ["Alle Lager", "/admin/lager"], ["Adressbuch", "/admin/adressen"], ["Statistik", "/admin/statistik"], ["Startseite", "/admin/website"],
    ["Lagerarchiv", "/admin/inhaltsseiten/archiv"], ["Kontakt", "/admin/inhaltsseiten/kontakt"], ["Nützliche Links", "/admin/inhaltsseiten/links"],
    ["Lagerhaus", "/admin/inhaltsseiten/lagerhaus"], ["Konto", "/admin/konto"], ["Backups", "/admin/backups"],
  ];
  const aktiveMenuepunkte = () => js("[...document.querySelectorAll('nav[aria-label=Admin-Navigation] a[aria-current=page]')].map((a) => a.getAttribute('href'))");
  const seiteInOrdnung = async (wo) => {
    assert.equal(await js("document.querySelectorAll('h1').length"), 1, wo);
    ohneKonsolenfehler(wo);
    await handy();
    await sleep(300);
    assert.ok(await js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `Handy ${wo}`);
    await desktop();
  };
  for (const [label, ziel] of cockpit) {
    await pruefe(`Cockpit «${label}»: per Klick, aktiv, eine h1, keine Konsolenfehler, Handy ohne seitliches Scrollen`, async () => {
      await hydriert("nav[aria-label=Admin-Navigation] a");
      konsole.length = 0;
      await klick(label, "nav[aria-label=Admin-Navigation] a");
      assert.ok(await bis(async () => (await pfad()) === ziel), `Pfad ${await pfad()}`);
      await sleep(800);
      assert.deepEqual(await aktiveMenuepunkte(), [ziel]);
      await seiteInOrdnung(ziel);
    });
  }

  await pruefe("Cockpit: jedes Lager im Menü mit allen Reitern, aktiv, eine h1, keine Konsolenfehler, Handy ohne seitliches Scrollen", async () => {
    await geh("/admin");
    const lager = await js("[...document.querySelectorAll('nav[aria-label=Admin-Navigation] a[href^=\"/admin/lager/\"]')].map((a) => a.getAttribute('href'))");
    assert.ok(lager.length, "mindestens ein Lager im Menü");
    assert.deepEqual(await js("[...document.querySelectorAll('main section > a:first-child')].map((a) => a.getAttribute('href').split('/').slice(0, 4).join('/')).sort()"), [...lager].sort(), "je Lager im Menü eine Karte in der Übersicht");
    for (const ort of lager) {
      await hydriert("nav[aria-label=Admin-Navigation] a");
      await js(`document.querySelector('nav[aria-label=Admin-Navigation] a[href="${ort}"]').click()`);
      for (const teil of ["", "/dokumente", "/anmeldungen", "/rechnungen", "/emails"]) {
        konsole.length = 0;
        if (teil) await js(`document.querySelector('nav[aria-label="Bereiche des Lagers"] a[href="${ort + teil}"]').click()`);
        assert.ok(await bis(async () => (await pfad()) === ort + teil && (await js("document.querySelector('nav[aria-label=\"Bereiche des Lagers\"] a[aria-current=page]')?.getAttribute('href')")) === ort + teil), `${ort + teil}: ${await pfad()}`);
        await sleep(300);
        assert.deepEqual(await aktiveMenuepunkte(), [ort], teil);
        assert.match(await js("document.querySelector('h1').textContent"), /^Lager \d{4}$/);
        await seiteInOrdnung(ort + teil);
      }
    }
    // Der gewählte Reiter ist auch am schmalen Handy zu sehen.
    for (const breite of [320, 390, 430]) {
      await b.groesse(breite, 700);
      await geh(lager[0] + "/emails");
      await hydriert('nav[aria-label="Bereiche des Lagers"] a');
      assert.ok(await js("(() => { const r = document.querySelector('nav[aria-label=\"Bereiche des Lagers\"] a[aria-current=page]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"), `${breite} px`);
    }
    await desktop();
  });

  await pruefe("Unbekanntes Lager: 404 im Cockpit, das Menü bleibt", async () => {
    await geh("/admin/lager/abcdefghijklmno");
    assert.match(await text(), /Nicht gefunden/);
    assert.ok(await js("!!document.querySelector('nav[aria-label=Admin-Navigation]')"));
    assert.equal(await js("fetch('/admin/lager/abcdefghijklmno/anmeldungen/neu').then((r) => r.status)"), 404);
    await geh("/admin");
  });

  await pruefe("Kurzes Desktopfenster: Fokus erreicht den letzten Navigationsknopf", async () => {
    await b.groesse(1024, 600);
    try {
      assert.ok(await js(`(() => {
        const knopf = [...document.querySelectorAll("aside button")].find((b) => b.textContent.trim() === "Abmelden");
        knopf.focus();
        const r = knopf.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= 600;
      })()`));
    } finally {
      await desktop();
    }
  });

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
    // Die Liste lädt im Browser nach. Am Rand darf nur die jeweils mögliche Richtung aktiv sein.
    assert.ok(await bis(() => js(`!!document.querySelector('[aria-label="E2E Testlink löschen"]')`)), "Löschen-Knopf");
    for (const [richtung, rand] of [["oben", 0], ["unten", -1]]) {
      const pfeile = await js(`[...document.querySelectorAll('main button[aria-label$="nach ${richtung} verschieben"]')].map(b => b.disabled)`);
      assert.ok(pfeile.length && pfeile.at(rand) && pfeile.filter(Boolean).length === 1, richtung);
    }
    await klick("E2E Testlink löschen");
    await sleep(500);
    if (await js("!!document.querySelector('[role=alertdialog], [role=dialog]')")) await klick("Löschen", "[role=alertdialog] button, [role=dialog] button");
    assert.ok(await bis(async () => !(await js(`fetch(${JSON.stringify(aktuell)}, { cache: 'no-store' }).then((r) => r.text())`)).includes("E2E Testlink"), 10000), "gelöscht");
  });

  await pruefe("Sortieren: Während des Speicherns ist die Liste gesperrt, nach einem Fehler gilt die alte Reihenfolge", async () => {
    await geh("/admin/inhaltsseiten/links");
    await hydriert("main button");
    // Nicht bis zum Server: Die echte Reihenfolge bleibt, und die Antwort kommt erst auf Kommando.
    await js(`(() => { const echt = window.fetch; window.anfragen = []; window.fetch = (ziel, init) => String(ziel).endsWith('/sortieren')
      ? new Promise((r) => window.anfragen.push(() => r(new Response('{}', { status: 500 })))) : echt(ziel, init); })()`);
    const namen = () => js("[...document.querySelectorAll('main li')].map((li) => li.textContent).join('|')");
    const hoch = () => js(`[...document.querySelectorAll('main button[aria-label$="nach oben verschieben"]')].at(-1).click()`);
    const vorher = await namen();
    await hoch();
    const getauscht = await namen();
    assert.notEqual(getauscht, vorher, "sofort sichtbar");
    await hoch();
    assert.equal(await js("anfragen.length"), 1, "zweiter Klick ohne zweite Anfrage");
    assert.equal(await namen(), getauscht);
    await js("anfragen[0]()");
    assert.ok(await bis(async () => (await namen()) === vorher), "alte Reihenfolge");
    await hoch();
    assert.equal(await js("anfragen.length"), 2, "wieder frei");
    await js("anfragen[1]()");
    assert.ok(await bis(async () => (await namen()) === vorher));
  });

  await pruefe("Kontakte und Gruppen: beide Listen bleiben ohne Neuladen aktuell, die offene Überschrift bleibt stehen", async () => {
    await geh("/admin/inhaltsseiten/kontakt");
    await hydriert("#ko-titel");
    const alt = await js("document.querySelector('#ko-titel').value");
    await js("window.nichtNeuGeladen = true");
    await ersetzen("#ko-titel", "E2E offen");
    const hinzufuegen = (liste) => js(`[...document.querySelectorAll('main button')].filter((b) => b.textContent.trim() === 'Hinzufügen')[${liste}].click()`);
    const imDialog = async (feld, wert) => {
      assert.ok(await bis(() => js(`!!document.querySelector('${feld}')`)), feld);
      await tippen(feld, wert);
      await klick("Speichern", "[role=dialog] button");
      assert.ok(await bis(() => js("!document.querySelector('[role=dialog]')")), "Dialog geschlossen");
    };
    const zeile = (name) => js(`[...document.querySelectorAll('main li')].find((li) => li.textContent.startsWith(${JSON.stringify(name)}))?.innerText ?? ''`);
    await hinzufuegen(1);
    await imDialog("#g-name", "E2E Gruppe");
    assert.match(await zeile("E2E Gruppe"), /Keine Kontakte/);
    await hinzufuegen(0);
    assert.ok(await bis(() => js("!!document.querySelector('#k-gruppe')")));
    await js(`(() => { const s = document.querySelector('#k-gruppe'); s.value = [...s.options].find((o) => o.text === 'E2E Gruppe').value; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await imDialog("#k-name", "E2E Person");
    assert.match(await zeile("E2E Person"), /E2E Gruppe · 1 von 1/);
    assert.equal(await js(`["oben","unten"].every((r) => document.querySelector('[aria-label="E2E Person nach ' + r + ' verschieben"]').disabled)`), true, "Kein Verschieben über die Gruppe hinaus");
    assert.match(await zeile("E2E Gruppe"), /1 Kontakt/);
    await klick("E2E Person bearbeiten");
    await imDialog("#k-name", "E2E Umbenannt");
    assert.match(await zeile("E2E Umbenannt"), /E2E Gruppe/);
    await klick("Konto", "nav a");
    assert.ok(await bis(() => js("location.pathname === '/admin/konto' && !document.querySelector('#ko-titel')")));
    await js("history.back()");
    assert.ok(await bis(() => js("!!document.querySelector('#ko-titel')")));
    assert.match(await zeile("E2E Umbenannt"), /E2E Gruppe/, "Zurück-Taste zeigt den gespeicherten Stand");
    await klick("E2E Umbenannt bearbeiten");
    assert.ok(await bis(() => js("!!document.querySelector('#k-telefon')")));
    await tippen("#k-telefon", "079 000 00 00");
    await klick("Speichern", "[role=dialog] button");
    assert.ok(await bis(() => js("!document.querySelector('[role=dialog]')")), "nach Zurück nicht als veraltet abgelehnt");
    await ersetzen("#ko-titel", "E2E offen");
    await klick("E2E Umbenannt löschen");
    assert.ok(await bis(async () => /Keine Kontakte/.test(await zeile("E2E Gruppe"))), "Anzahl nach dem Löschen");
    await klick("Gruppe E2E Gruppe löschen");
    assert.ok(await bis(async () => !(await zeile("E2E Gruppe"))), "Gruppe gelöscht");
    assert.equal(await js("document.querySelector('#ko-titel').value"), "E2E offen");
    assert.equal(await js("window.nichtNeuGeladen"), true);
    await ersetzen("#ko-titel", alt);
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

  if (process.env.TEST_DATEN === "synthetisch") {
    await pruefe("Archivfotos bis 2022: mehrere hinzufügen, auf kleinem Handy blättern und einzeln löschen", async () => {
      await geh("/admin/lager");
      const bearbeiten = (jahr) => js(`document.querySelector('main li:has(a[href="/lager/${jahr}"]) a[href^="/admin/lager/"]').getAttribute('href')`);
      const link = await bearbeiten(2022) + "?schritt=fotos";
      await geh(await bearbeiten(2023) + "?schritt=fotos");
      await hydriert("#lager-fotos");
      assert.equal(await js("!!document.querySelector('#archivfotos')"), false, "2023 nur Immich");
      await geh(link);
      await hydriert("#archivfotos");
      await js(`(async () => {
        const input = document.querySelector("#archivfotos");
        const bild = await (await fetch("/hero-poster.jpg")).blob();
        const auswahl = new DataTransfer();
        for (const name of ["eins.jpg","zwei.jpg"]) auswahl.items.add(new File([bild], name, { type: "image/jpeg" }));
        input.files = auswahl.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      })()`);
      const anzahl = () => js(`document.querySelectorAll('img[src^="/api/archivfoto/"][src*="?klein"]').length`);
      assert.ok(await bis(async () => await anzahl() === 2), "beide Fotos gespeichert");
      await b.groesse(320, 568);
      try {
        await geh("/lager/2022");
        await hydriert("#fotos button");
        await klick("#fotos button");
        assert.ok(await bis(() => js(`document.querySelector('[role=dialog] img')?.naturalWidth > 0`)));
        assert.ok(await js(`document.querySelector('[aria-label="Nächstes Foto"]').getBoundingClientRect().bottom <= innerHeight`));
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight" });
        assert.ok(await bis(() => js(`document.querySelector('[role=dialog] img')?.alt.includes('2 von 2')`)));
        assert.equal(await js("document.documentElement.scrollWidth"), 320);
        await klick("Schliessen");
        assert.ok(await bis(() => js(`document.activeElement.matches('#fotos button')`)), "Fokus zurück am Bild");
      } finally {
        await desktop();
      }
      await geh(link);
      await hydriert("#archivfotos");
      for (const rest of [1, 0]) {
        await klick("button:has(img[src^='/api/archivfoto/'])");
        await klick("Foto löschen");
        assert.ok(await bis(async () => await anzahl() === rest));
      }
      await geh("/lager/2022");
      assert.equal(await anzahl(), 0);
    });
  }

  const abschnittSpeichern = async () => {
    await klick("Speichern", "main button");
    assert.ok(await bis(() => js("![...document.querySelectorAll('main button')].some((b) => /^Speicher/.test(b.textContent.trim()))")), "zugeklappt");
  };
  await pruefe("Lager-Titel in der Vorschau prüfen und zurücksetzen", async () => {
    await geh("/admin/lager");
    const lager = await js(`(document.querySelector('main li:has(a[href$="?vorschau=1"])') ?? document.querySelector('main li'))
      .querySelector('a[href^="/admin/lager/"]')?.getAttribute('href')`);
    assert.ok(lager, "Lager im Cockpit");
    await geh(lager + "?schritt=fotos");
    await hydriert("#lager-fotos");
    assert.equal(await js("!!document.querySelector('#archivfotos')"), false, "kein Archiv-Upload bei neuen Lagern");
    const editor = lager + "?schritt=datum";
    await geh(editor);
    await hydriert("#lager-titel");
    const vorschau = () => js(`document.querySelector('a[target="_blank"][href^="/lager/"]').getAttribute("href")`);
    const gespeichert = await vorschau();
    await ersetzen("#lager-jahr", "2099");
    assert.equal(await vorschau(), gespeichert, "Vorschau verwendet den gespeicherten Stand");
    // Ungespeichert auf einen anderen Reiter: eine Rückfrage, «Abbrechen» behält Seite und Eingabe.
    dialogAntwort = false;
    const fragen = dialoge.length;
    await klick("Dokumente", 'nav[aria-label="Bereiche des Lagers"] a');
    await sleep(400);
    dialogAntwort = true;
    assert.equal(dialoge.length, fragen + 1, "eine Rückfrage");
    assert.deepEqual(await js("[location.pathname, document.querySelector('#lager-jahr').value]"), [lager, "2099"]);
    await klick("Abbrechen", "main button");
    assert.ok(await bis(() => js("!document.querySelector('#lager-jahr')")), "Abbrechen klappt zu");
    await klick("Datum und Infos: Ändern", "main button");
    assert.equal(await js("document.querySelector('#lager-jahr').value === '2099'"), false, "verworfen");
    const alt = await js("document.querySelector('#lager-titel').value");
    await ersetzen("#lager-titel", `${alt} E2E`);
    await abschnittSpeichern();
    // Zuklappen und neuer Stand gehören zusammen: Sofort wieder geöffnet, steht der neue Titel da.
    await klick("Datum und Infos: Ändern", "main button");
    assert.equal(await js("document.querySelector('#lager-titel').value"), `${alt} E2E`, "gleich nach dem Speichern");
    await geh(gespeichert);
    assert.ok(await bis(() => js("document.title.includes(' E2E') && document.querySelector('main').innerText.includes(' E2E')")), "Titel auf der Seite und im Browser-Tab");
    if (gespeichert.includes("?vorschau=1")) {
      const gast = await fetch(BASIS + gespeichert);
      assert.equal(gast.status, 404);
      assert.doesNotMatch(await gast.text(), / E2E/, "Gast sieht auch im Browser-Tab keinen Entwurfstitel");
    }
    assert.ok(await bis(async () => { await geh(editor); return (await js("document.querySelector('#lager-titel')?.value")) === `${alt} E2E`; }, 15000), "gespeichert");
    await hydriert("#lager-titel");
    await ersetzen("#lager-titel", alt);
    await abschnittSpeichern();
    assert.ok(await bis(async () => { await geh(editor); return (await js("document.querySelector('#lager-titel')?.value")) === alt; }, 15000), "zurück");
  });

  const rhythmus = () => js("document.querySelector('#backup-rhythmus')?.value");
  const rhythmusAendern = () => js(`(() => {
    const auswahl = document.querySelector("#backup-rhythmus");
    auswahl.value = auswahl.value === "woechentlich" ? "taeglich" : "woechentlich";
    auswahl.dispatchEvent(new Event("change", { bubbles: true }));
    return auswahl.value;
  })()`);

  await pruefe("Manuelles Backup erscheint in der Liste und behält den ungespeicherten Zeitplan", async () => {
    await geh("/admin/backups");
    // Knopf und Liste erscheinen erst, wenn der Stand geladen ist; davor steht schon ein anderer Knopf.
    assert.ok(await bis(() => js("[...document.querySelectorAll('main button')].some((b) => b.textContent.trim() === 'Jetzt sichern')")), "Backups geladen");
    const vorher = await js("document.querySelectorAll('main li').length");
    const entwurf = await rhythmusAendern();
    await klick("Jetzt sichern");
    assert.ok(await bis(async () => (await js("document.querySelectorAll('main li').length")) > vorher, 60000), "neues Backup");
    assert.equal(await rhythmus(), entwurf);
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
    const gesichert = await rhythmus();
    assert.notEqual(await rhythmusAendern(), gesichert);
    await js("[...document.querySelector('main ul li').querySelectorAll('button')].find((b) => b.textContent.trim() === 'Wiederherstellen').click()");
    assert.ok(await bis(() => js("!!document.querySelector('[role=dialog]')")), "Rückfrage");
    await klick("Wiederherstellen", "[role=dialog] button");
    assert.ok(await bis(async () => /Wiederhergestellt\. Die Website zeigt jetzt diesen Stand/.test(await text()), 90000), "Meldung «Wiederhergestellt»");
    assert.ok(await bis(async () => /Vor Wiederherstellung/.test(await text()), 10000), "Sicherheitsbackup in der Liste");
    assert.equal(await rhythmus(), gesichert, "Zeitplan aus dem wiederhergestellten Backup");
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
    await hydriert("nav[aria-label=Zeitraum] a");
    const titel = await js("[...document.querySelectorAll('main h2')].map((h) => h.textContent)");
    for (const t of ["Aktivität", "Letzte 48 Stunden", "Saisonvergleich", "Besuchszeiten", "Geräte", "Seiten", "Herkunft", "Systeme", "Länder", "Aufbewahrung"]) {
      assert.ok(titel.includes(t), t);
    }
    assert.ok(titel.some((t) => t.startsWith("Dokumente")), "Dokumente des Lagers");
    assert.ok((await text()).includes("Bluewin Mail"), "Webmail über die Passwortabfrage erkannt");
    assert.ok(Number(await js("document.querySelector('dl dd').textContent")) >= 1, "mindestens ein Besucher (dieser Test)");
    // Saison-Knöpfe hängen nicht vom gewählten Zeitraum ab; genau ein Knopf ist gewählt.
    const saisons = () => js("[...document.querySelectorAll('[role=group][aria-label=Saison] a')].map((a) => a.textContent).join(',')");
    const erwartet = await saisons();
    assert.ok(erwartet.length >= 7, `Saison-Knöpfe: ${erwartet}`);
    for (const label of ["24 Std.", "48 Std.", "7 Tage", "30 Tage", "12 Monate", "Alle", erwartet.split(",")[0]]) {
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
    // Ein Lager mit Datum: nur dort lassen sich Anmeldungen erfassen (Niveau, An- und Abreise).
    const editor = await (async () => { await geh("/admin/lager"); return `${await js("[...document.querySelectorAll('main li')].find((li) => !li.textContent.includes('noch nicht erfasst')).querySelector('a[href^=\"/admin/lager/\"]').getAttribute('href')")}/anmeldungen/neu`; })();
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
        if (seite.endsWith("/neu")) {
          await hydriert("main label input");
          await klick("Nur teilweise", "main label");
          assert.ok(await bis(() => js("!!document.querySelector('main select')")), "An- und Abreise");
        }
        const felder = await auswahlfelder();
        assert.ok(felder.length, `${seite}: kein Auswahlfeld`);
        for (const f of felder) {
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
    // Klicken, bis die Abmeldung greift: «Abmelden» ist erst bereit, wenn die Anmeldung im Browser geladen ist.
    assert.ok(await bis(async () => (await pfad()).startsWith("/login") || (await klick("Abmelden").then(() => sleep(500)).then(() => false))), "zum Login");
    assert.equal(await status("/admin"), "umleitung");
  });
} catch (e) {
  fehler.push(`Abbruch: ${e.message}`);
  log("✘ Abbruch:", e.message);
} finally {
  await b.schliessen();
}
log(fehler.length ? `\n${fehler.length} FEHLER:\n- ${fehler.join("\n- ")}` : "\nALLE TESTS BESTANDEN");
process.exitCode = fehler.length ? 1 : 0;
