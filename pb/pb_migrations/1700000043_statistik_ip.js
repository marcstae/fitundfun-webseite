/// <reference path="../pb_data/types.d.ts" />
// Statistik: Index auf der IP für «weitere Geräte im Haushalt» (gleiche IP im selben Kanton). Ohne ihn las jede
// Personenseite die ganze Tabelle (Lasttest mit 6 Saisons: 0,32 s je Person).
migrate(
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    statistik.addIndex("idx_statistik_ip", false, "ip", "");
    app.save(statistik);
  },
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    statistik.removeIndex("idx_statistik_ip");
    app.save(statistik);
  }
);
