import { test } from "node:test";
import assert from "node:assert/strict";
import {
  besucherHash,
  DIREKT,
  geraet,
  herkunft,
  herkunftIcon,
  istBot,
  regionName,
  aeltesteSaison,
  langzeit,
  letzte48,
  tagesnamen,
  montag,
  anteile,
  heatmap,
  saisonKurven,
  vergleichsZeitraum,
  vergleichbarkeit,
  veraenderung,
  saisonJahr,
  saisonName,
  saisons,
  seitenName,
  standort,
  system,
  verlauf,
  zeitraum,
  zaehltDownload,
  zuerichTag,
} from "./statistik.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const ANDROID_TABLET = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

test("istBot: Vorschauen, Crawler und Skripte ja, Browser und In-App-Browser nein", () => {
  for (const ua of [
    "",
    "WhatsApp/2.24.1 A",
    "facebookexternalhit/1.1 Facebot Twitterbot/1.0", // iMessage-Vorschau
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) SkypeUriPreview Preview/0.5",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36",
    "curl/8.7.1",
    "python-requests/2.32",
    "Microsoft Office Existence Discovery",
  ]) assert.equal(istBot(ua), true, ua);
  for (const ua of [IPHONE, ANDROID, IPAD, WINDOWS, MAC, `${IPHONE} Instagram 350.0`, `${IPHONE} [FBAN/FBIOS;FBAV/490.0]`]) {
    assert.equal(istBot(ua), false, ua);
  }
});

test("geraet und system aus der Browserkennung", () => {
  assert.deepEqual([geraet(IPHONE), system(IPHONE)], ["handy", "iOS"]);
  assert.deepEqual([geraet(ANDROID), system(ANDROID)], ["handy", "Android"]);
  assert.deepEqual([geraet(ANDROID_TABLET), system(ANDROID_TABLET)], ["tablet", "Android"]);
  assert.deepEqual([geraet(IPAD), system(IPAD)], ["tablet", "iOS"]);
  assert.deepEqual([geraet(WINDOWS), system(WINDOWS)], ["computer", "Windows"]);
  assert.deepEqual([geraet(MAC), system(MAC)], ["computer", "macOS"]);
});

test("herkunft: direkt, eigene Seite, Suchmaschinen, WhatsApp, Webmail, unbekannte Domain", () => {
  const host = "fitundfun.marcstaeuble.ch";
  assert.equal(herkunft("", host), DIREKT);
  assert.equal(herkunft(null, host), DIREKT);
  assert.equal(herkunft("kein url", host), DIREKT);
  assert.equal(herkunft("https://fitundfun.marcstaeuble.ch/lager/2027", host), "");
  assert.equal(herkunft("http://localhost:3100/lager/2027", "localhost:3100"), "");
  assert.equal(herkunft("https://www.google.ch/", host), "Google");
  assert.equal(herkunft("https://mail.google.com/mail/u/0/", host), "Gmail");
  assert.equal(herkunft("https://outlook.live.com/", host), "Outlook");
  assert.equal(herkunft("https://mail.firma.ch/", host), "E-Mail");
  assert.equal(herkunft("https://teams.public.onecdn.static.microsoft/", host), "Microsoft Teams");
  assert.equal(herkunft("android-app://com.whatsapp/", host), "WhatsApp");
  assert.equal(herkunft("android-app://com.google.android.gm/", host), "Gmail");
  assert.equal(herkunft("https://l.facebook.com/", host), "Facebook");
  assert.equal(herkunft("https://www.skiclub-beispiel.ch/links", host), "skiclub-beispiel.ch");
  assert.equal(herkunftIcon("Gmail"), "/icons/gmail.svg");
  assert.equal(herkunftIcon("Outlook"), "https://icons.duckduckgo.com/ip3/outlook.com.ico");
  assert.equal(herkunftIcon("skiclub-beispiel.ch"), "https://icons.duckduckgo.com/ip3/skiclub-beispiel.ch.ico");
  assert.equal(herkunftIcon(DIREKT), null);
  assert.equal(herkunftIcon("E-Mail"), null);
  assert.equal(herkunftIcon("<script>"), null);
  // Frei wählbarer Referrer darf keine Eigenschaft von Object.prototype treffen (Seite stürzte ab).
  for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty"]) assert.equal(herkunftIcon(name), null, name);
  assert.equal(herkunft("https://constructor/", host), "constructor");
  assert.equal(regionName("CH-constructor"), "Schweiz (constructor)");
});

