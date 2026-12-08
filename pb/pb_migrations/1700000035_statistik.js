/// <reference path="../pb_data/types.d.ts" />
// Eigene Besucherstatistik (Cockpit «Statistik», Hooks in statistik.pb.js):
// - neue Sammlung statistik, ohne API-Regeln: Nur die Hooks schreiben und lesen sie
// - einstellungen.statistik_aufbewahrung: wie lange Rohdaten bleiben; leer = 30 Monate
// Die Feldregeln sind die Prüfung an der Vertrauensgrenze: Was nicht passt, speichert PocketBase nicht.
migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId("statistik");
    } catch {
      app.save(
        new Collection({
          name: "statistik",
          type: "base",
          fields: [
            { name: "tag", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
            { name: "typ", type: "select", required: true, maxSelect: 1, values: ["seite", "download", "freischaltung"] },
            { name: "pfad", type: "text", max: 300, pattern: "^/" },
            { name: "sammlung", type: "select", maxSelect: 1, values: ["dokumente", "dokumente_intern"] },
            { name: "dokument", type: "text", pattern: "^[a-z0-9]{15}$" },
            { name: "herkunft", type: "text", max: 100 },
            { name: "geraet", type: "select", maxSelect: 1, values: ["handy", "tablet", "computer"] },
            { name: "system", type: "text", max: 20 },
            { name: "land", type: "text", pattern: "^[A-Z]{2}$" },
            // Kanton bzw. Bundesland nach ISO 3166-2 (CH-ZH), aus cf-region-code; keine Stadt.
            { name: "region", type: "text", pattern: "^[A-Z]{2}-[A-Z0-9]{1,3}$" },
            // Tages-Hash (lib/statistik.ts), keine IP-Adresse.
            { name: "besucher", type: "text", required: true, pattern: "^[0-9a-f]{16}$" },
            { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          ],
          indexes: ["CREATE INDEX idx_statistik_tag ON statistik (tag, typ)"],
        })
      );
    }

    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    if (!einstellungen.fields.getByName("statistik_aufbewahrung")) {
      einstellungen.fields.add(
        new Field({ name: "statistik_aufbewahrung", type: "select", maxSelect: 1, values: ["13", "25", "30", "unbegrenzt"] })
      );
      app.save(einstellungen);
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("statistik"));
    } catch {}
    const einstellungen = app.findCollectionByNameOrId("einstellungen");
    einstellungen.fields.removeByName("statistik_aufbewahrung");
    app.save(einstellungen);
  }
);
