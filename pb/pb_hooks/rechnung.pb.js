/// <reference path="../pb_data/types.d.ts" />
// Rechnungen speichern (src/features/rechnung). Beträge rechnet und prüft der Webserver, hier zählt der Ablauf:
// Nur Entwürfe lassen sich ändern, jede Nummer gibt es einmal, Rechnung und Mail entstehen zusammen.

routerAdd("POST", "/api/rechnung", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  let neu = 0;
  $app.runInTransaction((tx) => {
    for (const daten of e.requestInfo().body.entwuerfe) {
      if (tx.findRecordsByFilter("rechnungen", 'anmeldung = {:a} && status != "storniert"', "", 1, 0, { a: daten.anmeldung }).length) continue;
      const record = new Record(tx.findCollectionByNameOrId("rechnungen"));
      record.load({ ...daten, status: "entwurf" });
      tx.save(record);
      neu++;
    }
  });
  return e.json(200, { neu });
});

routerAdd("PUT", "/api/rechnung/{id}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const daten = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    if (record.getString("status") !== "entwurf" || record.getString("updated") !== daten.stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    for (const feld of ["email", "an", "zeilen", "zusatz", "total", "frist", "stand_anmeldung"]) if (feld in daten) record.set(feld, daten[feld]);
    record.set("geprueft", ""); // Geprüft ist nur, was jemand so gesehen hat.
    tx.save(record);
  });
  return e.noContent(204);
});

// Freigabe der Lagerleitung für genau diese Fassung. Ohne sie gibt es weder Nummer noch Versand.
routerAdd("POST", "/api/rechnung/{id}/geprueft", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand, stand_anmeldung, geprueft_fuer } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    if (record.getString("status") !== "entwurf" || record.getString("updated") !== stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    record.set("geprueft", new Date());
    record.set("stand_anmeldung", stand_anmeldung);
    record.set("geprueft_fuer", geprueft_fuer);
    tx.save(record);
  });
  return e.noContent(204);
});

// Überzählige Entwürfe räumt die Website von selbst weg. Hat inzwischen jemand einen bearbeitet, bleibt er.
routerAdd("DELETE", "/api/rechnung/{id}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    // Eine vergebene Nummer steht vielleicht schon auf einem PDF: nicht mehr löschen, nur stornieren.
    if (record.getString("status") !== "entwurf" || record.getString("nummer")) throw new ApiError(409, "Nur Entwürfe lassen sich löschen.");
    if (record.getString("updated") !== stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    tx.delete(record);
  });
  return e.noContent(204);
});

// Nummer vor dem PDF vergeben, weil sie darauf steht. Bricht das Senden danach ab, behält der Entwurf seine Nummer.
routerAdd("POST", "/api/rechnung/{id}/nummer", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  let nummer, stand;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    if (record.getString("status") !== "entwurf" || !record.getString("geprueft") || record.getString("updated") !== e.requestInfo().body.stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    nummer = record.getString("nummer");
    stand = record.getString("updated");
    if (nummer) return;
    const jahr = tx.findRecordById("lager", record.getString("lager")).getInt("jahr");
    const [letzte] = tx.findRecordsByFilter("rechnungen", "nummer ~ {:p}", "-nummer", 1, 0, { p: `${jahr}-%` });
    nummer = `${jahr}-${String(Number(letzte?.getString("nummer").split("-")[1] || 0) + 1).padStart(3, "0")}`;
    record.set("nummer", nummer);
    tx.save(record);
    stand = record.getString("updated");
  });
  return e.json(200, { nummer, stand });
});

// `stand`, `anmeldung`, `planung` und `zeitraum` sind die Fassungen, aus denen PDF und Mail entstanden. Hat seither jemand etwas
// davon geändert, etwa storniert oder das Konto gewechselt, geht nichts hinaus.
routerAdd("POST", "/api/rechnung/{id}/senden", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { stand, anmeldung, planung, zeitraum, mail } = JSON.parse(e.requestInfo().body.daten);
  const [pdf] = e.findUploadedFiles("pdf");
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    const gleich = (eintrag, fassung) => eintrag?.getString("updated") === fassung, lager = tx.findRecordById("lager", record.getString("lager"));
    if (record.getString("status") !== "entwurf" || !record.getString("geprueft") || !gleich(record, stand) ||
      !gleich(tx.findRecordById("anmeldungen", record.getString("anmeldung")), anmeldung) || lager.getString("datum_von") + lager.getString("datum_bis") !== zeitraum ||
      !gleich(tx.findRecordsByFilter("lagerplanung", "lager = {:id}", "", 1, 0, { id: lager.id })[0], planung)) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    record.set("status", "gesendet");
    record.set("gesendet", new Date());
    record.set("pdf", pdf);
    tx.save(record);
    require(`${__hooks}/post.js`).einlegen(tx, mail, "rechnungen", record.id);
  });
  return e.noContent(204);
}, $apis.bodyLimit(8 << 20));

routerAdd("POST", "/api/rechnung/{id}/status", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const { status, von, stand } = e.requestInfo().body;
  $app.runInTransaction((tx) => {
    const record = tx.findRecordById("rechnungen", e.request.pathValue("id"));
    // Ein stornierter Entwurf heisst: Diese Familie braucht keine Rechnung. Gelöscht käme er von selbst wieder.
    const erlaubt = { entwurf: ["storniert"], gesendet: ["bezahlt", "storniert"], bezahlt: ["gesendet"] };
    if (record.getString("status") !== von || (von === "entwurf" && record.getString("updated") !== stand) || !(erlaubt[von] || []).includes(status)) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    record.set("status", status);
    record.set("bezahlt", status === "bezahlt" ? new Date() : "");
    tx.save(record);
    if (status === "storniert") require(`${__hooks}/post.js`).zuruecknehmen(tx, "rechnungen", record.id);
  });
  return e.noContent(204);
});
