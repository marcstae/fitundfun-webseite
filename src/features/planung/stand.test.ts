import { test } from "node:test";
import assert from "node:assert/strict";
import { anmeldestand, anmeldungOffen, schritte, wartetAuf } from "./stand.ts";
import { LEERE_TARIFE, type Lagerplanung } from "./tarife.ts";
import type { LagerRecord } from "../../lib/pb-types.ts";

const lager = (neu: Partial<LagerRecord> = {}) => ({ status: "veroeffentlicht", datum_von: "2028-02-05 00:00:00.000Z", datum_bis: "2028-02-12 00:00:00.000Z", beschreibung: "<p>Hoi</p>", ...neu }) as LagerRecord;
const planung = (neu: Partial<Lagerplanung> = {}) => ({ id: "p", lager: "l", anmeldung_ab: "2027-11-01", anmeldung_bis: "2027-12-19", mail_an: "leitung@example.ch", tarife: null, konto: null, zahlbar_bis: "", ...neu }) as Lagerplanung;
const fenster = { ab: "2027-11-01", bis: "2027-12-19" };

test("Offen nur veröffentlicht, mit Datum und vom ersten bis und mit letztem Tag", () => {
  assert.deepEqual(["2027-10-31", "2027-11-01", "2027-12-19", "2027-12-20"].map((t) => anmeldungOffen(lager(), fenster, t)), [false, true, true, false]);
  for (const zu of [lager({ status: "entwurf" }), lager({ status: "archiviert" }), lager({ datum_von: "", datum_bis: "" })]) assert.equal(anmeldungOffen(zu, fenster, "2027-11-15"), false);
  assert.equal(anmeldungOffen(lager(), { ab: "", bis: "" }, "2027-11-15"), false);
  const tag = lager({ datum_bis: "2028-02-05 18:00:00.000Z" });
  assert.equal(anmeldungOffen(tag, fenster, "2027-11-15"), false);
  assert.match(anmeldestand({ lager: tag, planung: planung(), heute: "2027-11-15", lagerpasswort: true, wartetAuf: 0 }).text, /mindestens eine Nacht/);
});

test("Der Satz zur Anmeldung nennt genau, was fehlt, und widerspricht der Regel nie", () => {
  const satz = (l: LagerRecord, p: Lagerplanung | null, heute: string, lagerpasswort = true, warten = 0) => anmeldestand({ lager: l, planung: p, wartetAuf: warten, lagerpasswort, heute });
  assert.deepEqual(satz(lager(), null, "2027-11-15"), { art: "aus", text: "Dieses Lager hat keine Online-Anmeldung." });
  assert.equal(satz(lager({ status: "entwurf", datum_von: "", datum_bis: "" }), null, "2026-12-29", false).text, "Für die Online-Anmeldung fehlt noch: Datum des Lagers, Anmeldezeitraum, Lagerpasswort, Veröffentlichen.");
  assert.equal(satz(lager({ status: "entwurf" }), planung(), "2026-12-29").text, "Anmeldung ab Montag, 1. November 2027. Dafür fehlt noch: Veröffentlichen.");
  // Solange das laufende Lager nicht vorbei ist, fehlt nichts: Zu früh veröffentlicht, käme es ins Archiv.
  assert.deepEqual(satz(lager({ status: "entwurf" }), planung(), "2027-02-13", true, 2027), { art: "geplant", text: "Die Anmeldung öffnet am Montag, 1. November, sobald das Lager veröffentlicht ist." });
  assert.equal(satz(lager({ status: "entwurf" }), planung(), "2027-02-14").text, "Anmeldung ab Montag, 1. November. Dafür fehlt noch: Veröffentlichen.");
  assert.equal(satz(lager({ status: "entwurf" }), null, "2026-12-29", true, 2027).text, "Für die Online-Anmeldung fehlt noch: Anmeldezeitraum.");
  // Beginn schon vorbei: nie «öffnet am» mit einem vergangenen Tag.
  const begonnen = planung({ anmeldung_ab: "2026-11-01" });
  assert.deepEqual([satz(lager({ status: "entwurf" }), begonnen, "2026-12-29", true, 2027).text, satz(lager({ status: "entwurf" }), begonnen, "2027-02-14").text],
    ["Der Anmeldezeitraum läuft schon. Die Anmeldung öffnet, sobald das Lager veröffentlicht ist.", "Der Anmeldezeitraum läuft schon. Es fehlt noch: Veröffentlichen."]);
  assert.equal(satz(lager(), planung(), "2027-10-31").text, "Die Anmeldung öffnet am Montag, 1. November.");
  assert.equal(satz(lager(), planung(), "2027-12-19").text, "Die Anmeldung ist offen bis Sonntag, 19. Dezember.");
  assert.equal(satz(lager(), planung(), "2027-12-20").art, "zu");
  assert.equal(satz(lager({ status: "archiviert" }), planung(), "2027-11-15").art, "zu");
  for (const status of ["entwurf", "veroeffentlicht", "archiviert"] as const) for (const datum_von of ["", "2028-02-05"]) for (const p of [null, planung(), planung({ anmeldung_ab: "", anmeldung_bis: "" })])
    for (const heute of ["2027-10-31", "2027-11-15", "2027-12-20"]) {
      const l = lager({ status, datum_von, datum_bis: datum_von }), f = { ab: p?.anmeldung_ab ?? "", bis: p?.anmeldung_bis ?? "" };
      assert.equal(satz(l, p, heute).art === "offen", anmeldungOffen(l, f, heute), JSON.stringify([status, datum_von, f, heute]));
    }
});

