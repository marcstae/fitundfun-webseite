/// <reference path="../pb_data/types.d.ts" />
// Statistik: Feld «quelle» für übernommene Einträge. Die Umami-Historie (Import am 2026-12-08,
// created 09:23:58–09:24:02 UTC) hat als Uhrzeit den Import, nicht den Besuch: Die Auswertung nach
// Wochentag und Stunde lässt sie darum aus. Eigene Erfassung: leer.
migrate(
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    if (!statistik.fields.getByName("quelle")) {
      statistik.fields.add(new Field({ name: "quelle", type: "text", max: 20 }));
      app.save(statistik);
    }
    app.db().newQuery(
      "UPDATE statistik SET quelle = 'umami' WHERE created BETWEEN '2026-12-08 09:23:58' AND '2026-12-08 09:24:02'"
    ).execute();
  },
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    statistik.fields.removeByName("quelle");
    app.save(statistik);
  }
);
