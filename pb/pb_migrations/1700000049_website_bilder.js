/// <reference path="../pb_data/types.d.ts" />
// PocketBase prüft den Inhalt neuer Uploads. Bereits gespeicherte Dateien bleiben erhalten.
migrate(
  (app) => {
    for (const [name, feld] of [["seiten", "bilder"], ["einstellungen", "hero_poster"]]) {
      const sammlung = app.findCollectionByNameOrId(name);
      const bild = sammlung.fields.getByName(feld);
      bild.mimeTypes = ["image/jpeg", "image/png", "image/webp"];
      bild.maxSize = 5 * 1024 * 1024;
      app.save(sammlung);
    }
  },
  (app) => {
    for (const [name, feld] of [["seiten", "bilder"], ["einstellungen", "hero_poster"]]) {
      const sammlung = app.findCollectionByNameOrId(name);
      const bild = sammlung.fields.getByName(feld);
      bild.mimeTypes = [];
      bild.maxSize = 0;
      app.save(sammlung);
    }
  }
);
