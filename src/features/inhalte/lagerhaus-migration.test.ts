import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { LAGERHAUS_STANDARD } from "./inhaltsseiten.ts";

const migration = readFileSync("pb/pb_migrations/1700000023_lagerhaus_lagerinfos.js", "utf8");
const bisher = "<p>Das Ferienheim Albin liegt im alten Dorfkern von Brigels, ruhig auf einer Sonnenterrasse mit Blick auf die Bündner Berge. Hier schlafen, kochen, essen und verbringen wir die Abende gemeinsam. Skifahren, Schlitteln und Winterwandern beginnen direkt vor der Haustür: Die Talstation der Bergbahnen ist in 5 Minuten erreichbar.</p>";

for (const inhalt of [bisher, "<p>Eigener Text der Lagerleitung</p>", null]) {
  test(`Lagerhaus-Migration: ${inhalt === bisher ? "Standard kürzen" : inhalt ? "eigenen Text erhalten" : "fehlende Seite"}`, () => {
    let gespeichert = false;
    let text = inhalt;
    const record = {
      getString: () => text,
      set: (feld: string, wert: string) => {
        assert.equal(feld, "inhalt");
        text = wert;
      },
    };
    runInNewContext(migration, {
      migrate: (up: (app: unknown) => void) => up({
        findFirstRecordByFilter: () => {
          if (inhalt === null) throw new Error("Nicht gefunden");
          return record;
        },
        save: (seite: unknown) => {
          assert.equal(seite, record);
          gespeichert = true;
        },
      }),
    });
    assert.equal(gespeichert, inhalt === bisher);
    if (inhalt === bisher) {
      assert.ok(text && text.length < bisher.length);
      assert.match(text, /Ferienheim Albin in Brigels/);
    } else {
      assert.equal(text, inhalt);
    }
  });
}

test("Lagerhaus: Migrationen 47 und 48 erhalten eigene Angaben und Reihenfolge", () => {
  const eigenerText = { titel: "Treffpunkt", text: "Wir treffen uns beim Brunnen." };
  const felder: Record<string, unknown> = {
    inhalt: "<p>Eigene Einleitung</p>",
    daten: {
      hinweis: "",
      infos: [eigenerText, { titel: "Verpflegung", text: "Am Vorabend bei der Küche anmelden und einen Tagesrucksack mitbringen. Tee steht immer bereit, die Kaffeemaschine ist gratis nutzbar." }],
    },
  };
  const seite = {
    getString: (feld: string) => feld === "daten" ? JSON.stringify(felder.daten) : felder[feld],
    set: (feld: string, wert: unknown) => { felder[feld] = wert; },
  };
  let gespeichert = 0;
  const app = { findRecordsByFilter: () => [seite], save: () => gespeichert++ };
  for (const datei of ["1700000047_lagerhaus_2027.js", "1700000048_lagerhaus_hinweise.js"]) {
    runInNewContext(readFileSync(`pb/pb_migrations/${datei}`, "utf8"), {
      migrate: (up: (app: unknown) => void) => { up(app); up(app); },
    });
  }
  assert.equal(gespeichert, 2);
  assert.equal(felder.inhalt, "<p>Eigene Einleitung</p>");
  assert.deepEqual(structuredClone(felder.daten), {
    hinweis: "",
    infos: [eigenerText, { titel: "Verpflegung", text: LAGERHAUS_STANDARD.infos[1].text }],
  });
});
