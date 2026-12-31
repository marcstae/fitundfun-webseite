import { test } from "node:test";
import assert from "node:assert/strict";
import type { Anmeldung } from "../anmeldung/queries.ts";
import type { Lagerplanung, Tarife } from "../planung/tarife.ts";
import { rechnungslage, rechnungsstand, standVon, vorgeschlagen, type Inhalt, type Rechnung } from "./lage.ts";
import { summe } from "./rechnen.ts";

const alle = { name: "Alle", ab: 0, bis: null };
const tarife = (woche: number | null): Tarife => ({ lager: [{ ...alle, woche, nacht: null }], skipass: [{ ...alle, ausweis: false, tage: Array(8).fill(10000) }], kurtaxe: [{ ...alle, nacht: 200 }], kartendepot: null });
const konto = { name: "Lager", strasse: "Weg 1", plz: "8000", ort: "Zürich", iban: "CH9300762011623852957" };
const planung = (mehr: Partial<Lagerplanung> = {}) => ({ tarife: tarife(50000), konto, zahlbar_bis: "2028-01-15", ...mehr }) as Lagerplanung;
const lager = { datum_von: "2028-02-05", datum_bis: "2028-02-12" };
const a = (id: string, mehr: Partial<Anmeldung> = {}, vorname = "Kim") => ({
  id, status: "angemeldet", bestaetigt: "2027-12-01", ...mehr, kontakt: { vorname, nachname: "Muster", strasse: "Weg 2", plz: "5000", ort: "Aarau", email: `${id}@example.ch`, telefon: "" },
  personen: [{ vorname, nachname: "Muster", geburtsdatum: "1990-01-01", anreise: "2028-02-05", abreise: "2028-02-12", sport: "", niveau: "", skipass_von: "", skipass_bis: "", ausweis: false, vegetarisch: false, allergien: "", leiter: false }],
}) as unknown as Anmeldung;
const r = (anmeldung: Anmeldung, mehr: Partial<Rechnung> = {}, p = planung()): Rechnung => {
  const inhalt = vorgeschlagen(anmeldung, { lager, planung: p }) as Inhalt;
  const ohne = { id: `r-${anmeldung.id}`, anmeldung: anmeldung.id, lager: "l", nummer: "", status: "entwurf", geprueft: "", gesendet: "", bezahlt: "", pdf: "", created: "", updated: "", ...inhalt, total: summe(inhalt.zeilen, inhalt.zusatz), stand_anmeldung: standVon(inhalt), geprueft_fuer: "", ...mehr } as Rechnung;
  return { ...ohne, geprueft_fuer: mehr.geprueft_fuer ?? rechnungsstand(ohne, anmeldung, { lager, planung: p, heute: "2028-01-01" }).fuer };
};
const lage = (anmeldungen: Anmeldung[], rechnungen: Rechnung[], p = planung(), heute = "2028-01-01") => rechnungslage({ lager, planung: p, anmeldungen, rechnungen, heute });
const ids = (l: ReturnType<typeof lage>) => ({ neu: l.neu.map((x) => x.a.id), veraltet: l.veraltet.map((x) => x.r.id), ueberzaehlig: l.ueberzaehlig.map((x) => x.r.id) });

test("Ein Entwurf entsteht mit der Zusage, genau einmal, und nie ohne Preise", () => {
  const anmeldungen = [a("zugesagt"), a("wartet", { bestaetigt: "" }), a("weg", { status: "storniert" }), a("hat"), a("keine")];
  const rechnungen = [r(anmeldungen[3]), r(anmeldungen[4], { status: "storniert", updated: "2027-12-05" })];
  assert.deepEqual(ids(lage(anmeldungen, rechnungen)), { neu: ["zugesagt"], veraltet: [], ueberzaehlig: [] });
  assert.equal(lage(anmeldungen, rechnungen, planung({ tarife: null })).neu.length, 0);
});

test("Abgesagt, storniert und doch dabei: Die neue Zusage ergibt wieder eine Rechnung", () => {
  const storniert = (x: Anmeldung) => r(x, { status: "storniert", updated: "2027-12-05 10:00:00.000Z" });
  const vorher = a("x", { bestaetigt: "2027-12-01 08:00:00.000Z" }), wieder = a("x", { bestaetigt: "2027-12-20 08:00:00.000Z" }), wartet = a("x", { bestaetigt: "" });
  assert.deepEqual([vorher, wartet, wieder].map((x) => lage([x], [storniert(x)]).zuPruefen), [0, 0, 1]);
  assert.equal(lage([wieder], [storniert(wieder), r(wieder, { status: "bezahlt" })]).neu.length, 0, "schon eine gültige");
});

