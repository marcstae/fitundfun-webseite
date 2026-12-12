/// <reference path="../pb_data/types.d.ts" />
// Öffentliche Dokumente: Dateifeld geschützt (#38). Sonst blieb eine früher geteilte direkte PocketBase-URL
// gültig, wenn das Lager wieder ein Entwurf wird; jetzt gilt beim Download die View-Regel des Datensatzes.
// Veröffentlichte Dokumente erfüllen die Regel auch ohne Anmeldung: Website-Route und Links aus Mails bleiben gleich.
migrate(
  (app) => {
    const dokumente = app.findCollectionByNameOrId("dokumente");
    dokumente.fields.getByName("datei").protected = true;
    app.save(dokumente);
  },
  (app) => {
    const dokumente = app.findCollectionByNameOrId("dokumente");
    dokumente.fields.getByName("datei").protected = false;
    app.save(dokumente);
  }
);
