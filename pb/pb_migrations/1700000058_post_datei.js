/// <reference path="../pb_data/types.d.ts" />
// Eine Mail behält ihre Fassung des PDFs, auch wenn die Anmeldung vor dem Versand korrigiert wird.
// `geprueft_fuer`: Konto, Lagerdatum und Zusage, für die eine Rechnung freigegeben wurde (src/features/rechnung/lage.ts).
migrate((app) => {
  const post = app.findCollectionByNameOrId("post"), rechnungen = app.findCollectionByNameOrId("rechnungen");
  post.fields.add(new TextField({ name: "datei", max: 200 }));
  rechnungen.fields.add(new TextField({ name: "geprueft_fuer", max: 40 }));
  app.save(post);
  app.save(rechnungen);
}, (app) => {
  const post = app.findCollectionByNameOrId("post"), rechnungen = app.findCollectionByNameOrId("rechnungen");
  post.fields.removeByName("datei");
  rechnungen.fields.removeByName("geprueft_fuer");
  app.save(post);
  app.save(rechnungen);
});