test("Unberührte Entwürfe folgen Preisen, Frist und Anmeldung, geänderte nur nach Rückfrage", () => {
  const x = a("x"), eigen = r(x, { zusatz: [{ text: "Rabatt", rappen: -5000 }] });
  for (const p of [planung({ tarife: tarife(60000) }), planung({ zahlbar_bis: "2028-01-20" })]) {
    assert.deepEqual(ids(lage([x], [r(x)], p)).veraltet, ["r-x"]);
    assert.deepEqual(ids(lage([x], [eigen], p)).veraltet, []);
    assert.equal(lage([x], [eigen], p).eintraege[0].geaendert, true);
  }
  assert.deepEqual(ids(lage([a("x", {}, "Robin")], [r(x)])).veraltet, ["r-x"]);
  assert.deepEqual(ids(lage([x], [eigen])), { neu: [], veraltet: [], ueberzaehlig: [] });
  // Die Frist eines Entwurfs ist von Hand verlängert: nicht zurücksetzen.
  const laenger = lage([x], [r(x, { frist: "2028-02-28" })]);
  assert.deepEqual([laenger.nachzufuehren, laenger.eintraege[0].geaendert], [0, false]);
});

test("Gratis ist ein Entscheid: Der Entwurf folgt keinen neuen Preisen mehr und bleibt geprüft gültig", () => {
  const x = a("x"), normal = r(x), null0 = { rappen: 0, text: "" }, gratis = r(x, { zeilen: normal.zeilen.map((z) => ({ ...z, lager: null0, skipass: null0, kurtaxe: null0, gratis: "Ski-Leiter" })), zusatz: [], total: 0 });
  assert.deepEqual(ids(lage([x], [gratis])), { neu: [], veraltet: [], ueberzaehlig: [] });
  assert.deepEqual(ids(lage([x], [gratis], planung({ tarife: tarife(60000) }))).veraltet, [], "neue Preise ändern daran nichts");
  assert.equal(lage([x], [{ ...gratis, geprueft: "2028-01-01" }]).eintraege[0].geprueft, true);
  assert.equal(lage([x], [{ ...gratis, geprueft: "2028-01-01" }], planung({ konto: null })).eintraege[0].geprueft, true, "für 0 Franken braucht es kein Konto");
  // Auch wo schon alles 0 war, etwa bei einem Baby, bleibt der Grund stehen.
  const nurGrund = { ...normal, zeilen: normal.zeilen.map((z) => ({ ...z, gratis: "Küchenteam" })) };
  assert.equal(lage([x], [nurGrund], planung({ tarife: tarife(60000) })).eintraege[0].unberuehrt, false);
});

test("Ohne Zusage braucht es keinen Entwurf, ausser jemand hat ihn bearbeitet oder er hat schon eine Nummer", () => {
  const x = a("x", { bestaetigt: "" });
  assert.deepEqual(ids(lage([x], [r(x)])).ueberzaehlig, ["r-x"]);
  assert.equal(lage([x], [r(x, { nummer: "2028-001" })]).nachzufuehren, 0);
  const eigen = lage([x], [r(x, { zusatz: [{ text: "Rabatt", rappen: -5000 }] })]);
  assert.deepEqual([eigen.nachzufuehren, eigen.eintraege[0].fehlt], [0, "Die Anmeldung ist noch nicht bestätigt."]);
});

test("Geprüft gilt nur für genau das, was die Lagerleitung gesehen hat", () => {
  const x = a("x"), ja = { geprueft: "2028-01-01" }, geprueft = (rechnung: Rechnung, p = planung(), heute?: string, wer = x) => lage([wer], [rechnung], p, heute).eintraege[0].geprueft;
  assert.equal(geprueft(r(x)), false);
  assert.equal(geprueft(r(x, ja)), true);
  assert.equal(geprueft(r(x, ja), planung({ tarife: tarife(60000) })), false, "Preise geändert");
  assert.equal(geprueft(r(x, ja), planung({ zahlbar_bis: "2028-01-20" })), false, "Frist geändert");
  assert.equal(geprueft(r(x, ja), planung({ konto: null })), false, "Konto fehlt");
  assert.equal(geprueft(r(x, ja), planung(), "2028-01-16"), false, "Frist vorbei");
  assert.equal(geprueft(r(x, ja), planung(), undefined, a("x", {}, "Robin")), false, "Anmeldung geändert");
  assert.equal(geprueft(r(x, ja), planung(), undefined, a("x", { bestaetigt: "" })), false, "Zusage zurückgenommen");
  assert.equal(geprueft(r(x, { ...ja, status: "gesendet" })), false, "schon verschickt");
  assert.equal(geprueft(r(x, ja), planung({ tarife: null })), false, "Preise gelöscht");
  const [ohneDatum] = rechnungslage({ lager: { datum_von: "", datum_bis: "" }, planung: planung(), anmeldungen: [x], rechnungen: [r(x, ja)], heute: "2028-01-01" }).eintraege;
  assert.deepEqual([ohneDatum.geprueft, ohneDatum.fehlt], [false, "Es fehlen die Preise oder das Datum des Lagers."]);
});

