/// <reference path="../pb_data/types.d.ts" />
// Verschickt wird nur, was die Lagerleitung einzeln geprüft hat (E-43). Leer = noch nicht geprüft.
migrate((app) => {
  const rechnungen = app.findCollectionByNameOrId("rechnungen");
  rechnungen.fields.add(new DateField({ name: "geprueft" }));
  // Neu steht darin der ganze Vorschlag: Kennung des Inhalts und Zahlungsfrist (src/features/rechnung/lage.ts).
  rechnungen.fields.getByName("stand_anmeldung").max = 50;
  app.save(rechnungen);
}, (app) => {
  const rechnungen = app.findCollectionByNameOrId("rechnungen");
  rechnungen.fields.removeByName("geprueft");
  app.save(rechnungen);
});
