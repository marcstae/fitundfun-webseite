/// <reference path="../pb_data/types.d.ts" />
// Geschlossene Jimdo-Jahrgänge. Auch später archivierte neue Lager bleiben bei Immich.
migrate((app) => {
  const archiv = 'lager.status = "archiviert" && lager.jahr <= 2026';
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  const lesen = `${archiv} && (@request.auth.rolle = "familie" || (${editor}))`;
  app.save(new Collection({
    name: "archivfotos",
    type: "base",
    listRule: lesen,
    viewRule: lesen,
    createRule: `${archiv} && ${editor}`,
    updateRule: null,
    deleteRule: `${archiv} && ${editor}`,
    fields: [
      { name: "lager", type: "relation", collectionId: app.findCollectionByNameOrId("lager").id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "bild", type: "file", required: true, protected: true, maxSelect: 1, maxSize: 5 * 1024 * 1024,
        mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["320x240"] },
      { name: "gruppe", type: "text", max: 80 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_archivfotos_lager ON archivfotos (lager, created)"],
  }));
}, () => { throw new Error("Archivfotos nur zusammen mit dem Datenbackup zurücksetzen."); });
