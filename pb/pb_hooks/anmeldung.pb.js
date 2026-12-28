/// <reference path="../pb_data/types.d.ts" />
// Anmeldungen speichern. Inhalt und Zugang prüft der Webserver (src/features/anmeldung), hier zählt, dass
// Anmeldung, PDF und Mails zusammen gespeichert werden oder gar nicht.

routerAdd("GET", "/api/anmeldung/{lager}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const [planung] = $app.findRecordsByFilter("lagerplanung", "lager = {:lager}", "", 1, 0, { lager: e.request.pathValue("lager") });
  const feld = (name) => planung?.getString(name) || "";
  return e.json(200, { ab: feld("anmeldung_ab"), bis: feld("anmeldung_bis"), mail_an: feld("mail_an") });
});

routerAdd("POST", "/api/anmeldung", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const daten = JSON.parse(e.requestInfo().body.daten);
  const [pdf] = e.findUploadedFiles("pdf");
  let antwort;
  $app.runInTransaction((tx) => {
    const record = new Record(tx.findCollectionByNameOrId("anmeldungen"));
    for (const feld of ["lager", "schluessel", "quelle", "kontakt", "personen", "bemerkung", "notiz"]) record.set(feld, daten[feld]);
    const [schon] = tx.findRecordsByFilter("anmeldungen", "schluessel = {:s}", "", 1, 0, { s: daten.schluessel });
    if (schon) {
      // Doppelklick oder erneuter Versuch: gleiche Angaben sind in Ordnung, geänderte gingen sonst still verloren.
      // Als Datensätze vergleichen, weil PocketBase die Felder im JSON umsortiert.
      if (["kontakt", "personen", "bemerkung"].some((feld) => record.getString(feld) !== schon.getString(feld))) throw new ApiError(409, "schon-gesendet");
      antwort = { id: schon.id, neu: false };
      return;
    }
    record.set("status", "angemeldet");
    record.set("pdf", [pdf]);
    tx.save(record);
    for (const mail of daten.post) require(`${__hooks}/post.js`).einlegen(tx, mail, "anmeldungen", record.id);
    antwort = { id: record.id, neu: true };
  });
  return e.json(200, antwort);
}, $apis.bodyLimit(8 << 20));

// Korrektur aus dem Cockpit. `stand` ist die geladene Fassung: Wer eine ältere offen hat, überschreibt nichts.
routerAdd("PUT", "/api/anmeldung/{id}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const daten = JSON.parse(e.requestInfo().body.daten);
  const [pdf] = e.findUploadedFiles("pdf");
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("anmeldungen", e.request.pathValue("id"));
    if (record.getString("updated") !== daten.stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    for (const feld of ["status", "kontakt", "personen", "bemerkung", "notiz"]) if (feld in daten) record.set(feld, daten[feld]);
    record.set("pdf+", pdf);
    tx.save(record);
  });
  return e.noContent(204);
}, $apis.bodyLimit(8 << 20));
