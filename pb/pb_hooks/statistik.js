/// <reference path="../pb_data/types.d.ts" />
// Hilfen für statistik.pb.js; jeder Handler lädt sie per require (eigener JS-Kontext, wie backup.js).

const FELDER = ["tag", "typ", "pfad", "sammlung", "dokument", "herkunft", "geraet", "system", "land", "region", "besucher"];

/** Schreiben darf nur die Website (Next.js, intern über pb:8090), mit REVALIDATE_SECRET als Schlüssel. */
function nurWebsite(e) {
  const schluessel = $os.getenv("REVALIDATE_SECRET");
  if (schluessel.length < 16 || !$security.equal(e.request.header.get("X-Statistik-Schluessel"), schluessel)) {
    throw new ForbiddenError("Nicht erlaubt.");
  }
}

/** Nur bekannte Felder übernehmen; die Feldregeln aus Migration 35 prüfen die Werte. */
function speichern(daten) {
  const record = new Record($app.findCollectionByNameOrId("statistik"));
  FELDER.forEach((feld) => {
    if (typeof daten[feld] === "string") record.set(feld, daten[feld]);
  });
  $app.save(record);
}

/**
 * Salz der Saison (Startjahr) für den Besucher-Hash; beim ersten Bedarf zufällig angelegt. Laufen zwei
 * Anfragen gleichzeitig an, gewinnt die erste (eindeutiger Index), die zweite liest deren Salz.
 */
function salz(saison) {
  const finden = () => $app.findFirstRecordByFilter("statistik_salz", "saison = {:saison}", { saison: saison });
  try {
    return finden().getString("wert");
  } catch {}
  try {
    const record = new Record($app.findCollectionByNameOrId("statistik_salz"));
    record.set("saison", saison);
    record.set("wert", $security.randomString(48));
    $app.save(record);
  } catch {}
  return finden().getString("wert");
}

function abfrage(sql, felder, parameter) {
  const zeilen = arrayOf(new DynamicModel(felder));
  $app.db().newQuery(sql).bind(parameter).all(zeilen);
  return zeilen;
}

// Der Besucher-Hash bleibt eine Saison gleich (vor statistik_eindeutig_ab: einen Tag). COUNT(DISTINCT
// besucher) zählt Personen; besucher || tag zählt Besuche (Personen pro Tag).
// Ein Download = eine Person, ein Dokument, ein Tag (Safari lädt PDFs teils mehrfach, Neuladen).
const RANGLISTEN = [
  ["geraete", "geraet"],
  ["systeme", "system"],
  ["laender", "land"],
  ["regionen", "region"],
];

const MAIL = ["Gmail", "Outlook", "Bluewin", "GMX", "Web.de", "iCloud Mail"].map((n) => `'${n}'`).join(", ");

