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
      // Als Datensätze vergleichen, weil PocketBase die Felder im JSON umsortiert. Die Notiz gehört der Lagerleitung: Das
      // Formular schickt keine mit, auch wenn hier schon eine steht.
      if (["kontakt", "personen", "bemerkung", ...(daten.quelle === "cockpit" ? ["notiz"] : [])].some((feld) => record.getString(feld) !== schon.getString(feld))) throw new ApiError(409, "schon-gesendet");
      antwort = { id: schon.id, neu: false };
      return;
    }
    record.set("status", "angemeldet");
    record.set("pdf", [pdf]);
    tx.save(record);
    for (const mail of daten.post) {
      // Der Knopf in der Mail an die Lagerleitung führt direkt zu dieser Anmeldung.
      for (const feld of ["html", "text"]) mail[feld] = mail[feld].replaceAll("/admin/anmeldungen/__ID__", `/admin/anmeldungen/${record.id}`);
      require(`${__hooks}/post.js`).einlegen(tx, mail, "anmeldungen", record.id);
    }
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
    const email = () => JSON.parse(record.getString("kontakt")).email, alt = email();
    for (const feld of ["kontakt", "personen", "bemerkung", "notiz"]) if (feld in daten) record.set(feld, daten[feld]);
    record.set("pdf+", pdf);
    tx.save(record);
    const { umadressieren } = require(`${__hooks}/post.js`);
    umadressieren(tx, "anmeldungen", record.id, alt, email());
    for (const rechnung of tx.findRecordsByFilter("rechnungen", "anmeldung = {:id}", "", 0, 0, { id: record.id })) umadressieren(tx, "rechnungen", rechnung.id, alt, email());
  });
  return e.noContent(204);
}, $apis.bodyLimit(8 << 20));

// Definitive Zusage. Status und Mail entstehen zusammen, ein Doppelklick bestätigt einmal. `stand` ist die Fassung,
// die die Lagerleitung vor sich hatte: Zugesagt wird nur, was sie gesehen hat.
routerAdd("POST", "/api/anmeldung/{id}/bestaetigen", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand, zeitraum, mail } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("anmeldungen", e.request.pathValue("id"));
    if (record.getString("updated") !== stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    const lager = tx.findRecordById("lager", record.getString("lager"));
    if (lager.getString("datum_von") + lager.getString("datum_bis") !== zeitraum) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    if (record.getString("status") !== "angemeldet" || record.getString("bestaetigt")) throw new ApiError(409, "Schon bestätigt oder storniert.");
    record.set("bestaetigt", new Date());
    tx.save(record);
    require(`${__hooks}/post.js`).einlegen(tx, mail, "anmeldungen", record.id);
  });
  return e.noContent(204);
});

// Stornieren oder wieder anmelden. Danach braucht es eine neue Zusage.
routerAdd("POST", "/api/anmeldung/{id}/status", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { status, stand } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("anmeldungen", e.request.pathValue("id"));
    if (record.getString("updated") !== stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    record.set("status", status);
    record.set("bestaetigt", "");
    tx.save(record);
    if (status !== "storniert") return;
    const { zuruecknehmen } = require(`${__hooks}/post.js`);
    zuruecknehmen(tx, "anmeldungen", record.id);
    for (const rechnung of tx.findRecordsByFilter("rechnungen", 'anmeldung = {:id} && (status = "gesendet" || status = "bezahlt")', "", 0, 0, { id: record.id })) {
      zuruecknehmen(tx, "rechnungen", rechnung.id);
    }
  });
  return e.noContent(204);
});

// Version der Excel-Liste: dieselbe, solange der Inhalt gleich bleibt.
routerAdd("POST", "/api/export/{lager}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand } = e.requestInfo().body;
  let version;
  $app.runInTransaction((tx) => {
    const lager = e.request.pathValue("lager");
    let [record] = tx.findRecordsByFilter("exporte", "lager = {:lager}", "", 1, 0, { lager });
    if (!record) {
      record = new Record(tx.findCollectionByNameOrId("exporte"));
      record.set("lager", lager);
    }
    if (record.getString("stand") !== stand) {
      record.set("stand", stand);
      record.set("version", record.getInt("version") + 1);
      tx.save(record);
    }
    version = record.getInt("version");
  });
  return e.json(200, { version });
});

// Im Formular versprochen: 60 Tage nach dem Lager sind Allergien weg, auch aus PDFs und Mails. Nach zwei Jahren
// folgt die ganze Anmeldung. Rechnungen bleiben.
cronAdd("anmeldungen_aufraeumen", "40 3 * * *", () => {
  const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString().slice(0, 10);
  $app.runInTransaction((tx) => {
    const alle = (sammlung, filter, werte) => tx.findRecordsByFilter(sammlung, filter, "", 0, 0, werte);
    for (const lager of alle("lager", "datum_bis != '' && datum_bis < {:tag}", { tag: vor(60) })) {
      const alt = lager.getString("datum_bis") < vor(730);
      for (const anmeldung of alle("anmeldungen", "lager = {:id}", { id: lager.id })) {
        for (const mail of alle("post", "bezug = {:id}", { id: anmeldung.id })) tx.delete(mail);
        if (alt) tx.delete(anmeldung);
        else if (anmeldung.getStringSlice("pdf").length) {
          anmeldung.set("personen", JSON.parse(anmeldung.getString("personen")).map((p) => ({ ...p, allergien: "" })));
          anmeldung.set("pdf", []);
          tx.save(anmeldung);
        }
      }
      if (alt) for (const rundmail of alle("rundmails", "lager = {:id}", { id: lager.id })) {
        for (const mail of alle("post", "bezug = {:id}", { id: rundmail.id })) tx.delete(mail);
      }
    }
    // Rundmails verschwinden mit ihrem Lager (rundmail.pb.js). Ihre verschickten Mails zählten bis hier noch fürs Tageslimit.
    tx.db().newQuery("DELETE FROM post WHERE bezug_art = 'rundmails' AND updated < {:tag} AND bezug NOT IN (SELECT id FROM rundmails)").bind({ tag: vor(1) }).execute();
  });
});
