import { test } from "node:test";
import assert from "node:assert/strict";
import { LEERE_TARIFE } from "../planung/tarife.ts";
import type { Person } from "./personen.ts";
import { csvZeile, zusammenzug } from "./zahlen.ts";

const LAGER = { von: "2028-02-05", bis: "2028-02-12" };
const p = (neu: Partial<Person>): Person => ({ vorname: "A", nachname: "Muster", geburtsdatum: "1980-01-01", anreise: LAGER.von, abreise: LAGER.bis, sport: "ski", niveau: "mittel", skipass_von: "2028-02-06", skipass_bis: "2028-02-11", ausweis: false, vegetarisch: false, allergien: "", leiter: false, ...neu });

test("Zusammenzug zählt Nächte, Skipässe je Stufe, Gruppen und Essen", () => {
  const z = zusammenzug([p({}), p({ vegetarisch: true }), p({ vorname: "Kind", geburtsdatum: "2016-02-05", allergien: "Nüsse" }),
    p({ vorname: "Kurz", anreise: "2028-02-10", skipass_von: "2028-02-11", sport: "snowboard", leiter: true }), p({ vorname: "Ohne", sport: "", niveau: "", skipass_von: "", skipass_bis: "" })], LAGER, LEERE_TARIFE);
  assert.deepEqual([z.personen, z.vegetarisch, z.allergien], [5, ["A Muster"], [{ name: "Kind Muster", text: "Nüsse" }]]);
  assert.deepEqual(z.naechte.map((n) => `${n.tag}${n.anzahl}`), ["Sa4", "So4", "Mo4", "Di4", "Mi4", "Do5", "Fr5"]);
  assert.deepEqual(z.skipaesse.map((s) => [s.anzahl, s.stufe, s.tage, s.zeitraum]), [[2, "Erwachsene ab 18", 6, "So–Fr"], [1, "Junior 6–17", 6, "So–Fr"], [1, "Erwachsene ab 18", 1, "Fr"]]);
  assert.deepEqual(z.gruppen.map((g) => [g.sport, ...g.niveaus.map((n) => n.anzahl)]), [["Ski", 0, 3, 0], ["Snowboard", 0, 1, 0]]);
  assert.deepEqual(z.leiter, [{ name: "Kurz Muster", sport: "Snowboard" }]);
});

test("Ein Skipass am ersten Samstag ist ein anderer als am letzten", () => {
  const am = (tag: string) => p({ skipass_von: tag, skipass_bis: tag });
  assert.deepEqual(zusammenzug([am(LAGER.von), am(LAGER.bis), am(LAGER.bis), am("2028-02-09")], LAGER, null).skipaesse.map((s) => [s.anzahl, s.zeitraum]), [[2, "Sa 12."], [1, "Sa 5."], [1, "Mi"]]);
});

test("Zusammenzug mit Ausnahmen: Wer nur tagsüber kommt, isst mit, schläft aber nicht", () => {
  const ohne = { skipass_von: "", skipass_bis: "" };
  const z = zusammenzug([p({}), p({ anreise: "2028-02-09", abreise: "2028-02-09", ...ohne }), p({ weg: ["2028-02-08"], pause: ["2028-02-08"] }), p({ ohne_nacht: ["2028-02-09"], ...ohne }), p({ anreise: LAGER.bis, abreise: LAGER.bis, ...ohne })], LAGER, null);
  assert.deepEqual(z.naechte.map((n) => `${n.tag}${n.anzahl}`), ["Sa3", "So3", "Mo2", "Di2", "Mi2", "Do3", "Fr3"]);
  assert.deepEqual(z.tagesgaeste, [{ tag: "Mi", anzahl: 1 }, { tag: "Sa 12.", anzahl: 1 }]);
  assert.deepEqual(z.skipaesse.map((s) => [s.anzahl, s.tage, s.zeitraum]), [[1, 6, "So–Fr"], [1, 5, "So, Mo, Mi, Do, Fr"]]);
});

test("Export: keine Formeln, Anführungszeichen und Umbrüche bleiben heil", () => {
  assert.equal(csvZeile(['=HYPERLINK("x")', "+41 79", "-1", "@a", 'Sagt "Hoi"', "a\nb;c", true, false, -5]), `"'=HYPERLINK(""x"")";"+41 79";"'-1";"'@a";"Sagt ""Hoi""";"a\nb;c";"ja";"";"-5"`);
});