test("Schritte: ein Entwurf zeigt alles Offene, das laufende Lager ohne Online-Anmeldung nichts davon", () => {
  const alle = (l: LagerRecord, p: Lagerplanung | null, neu: object = {}) => schritte({ lager: l, planung: p, wartetAuf: 0, angemeldet: 0, vorschlag: { preise: 2027 }, lagerpasswort: true, fotos: "", dokumente: 1, heute: "2026-12-29", ...neu });
  const arten = (...a: Parameters<typeof alle>) => Object.fromEntries(alle(...a).map((s) => [s.id, s.art]));
  const entwurf = lager({ status: "entwurf" });
  assert.deepEqual(arten(lager({ status: "entwurf", datum_von: "", datum_bis: "" }), null, { lagerpasswort: false }),
    { datum: "offen", anmeldung: "offen", preise: "offen", konto: "offen", passwort: "offen", veroeffentlichung: "offen", fotos: "unnoetig" });
  const nichts = { datum: "erledigt", anmeldung: "unnoetig", preise: "unnoetig", konto: "unnoetig", veroeffentlichung: "erledigt", fotos: "unnoetig" };
  assert.deepEqual(arten(lager(), null), nichts);
  assert.deepEqual(arten(lager(), planung({ anmeldung_ab: "", anmeldung_bis: "" })), nichts, "Planung ohne Zeitraum");
  assert.equal(arten(lager(), planung({ anmeldung_ab: "", anmeldung_bis: "" }), { angemeldet: 2 }).konto, "offen", "Zeitraum geleert, aber es gibt Anmeldungen zu verrechnen");
  const { anmeldung, preise, konto: k } = arten(lager(), planung());
  assert.deepEqual([anmeldung, preise, k], ["erledigt", "offen", "offen"], "mit Online-Anmeldung braucht auch das aktuelle Lager Preise und Konto");
  const tarife = { ...LEERE_TARIFE, lager: LEERE_TARIFE.lager.map((s) => ({ ...s, woche: 0 })), skipass: LEERE_TARIFE.skipass.map((s) => ({ ...s, tage: s.tage.map((_, i) => (i === 5 ? 24800 : null)) })), kurtaxe: LEERE_TARIFE.kurtaxe.map((s) => ({ ...s, nacht: 0 })) };
  const konto = { name: "Lager Beispiel", strasse: "Beispielstrasse 1", plz: "8000", ort: "Zürich", iban: "CH9300762011623852957" };
  const fertig = arten(entwurf, planung({ tarife, konto, zahlbar_bis: "2028-01-15" }));
  assert.deepEqual([fertig.anmeldung, fertig.preise, fertig.konto, fertig.veroeffentlichung], ["erledigt", "erledigt", "erledigt", "offen"]);
  assert.equal(arten(entwurf, planung({ tarife: LEERE_TARIFE, konto })).preise, "offen", "leere Preise sind nicht erledigt");
  assert.equal(arten(entwurf, planung({ tarife: { ...tarife, skipass: LEERE_TARIFE.skipass } })).preise, "offen", "ohne einen einzigen Skipasspreis");
  assert.equal(arten(entwurf, planung({ tarife, konto })).konto, "offen", "ohne «zahlbar bis»");
  const schritt = (id: string, neu: object = {}) => alle(entwurf, null, neu).find((s) => s.id === id)!;
  assert.deepEqual([schritt("preise").knopf, schritt("konto").knopf, schritt("datum").knopf], ["Prüfen", "Eintragen", "Ändern"]);
  assert.equal(schritt("passwort"), undefined, "gesetzt: steht nur unter «Konto»");
  assert.match(schritt("preise").text, /Vorschlag vom Lager 2027/);
  // Ein Häkchen darf keinen Tippfehler im Jahr bestätigen.
  const zeitraum = (neu: Partial<Lagerplanung>, heute: string) => { const p = planung(neu); return [arten(entwurf, p, { heute }).anmeldung, anmeldestand({ lager: entwurf, planung: p, wartetAuf: 0, lagerpasswort: true, heute }).text]; };
  assert.deepEqual(zeitraum({ anmeldung_ab: "2028-11-01", anmeldung_bis: "2028-12-19" }, "2026-12-29"), ["offen", "Der Anmeldezeitraum geht über den Lagerbeginn hinaus. Bitte das Datum prüfen."]);
  assert.equal(zeitraum({ anmeldung_bis: "2028-12-19" }, "2026-12-29")[0], "offen", "nur das Ende im falschen Jahr");
  assert.deepEqual(zeitraum({}, "2028-01-05"), ["offen", "Der Anmeldezeitraum ist schon vorbei. Bitte das Datum prüfen."]);
  // Veröffentlichen ist erst eine Aufgabe, wenn das laufende Lager vorbei ist.
  const wartet = schritt("veroeffentlichung", { wartetAuf: 2027, dokumente: 0 });
  assert.equal(wartet.art, "unnoetig");
  assert.match(wartet.text, /Noch ohne Dokumente\. Erst nach dem Lager 2027/);
});

test("Veröffentlicht wird der Reihe nach: Ein Lager wartet auf jedes frühere, das noch bevorsteht oder läuft", () => {
  const l = (jahr: number, status: LagerRecord["status"], datum_bis = `${jahr}-02-13 00:00:00.000Z`) => ({ jahr, status, datum_bis });
  const alle = [l(2029, "entwurf"), l(2028, "entwurf"), l(2027, "veroeffentlicht"), l(2026, "archiviert")];
  const warten = (heute: string, liste = alle) => [2027, 2028, 2029].map((jahr) => wartetAuf(jahr, liste, heute));
  assert.deepEqual(warten("2027-02-13"), [0, 2027, 2028]);
  assert.deepEqual(warten("2027-02-14"), [0, 0, 2028], "nur 2028 ist an der Reihe");
  assert.deepEqual(warten("2027-02-14", [l(2029, "veroeffentlicht"), l(2028, "entwurf", ""), l(2027, "archiviert")]), [0, 0, 2028], "ohne Datum zählt das Jahr, ein späteres hält nie auf");
});
