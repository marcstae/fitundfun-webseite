/// <reference path="../pb_data/types.d.ts" />
// Die Anzeige im Cockpit bleibt möglich. Der Schlüssel liegt ausserhalb der Datenbank.
migrate((app) => {
  const secret = $os.getenv("FAMILY_ACCESS_SECRET");
  if (secret.length < 32) throw new Error("FAMILY_ACCESS_SECRET fehlt oder zu kurz");
  const key = $security.hs256("fitundfun-anzeige-v1", secret).slice(0, 32);
  for (const record of app.findAllRecords("lagerpasswort")) {
    const wert = record.getString("passwort");
    if (!wert) continue;
    record.set("passwort", $security.encrypt(wert, key));
    app.save(record);
  }
}, () => { throw new Error("Lagerpasswort aus dem Backup vor Migration 46 wiederherstellen."); });
