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
});

test("zuerichTag: Schweizer Kalendertag über Jahreswechsel und Zeitumstellung", () => {
  assert.equal(zuerichTag(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
  assert.equal(zuerichTag(new Date("2027-03-27T22:30:00Z")), "2027-03-27"); // vor der Sommerzeit: 23:30
  assert.equal(zuerichTag(new Date("2027-03-28T22:30:00Z")), "2027-03-29"); // Sommerzeit: 00:30
});

test("besucherHash: gleich am selben Tag, anders am nächsten, 16 Hex-Zeichen", () => {
  const a = besucherHash("203.0.113.7", IPHONE, "2027-01-10");
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(besucherHash("203.0.113.7", IPHONE, "2027-01-10"), a);
  assert.notEqual(besucherHash("203.0.113.8", IPHONE, "2027-01-10"), a);
  assert.notEqual(besucherHash("203.0.113.7", IPHONE, "2027-01-11"), besucherHash("203.0.113.7", IPHONE, "2027-01-10"));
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
  assert.deepEqual(woche, { von: "2027-01-04", bis: "2027-01-10", besucher: 5, downloads: 5 });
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
