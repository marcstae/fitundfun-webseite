/// <reference path="../pb_data/types.d.ts" />
// Adressen und Rundmails der Lagerleitung (E-44). Verschickt wird über den Ausgangskorb «post».
migrate((app) => {
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  const zeiten = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];
  app.save(new Collection({
    name: "adressen", type: "base",
    listRule: editor, viewRule: editor, createRule: editor, updateRule: editor, deleteRule: editor,
    fields: [
      { name: "name", type: "text", max: 120 },
      { name: "email", type: "email", required: true },
      { name: "aktiv", type: "bool" },
      { name: "notiz", type: "text", max: 500 },
      ...zeiten,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_adressen_email ON adressen (email COLLATE NOCASE)"],
  }));
  // Verschicktes bleibt unverändert. Den Status setzt nur rundmail.pb.js.
  const entwurf = `${editor} && status = "entwurf"`;
  app.save(new Collection({
    name: "rundmails", type: "base",
    listRule: editor, viewRule: editor, deleteRule: entwurf,
    createRule: `${editor} && @request.body.status = "entwurf" && @request.body.gesendet:isset = false`,
    updateRule: `${entwurf} && @request.body.status:isset = false && @request.body.gesendet:isset = false`,
    fields: [
      { name: "lager", type: "relation", collectionId: app.findCollectionByNameOrId("lager").id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["entwurf", "gesendet"] },
      { name: "betreff", type: "text", required: true, max: 150 },
      { name: "inhalt", type: "text", max: 50000 },
      { name: "knopf", type: "select", maxSelect: 1, values: ["anmeldung", "lager"] },
      { name: "dokumente", type: "relation", collectionId: app.findCollectionByNameOrId("dokumente").id, maxSelect: 30, cascadeDelete: false },
      { name: "gruppe", type: "select", required: true, maxSelect: 1, values: ["alle", "angemeldet", "offen"] },
      // Von Hand abgewählte Adressen der Gruppe.
      { name: "ohne", type: "json", maxSize: 100000 },
      { name: "gesendet", type: "date" },
      { name: "anzahl", type: "number", onlyInt: true, min: 0 },
      ...zeiten,
    ],
    indexes: ["CREATE INDEX idx_rundmails_lager ON rundmails (lager)"],
  }));
}, (app) => {
  for (const name of ["rundmails", "adressen"]) app.delete(app.findCollectionByNameOrId(name));
});
