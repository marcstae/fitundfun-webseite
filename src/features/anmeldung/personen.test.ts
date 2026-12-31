import { test } from "node:test";
import assert from "node:assert/strict";
import { anrede, aufenthaltText, ausRaster, ausserhalb, ganzeWoche, istDa, werKommt, zusage, alterAm, datumAusText, naechte, pruefen, rasterAus, rasterUmschalten, schlaeft, skitage, tage, type Raster } from "./personen.ts";

const LAGER = { von: "2028-02-05", bis: "2028-02-12" };
const HEUTE = "2027-11-03";
const kontakt = { vorname: "Petra", nachname: "Muster", strasse: "Musterweg 12", plz: "5000", ort: "Aarau", email: "petra@example.ch", telefon: "079 000 00 00" };
const person = { vorname: "Lina", nachname: "Muster", geburtsdatum: "7.2.2009", anreise: LAGER.von, abreise: LAGER.bis, sport: "ski", niveau: "mittel", skipass_von: "2028-02-06", skipass_bis: "2028-02-11", ausweis: true, vegetarisch: false, allergien: "", leiter: false };
const pruefe = (p: object = {}, k: object = {}) => pruefen({ kontakt: { ...kontakt, ...k }, personen: [{ ...person, ...p }], bemerkung: "" }, LAGER, HEUTE);

test("Vollständige Angaben gehen durch, das Datum wird vereinheitlicht", () => {
  const { angaben, fehler } = pruefe();
  assert.deepEqual(fehler, {});
  assert.equal(angaben.personen[0].geburtsdatum, "2009-02-07");
  assert.deepEqual([naechte(angaben.personen[0]), skitage(angaben.personen[0])], [7, 6]);
});

test("Sport und Niveau nur aus der Auswahl", () => {
  assert.deepEqual(["constructor", "toString", "golf", 5].map((sport) => pruefe({ sport }).angaben.personen[0].sport), ["", "", "", ""]);
});

test("Geburtsdatum: getippte Formen, Schaltjahr, unmögliche Daten", () => {
  assert.equal(datumAusText("29.2.2024", 2027), "2024-02-29");
  for (const falsch of ["29.02.2023", "31.04.2010", "00.01.2010", "1.13.2010", "2010", "gestern", ""]) assert.equal(datumAusText(falsch, 2027), "", falsch);
  assert.equal(datumAusText("7 2 09", 2027), "2009-02-07");
  assert.equal(datumAusText("7/2/81", 2027), "1981-02-07");
  assert.ok(pruefe({ geburtsdatum: "4.11.2027" }).fehler["personen.0.geburtsdatum"], "Zukunft");
  assert.ok(pruefe({ geburtsdatum: "1.1.1900" }).fehler["personen.0.geburtsdatum"], "zu alt");
});

test("Alter: Geburtstag im Lager und am 29. Februar", () => {
  assert.equal(alterAm("2009-02-07", "2028-02-05"), 18);
  assert.equal(alterAm("2009-02-05", "2028-02-05"), 19);
  assert.equal(alterAm("2008-02-29", "2027-02-28"), 18);
  assert.equal(alterAm("2008-02-29", "2027-03-01"), 19);
});

test("Aufenthalt und Skipass müssen zum Lager und zueinander passen", () => {
  assert.ok(pruefe({ anreise: "2028-02-01" }).fehler["personen.0.anreise"]);
  const kurz = { von: "2027-02-27", bis: "2027-03-06" }, unmoeglich = pruefen({ kontakt, personen: [{ ...person, anreise: "2027-02-29", abreise: kurz.bis }], bemerkung: "" }, kurz, "2026-11-03");
  assert.ok(unmoeglich.fehler["personen.0.anreise"], "29. Februar ohne Schaltjahr");
  assert.deepEqual([[LAGER.von, LAGER.bis], ["2028-02-06", "2028-02-11"], ["2028-02-04", LAGER.bis], [LAGER.von, "2028-02-13"]].map(([anreise, abreise]) => ausserhalb({ anreise, abreise }, LAGER)), [false, false, true, true]);
  assert.ok(pruefe({ anreise: LAGER.bis, abreise: LAGER.bis }).fehler["personen.0.anreise"]);
  assert.ok(pruefe({ anreise: "2028-02-08" }).fehler["personen.0.skipass_von"], "Skipass vor der Anreise");
  assert.ok(pruefe({ skipass_bis: "" }).fehler["personen.0.skipass_von"]);
  assert.ok(pruefe({ skipass_von: "2028-01-26", skipass_bis: "2028-01-28" }).fehler["personen.0.skipass_von"], "Ein verschobenes Lager ist keine Abwahl");
  assert.ok(pruefe({ skipass_von: "2028-02-10", skipass_bis: "2028-02-08" }).fehler["personen.0.skipass_von"]);
  assert.deepEqual(pruefe({ skipass_von: "", skipass_bis: "" }).fehler, {});
  assert.deepEqual(tage("2028-02-12", "2028-02-05"), []);
  assert.equal(tage("2028-02-27", "2028-03-01").length, 4, "über den 29. Februar");
});

