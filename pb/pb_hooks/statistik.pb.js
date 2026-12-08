/// <reference path="../pb_data/types.d.ts" />
// Eigene Besucherstatistik fürs Cockpit (/admin/statistik). Die Website (src/lib/statistik.ts)
// filtert Bots und Cockpit-Besuche, bildet den Tages-Hash und schickt die Ereignisse hierher.

routerAdd("POST", "/api/statistik", (e) => {
  const s = require(`${__hooks}/statistik.js`);
  s.nurWebsite(e);
  s.speichern(e.requestInfo().body);
  return e.noContent(204);
});

routerAdd("GET", "/api/statistik", (e) => {
  require(`${__hooks}/backup.js`).nurCockpit(e.auth);
  const von = e.request.url.query().get("von");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(von)) throw new BadRequestError("Ungültiger Zeitraum.");
  return e.json(200, require(`${__hooks}/statistik.js`).auswerten(von));
}, $apis.requireAuth("users"));

// Nach dem täglichen Backup (03:00, Schweizer Zeit laut backup.pb.js).
cronAdd("statistik_aufraeumen", "30 3 * * *", () => {
  require(`${__hooks}/statistik.js`).aufraeumen();
});