test("zuerichTag: Schweizer Kalendertag über Jahreswechsel und Zeitumstellung", () => {
  assert.equal(zuerichTag(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
  assert.equal(zuerichTag(new Date("2027-03-27T22:30:00Z")), "2027-03-27"); // vor der Sommerzeit: 23:30
  assert.equal(zuerichTag(new Date("2027-03-28T22:30:00Z")), "2027-03-29"); // Sommerzeit: 00:30
});

test("besucherHash: gleich mit gleichem Salz (über Tage), anders mit anderem Salz oder anderer IP", () => {
  const a = besucherHash("salz-2026", "203.0.113.7", IPHONE);
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(besucherHash("salz-2026", "203.0.113.7", IPHONE), a, "dieselbe Person, ganze Saison");
  assert.notEqual(besucherHash("salz-2026", "203.0.113.8", IPHONE), a);
  assert.notEqual(besucherHash("salz-2027", "203.0.113.7", IPHONE), a, "neue Saison: nicht verknüpfbar");
});

test("zaehltDownload: nur GET, ohne Range oder ab Byte 0", () => {
  assert.equal(zaehltDownload("GET", null), true);
  assert.equal(zaehltDownload("GET", "bytes=0-"), true);
  assert.equal(zaehltDownload("GET", "bytes=0-1023"), true);
  assert.equal(zaehltDownload("GET", "bytes=65536-"), false);
  assert.equal(zaehltDownload("HEAD", null), false);
});

test("zeitraum: gleitend bis heute, Saisons 1. Oktober bis 30. September, Unbekanntes = 30 Tage", () => {
  assert.deepEqual(zeitraum("7", "2027-01-10"), { key: "7", von: "2027-01-04", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("30", "2027-03-01"), { key: "30", von: "2027-01-31", bis: "2027-03-01" });
  assert.deepEqual(zeitraum("12m", "2027-01-10"), { key: "12m", von: "2026-01-11", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("saison-2025", "2027-01-10"), { key: "saison-2025", von: "2025-10-01", bis: "2026-09-30" });
  assert.deepEqual(zeitraum("saison-2026", "2027-01-10"), { key: "saison-2026", von: "2026-10-01", bis: "2027-01-10" });
  assert.deepEqual(zeitraum("saison", "2026-10-01"), { key: "saison-2026", von: "2026-10-01", bis: "2026-10-01" });
  assert.deepEqual(zeitraum("saison", "2026-09-30"), { key: "saison-2025", von: "2025-10-01", bis: "2026-09-30" });
  for (const falsch of [undefined, "", "saison-2027", "saison-1999", "saison-abcd", "90"]) {
    assert.equal(zeitraum(falsch, "2027-01-10").key, "30", String(falsch));
  }
});

test("saisonJahr, saisonName und saisons: neueste zuerst, ab dem ältesten Eintrag", () => {
  assert.equal(saisonJahr("2026-09-30"), 2025);
  assert.equal(saisonJahr("2026-10-01"), 2026);
  assert.equal(saisonName(2026), "2026/27");
  assert.equal(saisonName(2099), "2099/00");
  assert.deepEqual(saisons("2024-11-13", "2027-01-10"), [2026, 2025, 2024]);
  assert.deepEqual(saisons("2026-11-13", "2027-01-10"), [2026]);
  assert.deepEqual(saisons("", "2027-01-10"), [2026], "ohne Daten nur die laufende");
});

test("aeltesteSaison: ganze Saisons, Standard 2 abgeschlossene, unbegrenzt = null", () => {
  assert.equal(aeltesteSaison("", "2027-01-10"), 2024);
  assert.equal(aeltesteSaison(undefined, "2027-09-30"), 2024, "Ende der Saison: 2024/25 und 2025/26 vollständig");
  assert.equal(aeltesteSaison("", "2027-10-01"), 2025);
  assert.equal(aeltesteSaison("1", "2027-01-10"), 2025);
  assert.equal(aeltesteSaison("5", "2027-01-10"), 2021);
  assert.equal(aeltesteSaison("unbegrenzt", "2027-01-10"), null);
});

test("verlauf: Lücken mit 0 füllen; über 60 Tage Wochen ab Montag", () => {
  const tage = [
    { tag: "2027-01-05", besucher: 3, downloads: 1 },
    { tag: "2027-01-07", besucher: 2, downloads: 4 },
  ];
  const kurz = verlauf(tage, "2027-01-04", "2027-01-10");
  assert.equal(kurz.length, 7);
  assert.deepEqual(kurz.map((b) => b.besucher), [0, 3, 0, 2, 0, 0, 0]);

  const lang = verlauf(tage, "2026-10-01", "2027-01-10"); // Do bis So: 102 Tage
  assert.equal(lang[0].von, "2026-10-01");
  assert.equal(lang[0].bis, "2026-10-04"); // erste, angebrochene Woche bis Sonntag
  assert.equal(lang[1].von, "2026-10-05"); // Montag
  const woche = lang.find((b) => b.von === "2027-01-04");
  assert.deepEqual(woche, { von: "2027-01-04", bis: "2027-01-10", besucher: 5, seitenaufrufe: 0, downloads: 5, freischaltungen: 0, handy: 0 });
  assert.equal(lang.reduce((s, b) => s + b.downloads, 0), 5);
});

test("seitenName: bekannte Seiten und Lagerjahre lesbar, sonst der Pfad", () => {
  assert.equal(seitenName("/"), "Startseite");
  assert.equal(seitenName("/lager/2027"), "Lager 2027");
  assert.equal(seitenName("/unbekannt"), "/unbekannt");
});

test("standort: Land und Kanton aus den Cloudflare-Headern, unbekannt und Tor leer", () => {
  const h = (werte: Record<string, string>) => new Headers(werte);
  assert.deepEqual(standort(h({ "cf-ipcountry": "CH", "cf-region-code": "GR" })), { land: "CH", region: "CH-GR" });
  assert.deepEqual(standort(h({ "cf-ipcountry": "DE" })), { land: "DE", region: "" });
  assert.deepEqual(standort(h({ "cf-ipcountry": "XX", "cf-region-code": "ZH" })), { land: "", region: "" });
  assert.deepEqual(standort(h({ "cf-ipcountry": "T1" })), { land: "", region: "" });
  assert.deepEqual(standort(h({ "cf-ipcountry": "CH", "cf-region-code": "<script>" })), { land: "CH", region: "" });
  assert.deepEqual(standort(h({})), { land: "", region: "" });
  assert.equal(regionName("CH-ZH"), "Zürich");
  assert.equal(regionName("DE-BY"), "Deutschland (BY)");
});

test("zeitraum: «Alle» bis heute, Beginn vor allen Daten", () => {
  assert.deepEqual(zeitraum("alle", "2026-12-08"), { key: "alle", von: "2000-01-01", bis: "2026-12-08" });
});

test("vergleichsZeitraum: Saison mit Vorsaison bis zum gleichen Tag, sonst gleich lang davor", () => {
  assert.deepEqual(vergleichsZeitraum({ key: "saison-2026", von: "2026-10-01", bis: "2027-01-10" }), { key: "saison-2025", von: "2025-10-01", bis: "2026-01-10", label: "Vorsaison 2025/26" });
  assert.deepEqual(vergleichsZeitraum({ key: "saison-2024", von: "2024-10-01", bis: "2025-09-30" }), { key: "saison-2023", von: "2023-10-01", bis: "2024-09-29", label: "Vorsaison 2023/24" }, "Schaltjahr: 365 Tage ab 1.10.");
  assert.deepEqual(vergleichsZeitraum({ key: "30", von: "2026-12-12", bis: "2027-01-10" }), { key: "vorher", von: "2026-11-12", bis: "2026-12-11", label: "30 Tage davor" });
  assert.equal(vergleichsZeitraum({ key: "1", von: "2027-01-10", bis: "2027-01-10" }).label, "Vortag");
});

test("vergleichbarkeit: Besucher pro Woche erst nach der Umstellung aufs Saison-Salz vergleichen, pro Tag immer", () => {
  const ab = "2026-01-01";
  const mitte = zeitraum("saison-2025", "2026-12-08");
  // Umstellung mitten in der Saison: pro Woche ohne Vergleich (Kachel und Linie), mit Erklärung.
  assert.deepEqual(vergleichbarkeit(ab, mitte, vergleichsZeitraum(mitte), true, true), {
    besucher: false,
    linie: false,
    hinweis: " Bis 1. Jan. 2026 zählte dieselbe Person an jedem Tag neu, die Wochen davor sind darum höher; darum noch ohne Vergleich.",
  });
  // Saison ganz nach der Umstellung, Vorsaison nicht: nur «ohne Vergleich».
  const danach = zeitraum("saison-2026", "2026-12-08");
  assert.deepEqual(vergleichbarkeit(ab, danach, vergleichsZeitraum(danach), true, true), {
    besucher: false,
    linie: false,
    hinweis: " Bis 1. Jan. 2026 zählte dieselbe Person an jedem Tag neu; darum noch ohne Vergleich.",
  });
  // Pro Tag über die Umstellung hinweg: Linie bleibt (Personen pro Tag), die Summe in der Kachel nicht.
  const tage = zeitraum("30", "2026-01-10");
  assert.deepEqual(vergleichbarkeit(ab, tage, vergleichsZeitraum(tage), false, true), { besucher: false, linie: true, hinweis: "" });
  // Beide Perioden nach der Umstellung: alles vergleichbar.
  const spaeter = zeitraum("saison-2027", "2028-03-01");
  assert.deepEqual(vergleichbarkeit(ab, spaeter, vergleichsZeitraum(spaeter), true, true), { besucher: true, linie: true, hinweis: "" });
  // Ohne Daten der Vorperiode keine Linie; ohne Umstellungsdatum nie ein Besucher-Vergleich.
  assert.equal(vergleichbarkeit(ab, spaeter, vergleichsZeitraum(spaeter), true, false).linie, false);
  assert.deepEqual(vergleichbarkeit("", mitte, vergleichsZeitraum(mitte), true, true), { besucher: false, linie: false, hinweis: "" });
});

test("veraenderung und anteile", () => {
  assert.equal(veraenderung(120, 100), 20);
  assert.equal(veraenderung(50, 100), -50);
  assert.equal(veraenderung(5, 0), null);
  assert.deepEqual(anteile([1, 1, 1]), [34, 33, 33]);
  assert.equal(anteile([7, 2, 1]).reduce((a, b) => a + b), 100);
  assert.deepEqual(anteile([0, 0]), [0, 0]);
});

test("saisonKurven: kumuliert je Saison, ausgerichtet auf den Lagerbeginn", () => {
  const tage = [
    { tag: "2025-12-01", besucher: 1, downloads: 2 },
    { tag: "2026-01-10", besucher: 1, downloads: 3 },
    { tag: "2026-12-01", besucher: 1, downloads: 4 },
  ];
  const kurven = saisonKurven(tage, { 2025: "2026-01-17" }, "downloads", "2026-12-05");
  assert.deepEqual(kurven.map((k) => k.jahr), [2026, 2025]);
  const k25 = kurven[1];
  assert.equal(k25.amLager, true);
  assert.deepEqual(k25.punkte.find((p) => p.tag === "2026-01-17"), { x: 0, y: 5, tag: "2026-01-17" });
  assert.equal(k25.punkte.at(-1)?.tag, "2026-09-30");
  assert.equal(kurven[0].amLager, false);
  assert.deepEqual(kurven[0].punkte.at(-1), { x: 65, y: 4, tag: "2026-12-05" }, "ohne Lager: ab 1. Oktober, bis heute");
});

test("heatmap: Schweizer Stunde im Winter (+1) und Sommer (+2), Montag = 0", () => {
  const r = heatmap([
    { tag: "2027-01-11", stunde: 18, besucher: 3 }, // Montag 19 Uhr
    { tag: "2027-07-12", stunde: 18, besucher: 2 }, // Montag 20 Uhr (Sommerzeit)
    { tag: "2027-01-17", stunde: 23, besucher: 1 }, // Sonntag 0 Uhr (Schweizer Datum)
  ]);
  assert.equal(r[0][19], 3);
  assert.equal(r[0][20], 2);
  assert.equal(r[6][0], 1);
  assert.equal(r.flat().reduce((a, b) => a + b), 6);
});

test("montag und langzeit: Tage bis 60, darüber Wochen mit eindeutigen Besuchern der Woche", () => {
  assert.equal(montag("2026-12-08"), "2026-12-07");
  assert.equal(montag("2026-12-13"), "2026-12-07");
  assert.equal(montag("2026-12-14"), "2026-12-14");
  const tage = [{ tag: "2026-12-08", besucher: 3, downloads: 1 }, { tag: "2026-12-09", besucher: 3, downloads: 0 }];
  const kurz = langzeit({ tage, wochen: [] }, "2026-12-07", "2026-12-13");
  assert.deepEqual(kurz.map((p) => p.besucher), [0, 3, 3, 0, 0, 0, 0]);
  // Dieselben 3 Personen an zwei Tagen: Woche zählt 3, nicht 6.
  const lang = langzeit({ tage, wochen: [{ montag: "2026-12-07", besucher: 3, downloads: 1 }] }, "2026-10-01", "2026-12-13");
  assert.deepEqual(lang.find((p) => p.von === "2026-12-07"), { von: "2026-12-07", bis: "2026-12-13", besucher: 3, downloads: 1 });
});

test("tagesnamen: zu jeder Stunde «Heute», nie zwei Namen (oder Name und «jetzt») näher als 12 Stunden", () => {
  for (let h = 0; h < 24; h++) {
    for (const monat of [0, 6]) {
      const { namen, jetzt } = tagesnamen(letzte48([], new Date(Date.UTC(2026, monat, 8, h, 30))));
      const wann = `${h}:30 UTC, Monat ${monat + 1}`;
      assert.equal(namen.at(-1)?.name, "Heute", wann);
      assert.ok(namen.some((n) => n.name === "Gestern"), wann);
      assert.equal(jetzt, !namen.at(-1)!.rechts, `${wann}: entweder «jetzt» oder «Heute» rechts`);
      namen.forEach((n, i) => {
        if (!n.rechts) assert.ok((namen[i + 1]?.von ?? 48) - n.von >= 12, `${wann}: ${n.name} zu knapp`);
      });
    }
  }
});

test("letzte48: 48 Stunden bis jetzt, Schweizer Zeit, «Heute»/«Gestern», Werte an der richtigen Stunde", () => {
  const jetzt = new Date("2026-12-08T13:20:00Z"); // 14:20 Uhr in Zürich
  const s = letzte48([{ stunde: "2026-12-08 13", besucher: 4, downloads: 1 }, { stunde: "2026-12-07 23", besucher: 2, downloads: 0 }], jetzt);
  assert.equal(s.length, 48);
  assert.deepEqual(s.at(-1), { tag: "2026-12-08", stunde: 14, tagName: "Heute", label: "Heute 14–15 Uhr", besucher: 4, downloads: 1 });
  assert.equal(s.find((x) => x.besucher === 2)?.label, "Heute 0–1 Uhr", "23 UTC = 0 Uhr Schweizer Zeit");
  assert.equal(s[0].label, "Vorgestern 15–16 Uhr");
  assert.equal(s.filter((x) => x.tagName === "Gestern").length, 24);
});
