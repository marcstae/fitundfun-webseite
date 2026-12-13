import { test } from "node:test";
import assert from "node:assert/strict";
import { langzeit, letzte48, tagesnamen, anteile, heatmap, saisonKurven, verlauf } from "../features/statistik/auswertung.ts";
import { besucheGruppieren, ereignisZeilen, haushalte } from "../features/statistik/besucher.ts";
import { anschluss, besucherHash, geraet, istBot, standort, system, zaehltDownload } from "../features/statistik/erfassung.ts";
import {
  geraetText,
  geraetName,
  herkunftOrt,
  personTitel,
  jahreText,
  ortText,
  passwortText,
  zeitspanne,
  regionName,
  seitenName,
} from "../features/statistik/formatierung.ts";
import { browser, DIREKT, herkunft, herkunftIcon } from "../features/statistik/herkunft.ts";
import {
  anbieter,
  hinweise,
  hinweisListe,
  hinweisStand,
  ratenHinweise,
  wochenHinweise,
  gruende,
  dafuer,
  einschaetzung,
  wochenText,
} from "../features/statistik/hinweise.ts";
import {
  aeltesteSaison,
  montag,
  vergleichsZeitraum,
  vergleichbarkeit,
  veraenderung,
  saisonJahr,
  saisonName,
  saisons,
  zeitraum,
  zuerichTag,
} from "../features/statistik/zeitraum.ts";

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
  const host = "fitund.fun";
  assert.equal(herkunft("", host), DIREKT);
  assert.equal(herkunft(null, host), DIREKT);
  assert.equal(herkunft("kein url", host), DIREKT);
  assert.equal(herkunft("https://fitund.fun/lager/2027", host), "");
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

test("anschluss: IP, Ort (UTF-8 aus Latin-1 zurück) und Netz aus den Cloudflare-Headern, Ungültiges leer", () => {
  const h = (werte: Record<string, string>) => new Headers(werte);
  // Node liest Header-Bytes als Latin-1: «Zürich» kommt als «ZÃ¼rich» an.
  const zuerich = Buffer.from("Zürich", "utf8").toString("latin1");
  assert.deepEqual(anschluss(h({ "cf-connecting-ip": "195.49.22.144", "cf-ipcity": "Frauenfeld", "x-client-asn": "1836" })), { ip: "195.49.22.144", ort: "Frauenfeld", asn: "1836" });
  assert.deepEqual(anschluss(h({ "cf-connecting-ip": "2001:db8::1", "cf-ipcity": zuerich })), { ip: "2001:db8::1", ort: "Zürich", asn: "" });
  assert.deepEqual(anschluss(h({ "cf-connecting-ip": "<x>", "x-client-asn": "AS1836" })), { ip: "", ort: "", asn: "" });
  assert.deepEqual(anschluss(h({ "x-client-asn": "0" })), { ip: "", ort: "", asn: "" });
});

