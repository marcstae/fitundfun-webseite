/// <reference path="../pb_data/types.d.ts" />
// Online-Anmeldung (E-42). Nur die Lagerleitung liest diese Sammlungen. Familien schreiben über den Webserver
// (anmeldung.pb.js), nie direkt: PocketBase ist öffentlich erreichbar.
migrate((app) => {
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  const lager = app.findCollectionByNameOrId("lager").id;
  const zeiten = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  // Je Lager: wann man sich anmelden kann, wohin die Mails gehen, Tarife und Konto. Nicht in «lager», das ist öffentlich.
  app.save(new Collection({
    name: "lagerplanung", type: "base",
    listRule: editor, viewRule: editor, createRule: editor, updateRule: editor, deleteRule: null,
    fields: [
      { name: "lager", type: "relation", collectionId: lager, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "anmeldung_ab", type: "text", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      { name: "anmeldung_bis", type: "text", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      { name: "mail_an", type: "email" },
      { name: "tarife", type: "json", maxSize: 20000 },
      { name: "konto", type: "json", maxSize: 2000 },
      { name: "zahlbar_bis", type: "text", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      ...zeiten,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_lagerplanung_lager ON lagerplanung (lager)"],
  }));

  // Ohne cascadeDelete: Ein Lager mit Anmeldungen lässt sich nicht löschen.
  app.save(new Collection({
    name: "anmeldungen", type: "base",
    listRule: editor, viewRule: editor, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "lager", type: "relation", collectionId: lager, required: true, maxSelect: 1, cascadeDelete: false },
      // Vom Formular erzeugt: Dieselbe Einsendung zählt einmal, auch bei Doppelklick oder erneutem Versuch.
      { name: "schluessel", type: "text", required: true, pattern: "^[0-9a-f-]{36}$" },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["angemeldet", "storniert"] },
      { name: "quelle", type: "select", required: true, maxSelect: 1, values: ["formular", "cockpit"] },
      { name: "kontakt", type: "json", required: true, maxSize: 4000 },
      { name: "personen", type: "json", required: true, maxSize: 200000 },
      { name: "bemerkung", type: "text", max: 2000 },
      { name: "notiz", type: "text", max: 2000 },
      // Die erste Datei ist das Original, jede Korrektur kommt als neue Fassung dazu.
      { name: "pdf", type: "file", protected: true, maxSelect: 50, maxSize: 5 * 1024 * 1024, mimeTypes: ["application/pdf"] },
      ...zeiten,
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_anmeldungen_schluessel ON anmeldungen (schluessel)",
      "CREATE INDEX idx_anmeldungen_lager ON anmeldungen (lager, created)",
    ],
  }));

  // Ausgangskorb: Jede Mail liegt zuerst hier. So geht bei einem Ausfall nichts verloren und nichts doppelt hinaus.
  app.save(new Collection({
    name: "post", type: "base",
    listRule: editor, viewRule: editor, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "an", type: "email", required: true },
      { name: "antwort_an", type: "email" },
      { name: "betreff", type: "text", required: true, max: 200 },
      { name: "html", type: "text", required: true, max: 200000 },
      { name: "text", type: "text", required: true, max: 50000 },
      // Wozu die Mail gehört. Steht in «pdf» ein Dateiname, hängt der Versand die neueste Fassung so an.
      { name: "bezug_art", type: "select", maxSelect: 1, values: ["anmeldungen", "rechnungen", "rundmails"] },
      { name: "bezug", type: "text", pattern: "^[a-z0-9]{15}$" },
      { name: "pdf", type: "text", max: 120 },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["wartend", "sendet", "gesendet", "fehler", "unklar"] },
      { name: "versuche", type: "number", onlyInt: true, min: 0 },
      { name: "naechster", type: "date" },
      { name: "fehler", type: "text", max: 500 },
      { name: "gesendet", type: "date" },
      ...zeiten,
    ],
    indexes: [
      "CREATE INDEX idx_post_status ON post (status, naechster)",
      "CREATE INDEX idx_post_bezug ON post (bezug_art, bezug)",
    ],
  }));
}, (app) => {
  for (const name of ["post", "anmeldungen", "lagerplanung"]) app.delete(app.findCollectionByNameOrId(name));
});
