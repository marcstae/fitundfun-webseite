import { test } from "node:test";
import assert from "node:assert/strict";
import type { Person } from "../anmeldung/personen.ts";
import { franken, LEERE_TARIFE, nachtpreis, type Tarife } from "../planung/tarife.ts";
import { depotAendern, fehltPreis, kartendepot, rechnungPruefen, summe, vorschlag } from "./rechnen.ts";
import { latein, rechnungPdf } from "./rechnung-pdf.ts";

const tage = (preise: Record<number, number>) => Array.from({ length: 8 }, (_, i) => (preise[i + 1] === undefined ? null : preise[i + 1] * 100));
/** Tarife der Lager 2023 bis 2027 aus den veröffentlichten Lagerinfos, soweit hier gebraucht. */
const tarife = (skipass: Tarife["skipass"]): Tarife => ({
  lager: [{ name: "Erwachsene", ab: 21, bis: null, woche: 51000, nacht: null }, { name: "Jugendliche", ab: 10, bis: 20, woche: 43000, nacht: null }, { name: "Kinder", ab: 7, bis: 9, woche: 40000, nacht: null },
    { name: "Kinder", ab: 4, bis: 6, woche: 17000, nacht: null }, { name: "Babys", ab: 0, bis: 3, woche: 0, nacht: null }],
  skipass, kurtaxe: [{ name: "Alle", ab: 0, bis: null, nacht: 200 }], kartendepot: 500,
});
const lager = (von: string, bis: string) => ({ von, bis });
const p = (geburtsdatum: string, l: { von: string; bis: string }, neu: Partial<Person> = {}): Person => {
  const t = (n: number) => new Date(Date.parse(l.von) + n * 86400000).toISOString().slice(0, 10);
  return { vorname: "Alex", nachname: "Muster", geburtsdatum, anreise: l.von, abreise: l.bis, sport: "ski", niveau: "mittel", skipass_von: t(1), skipass_bis: t(6), ausweis: false, vegetarisch: false, allergien: "", leiter: false, ...neu };
};
const total = (personen: Person[], l: { von: string; bis: string }, t: Tarife) => { const v = vorschlag(personen, l, t); return summe(v.zeilen, v.zusatz) / 100; };

test("Die Berechnung trifft die vier bisherigen Rechnungen auf den Franken", () => {
  const ls = { name: "Lehrlinge und Studenten", ab: 17, bis: 24, ausweis: true };
  const e = { name: "Erwachsene", ab: 17, bis: null, ausweis: false }, j = { name: "Jugendliche", ab: 0, bis: 16, ausweis: false, tage: tage({}) };
  const l23 = lager("2023-02-04", "2023-02-11"), l24 = lager("2024-02-03", "2024-02-10"), l26 = lager("2026-01-31", "2026-02-07"), l27 = lager("2027-02-06", "2027-02-13");
  assert.equal(total([p("2004-06-15", l23, { ausweis: true })], l23, tarife([{ ...ls, tage: tage({ 6: 257 }) }, { ...e, tage: tage({}) }, j])), 706);
  assert.equal(total([p("2004-06-15", l24, { ausweis: true, abreise: "2024-02-04", skipass_von: "2024-02-04", skipass_bis: "2024-02-04" })], l24, tarife([{ ...ls, tage: tage({ 1: 50 }) }, { ...e, tage: tage({}) }, j])), 127);
  assert.equal(total([p("2004-06-15", l26)], l26, tarife([{ ...ls, tage: tage({ 6: 265 }) }, { ...e, tage: tage({ 6: 288 }) }, j])), 817);
  assert.equal(total([p("2004-06-15", l27, { ausweis: true })], l27, tarife([{ ...e, ab: 18, tage: tage({ 6: 248 }) }, { ...j, bis: 17 }])), 777);
});

const L = lager("2028-02-05", "2028-02-12");
const T = tarife([{ name: "Erwachsene", ab: 18, bis: null, ausweis: false, tage: tage({ 6: 248 }) }, { name: "Junior", ab: 6, bis: 17, ausweis: false, tage: tage({ 6: 124 }) }, { name: "Kinder", ab: 0, bis: 5, ausweis: false, tage: Array(8).fill(0) }]);

test("Es zählt das Alter am ersten Lagertag", () => {
  const woche = (geb: string) => vorschlag([p(geb, L)], L, T).zeilen[0].lager.rappen;
  assert.deepEqual(["2007-02-05", "2007-02-06", "2018-02-05", "2018-02-06", "2024-02-05", "2024-02-06"].map(woche), [51000, 43000, 43000, 40000, 17000, 0]);
});

