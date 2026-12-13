import { test } from "node:test";
import assert from "node:assert/strict";
import { herkunftOrt } from "./formatierung.ts";
import { browser } from "./herkunft.ts";
import {
  hinweise,
  hinweisListe,
  hinweisStand,
  ratenHinweise,
  wochenHinweise,
  gruende,
  dafuer,
  einschaetzung,
  wochenText,
} from "./hinweise.ts";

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