// Tage des Lagers als «05» bis «12», damit die Fälle lesbar bleiben.
const t = (...tage: number[]) => tage.map((n) => `2028-02-${String(n).padStart(2, "0")}`);
const cockpit = (p: object) => { const { angaben, fehler } = pruefen({ kontakt, personen: [{ ...person, ...p }], bemerkung: "" }, LAGER, HEUTE, true); return { p: angaben.personen[0], fehler }; };
const ohnePass = { skipass_von: "", skipass_bis: "" };

test("Ausnahmen im Cockpit: Nächte, Skitage und Text für jeden Fall", () => {
  // [Fall, Angaben, Nächte, Skitage, Text]
  const faelle: [string, object, number, number, string][] = [
    ["ganze Woche", {}, 7, 6, "Ganze Woche"],
    ["nur auf Besuch, ein Tag", { anreise: t(9)[0], abreise: t(9)[0], ...ohnePass }, 0, 0, "Mi 9. Feb, ohne Übernachtung"],
    ["ein Tag auf der Piste, ohne Nacht", { anreise: t(9)[0], abreise: t(9)[0], skipass_von: t(9)[0], skipass_bis: t(9)[0] }, 0, 1, "Mi 9. Feb, ohne Übernachtung"],
    ["Besuch am Anreisetag", { anreise: t(5)[0], abreise: t(5)[0], ...ohnePass }, 0, 0, "Sa 5. Feb, ohne Übernachtung"],
    ["Besuch am Abreisetag", { anreise: t(12)[0], abreise: t(12)[0], ...ohnePass }, 0, 0, "Sa 12. Feb, ohne Übernachtung"],
    ["eine Nacht", { anreise: t(8)[0], abreise: t(9)[0], ...ohnePass }, 1, 0, "Di 8. – Mi 9. Februar"],
    ["zwischendurch zwei Tage weg", { weg: t(8, 9), pause: t(8, 9) }, 4, 4, "Sa 5. – Sa 12. Februar, 4 Nächte"],
    ["ganze Woche da, schläft auswärts", { ohne_nacht: t(5, 6, 7, 8, 9, 10, 11) }, 0, 6, "Sa 5. – Sa 12. Februar, ohne Übernachtung"],
    ["eine Nacht auswärts, am Tag danach zurück", { ohne_nacht: t(8) }, 6, 6, "Sa 5. – Sa 12. Februar, 6 Nächte"],
    ["zwei einzelne Besuchstage", { anreise: t(7)[0], abreise: t(9)[0], weg: t(8), ...ohnePass }, 0, 0, "Mo 7. – Mi 9. Februar, ohne Übernachtung"],
    ["Piste nur Mo, Mi und Fr", { skipass_von: t(7)[0], skipass_bis: t(11)[0], pause: t(8, 10) }, 7, 3, "Ganze Woche"],
    ["nur eine Nacht von dreien", { anreise: t(8)[0], abreise: t(11)[0], ohne_nacht: t(9, 10), ...ohnePass }, 1, 0, "Di 8. – Fr 11. Februar, 1 Nacht"],
  ];
  for (const [fall, angaben, n, ski, text] of faelle) {
    const { p, fehler } = cockpit(angaben);
    assert.deepEqual(fehler, {}, fall);
    assert.deepEqual([naechte(p), skitage(p), aufenthaltText(p, LAGER), ganzeWoche(p, LAGER)], [n, ski, text, text === "Ganze Woche"], fall);
    // Was die Lagerleitung antippt und was gespeichert ist, ist dasselbe.
    const zurueck = cockpit({ ...p, weg: undefined, ohne_nacht: undefined, pause: undefined, ...ausRaster(rasterAus(p, LAGER)) });
    assert.deepEqual([zurueck.p, zurueck.fehler], [p, {}], `${fall}: hin und zurück`);
  }
});