test("Teilwoche: Nächte mal Nachtpreis, höchstens die Wochenpauschale", () => {
  const tag = lager(L.von, L.von), gast = p("1980-01-01", tag, { skipass_von: "", skipass_bis: "" });
  assert.equal(total([gast], tag, T), 0, "Tagesbesuch im eintägigen Lager");
  assert.equal(total([{ ...gast, preis: { lager: 2000 } }], tag, T), 20);
  assert.deepEqual([51000, 43000, 40000, 17000, 0, null].map(nachtpreis), [8000, 7000, 6000, 3000, 0, null]);
  const teil = (abreise: string) => vorschlag([p("1980-01-01", L, { abreise, skipass_von: "", skipass_bis: "" })], L, T).zeilen[0].lager;
  assert.deepEqual(teil("2028-02-06"), { rappen: 8000, text: "1 Nacht" });
  assert.deepEqual(teil("2028-02-11"), { rappen: 48000, text: "6 Nächte" });
  const spaet = { ...T, lager: T.lager.map((s) => ({ ...s, nacht: 10000 })) };
  assert.equal(vorschlag([p("1980-01-01", L, { abreise: "2028-02-11" })], L, spaet).zeilen[0].lager.rappen, 51000, "nie teurer als die Woche");
});

test("Ausnahmen: nur was jemand wirklich nutzt, kostet etwas", () => {
  const zeile = (neu: Partial<Person>, tarife = T) => vorschlag([p("1980-01-01", L, neu)], L, tarife).zeilen[0], kurz = (neu: Partial<Person>, tarife = T) => { const z = zeile(neu, tarife); return [z.lager.rappen, z.lager.text, z.skipass.rappen, z.kurtaxe.rappen]; };
  const ohnePass = { skipass_von: "", skipass_bis: "" }, naechte = (...n: number[]) => n.map((x) => `2028-02-${String(x).padStart(2, "0")}`);
  assert.deepEqual(kurz({ anreise: "2028-02-09", abreise: "2028-02-09", ...ohnePass }), [0, "ohne Übernachtung", 0, 0], "Tagesbesuch");
  assert.deepEqual(kurz({ ohne_nacht: naechte(5, 6, 7, 8, 9, 10, 11) }), [0, "ohne Übernachtung", 24800, 0], "schläft auswärts, fährt die ganze Woche");
  assert.deepEqual(kurz({ weg: naechte(8, 9), ...ohnePass }), [32000, "4 Nächte", 0, 800], "zwischendurch weg");
  assert.deepEqual(kurz({ ohne_nacht: naechte(8), ...ohnePass }), [48000, "6 Nächte", 0, 1200]);
  assert.deepEqual(kurz({ weg: naechte(8), ohne_nacht: naechte(5, 6, 9, 10, 11), ...ohnePass }), [0, "ohne Übernachtung", 0, 0], "nur Besuchstage");
  // Skipass mit Lücke: Der Preis für fünf Tage am Stück wäre zu tief. Gratis bleibt gratis, ein eigener Preis gilt.
  const alleTage = { ...T, skipass: T.skipass.map((s) => ({ ...s, tage: s.tage.map((x) => x ?? 9900) })) }, luecke = { pause: naechte(8) };
  assert.equal(zeile(luecke, alleTage).skipass.rappen, null);
  assert.equal(zeile({ ...luecke, preis: { skipass: 23000 } }, alleTage).skipass.rappen, 23000);
  assert.equal(vorschlag([p("2024-01-01", L, luecke)], L, alleTage).zeilen[0].skipass.rappen, 0);
  // Ein Tagesbesuch braucht keinen Preis, auch wenn noch gar keine eingetragen sind.
  assert.ok(!fehltPreis([zeile({ anreise: "2028-02-09", abreise: "2028-02-09", ...ohnePass }, LEERE_TARIFE)]));
});

test("Eigener Preis gilt vor dem berechneten, einzeln je Art", () => {
  const zeile = (preis: Person["preis"], neu: Partial<Person> = {}, tarife = T) => { const z = vorschlag([p("1980-01-01", L, { ...neu, preis })], L, tarife).zeilen[0]; return [z.lager.rappen, z.skipass.rappen, z.kurtaxe.rappen]; };
  assert.deepEqual(zeile(undefined), [51000, 24800, 1400]);
  assert.deepEqual(zeile({ lager: 30000 }), [30000, 24800, 1400]);
  assert.deepEqual(zeile({ lager: 0, skipass: 0, kurtaxe: 0 }), [0, 0, 0], "gratis ist nicht «leer»");
  assert.deepEqual(zeile({ lager: 3000 }, { anreise: "2028-02-09", abreise: "2028-02-09", skipass_von: "", skipass_bis: "" }), [3000, 0, 0], "Tagesbesuch mit Beitrag ans Essen");
  assert.deepEqual(zeile({ skipass: 5000 }, { skipass_bis: "2028-02-08" }), [51000, 5000, 1400], "wo der Tarif keinen Preis hat");
  assert.deepEqual(zeile({ lager: 1, skipass: 2, kurtaxe: 3 }, {}, LEERE_TARIFE), [1, 2, 3], "ganz ohne Tarif");
});

