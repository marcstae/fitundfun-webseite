/// <reference path="../pb_data/types.d.ts" />
// Versionsnummer der Excel-Liste je Lager. `stand` ist die Prüfsumme des letzten Downloads: Nur ein anderer Inhalt
// ergibt eine neue Version (anmeldung.pb.js).
migrate((app) => {
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  app.save(new Collection({
    name: "exporte", type: "base",
    listRule: editor, viewRule: editor, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "lager", type: "relation", collectionId: app.findCollectionByNameOrId("lager").id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "version", type: "number", onlyInt: true, min: 0 },
      { name: "stand", type: "text", max: 64 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_exporte_lager ON exporte (lager)"],
  }));
}, (app) => app.delete(app.findCollectionByNameOrId("exporte")));
