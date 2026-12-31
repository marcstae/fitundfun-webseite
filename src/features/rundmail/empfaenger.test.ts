import { test } from "node:test";
import assert from "node:assert/strict";
import { adressenAus, empfaengerListe } from "./empfaenger.ts";

test("Adressen aus Outlook, Excel und einfachen Listen", () => {
  const liste = (t: string) => adressenAus(t).map((a) => `${a.name}|${a.email}`);
  assert.deepEqual(liste('Petra Muster <Petra@Example.ch>; "Muster, Reto" <reto@example.ch>;'), ["Petra Muster|petra@example.ch", "Reto Muster|reto@example.ch"]);
  assert.deepEqual(liste("Petra\tMuster\tpetra@example.ch\r\nreto@example.ch\tReto Muster\r\n\r\nohne Adresse"), ["Petra Muster|petra@example.ch", "Reto Muster|reto@example.ch"]);
  assert.deepEqual(liste("a@example.ch, b@example.ch,Carla D'Angelo <c.d-e_f+g@sub.example.co.uk>"), ["|a@example.ch", "|b@example.ch", "Carla D'Angelo|c.d-e_f+g@sub.example.co.uk"]);
  assert.deepEqual(liste("'petra@example.ch' <petra@example.ch>\nPetra <PETRA@example.ch>"), ["Petra|petra@example.ch"], "doppelte einmal, mit Namen");
  assert.deepEqual(liste("Pat O'Neill <o'neill@example.ch>; 'reto@example.ch'; 'd'angelo@example.ch'"), ["Pat O'Neill|o'neill@example.ch", "|reto@example.ch", "|d'angelo@example.ch"]);
  assert.deepEqual(liste("mailto:petra@example.ch\nkein@punkt @x.ch"), ["|petra@example.ch"]);
});

test("Gruppen: jede Adresse einmal, Angemeldete bekommen keine Erinnerung", () => {
  const a = (email: string, aktiv = true) => ({ name: email[0].toUpperCase(), email, aktiv });
  const adressen = [a("c@example.ch"), a("a@example.ch"), a("b@example.ch", false)];
  const dabei = [{ name: "A", email: "A@Example.ch" }, { name: "B", email: "b@example.ch" }, { name: "D", email: "d@example.ch" }];
  const wer = (g: "alle" | "angemeldet" | "offen") => empfaengerListe(g, adressen, dabei).map((e) => e.email[0]).join("");
  assert.deepEqual([wer("alle"), wer("angemeldet"), wer("offen")], ["abcd", "abd", "c"]);
});
