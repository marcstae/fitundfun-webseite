/// <reference path="../pb_data/types.d.ts" />
onRecordCreateRequest((e) => {
  require(`${__hooks}/cockpit.js`).passwortSchuetzen(e);
}, "lagerpasswort");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/cockpit.js`).passwortSchuetzen(e);
}, "lagerpasswort");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/cockpit.js`).standPruefen(e);
}, "dokumente", "kontakte");

routerAdd("GET", "/api/cockpit/lagerpasswort", (e) => {
  require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const [record] = $app.findRecordsByFilter("lagerpasswort", "id != ''", "", 1, 0);
  const wert = record?.getString("passwort");
  let passwort = "";
  if (wert) {
    try {
      passwort = toString($security.decrypt(wert, require(`${__hooks}/cockpit.js`).schluessel()));
    } catch {
      // Backup mit anderem Geheimnis: der Hash funktioniert weiter, nur die Anzeige entfällt.
      console.warn("Lagerpasswort kann nicht entschlüsselt werden");
    }
  }
  e.response.header().set("Cache-Control", "no-store");
  return e.json(200, { gesetzt: !!record?.getString("password_hash"), passwort });
}, $apis.requireAuth("users"));

// Mehrere Formulare können ohne ID geöffnet sein. Nur die jeweils gesendeten Felder übernehmen.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const body = e.requestInfo().body;
  let record;
  $app.runInTransaction((tx) => {
    const rows = tx.findRecordsByFilter("einstellungen", "id != ''", "", 2, 0);
    if (rows.length > 1) throw new BadRequestError("Mehrere Einstellungen vorhanden");
    record = rows[0] || e.record;
    if (rows.length) {
      for (const key of ["hero_titel", "hero_willkommen", "akzentfarbe", "akzentfarbe_dunkel", "statistik_aufbewahrung"]) {
        if (key in body) record.set(key, e.record.get(key));
      }
      for (const key of ["hero_video", "hero_poster"]) {
        const [file] = e.record.getUnsavedFiles(key);
        if (file) record.set(key, file);
      }
    }
    tx.save(record);
  });
  return e.json(200, record);
}, "einstellungen");

routerAdd("POST", "/api/cockpit/sortieren", (e) => {
  require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const { sammlung, ids } = e.requestInfo().body;
  if (!["dokumente", "links", "kontakte", "kontaktgruppen"].includes(sammlung) ||
      !Array.isArray(ids) || !ids.length || ids.length > 500 || new Set(ids).size !== ids.length ||
      ids.some((id) => typeof id !== "string" || !/^[a-z0-9]{15}$/.test(id))) {
    throw new BadRequestError("Ungültige Reihenfolge");
  }
  $app.runInTransaction((tx) => {
    let lager;
    ids.forEach((id, i) => {
      const record = tx.findRecordById(sammlung, id);
      if (sammlung === "dokumente") {
        if (i && record.getString("lager") !== lager) throw new BadRequestError("Verschiedene Lager");
        lager = record.getString("lager");
      }
      if (record.getInt("sort") === i + 1) return;
      record.set("sort", i + 1);
      tx.save(record);
    });
  });
  return e.noContent(204);
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/cockpit/lager/{id}", (e) => {
  require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const id = e.request.pathValue("id");
  const daten = e.requestInfo().body;
  if (!/^[a-z0-9]{15}$/.test(id) || typeof daten.fotoUrl !== "string" ||
      (daten.fotoUrl && !/^https?:\/\//i.test(daten.fotoUrl)) ||
      !Number.isInteger(daten.jahr) || daten.jahr < 1900 || daten.jahr > 2100 ||
      (daten.status === "veroeffentlicht" && (!daten.datum_von || !daten.datum_bis)) ||
      (daten.datum_von && daten.datum_bis && daten.datum_von > daten.datum_bis)) {
    throw new BadRequestError("Ungültiges Lager");
  }
  let lager;
  $app.runInTransaction((tx) => {
    lager = tx.findRecordById("lager", id);
    // Ein alter Tab würde ein archiviertes oder zurückgezogenes Lager sonst wieder veröffentlichen.
    if (daten.status !== lager.getString("status") && daten.statusVorher !== lager.getString("status")) {
      throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    }
    if (daten.status === "veroeffentlicht") {
      for (const alt of tx.findRecordsByFilter("lager", 'status = "veroeffentlicht" && id != {:id}', "", 0, 0, { id })) {
        alt.set("status", "archiviert");
        tx.save(alt);
      }
    }
    const [album] = tx.findRecordsByFilter("fotoalben", "lager = {:id}", "", 1, 0, { id });
    if (daten.fotoUrl !== (album?.getString("url") || "")) {
      if (!daten.fotoUrl) tx.delete(album);
      else {
        const neu = album || new Record(tx.findCollectionByNameOrId("fotoalben"));
        neu.set("lager", id);
        neu.set("url", daten.fotoUrl);
        tx.save(neu);
      }
    }
    for (const feld of ["jahr", "titel", "datum_von", "datum_bis", "beschreibung", "teilnehmer", "aktivitaeten", "youtube_url", "quelle_url", "status"]) {
      if (!(feld in daten)) throw new BadRequestError("Unvollständiges Lager");
      lager.set(feld, daten[feld]);
    }
    tx.save(lager);
  });
  return e.json(200, lager);
}, $apis.requireAuth("users"));
