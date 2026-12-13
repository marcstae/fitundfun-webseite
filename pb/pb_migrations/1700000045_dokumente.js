/// <reference path="../pb_data/types.d.ts" />
// Alte Download-URLs bleiben Aliase. Die bisherige Sammlung bestimmt den Schutz beim Import.
migrate((app) => {
  const ziel = app.findCollectionByNameOrId("dokumente");
  const alt = app.findCollectionByNameOrId("dokumente_intern");
  const editor = '@request.auth.rolle = "editor" && @request.auth.muss_passwort_aendern = false';
  ziel.listRule = `(${editor}) || (lager.status != "entwurf" && (sensibel = false || @request.auth.rolle = "familie"))`;
  ziel.viewRule = ziel.listRule;
  ziel.fields.getByName("datei").protected = true;
  app.save(ziel);

  // ID-Konflikte brechen vor der ersten Dateikopie ab. Zeiten und Dateinamen bleiben gleich.
  app.db().newQuery(`INSERT INTO dokumente (id, lager, name, datei, sort, sensibel, created, updated)
    SELECT id, lager, name, datei, sort, 1, created, updated FROM dokumente_intern`).execute();
  const fs = app.newFilesystem();
  try {
    for (const record of app.findAllRecords(alt)) {
      const pfad = record.id + "/" + record.getString("datei");
      fs.copy(alt.id + "/" + pfad, ziel.id + "/" + pfad);
    }
  } finally {
    fs.close();
  }
  app.delete(alt);
}, () => { throw new Error("Dokumente aus dem Backup vor Migration 45 wiederherstellen."); });
