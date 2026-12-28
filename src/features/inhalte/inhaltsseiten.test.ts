import { test } from "node:test";
import assert from "node:assert/strict";
import { archivTexte, fotoDatei, LAGERHAUS_STANDARD, lagerhausInhalt, mapsUrl, NOTFALL_STANDARD, notfallKontakt, sichtbarerKontakt } from "./inhaltsseiten.ts";
import type { KontaktRecord } from "../../lib/pb-types.ts";

test("Archiv: nur fehlende Texte und leere Überschriften erhalten den Standard", () => {
  const standard = archivTexte(null);
  assert.equal(standard.titel, "Alle Lagerjahre");
  const archiv = archivTexte({ titel: " Unsere Lager ", inhalt: "", daten: { aktuell: " ", rueckblick: "", vergangen: "Damals", ersatztext: 4 } });
  assert.deepEqual(archiv, { ...standard, titel: "Unsere Lager", inhalt: "", rueckblick: "", vergangen: "Damals" });
});

test("lagerhausInhalt: ohne Daten die bisherigen Texte, gespeicherte Werte geprüft", () => {
  assert.deepEqual(lagerhausInhalt(null), LAGERHAUS_STANDARD);
  const inhalt = lagerhausInhalt({
    name: "  ",
    website: "javascript:alert(1)",
    fakten: [{ icon: "toString", titel: "Neu", text: "" }, { icon: "ski", titel: "", text: "" }, "kaputt"],
    infosTitel: "",
    infos: [],
    hinweis: "",
  });
  assert.equal(inhalt.name, LAGERHAUS_STANDARD.name); // leer → Standard
  assert.equal(inhalt.website, ""); // ungültiger Link → kein Knopf
  assert.deepEqual(inhalt.fakten, [{ icon: "info", titel: "Neu", text: "" }]); // leere und kaputte Einträge weg
  assert.deepEqual(inhalt.infos, []); // bewusst geleert → Abschnitt verschwindet
  assert.equal(inhalt.infosTitel, "");
  assert.equal(inhalt.hinweis, "");
  assert.match(mapsUrl(inhalt), /query=Lagerhaus%20Albin%2C%20Via%20Cadruvi/);
});

test("Lagerhaus: eigenes Foto gehört über seine Kennung zum Hinweis", () => {
  const info = { icon: "bett", titel: "Zimmer", text: "" };
  const { infos } = lagerhausInhalt({ infos: [{ ...info, bild: "foto12" }, { ...info, bild: "../haus" }, { ...info, bild: 4 }] });
  assert.deepEqual(infos, [{ ...info, bild: "foto12" }, info, info]);
  const bilder = ["foto123_abcdefghij.jpg", "foto12_abcdefghij.jpg"];
  assert.equal(fotoDatei(bilder, infos[0]), bilder[1]);
  assert.equal(fotoDatei(bilder, infos[1]), undefined);
  assert.equal(fotoDatei(undefined, infos[0]), undefined);
});

test("sichtbarerKontakt: geschützte Angaben nur mit Lagerpasswort", () => {
  const kontakt = {
    id: "k1", gruppe: "g1", name: "Muster", sort: 1, created: "", updated: "",
    email: "a@b.ch", email_geschuetzt: false, telefon: "079 000 00 00", telefon_geschuetzt: true,
  } as KontaktRecord;
  const ohne = sichtbarerKontakt(kontakt, false);
  assert.equal(ohne.email, "a@b.ch");
  assert.equal(ohne.telefon, ""); // nicht nur versteckt, sondern entfernt
  assert.equal(ohne.telefonGesperrt, true);
  const mit = sichtbarerKontakt(kontakt, true);
  assert.equal(mit.telefon, "079 000 00 00");
  assert.equal(mit.telefonGesperrt, false);
  // Ohne Nummer gibt es auch nichts Gesperrtes anzuzeigen.
  assert.equal(sichtbarerKontakt({ ...kontakt, telefon: "" }, false).telefonGesperrt, false);
  assert.equal(sichtbarerKontakt({ ...kontakt, telefon: "------" }, true).telefon, "");
});

test("notfallKontakt: ohne Daten die bisherige Pistenrettung, gespeicherte Nummer geprüft", () => {
  assert.deepEqual(notfallKontakt(null), NOTFALL_STANDARD);
  assert.deepEqual(notfallKontakt({ andere: 1 }), NOTFALL_STANDARD);
  assert.deepEqual(notfallKontakt({ notfall: { name: " Rettung ", telefon: " 081 123 45 67 " } }), { name: "Rettung", telefon: "081 123 45 67" });
  assert.equal(notfallKontakt({ notfall: { name: "", telefon: "+41 81 920 14 34" } }).name, NOTFALL_STANDARD.name); // leer → Standard
  assert.equal(notfallKontakt({ notfall: { telefon: "" } }).telefon, ""); // bewusst geleert → keine Karte
  assert.equal(notfallKontakt({ notfall: { telefon: "javascript:alert(1)" } }).telefon, ""); // ungültig → keine Karte
  for (const telefon of ["12", "00 12", "------", "0++79 999 11 22"]) {
    assert.equal(notfallKontakt({ notfall: { telefon } }).telefon, "");
  }
  for (const telefon of ["144", "0049 30 1234567", "+41 (0)79/123.45.67"]) {
    assert.equal(notfallKontakt({ notfall: { telefon } }).telefon, telefon);
  }
});