test("Tage antippen: Nächte und Piste ziehen mit, Unmögliches gibt es nicht", () => {
  const woche = tage(LAGER.von, LAGER.bis), voll: Raster = { da: woche, nacht: woche.slice(0, -1), piste: woche.slice(1, -1) };
  const tippen = (r: Raster, ...was: [keyof Raster, number][]) => was.reduce((x, [art, n]) => rasterUmschalten(x, art, t(n)[0]), r);
  assert.deepEqual(tippen(voll, ["da", 8]), { da: t(5, 6, 7, 9, 10, 11, 12), nacht: t(5, 6, 9, 10, 11), piste: t(6, 7, 9, 10, 11) });
  assert.deepEqual(tippen(voll, ["da", 8], ["da", 8]), voll, "aus Versehen abgewählt: Nochmals tippen stellt alles her");
  assert.deepEqual(tippen(voll, ["nacht", 8]).da, woche, "auswärts schlafen ändert die Tage nicht");
  assert.deepEqual(tippen({ da: [], nacht: [], piste: [] }, ["da", 9]), { da: t(9), nacht: [], piste: [] });
  assert.deepEqual(tippen({ da: [], nacht: [], piste: [] }, ["da", 9], ["da", 10]).nacht, t(9));
  const leer = ausRaster(woche.reduce((r, tag) => rasterUmschalten(r, "da", tag), voll));
  assert.deepEqual([leer.anreise, leer.abreise, leer.skipass_von, leer.weg], ["", "", "", []]);
  assert.ok(cockpit(leer).fehler["personen.0.anreise"], "ganz ohne Tag lässt es sich nicht speichern");
  // Jede Folge von Tipps ergibt etwas, das sich speichern und unverändert wieder öffnen lässt.
  let r = voll, zufall = 7;
  for (let i = 0; i < 600; i++) {
    zufall = (zufall * 1103515245 + 12345) % 2147483648;
    const art = (["da", "nacht", "piste"] as const)[zufall % 3], tag = woche[Math.floor(zufall / 7) % 8], i2 = woche.indexOf(tag);
    if (art !== "da" && !r.da.includes(tag)) continue;
    if (art === "nacht" && !r.da.includes(woche[i2 + 1])) continue;
    r = rasterUmschalten(r, art, tag);
    if (!r.da.length) continue;
    const { p, fehler } = cockpit(ausRaster(r));
    assert.deepEqual(fehler, {}); assert.deepEqual(rasterAus(p, LAGER), r); assert.equal(naechte(p), r.nacht.length); assert.equal(skitage(p), r.piste.length);
  }
});

test("Ausnahmen: Unmögliches fällt weg oder wird gemeldet", () => {
  assert.deepEqual(cockpit({ weg: t(5, 12, 8, 8), ohne_nacht: ["2028-02-12", "2029-01-01", 5], pause: "x" }).p.weg, t(8), "An- und Abreise sind nie weg, jeder Tag einmal");
  assert.equal(cockpit({ ohne_nacht: t(12) }).p.ohne_nacht, undefined, "nach der Abreise gibt es keine Nacht");
  assert.equal(cockpit({ weg: [], ohne_nacht: [], pause: [], preis: {} }).p.preis, undefined, "Übliches wird nicht abgelegt");
  assert.ok(!("weg" in cockpit({ weg: [] }).p));
  assert.ok(cockpit({ weg: t(8) }).fehler["personen.0.skipass_von"], "Skipass an einem Tag, an dem niemand da ist");
  assert.ok(cockpit({ anreise: t(9)[0], abreise: t(8)[0], ...ohnePass }).fehler["personen.0.anreise"]);
  assert.ok(istDa({ anreise: t(5)[0], abreise: t(7)[0] }, t(6)[0]) && !istDa({ anreise: "", abreise: "" }, t(6)[0]) && !schlaeft({ anreise: t(5)[0], abreise: t(7)[0] }, t(7)[0]));
});

