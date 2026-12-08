/// <reference path="../pb_data/types.d.ts" />
// Statistik: Aufbewahrung in ganzen Saisons (1. Oktober bis 30. September) statt in Monaten. So bleibt
// jede angezeigte Saison vollständig, und standardmässig sind zwei abgeschlossene Saisons zu sehen.
// Werte: die laufende Saison und 1, 2 oder 5 abgeschlossene davor, oder unbegrenzt; leer = 2.
// Bisherige Werte sinngemäss: 13 Monate → 1, 25 → 2, 30 (Standard) → leer.
migrate(
  (app) => {
    // Zuerst die Werte, dann die erlaubten Werte: so scheitert keine Validierung.
    app.db().newQuery(
      "UPDATE einstellungen SET statistik_aufbewahrung = CASE statistik_aufbewahrung " +
        "WHEN '13' THEN '1' WHEN '25' THEN '2' WHEN '30' THEN '' ELSE statistik_aufbewahrung END"
    ).execute();
    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    einstellungen.fields.getByName("statistik_aufbewahrung").values = ["1", "2", "5", "unbegrenzt"];
    app.save(einstellungen);
  },
  (app) => {
    app.db().newQuery(
      "UPDATE einstellungen SET statistik_aufbewahrung = CASE statistik_aufbewahrung " +
        "WHEN '1' THEN '13' WHEN '2' THEN '25' WHEN '5' THEN '' ELSE statistik_aufbewahrung END"
    ).execute();
    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    einstellungen.fields.getByName("statistik_aufbewahrung").values = ["13", "25", "30", "unbegrenzt"];
    app.save(einstellungen);
  }
);