test("anbieter und browser: bekannte Netze mit Namen, sonst AS-Nummer; Browser mit Hauptversion", () => {
  assert.equal(anbieter("1836"), "green.ch");
  assert.equal(anbieter("6730"), "Sunrise");
  assert.equal(anbieter("64512"), "AS64512");
  assert.equal(anbieter(""), "");
  assert.equal(anbieter("constructor"), "ASconstructor");
  const EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0";
  assert.equal(browser(EDGE), "Microsoft Edge 158");
  assert.equal(browser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"), "Google Chrome 158");
  assert.equal(browser(IPHONE), "Safari 18");
  assert.equal(browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox 133");
  assert.equal(browser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1"), "Google Chrome 131");
  assert.equal(browser(""), "");
});

test("hinweise: erst ab den Grenzen; der Fall vom 10.12.2026 gibt einen Hinweis", () => {
  const normal = { fehlversuche: 2, freischaltungen: 1, jahre: "2026,2025", proMinute: 9, asn: "3303", land: "CH" };
  assert.deepEqual(hinweise(normal), []);
  assert.deepEqual(hinweise({ ...normal, land: "" }), [], "ohne Land (alte Einträge) nicht auffällig");
  // 13 Dokumente aus 11 Lagerjahren, Lagerpasswort beim ersten Versuch richtig, von Hand (höchstens 6 in 59 s).
  const vorfall = { fehlversuche: 0, freischaltungen: 1, jahre: "2026,2025,2023,2024,2022,2020,2019,2018,2017,2016,2015", proMinute: 6, asn: "1836", land: "CH" };
  assert.deepEqual(hinweise(vorfall), ["Dokumente aus 11 Lagerjahren"]);
  assert.deepEqual(hinweise({ fehlversuche: 3, freischaltungen: 0, jahre: "", proMinute: 10, asn: "24940", land: "DE" }), [
    "3 falsche Lagerpasswörter",
    "10 Dokumente in einer Minute",
    "Rechenzentrum (Hetzner)",
    "aus Deutschland",
  ]);
});

test("passwortText und jahreText", () => {
  assert.equal(passwortText({ freischaltungen: 1, fehlversuche: 0, dokumente: 1 }), "richtig, ohne Fehlversuch");
  assert.equal(passwortText({ freischaltungen: 1, fehlversuche: 1, dokumente: 1 }), "richtig, 1 Fehlversuch");
  assert.equal(passwortText({ freischaltungen: 0, fehlversuche: 4, dokumente: 0 }), "nie richtig, 4 Fehlversuche");
  assert.equal(passwortText({ freischaltungen: 0, fehlversuche: 0, dokumente: 2 }), "schon freigeschaltet");
  assert.equal(passwortText({ freischaltungen: 0, fehlversuche: 0, dokumente: 0 }), "nicht eingegeben", "nur Öffentliches geladen (Befund 2)");
  assert.equal(jahreText("2026,2025,2023,2024,2022,2020,2019,2018,2017,2016,2015"), "2015–2020, 2022–2026");
  assert.equal(jahreText("2027"), "2027");
  assert.equal(jahreText(""), "");
});

test("ortText, geraetText und zeitspanne (Schweizer Zeit)", () => {
  assert.equal(ortText({ ort: "Frauenfeld", region: "CH-TG", land: "CH" }), "Frauenfeld, Thurgau");
  assert.equal(ortText({ ort: "", region: "CH-ZH", land: "CH" }), "Zürich");
  assert.equal(ortText({ ort: "Zürich", region: "CH-ZH", land: "CH" }), "Zürich");
  assert.equal(ortText({ ort: "", region: "", land: "AT" }), "Österreich");
  assert.equal(ortText({ ort: "", region: "", land: "" }), "");
  assert.equal(geraetText({ geraet: "computer", system: "Windows", ua: "Mozilla/5.0 (Windows NT 10.0) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0" }), "Computer · Windows · Microsoft Edge 158");
  assert.equal(geraetText({ geraet: "handy", system: "iOS", ua: "" }), "Handy · iOS");
  assert.equal(zeitspanne("2026-12-10 14:01:41.227Z", "2026-12-10 14:49:53.000Z"), "10. Dez. 15:01–15:49");
  assert.equal(zeitspanne("2026-12-08 20:44:24.026Z", "2026-12-10 14:49:53.000Z"), "8. Dez. 21:44 – 10. Dez. 15:49");
  assert.equal(zeitspanne("2026-07-01 08:00:00.000Z", "2026-07-01 08:00:30.000Z"), "1. Juli 10:00");
});

test("wochenHinweise: doppelt so viel wie der Median der Wochen davor und 100 mehr; Lücken zählen als 0", () => {
  const w = (montag: string, seitenaufrufe: number) => ({ montag, seitenaufrufe, besucher: 0 });
  // Echte Wochen bis 10.12.2026: 447 gegen Median 52 (312, 52, 24; die angebrochene erste Woche zählt nicht).
  const echt = [w("2026-11-09", 260), w("2026-11-16", 312), w("2026-11-23", 52), w("2026-11-30", 24), w("2026-12-07", 447)];
  assert.deepEqual(wochenHinweise(echt, "2026-12-10").map((h) => [h.woche.montag, h.ueblich]), [["2026-12-07", 52]]);
  assert.deepEqual(wochenHinweise([w("2026-11-09", 10), w("2026-11-16", 30), w("2026-11-23", 115)], "2026-11-23"), [], "unter 100 mehr: kein Hinweis");
  assert.deepEqual(wochenHinweise([w("2026-11-09", 500), w("2026-11-16", 400), w("2026-11-30", 900)], "2026-11-30").map((h) => h.ueblich), [200], "Lücke = 0");
  // Befund 8: Aufzeichnung beginnt an einem Freitag (20), dann normale Wochen 300 und 330: kein Hinweis.
  assert.deepEqual(wochenHinweise([w("2026-11-09", 20), w("2026-11-16", 300), w("2026-11-23", 330)], "2026-11-29"), []);
  assert.deepEqual(wochenHinweise([w("2026-11-16", 50), w("2026-11-23", 400)], "2026-11-23"), [], "erst ab 2 Wochen Vorlauf");
});

test("hinweisListe: offen und gesehen; Person nach neuer Aktivität wieder offen, Woche bleibt gesehen", () => {
  const person = (besucher: string, letzter: string, jahre: string) =>
    ({ besucher, letzter, jahre, fehlversuche: 0, proMinute: 0, asn: "", land: "CH" }) as unknown as Parameters<typeof hinweisListe>[0][number];
  const wochen = [{ montag: "2026-11-09", seitenaufrufe: 50, besucher: 5 }, { montag: "2026-11-16", seitenaufrufe: 60, besucher: 5 }, { montag: "2026-11-23", seitenaufrufe: 55, besucher: 5 }, { montag: "2026-11-30", seitenaufrufe: 300, besucher: 30 }];
  const personen = [person("a", "2026-12-10 14:49:53.000Z", "2015,2016,2017"), person("b", "2026-12-10 15:00:00.000Z", "2026")];
  const gesehen = (schluessel: string, stand: string) => ({ id: schluessel, schluessel, stand, updated: "", wer: "" });

  const ohne = hinweisListe(personen, wochen, [], "2026-12-10");
  assert.deepEqual(ohne.offen.map((h) => h.schluessel), ["person-a", "woche-2026-11-30"], "neueste zuerst, b ohne Hinweis");
  const nachher = hinweisListe(personen, wochen, [gesehen("person-a", "2026-12-10 14:49:53.000Z"), gesehen("woche-2026-11-30", "200")], "2026-12-10");
  assert.deepEqual([nachher.offen.length, nachher.gesehen.map((h) => h.schluessel)], [0, ["person-a", "woche-2026-11-30"]]);
  const neu = hinweisListe([person("a", "2026-12-11 09:00:00.000Z", "2015,2016,2017")], wochen, [gesehen("person-a", "2026-12-10 14:49:53.000Z")], "2026-12-11");
  assert.deepEqual(neu.offen.map((h) => h.schluessel), ["person-a", "woche-2026-11-30"]);
});

test("personTitel: Gerät und Ort statt nur Kanton; ohne Ort der Kanton, im Ausland das Land", () => {
  const p = (geraet: string, system: string, ort: string, region: string, land: string) => ({ geraet, system, ort, region, land });
  assert.equal(personTitel(p("computer", "Windows", "Frauenfeld", "CH-TG", "CH")), "Windows-Computer aus Frauenfeld TG");
  assert.equal(personTitel(p("handy", "iOS", "", "CH-ZH", "CH")), "iPhone aus dem Kanton Zürich");
  assert.equal(personTitel(p("tablet", "Android", "Nürnberg", "DE-BY", "DE")), "Android-Tablet aus Nürnberg (Deutschland)");
  assert.equal(personTitel(p("computer", "macOS", "", "", "CH")), "Mac aus der Schweiz");
  assert.equal(personTitel(p("handy", "Andere", "", "", "")), "Handy");
  assert.equal(geraetName({ geraet: "tablet", system: "iOS" }), "iPad");
  assert.equal(herkunftOrt({ ort: "", region: "", land: "AT" }), "aus Österreich");
});

test("gruende und dafuer: verständliche Titel; der Fall vom 10.12.2026 mit allem, was für eine Familie spricht", () => {
  const vorfall = {
    fehlversuche: 0, freischaltungen: 1, dokumente: 13, jahre: "2026,2025,2023,2024,2022,2020,2019,2018,2017,2016,2015",
    proMinute: 6, asn: "1836", land: "CH", einstieg: "/lager/2027", einstiegHerkunft: "Direkt",
  };
  const [g] = gruende(vorfall);
  assert.equal(g.titel, "Geschützte Dokumente aus 11 verschiedenen Lagerjahren geöffnet");
  assert.match(g.text, /aus mehreren Lagerjahren \(2015–2020, 2022–2026\)/);
  assert.deepEqual(dafuer(vorfall), [
    "Kannte das Lagerpasswort, ohne falsche Eingabe",
    "Kam direkt auf «Lager 2027» (/lager/2027), etwa über den Link aus der Lager-Mail",
    "Internetanschluss bei green.ch, wie bei Familien üblich",
  ]);
  // Person 2: über das Sunrise-Webmail, gezielt eine Liste.
  assert.deepEqual(dafuer({ ...vorfall, einstieg: "/", einstiegHerkunft: "appsuite.sunrise.ch", asn: "6730" }).slice(1), [
    "Kam über einen Link in einer E-Mail (appsuite.sunrise.ch)",
    "Internetanschluss bei Sunrise, wie bei Familien üblich",
  ]);
  const rater = { ...vorfall, fehlversuche: 7, freischaltungen: 0, dokumente: 0, jahre: "", asn: "24940", land: "DE", einstieg: "/lager/2026" };
  assert.deepEqual(gruende(rater).map((x) => x.titel), [
    "Lagerpasswort 7-mal falsch eingegeben, nie richtig",
    "Über ein Rechenzentrum (Hetzner) statt über einen Internetanschluss",
    "Aufruf aus Deutschland",
  ]);
  assert.deepEqual(dafuer(rater), ["Kam direkt auf «Lager 2026» (/lager/2026), etwa über den Link aus der Lager-Mail"]);
  assert.equal(wochenText({ montag: "2026-12-07", seitenaufrufe: 447, besucher: 82 }, 156).titel, "Mehr Besuche als üblich in der Woche ab 7. Dez.");
});

test("einschaetzung: Familie ab zwei Zeichen dafür, genauer anschauen bei Raten, Tempo oder Rechenzentrum", () => {
  const basis = { fehlversuche: 0, freischaltungen: 1, dokumente: 13, jahre: "2026,2025,2024", proMinute: 6, asn: "1836", land: "CH", einstieg: "/lager/2027", einstiegHerkunft: "Direkt" };
  assert.equal(einschaetzung(basis), "familie", "viele Lagerjahre, aber Passwort, Mail-Link und Heimanschluss");
  assert.equal(einschaetzung({ ...basis, asn: "24940" }), "anschauen");
  assert.equal(einschaetzung({ ...basis, proMinute: 12 }), "anschauen");
  assert.equal(einschaetzung({ ...basis, fehlversuche: 5, freischaltungen: 0 }), "anschauen");
  assert.equal(einschaetzung({ ...basis, asn: "", einstieg: "/", einstiegHerkunft: "Google" }), "offen", "nur das Passwort spricht dafür");
});

// Befunde aus den Grenzfall-Proben vom 10.12.2026 (Nummern wie im Bericht).
test("Befunde 1, 6, 7, 11, 13, 14: Texte ohne Reihenfolge, Ausland allein, Wieder-neu, Raten über Geräte, Kanton, In-App", () => {
  const person = (x: Partial<Parameters<typeof hinweisListe>[0][number]>) =>
    ({ besucher: "a", erster: "2026-12-10 10:00:00.000Z", letzter: "2026-12-10 10:05:00.000Z", ip: "", ort: "", region: "CH-ZH", land: "CH", asn: "3303", ua: "",
       geraet: "handy", system: "iOS", seiten: 3, freischaltungen: 0, fehlversuche: 0, downloads: 0, dokumente: 0, jahre: "", proMinute: 0, alleDownloads: 0,
       einstieg: "/lager/2027", einstiegHerkunft: "Direkt", einstiegHost: "", einstiegPfad: "", ...x });
  // 1: Die Daten kennen die Reihenfolge nicht.
  assert.equal(gruende(person({ fehlversuche: 3, freischaltungen: 1 }))[0].titel, "Lagerpasswort 3-mal falsch eingegeben, einmal richtig");
  assert.deepEqual(dafuer(person({ fehlversuche: 2, freischaltungen: 1 })).slice(0, 1), ["Kannte das Lagerpasswort (dazu 2 falsche Eingaben)"]);
  // 6: Ferien in Italien allein geben keinen Hinweis, mit einem anderen Grund steht «aus Italien» dabei.
  const ferien = person({ land: "IT", region: "IT-25", asn: "3269", freischaltungen: 1, dokumente: 1, jahre: "2026" });
  assert.equal(hinweisListe([ferien], [], [], "2026-12-10").offen.length, 0);
  const mitJahren = { ...ferien, jahre: "2024,2025,2026" };
  const hinweis = hinweisListe([mitJahren], [], [], "2026-12-10").offen[0];
  assert.ok(hinweis.art === "person");
  assert.deepEqual(hinweis.gruende.map((g) => g.kurz), ["Dokumente aus 3 Lagerjahren", "aus Italien"]);
  // 7: Gesehen bleibt gesehen, bis ein Grund dazukommt oder grösser wird.
  const vorher = person({ jahre: "2015,2016,2017", dokumente: 3, freischaltungen: 1 });
  const gesehen = [{ id: "g", schluessel: "person-a", stand: hinweisStand(vorher), updated: "", wer: "" }];
  assert.equal(hinweisStand(vorher), "j3p0t0r0a0");
  assert.equal(hinweisListe([{ ...vorher, letzter: "2026-12-17 19:00:00.000Z", seiten: 9 }], [], gesehen).offen.length, 0, "nur neue Seiten");
  assert.equal(hinweisListe([{ ...vorher, jahre: "2015,2016,2017,2018" }], [], gesehen).offen.length, 1, "ein Lagerjahr mehr");
  assert.equal(hinweisListe([{ ...vorher, fehlversuche: 4 }], [], gesehen).offen.length, 1, "neuer Grund");
  // 11: Raten über mehrere Geräte: ab 10 falschen von 3 Geräten an einem Tag.
  const tag = (falsch: number, geraete: number) => ({ tag: "2026-12-10", richtig: 2, falsch, geraete, mitRichtig: 0, falschVon: "" });
  assert.equal(ratenHinweise([tag(12, 6)]).length, 1);
  assert.equal(ratenHinweise([tag(9, 6), tag(12, 2)]).length, 0);
  assert.deepEqual(hinweisListe([], [], [], "2026-12-10", [tag(12, 6)]).offen.map((h) => h.schluessel), ["raten-2026-12-10"]);
  // 13 und 14
  assert.equal(herkunftOrt({ ort: "Bern", region: "CH-XX", land: "CH" }), "aus Bern");
  assert.equal(browser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.25.101"), "Instagram-App");
  assert.equal(browser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/343.0.695551749 Mobile/15E148 Safari/604.1"), "Google-App");
});

test("besucheGruppieren, ereignisZeilen und haushalte: eine Zeile je Ereignis, Gleiches direkt hintereinander zusammen, Pausen, Haushalt über die IP", () => {
  const e = (besucher: string, zeit: string, typ: "seite" | "download" | "freischaltung" | "fehlversuch", pfad = "", dokument = "") =>
    ({ besucher, created: `2026-12-10 ${zeit}.000Z`, typ, pfad, sammlung: dokument ? "dokumente_intern" : "", dokument, name: "", jahr: 0, herkunft: "", quelle: "" });
  const tag = [
    e("b", "14:00:00", "seite", "/"),
    e("a", "14:01:00", "seite", "/lager/2027"),
    e("a", "14:01:30", "seite", "/lagerhaus"),
    e("a", "14:03:00", "freischaltung"),
    e("b", "14:05:00", "seite", "/kontakt"),
    e("a", "14:03:01", "download", "", "x"),
    e("a", "14:03:01", "download", "", "x"),
    e("a", "14:03:05", "download", "", "y"),
    e("a", "14:20:00", "seite", "/lager"),
    e("c", "14:30:00", "seite", "/"),
  ];
  const gruppen = besucheGruppieren(tag);
  assert.deepEqual(gruppen.map((g) => [g.besucher, g.ereignisse.length, g.erster.slice(11, 16)]), [["b", 2, "14:00"], ["a", 7, "14:01"], ["c", 1, "14:30"]]);
  assert.deepEqual(
    ereignisZeilen(gruppen[1].ereignisse).map((z) => (z.art === "pause" ? `Pause ${z.minuten}` : `${z.art} ${z.ereignisse.length}`)),
    ["seite 1", "seite 1", "freischaltung 1", "download 2", "download 1", "Pause 17", "seite 1"]
  );
  assert.deepEqual(ereignisZeilen([]), []);
  // Haushalt: zwei Geräte auf derselben Seite bleiben zwei Zeilen (jede mit ihrem Gerät).
  assert.equal(ereignisZeilen([e("a", "14:00:00", "seite", "/"), e("c", "14:00:10", "seite", "/")]).length, 2);
  // a und c teilen IP und Kanton (Haushalt), b ist allein; neueste Aktivität zuerst.
  const info = new Map([["a", { ip: "198.51.100.1", region: "CH-AG" }], ["c", { ip: "198.51.100.1", region: "CH-AG" }], ["b", { ip: "198.51.100.1", region: "CH-ZH" }]]);
  assert.deepEqual(haushalte(gruppen, info).map((h) => [h.mitglieder.map((m) => m.besucher).join("+"), h.ereignisse.length]), [["a+c", 8], ["b", 2]]);
  assert.deepEqual(haushalte(gruppen, new Map()).map((h) => h.mitglieder.length), [1, 1, 1], "ohne IP jede Person allein");
});
