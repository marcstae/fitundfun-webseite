/// <reference path="../pb_data/types.d.ts" />
// Dokumente bekommen created/updated (automatisch bei Upload und Änderung): für Markierungen in der
// Statistik («Packliste hochgeladen») und «Downloads seit der letzten Änderung». Bestehende Dokumente:
// Zeit der gespeicherten Datei, also des Uploads (Deploy-Kopien behalten sie); fehlt sie, jetzt.
migrate(
  (app) => {
    const jetzt = new Date().toISOString().replace("T", " ");
    for (const name of ["dokumente", "dokumente_intern"]) {
      const sammlung = app.findCollectionByNameOrId(name);
      if (sammlung.fields.getByName("created")) continue;
      sammlung.fields.add(new Field({ name: "created", type: "autodate", onCreate: true, onUpdate: false }));
      sammlung.fields.add(new Field({ name: "updated", type: "autodate", onCreate: true, onUpdate: true }));
      app.save(sammlung);
      for (const record of app.findAllRecords(sammlung)) {
        let zeit = jetzt;
        try {
          const datei = `${app.dataDir()}/storage/${sammlung.id}/${record.id}/${record.getString("datei")}`;
          zeit = $os.stat(datei).modTime().utc().format("2006-01-02 15:04:05.000Z");
        } catch {}
        // Per SQL: Speichern über die App würde «updated» auf jetzt setzen.
        app.db().newQuery(`UPDATE ${name} SET created = {:zeit}, updated = {:zeit} WHERE id = {:id}`).bind({ zeit: zeit, id: record.id }).execute();
      }
    }
  },
  (app) => {
    for (const name of ["dokumente", "dokumente_intern"]) {
      const sammlung = app.findCollectionByNameOrId(name);
      sammlung.fields.removeByName("created");
      sammlung.fields.removeByName("updated");
      app.save(sammlung);
    }
  }
);
