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
  assert.deepEqual([z.personen, z.vegetarisch, z.allergien], [5, 1, ["Kind Muster: Nüsse"]]);
  assert.deepEqual(z.naechte, [["Sa", 4], ["So", 4], ["Mo", 4], ["Di", 4], ["Mi", 4], ["Do", 5], ["Fr", 5]]);
  assert.deepEqual(z.skipaesse, [["Erwachsene ab 18, 6 Tage (So–Fr)", 2], ["Erwachsene ab 18, 1 Tag (Fr)", 1], ["Junior 6–17, 6 Tage (So–Fr)", 1]]);
  assert.deepEqual(z.gruppen, [["Ski mittel", 3], ["Snowboard mittel", 1]]);
  assert.deepEqual(z.leiter, ["Kurz Muster (Snowboard)"]);
});

test("Export: keine Formeln, Anführungszeichen und Umbrüche bleiben heil", () => {
  assert.equal(csvZeile(['=HYPERLINK("x")', "+41 79", "-1", "@a", 'Sagt "Hoi"', "a\nb;c", true, false, -5]), `"'=HYPERLINK(""x"")";"+41 79";"'-1";"'@a";"Sagt ""Hoi""";"a\nb;c";"ja";"";"-5"`);
});
