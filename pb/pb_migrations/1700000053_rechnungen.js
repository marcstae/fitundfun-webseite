/// <reference path="../pb_data/types.d.ts" />
// Rechnungen (E-43): Entwurf, prüfen, senden, bezahlt. Schreiben nur über den Webserver (rechnung.pb.js).
migrate((app) => {
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  app.save(new Collection({
    name: "rechnungen", type: "base",
    listRule: editor, viewRule: editor, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      // Leer, sobald die Anmeldung nach zwei Jahren gelöscht ist (anmeldung.pb.js). Die Rechnung bleibt.
      { name: "anmeldung", type: "relation", collectionId: app.findCollectionByNameOrId("anmeldungen").id, maxSelect: 1, cascadeDelete: false },
      { name: "lager", type: "relation", collectionId: app.findCollectionByNameOrId("lager").id, required: true, maxSelect: 1, cascadeDelete: false },
      // Erst beim Senden vergeben, damit gelöschte Entwürfe keine Lücke hinterlassen.
      { name: "nummer", type: "text", max: 20 },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["entwurf", "gesendet", "bezahlt", "storniert"] },
      { name: "email", type: "email", required: true },
      { name: "an", type: "json", maxSize: 2000 },
      { name: "zeilen", type: "json", maxSize: 100000 },
      { name: "zusatz", type: "json", maxSize: 20000 },
      { name: "total", type: "number", onlyInt: true },
      { name: "frist", type: "text", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      // Fassung der Anmeldung, aus der gerechnet wurde: zeigt an, wenn sie sich seither geändert hat.
      { name: "stand_anmeldung", type: "text", max: 40 },
      { name: "gesendet", type: "date" },
      { name: "bezahlt", type: "date" },
      { name: "pdf", type: "file", protected: true, maxSelect: 1, maxSize: 5 * 1024 * 1024, mimeTypes: ["application/pdf"] },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_rechnungen_nummer ON rechnungen (nummer) WHERE nummer != ''",
      // Je Anmeldung höchstens eine gültige Rechnung.
      "CREATE UNIQUE INDEX idx_rechnungen_anmeldung ON rechnungen (anmeldung) WHERE status != 'storniert' AND anmeldung != ''",
      "CREATE INDEX idx_rechnungen_lager ON rechnungen (lager)",
    ],
  }));
}, (app) => app.delete(app.findCollectionByNameOrId("rechnungen")));
