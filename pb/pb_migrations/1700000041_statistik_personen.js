/// <reference path="../pb_data/types.d.ts" />
// Statistik je Person (E-17): IP, Browserkennung, Ort und Netz (ASN) zu jedem Ereignis, dazu falsche
// Lagerpasswörter als «fehlversuch». Die IP löscht der Server am Saisonende zusammen mit dem Salz
// (statistik.js, salzAufraeumen). Index für die Detailseite eines Besuchers. Dazu «statistik_gesehen»:
// welche Hinweise (Cockpit, Statistik › Hinweise) die Lagerleitung schon angeschaut hat, bis zu welchem Stand.
const TYPEN = ["seite", "download", "freischaltung"];
const EDITOR = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';

migrate(
  (app) => {
    const statistik = app.findCollectionByNameOrId("statistik");
    statistik.fields.getByName("typ").values = [...TYPEN, "fehlversuch"];
    const neu = [
      { name: "ip", type: "text", max: 45, pattern: "^[0-9a-fA-F:.]+$" },
      { name: "ua", type: "text", max: 400 },
      { name: "ort", type: "text", max: 100 },
      { name: "asn", type: "text", max: 10, pattern: "^[0-9]+$" },
    ];
    neu.forEach((feld) => {
      if (!statistik.fields.getByName(feld.name)) statistik.fields.add(new Field(feld));
    });
    statistik.addIndex("idx_statistik_besucher", false, "besucher, created", "");
    app.save(statistik);

    try {
      app.findCollectionByNameOrId("statistik_gesehen");
    } catch {
      app.save(
        new Collection({
          name: "statistik_gesehen",
          type: "base",
          listRule: EDITOR,
          viewRule: EDITOR,
          createRule: `${EDITOR} && @request.body.von = @request.auth.id`,
          updateRule: `${EDITOR} && @request.body.von = @request.auth.id`,
          deleteRule: EDITOR,
          fields: [
            { name: "schluessel", type: "text", required: true, pattern: "^[a-z0-9-]{3,60}$" },
            // Gesehen bis: letzte Aktivität der Person; kommt danach Neues, ist der Hinweis wieder offen.
            { name: "stand", type: "text", max: 40 },
            { name: "von", type: "relation", collectionId: app.findCollectionByNameOrId("users").id, maxSelect: 1 },
            { name: "created", type: "autodate", onCreate: true, onUpdate: false },
            { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
          ],
          indexes: ["CREATE UNIQUE INDEX idx_statistik_gesehen_schluessel ON statistik_gesehen (schluessel)"],
        })
      );
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId("statistik_gesehen"));
    } catch {}
    const statistik = app.findCollectionByNameOrId("statistik");
    app.db().newQuery("DELETE FROM statistik WHERE typ = 'fehlversuch'").execute();
    statistik.fields.getByName("typ").values = TYPEN;
    ["ip", "ua", "ort", "asn"].forEach((name) => statistik.fields.removeByName(name));
    statistik.removeIndex("idx_statistik_besucher");
    app.save(statistik);
  }
);
