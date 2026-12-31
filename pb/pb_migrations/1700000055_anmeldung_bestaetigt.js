/// <reference path="../pb_data/types.d.ts" />
// Definitive Zusage der Lagerleitung (E-42). Leer = eingegangen, aber noch nicht bestätigt.
migrate((app) => {
  const anmeldungen = app.findCollectionByNameOrId("anmeldungen");
  anmeldungen.fields.add(new DateField({ name: "bestaetigt" }));
  app.save(anmeldungen);
}, (app) => {
  const anmeldungen = app.findCollectionByNameOrId("anmeldungen");
  anmeldungen.fields.removeByName("bestaetigt");
  app.save(anmeldungen);
});
