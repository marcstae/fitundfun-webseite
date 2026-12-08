/// <reference path="../pb_data/types.d.ts" />
// Besucher über eine Saison wiedererkennen, ohne Cookie: Die Website bildet den Besucher-Hash mit einem
// Salz je Saison (statt je Tag im Speicher). Das Salz liegt hier, ohne API-Regeln; nur der Hook gibt es
// der Website (statistik.pb.js). Das nächtliche Aufräumen löscht vergangene Saisons: Danach ist kein
// Eintrag mehr einer Person zuzuordnen. einstellungen.statistik_eindeutig_ab: Tag der Umstellung (vorher
// sind Besucher nur pro Tag eindeutig).
migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId("statistik_salz");
    } catch {
      app.save(
        new Collection({
          name: "statistik_salz",
          type: "base",
          fields: [
            { name: "saison", type: "number", required: true, onlyInt: true, min: 2000 },
            { name: "wert", type: "text", required: true, min: 32 },
            { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          ],
          indexes: ["CREATE UNIQUE INDEX idx_statistik_salz_saison ON statistik_salz (saison)"],
        })
      );
    }
    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    if (!einstellungen.fields.getByName("statistik_eindeutig_ab")) {
      einstellungen.fields.add(new Field({ name: "statistik_eindeutig_ab", type: "text", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }));
      app.save(einstellungen);
      // UTC-Tag (goja kennt keine Zeitzonen in Intl); weicht nur um Mitternacht vom Schweizer Tag ab.
      const heute = new Date().toISOString().slice(0, 10);
      app.db().newQuery("UPDATE einstellungen SET statistik_eindeutig_ab = {:heute}").bind({ heute: heute }).execute();
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("statistik_salz"));
    } catch {}
    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    einstellungen.fields.removeByName("statistik_eindeutig_ab");
    app.save(einstellungen);
  }
);
