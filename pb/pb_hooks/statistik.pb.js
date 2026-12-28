/// <reference path="../pb_data/types.d.ts" />
// Eigene Besucherstatistik fürs Cockpit (/admin/statistik). Die Website (src/features/statistik/erfassung.ts)
// filtert Bots und Cockpit-Besuche, bildet den Besucher-Hash und schickt die Ereignisse hierher.

routerAdd("POST", "/api/statistik", (e) => {
  const s = require(`${__hooks}/statistik.js`);
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  s.speichern(e.requestInfo().body);
  return e.noContent(204);
});

// Salz der Saison für den Besucher-Hash: nur für die Website (interner Schlüssel).
routerAdd("GET", "/api/statistik/salz", (e) => {
  const s = require(`${__hooks}/statistik.js`);
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const saison = parseInt(e.request.url.query().get("saison"), 10);
  if (!(saison >= 2000 && saison <= 2999)) throw new BadRequestError("Ungültige Saison.");
  return e.json(200, { wert: s.salz(saison) });
});

routerAdd("GET", "/api/statistik", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const q = e.request.url.query();
  const von = q.get("von");
  const bis = q.get("bis") || "9999-12-31";
  const tag = /^\d{4}-\d{2}-\d{2}$/;
  if (!tag.test(von) || !tag.test(bis) || bis < von) throw new BadRequestError("Ungültiger Zeitraum.");
  let fenster;
  if (q.get("minuten") || q.get("ab") || q.get("ende")) {
    const minuten = Number(q.get("minuten"));
    const ab = Number(q.get("ab"));
    const ende = Number(q.get("ende"));
    if (![15, 30].includes(minuten) || !/^\d{13}$/.test(q.get("ab")) || !/^\d{13}$/.test(q.get("ende")) ||
        ende - ab !== 96 * minuten * 60000 || ab % (minuten * 60000)) throw new BadRequestError("Ungültiges Zeitfenster.");
    fenster = { minuten, ab: new Date(ab).toISOString().replace("T", " "), ende: new Date(ende).toISOString().replace("T", " ") };
  }
  return e.json(200, require(`${__hooks}/statistik.js`).auswerten(von, bis, q.get("teil"), fenster));
}, $apis.requireAuth("users"));

// Alle Ereignisse eines Tages fürs Cockpit (/admin/statistik/besuche).
routerAdd("GET", "/api/statistik/besuche", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const tag = e.request.url.query().get("tag");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) throw new BadRequestError("Ungültiger Tag.");
  return e.json(200, require(`${__hooks}/statistik.js`).besuche(tag));
}, $apis.requireAuth("users"));

// Grundlage der Hinweise fürs Cockpit (/admin/statistik/hinweise); ?dokument=: wer es geladen hat.
routerAdd("GET", "/api/statistik/hinweise", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const dokument = e.request.url.query().get("dokument");
  if (dokument && !/^[a-z0-9]{15}$/.test(dokument)) throw new BadRequestError("Ungültiges Dokument.");
  return e.json(200, require(`${__hooks}/statistik.js`).hinweisDaten(dokument));
}, $apis.requireAuth("users"));

// Alles zu einem Besucher (Hash) fürs Cockpit: /admin/statistik/besucher/[id].
routerAdd("GET", "/api/statistik/besucher/{id}", (e) => {
  require(`${__hooks}/zugang.js`).nurCockpit(e.auth);
  const id = e.request.pathValue("id");
  if (!/^[0-9a-f]{16}$/.test(id)) throw new BadRequestError("Ungültige Kennung.");
  const daten = require(`${__hooks}/statistik.js`).besucher(id);
  if (!daten) throw new NotFoundError("Nicht gefunden.");
  return e.json(200, daten);
}, $apis.requireAuth("users"));

// Nach dem täglichen Backup (03:00, Schweizer Zeit laut backup.pb.js).
cronAdd("statistik_aufraeumen", "30 3 * * *", () => {
  const s = require(`${__hooks}/statistik.js`);
  s.salzAufraeumen();
  s.aufraeumen();
});
