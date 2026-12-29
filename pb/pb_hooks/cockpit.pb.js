/// <reference path="../pb_data/types.d.ts" />
// Auf Jimdo sind Fotos und Teilnehmerlisten frei zugänglich. Die Quelle nur im Cockpit behalten.
onRecordEnrich((e) => {
  if (e.requestInfo?.auth?.getString("rolle") !== "editor" &&
      e.record.getString("quelle_url").startsWith("https://fitundfun.jimdofree.com/")) {
    e.record.hide("quelle_url");
  }
  e.next();
}, "lager");

onRecordCreateRequest((e) => {
  require(`${__hooks}/cockpit.js`).passwortSchuetzen(e);
}, "lagerpasswort");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/cockpit.js`).passwortSchuetzen(e);
}, "lagerpasswort");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/cockpit.js`).standPruefen(e);
}, "dokumente", "kontakte", "links", "kontaktgruppen", "seiten", "einstellungen", "lagerplanung", "adressen", "rundmails");

routerAdd("GET", "/api/cockpit/lagerpasswort", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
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
  if (!e.hasSuperuserAuth()) require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const body = e.requestInfo().body;
  let record;
  $app.runInTransaction((tx) => {
    const rows = tx.findRecordsByFilter("einstellungen", "id != ''", "", 2, 0);
    if (rows.length > 1) throw new BadRequestError("Mehrere Einstellungen vorhanden");
    record = rows[0] || e.record;
    if (rows.length) {
      const { EINZELN, GEAENDERT } = require(`${__hooks}/cockpit.js`);
      for (const key of EINZELN.einstellungen) {
        const file = e.record.getUnsavedFiles(key)?.[0];
        if (!file && !(key in body)) continue;
        if (record.getString(key)) throw new ApiError(409, GEAENDERT);
        record.set(key, file || e.record.get(key));
      }
    }
    tx.save(record);
  });
  return e.json(200, record);
}, "einstellungen");

function lagerAnfrage(e) {
  // requestInfo() enthält hier bereits die von PocketBase in Zahlen und Datumswerte umgewandelten Felder.
  const daten = new DynamicModel({ jahr: 0, teilnehmer: 0, datum_von: "", datum_bis: "" });
  try {
    e.bindBody(daten);
  } catch {
    throw new BadRequestError("Ungültige Lagerangaben.");
  }
  require(`${__hooks}/cockpit.js`).lagerPruefen(e.record, daten);
  e.next();
}
onRecordCreateRequest(lagerAnfrage, "lager");
onRecordUpdateRequest(lagerAnfrage, "lager");

onRecordValidate((e) => {
  const cockpit = require(`${__hooks}/cockpit.js`);
  const name = e.record.collection().name;
  if (name === "kontakte") cockpit.telefonPruefen(e.record.getString("telefon"));
  if (name === "seiten" && e.record.getString("slug") === "kontakt") {
    cockpit.telefonPruefen(JSON.parse(e.record.getString("daten") || "null")?.notfall?.telefon);
  }
  e.next();
}, "kontakte", "seiten");

routerAdd("POST", "/api/cockpit/sortieren", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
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
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const id = e.request.pathValue("id");
  const daten = e.requestInfo().body;
  if (!/^[a-z0-9]{15}$/.test(id) || typeof daten.fotoUrl !== "string" ||
      (daten.fotoUrl && !/^https?:\/\//i.test(daten.fotoUrl))) {
    throw new BadRequestError("Ungültiges Lager");
  }
  let lager;
  $app.runInTransaction((tx) => {
    lager = tx.findRecordById("lager", id);
    const [album] = tx.findRecordsByFilter("fotoalben", "lager = {:id}", "", 1, 0, { id });
    const fotoUrl = album?.getString("url") || "";
    const { stand, vergleichen, lagerPruefen, GEAENDERT } = require(`${__hooks}/cockpit.js`);
    const vorher = stand(daten);
    const aktuell = JSON.parse(JSON.stringify(lager));
    if (vorher.status !== aktuell.status || daten.fotoUrlVorher !== fotoUrl) throw new ApiError(409, GEAENDERT);
    for (const feld of ["jahr", "titel", "datum_von", "datum_bis", "beschreibung", "teilnehmer", "aktivitaeten", "youtube_url", "quelle_url", "status"]) {
      if (!(feld in daten)) continue;
      vergleichen(vorher, aktuell, feld);
      lager.set(feld, daten[feld]);
    }
    lagerPruefen(lager, daten);
    // An- und Abreise, Alter und Rechnungen beziehen sich darauf.
    if (!lager.getString("datum_von") && aktuell.datum_von && tx.countRecords("anmeldungen", $dbx.hashExp({ lager: id }))) {
      throw new ApiError(409, "Für dieses Lager gibt es Anmeldungen. Das Datum lässt sich ändern, aber nicht leeren.");
    }
    if (daten.status === "veroeffentlicht") {
      for (const alt of tx.findRecordsByFilter("lager", 'status = "veroeffentlicht" && id != {:id}', "", 0, 0, { id })) {
        // Ins Archiv kommt nur das Lager, vor dem die Rückfrage gewarnt hat.
        if (alt.id !== daten.verdraengt) throw new ApiError(409, `Inzwischen ist das Lager ${alt.getInt("jahr")} veröffentlicht. Bitte die Seite neu laden und nochmals entscheiden.`);
        alt.set("status", "archiviert");
        tx.save(alt);
      }
    }
    if (daten.fotoUrl !== fotoUrl) {
      if (!daten.fotoUrl) tx.delete(album);
      else {
        const neu = album || new Record(tx.findCollectionByNameOrId("fotoalben"));
        neu.set("lager", id);
        neu.set("url", daten.fotoUrl);
        tx.save(neu);
      }
    }
    tx.save(lager);
  });
  return e.json(200, lager);
}, $apis.requireAuth("users"));
