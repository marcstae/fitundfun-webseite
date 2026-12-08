/// <reference path="../pb_data/types.d.ts" />
// Eigene Besucherstatistik fürs Cockpit (/admin/statistik). Die Website (src/lib/statistik.ts)
// filtert Bots und Cockpit-Besuche, bildet den Tages-Hash und schickt die Ereignisse hierher.

routerAdd("POST", "/api/statistik", (e) => {
  const s = require(`${__hooks}/statistik.js`);
  s.nurWebsite(e);
  s.speichern(e.requestInfo().body);
  return e.noContent(204);
});

// Salz der Saison für den Besucher-Hash: nur für die Website (interner Schlüssel).
routerAdd("GET", "/api/statistik/salz", (e) => {
  const s = require(`${__hooks}/statistik.js`);
  s.nurWebsite(e);
  const saison = parseInt(e.request.url.query().get("saison"), 10);
  if (!(saison >= 2000 && saison <= 2999)) throw new BadRequestError("Ungültige Saison.");
  return e.json(200, { wert: s.salz(saison) });
});

routerAdd("GET", "/api/statistik", (e) => {
  require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const q = e.request.url.query();
  const von = q.get("von");
  const bis = q.get("bis") || "9999-12-31";
  const tag = /^\d{4}-\d{2}-\d{2}$/;
  if (!tag.test(von) || !tag.test(bis) || bis < von) throw new BadRequestError("Ungültiger Zeitraum.");
  return e.json(200, require(`${__hooks}/statistik.js`).auswerten(von, bis));
}, $apis.requireAuth("users"));

// Nach dem täglichen Backup (03:00, Schweizer Zeit laut backup.pb.js).
cronAdd("statistik_aufraeumen", "30 3 * * *", () => {
  const s = require(`${__hooks}/statistik.js`);
  s.salzAufraeumen();
  s.aufraeumen();
});
