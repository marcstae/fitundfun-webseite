import { test } from "node:test";
import assert from "node:assert/strict";
import { besucheGruppieren, ereignisZeilen, haushalte } from "./besucher.ts";

test("besucheGruppieren, ereignisZeilen und haushalte: eine Zeile je Ereignis, Gleiches direkt hintereinander zusammen, Pausen, Haushalt über die IP", () => {
  const e = (besucher: string, zeit: string, typ: "seite" | "download" | "freischaltung" | "fehlversuch", pfad = "", dokument = "") =>
    ({ besucher, created: `2026-12-10 ${zeit}.000Z`, typ, pfad, sammlung: dokument ? "dokumente_intern" : "", dokument, name: "", jahr: 0, herkunft: "", quelle: "" });
  const tag = [
    e("b", "14:00:00", "seite", "/"),
    e("a", "14:01:00", "seite", "/lager/2027"),
    e("a", "14:01:30", "seite", "/lagerhaus"),
    e("a", "14:03:00", "freischaltung"),
    e("b", "14:05:00", "seite", "/kontakt"),
    e("a", "14:03:01", "download", "", "x"),
    e("a", "14:03:01", "download", "", "x"),
    e("a", "14:03:05", "download", "", "y"),
    e("a", "14:20:00", "seite", "/lager"),
    e("c", "14:30:00", "seite", "/"),
  ];
  const gruppen = besucheGruppieren(tag);
  assert.deepEqual(gruppen.map((g) => [g.besucher, g.ereignisse.length, g.erster.slice(11, 16)]), [["b", 2, "14:00"], ["a", 7, "14:01"], ["c", 1, "14:30"]]);
  assert.deepEqual(
    ereignisZeilen(gruppen[1].ereignisse).map((z) => (z.art === "pause" ? `Pause ${z.minuten}` : `${z.art} ${z.ereignisse.length}`)),
    ["seite 1", "seite 1", "freischaltung 1", "download 2", "download 1", "Pause 17", "seite 1"]
  );
  assert.deepEqual(ereignisZeilen([]), []);
  const download = e("a", "14:00:00", "download", "", "x");
  assert.equal(ereignisZeilen([download, { ...download, herkunft: "Bluewin Mail" }]).length, 2, "verschiedene Quellen getrennt");
  assert.equal(ereignisZeilen([{ ...download, herkunft: "appsuite.sunrise.ch" }, { ...download, herkunft: "Sunrise Mail" }]).length, 1, "alte Domain und neuer Dienst ergeben eine Quelle");
  // Haushalt: zwei Geräte auf derselben Seite bleiben zwei Zeilen (jede mit ihrem Gerät).
  assert.equal(ereignisZeilen([e("a", "14:00:00", "seite", "/"), e("c", "14:00:10", "seite", "/")]).length, 2);
  // a und c teilen IP und Kanton (Haushalt), b ist allein; neueste Aktivität zuerst.
  const info = new Map([["a", { ip: "198.51.100.1", region: "CH-AG" }], ["c", { ip: "198.51.100.1", region: "CH-AG" }], ["b", { ip: "198.51.100.1", region: "CH-ZH" }]]);
  assert.deepEqual(haushalte(gruppen, info).map((h) => [h.mitglieder.map((m) => m.besucher).join("+"), h.ereignisse.length]), [["a+c", 8], ["b", 2]]);
  assert.deepEqual(haushalte(gruppen, new Map()).map((h) => h.mitglieder.length), [1, 1, 1], "ohne IP jede Person allein");
});
