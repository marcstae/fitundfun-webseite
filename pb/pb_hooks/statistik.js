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

function abfrage(sql, felder, zeitraum) {
  const zeilen = arrayOf(new DynamicModel(felder));
  $app.db().newQuery(sql).bind({ von: zeitraum.von, bis: zeitraum.bis }).all(zeilen);
  return zeilen;
}

// Der Besucher-Hash wechselt jeden Tag: COUNT(DISTINCT besucher) zählt Personen pro Tag.
// Ein Download = eine Person, ein Dokument, ein Tag (Safari lädt PDFs teils mehrfach, Neuladen).
const RANGLISTEN = [
  ["herkunft", "herkunft"],
  ["geraete", "geraet"],
  ["systeme", "system"],
  ["laender", "land"],
  ["regionen", "region"],
];

/** Alle Zahlen des Cockpits vom Tag «von» bis «bis» (YYYY-MM-DD, Schweizer Zeit). */
function auswerten(von, bis) {
  const zeitraum = { von: von, bis: bis };
  const ergebnis = {
    // Ältester Tag überhaupt: daraus entstehen die Saison-Knöpfe.
    aeltester: abfrage("SELECT COALESCE(MIN(tag), '') AS tag FROM statistik", { tag: "" }, zeitraum)[0].tag,
    summen: abfrage(
      `SELECT COUNT(DISTINCT besucher) AS besucher,
              COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads,
              COUNT(DISTINCT CASE WHEN typ = 'freischaltung' THEN besucher END) AS freischaltungen,
              COUNT(DISTINCT CASE WHEN geraet = 'handy' THEN besucher END) AS handy
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis}`,
      { besucher: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0, handy: 0 },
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
      `SELECT s.dokument, COUNT(DISTINCT s.besucher) AS downloads FROM statistik s
       LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
       LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
       WHERE s.typ = 'download' AND s.created >= COALESCE(d.updated, di.updated, '') GROUP BY s.dokument`,
      { dokument: "", downloads: 0 },
      zeitraum
    ),
    // Stunde in UTC (created); die Schweizer Stunde rechnet die Website. Ohne Umami-Import (Uhrzeit fehlt).
    stunden: abfrage(
      `SELECT tag, CAST(strftime('%H', created) AS INTEGER) AS stunde, COUNT(DISTINCT besucher) AS besucher
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND quelle = '' GROUP BY tag, stunde`,
      { tag: "", stunde: 0, besucher: 0 },
      zeitraum
    ),
    dokumente: abfrage(
      `SELECT s.sammlung, s.dokument, COALESCE(d.name, di.name, '') AS name, COALESCE(l.jahr, 0) AS jahr,
              COUNT(DISTINCT s.besucher) AS downloads, MAX(s.created) AS zuletzt
       FROM statistik s
       LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
       LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
       LEFT JOIN lager l ON l.id = COALESCE(d.lager, di.lager)
       WHERE s.typ = 'download' AND s.tag BETWEEN {:von} AND {:bis}
       GROUP BY s.sammlung, s.dokument
       ORDER BY jahr DESC, downloads DESC, name`,
      { sammlung: "", dokument: "", name: "", jahr: 0, downloads: 0, zuletzt: "" },
      zeitraum
    ),
    seiten: abfrage(
      `SELECT pfad AS name, COUNT(*) AS anzahl FROM statistik
       WHERE typ = 'seite' AND tag BETWEEN {:von} AND {:bis} GROUP BY pfad ORDER BY anzahl DESC, pfad LIMIT 10`,
      { name: "", anzahl: 0 },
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

module.exports = { nurWebsite, speichern, auswerten, aufraeumen };