test("Eigener Preis: Franken im Text, Rappen gespeichert, 0 ist gratis", () => {
  assert.deepEqual(cockpit({ preis: { lager: "300", skipass: "0", kurtaxe: "" } }).p.preis, { lager: 30000, skipass: 0 });
  assert.deepEqual(cockpit({ preis: { lager: "1'020.50" } }).p.preis, { lager: 102050 });
  assert.deepEqual(cockpit({ preis: { lager: 30000 } }).p.preis, { lager: 30000 }, "schon Gespeichertes bleibt");
  for (const falsch of ["-5", "gratis", "10001", 1.5, -1, {}, Infinity]) assert.ok(cockpit({ preis: { lager: falsch } }).fehler["personen.0.preis.lager"], String(falsch));
  assert.equal(cockpit({ preis: { constructor: "5", depot: "5" } }).p.preis, undefined);
});

test("Das Formular der Familien nimmt weder Ausnahmen noch eigene Preise an", () => {
  const { angaben, fehler } = pruefe({ weg: t(8), ohne_nacht: t(9), pause: t(10), preis: { lager: 0, skipass: "0", kurtaxe: 0 } });
  assert.deepEqual(fehler, {});
  assert.deepEqual(Object.keys(angaben.personen[0]).filter((k) => ["weg", "ohne_nacht", "pause", "preis"].includes(k)), []);
  assert.ok(pruefe({ anreise: t(9)[0], abreise: t(9)[0], ...ohnePass }).fehler["personen.0.anreise"], "Tagesbesuche trägt die Lagerleitung ein");
  assert.equal(naechte(angaben.personen[0]), 7);
});

test("Fremdes und Unfug: falsche Typen, unbekannte Werte, Steuerzeichen, zu viele Personen", () => {
  assert.ok(Object.keys(pruefen(null, LAGER, HEUTE).fehler).length > 5);
  assert.ok(pruefen({ kontakt, personen: [], bemerkung: "" }, LAGER, HEUTE).fehler.personen);
  assert.ok(pruefen({ kontakt, personen: Array(61).fill(person) }, LAGER, HEUTE).fehler.personen);
  assert.deepEqual(pruefen({ kontakt, personen: Array(15).fill(person) }, LAGER, HEUTE).fehler, {});
  const { angaben } = pruefe({ vorname: "  Li\u202ena \n", sport: "curling", niveau: "mittel", ausweis: "ja", allergien: { a: 1 } });
  assert.deepEqual([angaben.personen[0].vorname, angaben.personen[0].sport, angaben.personen[0].niveau, angaben.personen[0].ausweis, angaben.personen[0].allergien], ["Li na", "", "", false, ""]);
  assert.equal(pruefe({ nachname: "Petrović-Şahin 🎿" }).angaben.personen[0].nachname, "Petrović-Şahin 🎿");
});

// RICHTIG nimmt auch PocketBase 0.43 an. FALSCH lehnt es ab, ausser Punkt am Schluss und Endungen aus einem Buchstaben.
const FALSCH = ["petra.@example.ch", ".petra@example.ch", "petra..muster@example.ch", "petra@example..ch", "petra@.example.ch", "petra@example.ch.", "petra@example.ch'", "petra@-example.ch", "petra@example-.ch", "petra@example.c1", "petra@example.c", "petra:x@example.ch", "petra(x)@example.ch"];
const RICHTIG = ["petra@example.ch", "Petra.Muster+lager@sub.example.co.uk", "o'neill@example.ch", "müller@zürich.example", "a_b-c@ex-ample.ch", "1@2.ch", "petra@example.xn--p1ai"];

test("E-Mail und Telefon: keine zweite Adresse einschleusen", () => {
  const lang = "a".repeat(50) + "@" + "b".repeat(58) + ".example.com";
  assert.ok(pruefe({}, { email: lang }).fehler["kontakt.email"], "121 Zeichen dürfen nicht aus .com eine andere Domain .co machen");
  assert.deepEqual(pruefe({}, { email: ` ${lang.slice(1)} ` }).fehler, {});
  for (const email of ["", "petra", "a@b", "a@b.ch,c@d.ch", "a@b.ch\nBcc: c@d.ch", "<a@b.ch>", ...FALSCH]) assert.ok(pruefe({}, { email }).fehler["kontakt.email"], email);
  for (const email of RICHTIG) assert.equal(pruefe({}, { email }).fehler["kontakt.email"], undefined, email);
  for (const telefon of ["", "123", "Handy"]) assert.ok(pruefe({}, { telefon }).fehler["kontakt.telefon"], telefon);
});