test("Preis pro Nacht: leer folgt er der Woche, eingetragen gilt er", () => {
  const mit = (nacht: number | null) => vorschlag([p("1980-01-01", L, { abreise: "2028-02-07", skipass_von: "", skipass_bis: "" })], L, { ...T, lager: T.lager.map((s) => ({ ...s, nacht })) }).zeilen[0].lager.rappen;
  assert.deepEqual([mit(null), mit(7900), mit(0)], [16000, 15800, 0]);
});

test("Fehlende Preise bleiben offen statt 0, Gratis bleibt 0", () => {
  const v = vorschlag([p("1980-01-01", L, { skipass_bis: "2028-02-08" })], L, T);
  assert.equal(v.zeilen[0].skipass.rappen, null);
  assert.ok(fehltPreis(v.zeilen));
  const baby = vorschlag([p("2026-01-01", L, { skipass_von: "", skipass_bis: "" })], L, T);
  assert.ok(!fehltPreis(baby.zeilen));
  assert.deepEqual([summe(baby.zeilen, baby.zusatz), baby.zusatz], [1400, []]);
  assert.ok(fehltPreis(vorschlag([p("1980-01-01", L)], L, LEERE_TARIFE).zeilen));
});

test("Eingaben aus dem Cockpit: nur ganze Rappen, fremde Felder fallen weg", () => {
  assert.equal(rechnungPruefen(null), null);
  const r = rechnungPruefen({ an: { name: "A", x: 1 }, zeilen: [{ name: "B", lager: { rappen: 10.5, text: "x" }, skipass: { rappen: "5" }, kurtaxe: { rappen: 200, text: "" } }], zusatz: [{ text: "Rabatt", rappen: -5000 }, { text: "", rappen: 0 }], frist: "morgen" })!;
  assert.deepEqual([r.zeilen[0].lager.rappen, r.zeilen[0].skipass.rappen, r.zeilen[0].kurtaxe.rappen, r.zusatz, r.frist], [null, null, 200, [{ text: "Rabatt", rappen: -5000 }], ""]);
});

test("PDF: Beträge, Guthaben, viele Personen, fremde Zeichen und Strassen ohne Nummer", async () => {
  assert.deepEqual([234600, -5000, 0, 100000050].map(franken), ["2’346.00", "–50.00", "0.00", "1’000’000.50"]);
  const konto = { name: "Lager Beispiel", strasse: "Beispielstrasse 1", plz: "8000", ort: "Zürich", iban: "CH9300762011623852957" };
  const v = vorschlag(Array.from({ length: 15 }, () => p("1980-01-01", L)), L, T);
  const basis = { lager: { titel: "fit&fun Familienlager", zeitraum: "5. – 12. Februar 2028" }, nummer: "2028-001", datum: "2028-01-04", frist: "2028-01-18", konto, grundlage: "Anmeldung vom 3. November 2027 und Lagerbeschrieb 2028" };
  const seiten = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length;
  assert.equal(seiten(await rechnungPdf({ ...basis, ...v, total: summe(v.zeilen, v.zusatz), an: { name: "Ana Petrović-Şahin", strasse: "Dorfplatz", plz: "7165", ort: "Breil/Brigels" } })), 2);
  const fuenf = vorschlag(Array.from({ length: 5 }, () => p("1980-01-01", L)), L, T), adresse = { name: "A", strasse: "Weg 1a", plz: "5000", ort: "Aarau" };
  assert.equal(seiten(await rechnungPdf({ ...basis, ...fuenf, total: summe(fuenf.zeilen, fuenf.zusatz), an: adresse })), 1, "fünf Personen auf einer Seite");
  const eine = vorschlag([p("1980-01-01", L)], L, T);
  assert.equal(seiten(await rechnungPdf({ ...basis, ...eine, total: summe(eine.zeilen, eine.zusatz), an: { name: "A", strasse: "Weg 1a", plz: "5000", ort: "Aarau" } })), 1);
  assert.equal(seiten(await rechnungPdf({ ...basis, ...eine, zusatz: [{ text: "Guthaben", rappen: -100000 }], total: -22000, an: { name: "A", strasse: "", plz: "", ort: "" } })), 1);
});

test("Gratis mit Grund: Er übersteht das Speichern, ein leerer zählt nicht", () => {
  const zeile = { name: "Kim Muster", kategorie: "Erwachsene ab 21", lager: { rappen: 0, text: "ganze Woche" }, skipass: { rappen: 0, text: "6 Tage" }, kurtaxe: { rappen: 0, text: "7 Nächte" } };
  const nach = (gratis: unknown) => rechnungPruefen({ an: {}, zeilen: [{ ...zeile, gratis }], zusatz: [], frist: "" })!.zeilen[0];
  assert.deepEqual(nach("  Ski-Leiter "), { ...zeile, gratis: "Ski-Leiter" });
  for (const leer of ["", "  ", undefined, 5]) assert.deepEqual(nach(leer), zeile);
  assert.deepEqual([kartendepot(3, 500), kartendepot(0, 500), kartendepot(2, null)], [[{ text: "Kartendepot, 3 × 5.00", rappen: 1500 }], [], []]);
});

