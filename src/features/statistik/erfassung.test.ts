import { test } from "node:test";
import assert from "node:assert/strict";
import { anschluss, besucherHash, erfassen, geraet, istBot, salzVergessen, standort, system, zaehltDownload } from "./erfassung.ts";
import { regionName } from "./formatierung.ts";
import { browser, DIREKT, herkunft, herkunftGruppen, herkunftName } from "./herkunft.ts";
import { verweis } from "./linkquelle.ts";
import { anbieter } from "./hinweise.ts";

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
  assert.equal(herkunft("https://constructor/", host), "constructor");
  assert.equal(regionName("CH-constructor"), "Schweiz (constructor)");
});

test("Maildienste, Apps und Portale auseinanderhalten, nur Herkunft ohne URL-Details melden", () => {
  const name = (url: string) => herkunft(verweis(url), "fitund.fun");
  assert.equal(verweis("https://email.bluewin.ch/appsuite/?token=privat#postfach"), "https://email.bluewin.ch");
  assert.equal(name("https://email.bluewin.ch/appsuite/"), "Bluewin Mail");
  assert.equal(name("https://webmail.bluewin.ch/"), "Bluewin Mail");
  assert.equal(name("https://www.bluewin.ch/de/sport/"), "bluewin.ch");
  assert.equal(name("android-app://ch.swisscom.bluewin/"), "blue News & E-Mail");
  assert.equal(name("https://appsuite.sunrise.ch/"), "Sunrise Mail");
  assert.equal(name("https://mail.proton.me/"), "Proton Mail");
  assert.equal(name("https://3c.gmx.net/mail/"), "GMX");
  assert.equal(name("https://www.gmx.ch/"), "gmx.ch");
  assert.equal(name("https://3c.web.de/mail/"), "Web.de");
  assert.equal(name("https://web.de/"), "web.de");
  assert.equal(name("https://mail.icloud.com/"), "iCloud Mail");
  assert.equal(name("https://www.icloud.com/"), "icloud.com");
  assert.equal(name("https://web.telegram.org/"), "Telegram");
  assert.equal(name("android-app://org.telegram.messenger/"), "Telegram");
  assert.equal(name("android-app://com.facebook.orca/"), "Messenger");
  assert.equal(name("https://chat.whatsapp.com/"), "WhatsApp");
  assert.equal(name("https://email.bluewin.ch.example.org"), "email.bluewin.ch.example.org");
  assert.equal(name("https://keinwhatsapp.ch/"), "keinwhatsapp.ch");
  assert.equal(name("https://com.whatsapp/"), "com.whatsapp");
  assert.equal(name("file:///test.pdf"), DIREKT);
  assert.equal(name("https://www.fitund.fun:443/"), "");
  assert.equal(herkunft("", "fitund.fun", IPHONE + " Instagram 350"), "Instagram");
  assert.equal(herkunftName("Bluewin"), "Bluewin (Dienst unbekannt)");
});

test("Messenger und soziale Medien auch für mehrere Apps derselben Person trennen", () => {
  const quellen = ["Microsoft Teams", "Telegram", "WhatsApp", "Messenger", "Facebook", "Instagram"];
  const gruppen = herkunftGruppen([{ quellen: JSON.stringify(quellen), anzahl: 1 }]);
  assert.deepEqual(gruppen.map((g) => [g.name, g.dienste.length]), [["Messenger", 4], ["Social Media", 2]]);
});

test("Pro Kategorie einmal zählen, auch bei mehreren Diensten oder alten Namen", () => {
  const gruppen = herkunftGruppen([
    { quellen: '["Gmail","Bluewin Mail","Google"]', anzahl: 3 },
    { quellen: '["appsuite.sunrise.ch","Sunrise Mail"]', anzahl: 2 },
    { quellen: '["Bluewin","constructor","__proto__"]', anzahl: 1 },
  ]);
  assert.deepEqual(gruppen.map((g) => [g.name, g.anzahl]), [["E-Mail", 5], ["Suchmaschinen", 3], ["Websites", 1]]);
  assert.deepEqual(gruppen[0].dienste.map((d) => [d.name, d.anzahl]), [["Bluewin Mail", 3], ["Gmail", 3], ["Sunrise Mail", 2]]);
});

test("besucherHash: gleich mit gleichem Salz (über Tage), anders mit anderem Salz oder anderer IP", () => {
  const a = besucherHash("salz-2026", "203.0.113.7", IPHONE);
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(besucherHash("salz-2026", "203.0.113.7", IPHONE), a, "dieselbe Person, ganze Saison");
  assert.notEqual(besucherHash("salz-2026", "203.0.113.8", IPHONE), a);
  assert.notEqual(besucherHash("salz-2027", "203.0.113.7", IPHONE), a, "neue Saison: nicht verknüpfbar");
});

test("erfassen: nur eine von PocketBase bestätigte Cockpit-Sitzung zählt nicht", async (t) => {
  process.env.REVALIDATE_SECRET = "test-schluessel";
  t.after(() => { delete process.env.REVALIDATE_SECRET; salzVergessen(); });
  const teil = (wert: object) => Buffer.from(JSON.stringify(wert)).toString("base64url");
  // Nicht abgelaufen, aber erfunden: Für das SDK allein ist so ein Token «gültig».
  const token = `${teil({ alg: "HS256" })}.${teil({ exp: 4102444800, type: "auth" })}.erfunden`;
  let sitzung = () => Response.json({}, { status: 401 });
  let gezaehlt = 0;
  t.mock.method(globalThis, "fetch", async (ziel: string | URL, init?: RequestInit) => {
    const url = String(ziel);
    if (url.includes("/auth-refresh")) return sitzung();
    if (url.includes("/api/statistik/salz")) return Response.json({ wert: "salz" });
    assert.equal(init?.method, "POST");
    gezaehlt++;
    return new Response(null, { status: 204 });
  });
  const besuch = async (cookie: string) => {
    const vorher = gezaehlt;
    await erfassen(new Headers({ "user-agent": IPHONE, cookie }), { typ: "seite", pfad: "/", referrer: "" });
    return gezaehlt - vorher;
  };
  const cookie = `pb_auth=${encodeURIComponent(JSON.stringify({ token }))}`;
  assert.equal(await besuch(""), 1, "ohne Cookie");
  assert.equal(await besuch(cookie), 1, "erfundenes Token");
  sitzung = () => Response.json({ token, record: { id: "f", collectionName: "users", rolle: "familie" } });
  assert.equal(await besuch(cookie), 1, "kein Konto der Lagerleitung");
  sitzung = () => Response.json({ token, record: { id: "e", collectionName: "users", rolle: "editor" } });
  assert.equal(await besuch(cookie), 0, "Lagerleitung");
});

test("zaehltDownload: nur GET, ohne Range oder ab Byte 0", () => {
  assert.equal(zaehltDownload("GET", null), true);
  assert.equal(zaehltDownload("GET", "bytes=0-"), true);
  assert.equal(zaehltDownload("GET", "bytes=0-1023"), true);
  assert.equal(zaehltDownload("GET", "bytes=65536-"), false);
  assert.equal(zaehltDownload("HEAD", null), false);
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