/** Alle Zahlen des Cockpits vom Tag «von» bis «bis» (YYYY-MM-DD, Schweizer Zeit). */
function auswerten(von, bis) {
  const zeitraum = { von: von, bis: bis };
  const ergebnis = {
    // Ältester Tag überhaupt: daraus entstehen die Saison-Knöpfe.
    aeltester: abfrage("SELECT COALESCE(MIN(tag), '') AS tag FROM statistik", { tag: "" }, zeitraum)[0].tag,
    // Ab diesem Tag sind Besucher über die Saison eindeutig, vorher nur pro Tag.
    eindeutigAb: abfrage("SELECT COALESCE(MAX(statistik_eindeutig_ab), '') AS tag FROM einstellungen", { tag: "" }, zeitraum)[0].tag,
    summen: abfrage(
      `SELECT COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT besucher || tag) AS besuche,
              COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument || tag END) AS downloads,
              COUNT(DISTINCT CASE WHEN typ = 'freischaltung' THEN besucher || tag END) AS freischaltungen,
              COUNT(DISTINCT CASE WHEN geraet = 'handy' THEN besucher END) AS handy
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis}`,
      { besucher: 0, besuche: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0, handy: 0 },
      zeitraum
    )[0],
    tage: abfrage(
      `SELECT tag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads,
              COUNT(DISTINCT CASE WHEN typ = 'freischaltung' THEN besucher END) AS freischaltungen,
              COUNT(DISTINCT CASE WHEN geraet = 'handy' THEN besucher END) AS handy
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} GROUP BY tag ORDER BY tag`,
      { tag: "", besucher: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0, handy: 0 },
      zeitraum
    ),
    // Alle Tage (durch die Aufbewahrung begrenzt): Saisons im Vergleich.
    alleTage: abfrage(
      `SELECT tag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads
       FROM statistik GROUP BY tag ORDER BY tag`,
      { tag: "", besucher: 0, downloads: 0 },
      zeitraum
    ),
    dokumentTage: abfrage(
      `SELECT dokument, tag, COUNT(DISTINCT besucher) AS downloads FROM statistik
       WHERE typ = 'download' AND tag BETWEEN {:von} AND {:bis} GROUP BY dokument, tag ORDER BY tag`,
      { dokument: "", tag: "", downloads: 0 },
      zeitraum
    ),
    // Downloads je Dokument seit seiner letzten Änderung (neue Fassung, umbenannt …), unabhängig vom Zeitraum.
    dokumentSeit: abfrage(
      `SELECT s.dokument, COUNT(DISTINCT s.besucher || s.tag) AS downloads, COUNT(DISTINCT s.besucher) AS personen FROM statistik s
       LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
       LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
       WHERE s.typ = 'download' AND s.created >= COALESCE(d.updated, di.updated, '') GROUP BY s.dokument`,
      { dokument: "", downloads: 0, personen: 0 },
      zeitraum
    ),
    // Letzte 48 Stunden je Stunde (UTC, aus created), unabhängig vom gewählten Zeitraum. Der Umami-Import
    // trägt seit dem 8.12.2026 die echte Besuchszeit in created (vorher die Importzeit, darum ausgenommen).
    letzte48: abfrage(
      `SELECT strftime('%Y-%m-%d %H', created) AS stunde, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads
       FROM statistik WHERE created >= {:seit} GROUP BY stunde`,
      { stunde: "", besucher: 0, downloads: 0 },
      { seit: new Date(Date.now() - 49 * 3600 * 1000).toISOString().replace("T", " ") }
    ),
    // Je Woche (Montag bis Sonntag) eindeutige Besucher: nicht die Summe der Tage.
    wochen: abfrage(
      `SELECT date(tag, 'weekday 0', '-6 days') AS montag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument || tag END) AS downloads
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} GROUP BY montag`,
      { montag: "", besucher: 0, downloads: 0 },
      zeitraum
    ),
    // Stunde in UTC (created); die Schweizer Stunde rechnet die Website.
    stunden: abfrage(
      `SELECT tag, CAST(strftime('%H', created) AS INTEGER) AS stunde, COUNT(DISTINCT besucher) AS besucher
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} GROUP BY tag, stunde`,
      { tag: "", stunde: 0, besucher: 0 },
      zeitraum
    ),
    dokumente: abfrage(
      `SELECT s.sammlung, s.dokument, COALESCE(d.name, di.name, '') AS name, COALESCE(l.jahr, 0) AS jahr,
              COUNT(DISTINCT s.besucher || s.tag) AS downloads, COUNT(DISTINCT s.besucher) AS personen, MAX(s.created) AS zuletzt
       FROM statistik s
       LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
       LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
       LEFT JOIN lager l ON l.id = COALESCE(d.lager, di.lager)
       WHERE s.typ = 'download' AND s.tag BETWEEN {:von} AND {:bis}
       GROUP BY s.sammlung, s.dokument
       ORDER BY jahr DESC, downloads DESC, name`,
      { sammlung: "", dokument: "", name: "", jahr: 0, downloads: 0, personen: 0, zuletzt: "" },
      zeitraum
    ),
    seiten: abfrage(
      `SELECT pfad AS name, COUNT(*) AS anzahl FROM statistik
       WHERE typ = 'seite' AND tag BETWEEN {:von} AND {:bis} GROUP BY pfad ORDER BY anzahl DESC, pfad LIMIT 10`,
      { name: "", anzahl: 0 },
      zeitraum
    ),
    // Webmail als eine Zeile «E-Mail» (eine Person über Gmail und Outlook zählt einmal), die Dienste
    // daneben für die Favicons. Namen wie QUELLEN in src/lib/statistik.ts.
    herkunft: abfrage(
      `SELECT CASE WHEN herkunft IN (${MAIL}, 'E-Mail') THEN 'E-Mail' ELSE herkunft END AS name,
              COUNT(DISTINCT besucher) AS anzahl,
              COALESCE(GROUP_CONCAT(DISTINCT CASE WHEN herkunft IN (${MAIL}) THEN herkunft END), '') AS dienste
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND herkunft != '' GROUP BY name ORDER BY anzahl DESC, name LIMIT 10`,
      { name: "", anzahl: 0, dienste: "" },
      zeitraum
    ),
  };
  RANGLISTEN.forEach(([schluessel, feld]) => {
    ergebnis[schluessel] = abfrage(
      `SELECT ${feld} AS name, COUNT(DISTINCT besucher) AS anzahl FROM statistik
       WHERE tag BETWEEN {:von} AND {:bis} AND ${feld} != '' GROUP BY ${feld} ORDER BY anzahl DESC, name LIMIT 10`,
      { name: "", anzahl: 0 },
      zeitraum
    );
  });
  return ergebnis;
}

/**
 * Ganze Saisons löschen, die älter sind als die Aufbewahrung im Cockpit: die laufende Saison und so viele
 * abgeschlossene davor ("1", "2", "5"; leer = 2). Gleiche Regel wie aeltesteSaison in src/lib/statistik.ts.
 */
function aufraeumen() {
  let wert = "";
  try {
    wert = $app.findRecordsByFilter("einstellungen", "id != ''", "", 1, 0)[0].getString("statistik_aufbewahrung");
  } catch {}
  if (wert === "unbegrenzt") return;
  // Läuft um 03:30 Schweizer Zeit; das UTC-Datum ist dann dasselbe.
  const heute = new Date();
  const laufende = heute.getUTCMonth() >= 9 ? heute.getUTCFullYear() : heute.getUTCFullYear() - 1;
  const tag = `${laufende - (parseInt(wert, 10) || 2)}-10-01`;
  const geloescht = $app.db().newQuery("DELETE FROM statistik WHERE tag < {:tag}").bind({ tag: tag }).execute();
  console.log(`fitundfun: Statistik vor ${tag} gelöscht:`, geloescht.rowsAffected());
}

/** Salz vergangener Saisons löschen (immer, unabhängig von der Aufbewahrung): danach keine Zuordnung mehr. */
function salzAufraeumen() {
  const heute = new Date();
  const laufende = heute.getUTCMonth() >= 9 ? heute.getUTCFullYear() : heute.getUTCFullYear() - 1;
  const geloescht = $app.db().newQuery("DELETE FROM statistik_salz WHERE saison < {:saison}").bind({ saison: laufende }).execute();
  if (geloescht.rowsAffected()) console.log(`fitundfun: Salz vor Saison ${laufende} gelöscht`);
}

module.exports = { nurWebsite, speichern, auswerten, aufraeumen, salz, salzAufraeumen };
