import { test } from "node:test";
import assert from "node:assert/strict";
import {
  geraetText,
  geraetName,
  herkunftOrt,
  personTitel,
  jahreText,
  ortText,
  passwortText,
  zeitspanne,
  seitenName,
} from "./formatierung.ts";

test("seitenName: bekannte Seiten und Lagerjahre lesbar, sonst der Pfad", () => {
  assert.equal(seitenName("/"), "Startseite");
  assert.equal(seitenName("/lager/2027"), "Lager 2027");
  assert.equal(seitenName("/unbekannt"), "/unbekannt");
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