test("Anrede und Zusage für alle Namensformen der bisherigen Lager (Namen erfunden)", () => {
  const n = (voll: string) => { const [vorname, ...nach] = voll.split(" "); return { vorname, nachname: nach.join(" ") }; };
  // [Fall, Kontakt, Angemeldete, Hoi …, Zusage, Titel für die Lagerleitung]
  const faelle: [string, string, string[], string, string, string][] = [
    ["allein", "Petra Muster", ["Petra Muster"], "Petra", "Du bist dabei", "Petra Muster"],
    ["allein, anders getippt", "petra  MUSTER", ["Petra Muster"], "petra", "Du bist dabei", "Petra Muster"],
    ["Mutter meldet ein Kind an", "Claudia Muster", ["Jonas Muster"], "Claudia", "Jonas ist dabei", "Jonas Muster"],
    ["Mutter meldet ein Kind mit anderem Namen an", "Claudia Merz", ["Jonas Wyss"], "Claudia", "Jonas ist dabei", "Jonas Wyss"],
    ["Mutter meldet zwei Kinder an", "Claudia Muster", ["Lina Muster", "Ben Muster"], "Familie Muster", "Lina und Ben sind dabei", "Familie Muster"],
    ["Vater mit gleichem Vornamen wie der Sohn", "Max Muster", ["Max Muster", "Lea Muster"], "Familie Muster", "Ihr seid dabei", "Familie Muster"],
    ["Paar gleicher Name", "Petra Muster", ["Petra Muster", "Reto Muster"], "Familie Muster", "Ihr seid dabei", "Familie Muster"],
    ["Paar verschiedene Namen", "Markus Merz", ["Markus Merz", "Béatrice Wyss"], "Markus", "Ihr seid dabei", "Markus Merz und Béatrice Wyss"],
    ["Mutter mit Kindern, anderer Name", "Beata Merz", ["Beata Merz", "Moana Wyss", "Wanda Wyss"], "Beata", "Ihr seid dabei", "Beata Merz und 2 weitere"],
    ["Doppelname, Kinder einfach", "Sandra Meier-Huber", ["Sandra Meier-Huber", "Tim Meier", "Nora Meier"], "Familie Meier", "Ihr seid dabei", "Familie Meier"],
    ["Doppelname ohne Bindestrich, ein Kind", "Sandra Meier Huber", ["Sandra Meier Huber", "Tim Huber"], "Familie Huber", "Ihr seid dabei", "Familie Huber"],
    ["zweiteiliger Name", "Mauro Dalla Valle", ["Mauro Dalla Valle", "Nino Dalla Valle"], "Familie Dalla Valle", "Ihr seid dabei", "Familie Dalla Valle"],
    ["Zusatz klein geschrieben", "Julia van Dijk", ["Julia van Dijk", "Tom van Dijk"], "Familie van Dijk", "Ihr seid dabei", "Familie van Dijk"],
    ["nur der Zusatz ist gleich", "Julia van Dijk", ["Julia van Dijk", "Tom van Dam"], "Julia", "Ihr seid dabei", "Julia van Dijk und Tom van Dam"],
    ["Akzente und Bindestrich im Vornamen", "Anne-Louise Müller", ["Anne-Louise Müller", "Séraphine Müller"], "Familie Müller", "Ihr seid dabei", "Familie Müller"],
    ["ein Name mit, einer ohne Umlaut", "Petra Mueller", ["Petra Müller"], "Petra", "Petra ist dabei", "Petra Müller"],
    ["Familie mit Gspänli", "Petra Muster", ["Petra Muster", "Lina Muster", "Zoé Wyss"], "Familie Muster", "Ihr seid dabei", "Familie Muster"],
    ["Freunde", "Tim Merz", ["Tim Merz", "Kai Wyss", "Jan Frei", "Leo Kunz"], "Tim", "Ihr seid dabei", "Tim Merz und 3 weitere"],
  ];
  for (const [fall, k, p, hoi, dabei, titel] of faelle) assert.deepEqual([anrede(n(k), p.map(n)), zusage(n(k), p.map(n)), werKommt(n(k), p.map(n))], [hoi, dabei, titel], fall);
});