test("Kartendepot bei «Gratis» und manuellen Preisen: Nur das automatische Depot ändert sich", () => {
  const auto = (n: number) => ({ text: `Kartendepot, ${n} × 5.00`, betrag: String(n * 5) }), rabatt = { text: "Rabatt", betrag: "-20" }, bezahlt = { text: "Kartendepot bereits bezahlt", betrag: "-5" }, schluessel = { text: "Schlüsseldepot Zimmer", betrag: "5" };
  assert.deepEqual(depotAendern([rabatt, auto(3), bezahlt], 3, -1, 500), [rabatt, auto(2), bezahlt], "am selben Platz, eine Gutschrift bleibt");
  assert.deepEqual(depotAendern([rabatt, auto(2), bezahlt], 2, 1, 500), [rabatt, auto(3), bezahlt]);
  for (const andere of [[], [schluessel], [bezahlt], [rabatt]]) {
    assert.deepEqual(depotAendern([auto(1), ...andere], 1, -1, 500), andere);
    assert.deepEqual(depotAendern(andere, 0, 1, 500), [auto(1), ...andere], "zurück, egal, was sonst noch dasteht");
  }
  // Umbenannt, geändert oder gelöscht: nichts wegzunehmen. Der Editor merkt sich das und holt danach auch nichts zurück.
  for (const eigene of [[{ text: "Kartenpfand Alex", betrag: "5" }], [{ ...auto(1), betrag: "10" }], [auto(2)], [schluessel], []]) {
    assert.equal(depotAendern(eigene, 1, -1, 500), null);
    assert.equal(depotAendern(eigene, 1, 1, 500), null, "keine zweite Zeile, wenn das verbliebene Depot bearbeitet wurde");
  }
  assert.deepEqual([depotAendern([rabatt], 1, -1, null), depotAendern([rabatt], 0, 1, null)], [null, null], "ohne Depot im Tarif");
  const zeile = { name: "Kim", kategorie: "", lager: { rappen: 0, text: "" }, skipass: { rappen: 0, text: "" }, kurtaxe: { rappen: 0, text: "" } }, nach = (mehr: object) => rechnungPruefen({ an: {}, zeilen: [{ ...zeile, ...mehr }], zusatz: [], frist: "" })!.zeilen[0];
  assert.deepEqual([nach({ gratis: "Küchenteam", ohne_depot: true }), nach({ ohne_depot: true })], [{ ...zeile, gratis: "Küchenteam", ohne_depot: true }, { ...zeile, ohne_depot: true }], "auch ein einzeln auf 0 gesetzter Pass merkt sich das weggefallene Depot");
});

test("Ein zu grosser Zusatzbetrag wird abgelehnt und nicht zu 0", () => {
  const mit = (rappen: unknown) => rechnungPruefen({ an: {}, zeilen: [], zusatz: [{ text: "Rabatt", rappen }], frist: "" });
  for (const falsch of [10_000_001, -10_000_001, 1.5, "5", null]) assert.equal(mit(falsch), null, String(falsch));
  assert.deepEqual(mit(-5000)?.zusatz, [{ text: "Rabatt", rappen: -5000 }]);
});

test("Ein Gratis-Skipass kostet auch kein Kartendepot, ein fehlender Preis schon", () => {
  const depot = (personen: Person[]) => summe([], vorschlag(personen, L, T).zusatz);
  const gross = p("1980-01-01", L), klein = p("2024-01-01", L);
  assert.deepEqual([depot([gross]), depot([klein]), depot([gross, klein])], [500, 0, 500]);
  assert.equal(depot([{ ...gross, preis: { lager: 0, skipass: 0, kurtaxe: 0 } }]), 0, "abgemacht: alles gratis");
  assert.equal(depot([{ ...gross, preis: { lager: 0 } }]), 500, "nur das Lager gratis");
  assert.equal(depot([{ ...gross, skipass_bis: "2028-02-08" }]), 500, "der Preis kommt noch");
});

test("Zahlteil: Namen verlieren keine Buchstaben", () => {
  assert.deepEqual(["Đorđević Đurđica", "Łukasz Wałęsa", "Yıldız", "D’Angelo", "Lœw", "Müller-Ça"].map(latein), ["Dordevic Durdica", "Lukasz Walesa", "Yildiz", "D'Angelo", "Loew", "Müller-Ça"]);
});
