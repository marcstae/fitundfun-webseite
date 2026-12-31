/// <reference path="../pb_data/types.d.ts" />
// Rundmail in den Ausgangskorb legen: eine Mail je Person, damit niemand die Adressen der anderen sieht.
// Entwurf und Mails hängen zusammen: Ein Doppelklick verschickt nichts zweimal.
routerAdd("POST", "/api/rundmail/{id}/senden", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand, zeitraum, an, mail, test } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rundmails", e.request.pathValue("id"));
    if (record.getString("status") !== "entwurf" || record.getString("updated") !== stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    const lager = tx.findRecordById("lager", record.getString("lager"));
    if (lager.getString("datum_von") + lager.getString("datum_bis") !== zeitraum) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    for (const adresse of an) require(`${__hooks}/post.js`).einlegen(tx, { ...mail, an: adresse }, "rundmails", record.id);
    if (test) return;
    record.set("status", "gesendet");
    record.set("gesendet", new Date());
    record.set("anzahl", an.length);
    tx.save(record);
  });
  return e.noContent(204);
});

// Auch wenn das ganze Lager gelöscht wird: Was noch wartet, geht nicht mehr hinaus.
onRecordDelete((e) => {
  require(`${__hooks}/post.js`).zuruecknehmen(e.app, "rundmails", e.record.id);
  e.next();
}, "rundmails");