test("Eine Freigabe gilt nur für dieses Konto, diese Zusage und dieses Lagerdatum", () => {
  const x = a("x"), frei = r(x, { geprueft: "2028-01-01" }), geprueft = (p = planung(), wer = x, l = lager) => rechnungslage({ lager: l, planung: p, anmeldungen: [wer], rechnungen: [frei], heute: "2028-01-01" }).eintraege[0].geprueft;
  assert.equal(geprueft(), true);
  assert.equal(geprueft(planung({ konto: { ...konto, iban: "CH5604835012345678009" } })), false, "anderes gültiges Konto");
  assert.equal(geprueft(planung(), a("x", { bestaetigt: "2027-12-20" })), false, "storniert und neu zugesagt");
  assert.equal(geprueft(planung(), { ...x, kontakt: { ...x.kontakt, email: "neu@example.ch" } }), false, "geht an eine andere Adresse");
  const mitNummer = (telefon: string) => geprueft(planung(), { ...x, kontakt: { ...x.kontakt, telefon } });
  assert.equal(mitNummer("+43 660 000 00 00"), false, "die Adresse fällt auf dem Zahlteil weg");
  assert.equal(mitNummer("+41 79 000 00 00"), true, "gleicher Zahlteil");
  assert.equal(geprueft(planung(), x, { ...lager, datum_bis: "2028-02-13" }), false, "Lager verlängert");
  assert.equal(geprueft(planung({ mail_an: "neu@example.ch" })), true, "was nicht auf der Rechnung steht, ändert nichts");
  assert.equal(lage([x], [{ ...frei, geprueft_fuer: "" }]).eintraege[0].geprueft, false, "Freigaben von vor dieser Regel");
});

test("Lager verschoben: Mit Tagen ausserhalb lässt sich keine Rechnung freigeben", () => {
  const x = a("x"), stand = (datum_von: string, datum_bis: string) => rechnungslage({ lager: { datum_von, datum_bis }, planung: planung(), anmeldungen: [x], rechnungen: [r(x)], heute: "2028-01-01" }).eintraege[0].fehlt;
  assert.equal(stand("2028-02-05", "2028-02-13"), "", "Verlängern ist kein Problem");
  for (const [von, bis] of [["2028-02-06", "2028-02-12"], ["2028-02-05", "2028-02-11"]]) assert.equal(stand(von, bis), "Die Tage der Anmeldung passen nicht mehr zum Lager.");
});

test("Verschickt: Eine neue Frist ist kein Grund zur Korrektur, andere Personen oder Preise schon", () => {
  const x = a("x"), weg = r(x, { status: "gesendet", stand_anmeldung: r(x).stand_anmeldung });
  assert.equal(lage([x], [weg], planung({ zahlbar_bis: "2028-01-30" })).eintraege[0].geaendert, false);
  assert.equal(lage([x], [weg], planung({ tarife: tarife(60000) })).eintraege[0].geaendert, true);
  assert.equal(lage([a("x", {}, "Robin")], [weg]).eintraege[0].geaendert, true);
  assert.equal(lage([{ ...x, kontakt: { ...x.kontakt, email: "neu@example.ch" } }], [weg]).eintraege[0].geaendert, false, "nur die E-Mail-Adresse berichtigt: Auf der Rechnung steht sie nicht");
  // Rechnungen von vor dieser Regel haben eine andere Kennung: Stimmt der Inhalt, gibt es nichts zu melden.
  assert.equal(lage([x], [{ ...weg, stand_anmeldung: "f".repeat(40) }]).eintraege[0].geaendert, false);
});
