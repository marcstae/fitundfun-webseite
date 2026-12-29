import { test } from "node:test";
import assert from "node:assert/strict";
import { anrede, werKommt, zusage, alterAm, datumAusText, istOffen, naechte, pruefen, skitage, tage } from "./personen.ts";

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
  assert.ok(pruefe({ anreise: LAGER.bis, abreise: LAGER.bis }).fehler["personen.0.anreise"]);
  assert.ok(pruefe({ anreise: "2028-02-08" }).fehler["personen.0.skipass_von"], "Skipass vor der Anreise");
  assert.ok(pruefe({ skipass_bis: "" }).fehler["personen.0.skipass_von"]);
  assert.ok(pruefe({ skipass_von: "2028-02-10", skipass_bis: "2028-02-08" }).fehler["personen.0.skipass_von"]);
  assert.deepEqual(pruefe({ skipass_von: "", skipass_bis: "" }).fehler, {});
  assert.deepEqual(tage("2028-02-12", "2028-02-05"), []);
  assert.equal(tage("2028-02-27", "2028-03-01").length, 4, "über den 29. Februar");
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
  for (const email of ["", "petra", "a@b", "a@b.ch,c@d.ch", "a@b.ch\nBcc: c@d.ch", "<a@b.ch>", ...FALSCH]) assert.ok(pruefe({}, { email }).fehler["kontakt.email"], email);
  for (const email of RICHTIG) assert.equal(pruefe({}, { email }).fehler["kontakt.email"], undefined, email);
  for (const telefon of ["", "123", "Handy"]) assert.ok(pruefe({}, { telefon }).fehler["kontakt.telefon"], telefon);
});

test("Anmeldefenster schliesst beide Tage ein und ist ohne Angaben zu", () => {
  const f = { ab: "2027-11-01", bis: "2027-12-19" };
  assert.deepEqual(["2027-10-31", "2027-11-01", "2027-12-19", "2027-12-20"].map((t) => istOffen(f, t)), [false, true, true, false]);
  assert.equal(istOffen({ ab: "", bis: "" }, "2027-11-01"), false);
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
