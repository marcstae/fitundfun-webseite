/// <reference path="../pb_data/types.d.ts" />
// Hilfen für statistik.pb.js; jeder Handler lädt sie per require (eigener JS-Kontext, wie backup.js).

const FELDER = ["tag", "typ", "pfad", "sammlung", "dokument", "herkunft", "geraet", "system", "land", "region", "besucher", "ip", "ua", "ort", "asn", "host"];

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

const PERSON = {
  besucher: "", erster: "", letzter: "", ip: "", ort: "", region: "", land: "", asn: "", ua: "", geraet: "", system: "",
  seiten: 0, freischaltungen: 0, fehlversuche: 0, downloads: 0, dokumente: 0, jahre: "", proMinute: 0, alleDownloads: 0,
  einstieg: "", einstiegHerkunft: "", einstiegHost: "", einstiegPfad: "",
};
/** Seit wann die Website unter fitund.fun läuft (UTC): Davor war die alte Adresse die einzige, keine Weiterleitung. */
const UMZUG = "2026-12-08 20:04:00";
/**
 * ponytail: höchstens so viele Personen (zuletzt aktive zuerst) für Hinweise und Listen; ältere fallen weg.
 * Die Seite sagt es, sobald die Grenze erreicht ist (hinweisDaten.gekuerzt). Ausbau: je Saison abfragen.
 */
const MAX_PERSONEN = 500;


/**
 * Personen (Besucher-Hash) mit ihren Zahlen im Zeitraum. Auswahl: ein Besucher, wer ein Dokument geladen hat,
 * sonst alle mit Lagerpasswort (richtig oder falsch) oder geschütztem Download. Geschützte Downloads zählen
 * mit Lagerjahren; der Takt zählt die meisten verschiedenen Dokumente (auch öffentliche) innerhalb von 60 Sekunden.
 * IP und Browser sind je Hash fest (der Hash kommt aus beiden); MAX überspringt Einträge von vor E-17 (leer).
 * Einstieg: erste Seite oder erstes Dokument (direkt aus einer Mail geöffnet) mit der Herkunft.
 */
function personen(von, bis, filter) {
  // Bedingung je Fall statt CASE: So nutzt SQLite die Indexe (Lasttest mit 6 Saisons, 290 000 Ereignissen).
  const bedingung = filter.besucher
    ? "besucher = {:besucher}"
    : filter.dokument
      ? "dokument = {:dokument} AND typ = 'download'"
      : "(typ IN ('freischaltung', 'fehlversuch') OR sammlung = 'dokumente_intern')";
  return abfrage(
    `WITH auswahl AS (SELECT DISTINCT besucher FROM statistik WHERE ${bedingung} AND tag BETWEEN {:von} AND {:bis}),
     s AS (
       SELECT * FROM statistik INDEXED BY idx_statistik_besucher
       WHERE besucher IN (SELECT besucher FROM auswahl) AND tag BETWEEN {:von} AND {:bis}
     ),
     -- Geschützte Downloads: je Dokument und Tag einmal (Safari lädt PDFs teils doppelt), mit Lagerjahr.
     d AS (
       SELECT s.besucher, COUNT(DISTINCT s.dokument || '|' || s.tag) AS downloads, COUNT(DISTINCT s.dokument) AS dokumente,
              COALESCE(GROUP_CONCAT(DISTINCT l.jahr), '') AS jahre
       FROM s LEFT JOIN dokumente_intern di ON di.id = s.dokument LEFT JOIN lager l ON l.id = di.lager
       WHERE s.typ = 'download' AND s.sammlung = 'dokumente_intern' GROUP BY s.besucher
     ),
     -- Takt: erster Abruf je Dokument (auch öffentliche), dann die meisten verschiedenen Dokumente in 60 Sekunden.
     erste AS (
       SELECT besucher, dokument, MIN(CAST(strftime('%s', created) AS INTEGER)) AS t FROM s WHERE typ = 'download' GROUP BY besucher, dokument
     ),
     takt AS (
       SELECT besucher, MAX(n) AS takt FROM (
         SELECT besucher, COUNT(*) OVER (PARTITION BY besucher ORDER BY t RANGE BETWEEN 59 PRECEDING AND CURRENT ROW) AS n FROM erste
       ) GROUP BY besucher
     )
     SELECT s.besucher, MIN(s.created) AS erster, MAX(s.created) AS letzter,
            MAX(s.ip) AS ip, MAX(s.ort) AS ort, MAX(s.region) AS region, MAX(s.land) AS land, MAX(s.asn) AS asn,
            MAX(s.ua) AS ua, MAX(s.geraet) AS geraet, MAX(s.system) AS system,
            COUNT(CASE WHEN s.typ = 'seite' THEN 1 END) AS seiten,
            COUNT(CASE WHEN s.typ = 'freischaltung' THEN 1 END) AS freischaltungen,
            COUNT(CASE WHEN s.typ = 'fehlversuch' THEN 1 END) AS fehlversuche,
            COUNT(DISTINCT CASE WHEN s.typ = 'download' THEN s.dokument || '|' || s.tag END) AS alleDownloads,
            COALESCE(MAX(d.downloads), 0) AS downloads, COALESCE(MAX(d.dokumente), 0) AS dokumente,
            COALESCE(MAX(d.jahre), '') AS jahre, COALESCE(MAX(takt.takt), 0) AS proMinute,
            -- Vier gleiche Unterabfragen statt einer ROW_NUMBER-CTE: Die CTE war im Lasttest langsamer (0,47 statt 0,31 s).
            COALESCE((SELECT CASE WHEN e.typ = 'download' THEN COALESCE(od.name, id2.name, 'Gelöschtes Dokument') ELSE e.pfad END
                      FROM s e LEFT JOIN dokumente od ON e.sammlung = 'dokumente' AND od.id = e.dokument
                      LEFT JOIN dokumente_intern id2 ON e.sammlung = 'dokumente_intern' AND id2.id = e.dokument
                      WHERE e.besucher = s.besucher AND e.typ IN ('seite', 'download') ORDER BY e.created LIMIT 1), '') AS einstieg,
            COALESCE((SELECT e.herkunft FROM s e WHERE e.besucher = s.besucher AND e.typ IN ('seite', 'download')
                      ORDER BY e.created LIMIT 1), '') AS einstiegHerkunft,
            COALESCE((SELECT e.host FROM s e WHERE e.besucher = s.besucher AND e.typ IN ('seite', 'download')
                      ORDER BY e.created LIMIT 1), '') AS einstiegHost,
            COALESCE((SELECT e.pfad FROM s e WHERE e.besucher = s.besucher AND e.typ IN ('seite', 'download')
                      ORDER BY e.created LIMIT 1), '') AS einstiegPfad
     FROM s LEFT JOIN d ON d.besucher = s.besucher LEFT JOIN takt ON takt.besucher = s.besucher
     GROUP BY s.besucher ORDER BY letzter DESC LIMIT {:max}`,
    PERSON,
    { von: von, bis: bis, besucher: filter.besucher || "", dokument: filter.dokument || "", max: MAX_PERSONEN }
  );
}

/**
 * Alles zu einem Besucher: Zahlen, jedes Ereignis (neueste 2000) und weitere Geräte mit derselben IP im selben Kanton
 * (Haushalt; IPs gibt es nur innerhalb der Saison, salzAufraeumen). ponytail: Mobilfunk teilt IPs (CGNAT), ganz
 * selten landen so Fremde im selben «Haushalt».
 */
function besucher(id) {
  const person = personen("2000-01-01", "9999-12-31", { besucher: id })[0];
  if (!person) return null;
  // Die neuesten 2000, aufsteigend sortiert in SQL: reverse() auf dem Ergebnis (Go-Array) vertauscht falsch.
  const ereignisse = abfrage(
    `SELECT * FROM (
       SELECT s.id, s.created, s.typ, s.pfad, s.sammlung, s.dokument, COALESCE(d.name, di.name, '') AS name,
              COALESCE(l.jahr, 0) AS jahr, s.herkunft, s.quelle, s.host
       FROM statistik s
       LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
       LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
       LEFT JOIN lager l ON l.id = COALESCE(d.lager, di.lager)
       WHERE s.besucher = {:id} ORDER BY s.created DESC LIMIT 2000
     ) ORDER BY created`,
    { id: "", created: "", typ: "", pfad: "", sammlung: "", dokument: "", name: "", jahr: 0, herkunft: "", quelle: "", host: "" },
    { id: id }
  );
  const gleicheIp = person.ip
    ? abfrage(
        `SELECT besucher, MIN(created) AS erster, MAX(created) AS letzter, COUNT(*) AS anzahl,
                MAX(ua) AS ua, MAX(geraet) AS geraet, MAX(system) AS system
         FROM statistik WHERE ip = {:ip} AND besucher != {:id} AND region = {:region}
         GROUP BY besucher ORDER BY letzter DESC LIMIT 20`,
        { besucher: "", erster: "", letzter: "", anzahl: 0, ua: "", geraet: "", system: "" },
        { ip: person.ip, id: id, region: person.region }
      )
    : [];
  return { person: person, ereignisse: ereignisse, gleicheIp: gleicheIp };
}

/**
 * Alle Ereignisse eines Tages (Schweizer Datum) für den Zeitstrahl /admin/statistik/besuche, dazu je Besucher Gerät,
 * Ort und Netz und die Nachbartage mit Daten (Blättern). ponytail: höchstens 5000 Ereignisse je Tag.
 */
function besuche(tag) {
  const ereignisse = abfrage(
    `SELECT s.id, s.created, s.besucher, s.typ, s.pfad, s.sammlung, s.dokument, COALESCE(d.name, di.name, '') AS name,
            COALESCE(l.jahr, 0) AS jahr, s.herkunft, s.quelle, s.host
     FROM statistik s
     LEFT JOIN dokumente d ON s.sammlung = 'dokumente' AND d.id = s.dokument
     LEFT JOIN dokumente_intern di ON s.sammlung = 'dokumente_intern' AND di.id = s.dokument
     LEFT JOIN lager l ON l.id = COALESCE(d.lager, di.lager)
     WHERE s.tag = {:tag} ORDER BY s.created LIMIT 5000`,
    { id: "", created: "", besucher: "", typ: "", pfad: "", sammlung: "", dokument: "", name: "", jahr: 0, herkunft: "", quelle: "", host: "" },
    { tag: tag }
  );
  const besucher = abfrage(
    `SELECT besucher, MAX(geraet) AS geraet, MAX(system) AS system, MAX(ort) AS ort, MAX(region) AS region, MAX(land) AS land,
            MAX(asn) AS asn, MAX(ua) AS ua, MAX(ip) AS ip
     FROM statistik WHERE tag = {:tag} GROUP BY besucher`,
    { besucher: "", geraet: "", system: "", ort: "", region: "", land: "", asn: "", ua: "", ip: "" },
    { tag: tag }
  );
  const nachbarn = abfrage(
    `SELECT COALESCE((SELECT MAX(tag) FROM statistik WHERE tag < {:tag}), '') AS vorher,
            COALESCE((SELECT MIN(tag) FROM statistik WHERE tag > {:tag}), '') AS nachher`,
    { vorher: "", nachher: "" },
    { tag: tag }
  )[0];
  return { tag: tag, ereignisse: ereignisse, besucher: besucher, vorher: nachbarn.vorher, nachher: nachbarn.nachher };
}

/**
 * Grundlage der Hinweise (src/lib/statistik.ts, hinweisListe): alle Personen mit Lagerpasswort oder geschütztem
 * Download, Seitenaufrufe je Woche; mit «dokument» dazu, wer dieses Dokument geladen hat.
 */
function hinweisDaten(dokument) {
  // Hinweise betreffen das letzte Jahr (Personen) und die letzten 30 Wochen (Wochenvergleich); ältere Saisons
  // bleiben in der Übersicht. Hält die Seite auch mit 5 gespeicherten Saisons schnell.
  const tagVor = (tage) => new Date(Date.now() - tage * 86400 * 1000).toISOString().slice(0, 10);
  const alle = personen(tagVor(400), "9999-12-31", {});
  const geladen = dokument ? personen("2000-01-01", "9999-12-31", { dokument: dokument }) : null;
  return {
    personen: alle,
    gekuerzt: alle.length >= MAX_PERSONEN,
    // Besucher wie in der Übersicht: Wer nur ein falsches Passwort eingab, zählt nicht.
    wochen: abfrage(
      `SELECT date(tag, 'weekday 0', '-6 days') AS montag, COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ != 'fehlversuch' THEN besucher END) AS besucher
       FROM statistik WHERE tag >= {:seit} GROUP BY montag ORDER BY montag`,
      { montag: "", seitenaufrufe: 0, besucher: 0 },
      { seit: tagVor(210) }
    ),
    dokument: geladen,
    dokumentGekuerzt: !!geladen && geladen.length >= MAX_PERSONEN,
    // Besucher je Tag der letzten 30 Tage, davon über die alte Adresse (nach dem Umzug, also per Weiterleitung).
    tage30: abfrage(
      `SELECT tag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN host = 'fitundfun.marcstaeuble.ch' AND created >= {:umzug} THEN besucher END) AS alt
       FROM statistik WHERE tag >= {:seit} AND typ != 'fehlversuch' GROUP BY tag ORDER BY tag`,
      { tag: "", besucher: 0, alt: 0 },
      { seit: new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10), umzug: UMZUG }
    ),
    // Lagerpasswort je Tag der letzten 30 Tage: richtig, falsch, Geräte mit falschen Eingaben und wie viele von
    // ihnen das Passwort irgendwann auch richtig eingaben (dann eher Tippfehler als Raten), wer falsch eingab.
    passwortTage: abfrage(
      `SELECT tag, COUNT(CASE WHEN typ = 'freischaltung' THEN 1 END) AS richtig, COUNT(CASE WHEN typ = 'fehlversuch' THEN 1 END) AS falsch,
              COUNT(DISTINCT CASE WHEN typ = 'fehlversuch' THEN besucher END) AS geraete,
              -- IN ohne Bezug (einmal je Abfrage), kein EXISTS je Zeile: 20 000 Fehlversuche einer Person kosteten damit 78 s.
              COUNT(DISTINCT CASE WHEN typ = 'fehlversuch' AND besucher IN (SELECT besucher FROM statistik WHERE typ = 'freischaltung') THEN besucher END) AS mitRichtig,
              COALESCE(GROUP_CONCAT(DISTINCT CASE WHEN typ = 'fehlversuch' THEN besucher END), '') AS falschVon
       FROM statistik WHERE typ IN ('freischaltung', 'fehlversuch') AND tag >= {:seit} GROUP BY tag ORDER BY tag`,
      { tag: "", richtig: 0, falsch: 0, geraete: 0, mitRichtig: 0, falschVon: "" },
      { seit: new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10) }
    ),
  };
}

/** Alle Zahlen des Cockpits vom Tag «von» bis «bis» (YYYY-MM-DD, Schweizer Zeit). */
function auswerten(von, bis, kurz) {
  const zeitraum = { von: von, bis: bis };
  const ergebnis = {
    summen: abfrage(
      `SELECT COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT besucher || tag) AS besuche,
              COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument || tag END) AS downloads,
              COUNT(DISTINCT CASE WHEN typ = 'freischaltung' THEN besucher || tag END) AS freischaltungen,
              COUNT(DISTINCT CASE WHEN geraet = 'handy' THEN besucher END) AS handy
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND typ != 'fehlversuch'`,
      { besucher: 0, besuche: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0, handy: 0 },
      zeitraum
    )[0],
    tage: abfrage(
      `SELECT tag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(CASE WHEN typ = 'seite' THEN 1 END) AS seitenaufrufe,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads,
              COUNT(DISTINCT CASE WHEN typ = 'freischaltung' THEN besucher END) AS freischaltungen,
              COUNT(DISTINCT CASE WHEN geraet = 'handy' THEN besucher END) AS handy
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND typ != 'fehlversuch' GROUP BY tag ORDER BY tag`,
      { tag: "", besucher: 0, seitenaufrufe: 0, downloads: 0, freischaltungen: 0, handy: 0 },
      zeitraum
    ),
    // Je Woche (Montag bis Sonntag) eindeutige Besucher: nicht die Summe der Tage.
    wochen: abfrage(
      `SELECT date(tag, 'weekday 0', '-6 days') AS montag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument || tag END) AS downloads
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND typ != 'fehlversuch' GROUP BY montag`,
      { montag: "", besucher: 0, downloads: 0 },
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
  // «kurz» (Vergleichszeitraum, Wochen-Hinweis): nur diese Teile; die übrigen lesen teils die ganze Tabelle.
  if (kurz) return ergebnis;
  const seit48 = new Date(Date.now() - 49 * 3600 * 1000).toISOString().replace("T", " ");
  Object.assign(ergebnis, {
    // Ältester Tag überhaupt: daraus entstehen die Saison-Knöpfe.
    aeltester: abfrage("SELECT COALESCE(MIN(tag), '') AS tag FROM statistik", { tag: "" }, zeitraum)[0].tag,
    // Ab diesem Tag sind Besucher über die Saison eindeutig, vorher nur pro Tag.
    eindeutigAb: abfrage("SELECT COALESCE(MAX(statistik_eindeutig_ab), '') AS tag FROM einstellungen", { tag: "" }, zeitraum)[0].tag,
    // Alle Tage (durch die Aufbewahrung begrenzt): Saisons im Vergleich.
    alleTage: abfrage(
      `SELECT tag, COUNT(DISTINCT besucher) AS besucher,
              COUNT(DISTINCT CASE WHEN typ = 'download' THEN besucher || dokument END) AS downloads
       FROM statistik WHERE typ != 'fehlversuch' GROUP BY tag ORDER BY tag`,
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
       FROM statistik WHERE tag >= {:seitTag} AND created >= {:seit} AND typ != 'fehlversuch' GROUP BY stunde`,
      { stunde: "", besucher: 0, downloads: 0 },
      // tag (Schweizer Datum) ist nie vor dem UTC-Datum: grenzt über den Index ein, ohne etwas auszuschliessen.
      { seit: seit48, seitTag: seit48.slice(0, 10) }
    ),
    // Stunde in UTC (created); die Schweizer Stunde rechnet die Website.
    stunden: abfrage(
      `SELECT tag, CAST(strftime('%H', created) AS INTEGER) AS stunde, COUNT(DISTINCT besucher) AS besucher
       FROM statistik WHERE tag BETWEEN {:von} AND {:bis} AND typ != 'fehlversuch' GROUP BY tag, stunde`,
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
  });
  RANGLISTEN.forEach(([schluessel, feld]) => {
    ergebnis[schluessel] = abfrage(
      `SELECT ${feld} AS name, COUNT(DISTINCT besucher) AS anzahl FROM statistik
       WHERE tag BETWEEN {:von} AND {:bis} AND typ != 'fehlversuch' AND ${feld} != '' GROUP BY ${feld} ORDER BY anzahl DESC, name LIMIT 10`,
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

/**
 * Salz und IP-Adressen vergangener Saisons löschen (immer, unabhängig von der Aufbewahrung): danach keine
 * Zuordnung mehr zu einer Person. Ort, Netz und Browser bleiben für die Statistik.
 */
function salzAufraeumen() {
  const heute = new Date();
  const laufende = heute.getUTCMonth() >= 9 ? heute.getUTCFullYear() : heute.getUTCFullYear() - 1;
  const geloescht = $app.db().newQuery("DELETE FROM statistik_salz WHERE saison < {:saison}").bind({ saison: laufende }).execute();
  if (geloescht.rowsAffected()) console.log(`fitundfun: Salz vor Saison ${laufende} gelöscht`);
  const ips = $app.db().newQuery("UPDATE statistik SET ip = '' WHERE ip != '' AND tag < {:tag}").bind({ tag: `${laufende}-10-01` }).execute();
  if (ips.rowsAffected()) console.log(`fitundfun: IP-Adressen vor Saison ${laufende} gelöscht:`, ips.rowsAffected());
}

module.exports = { nurWebsite, speichern, auswerten, besucher, besuche, hinweisDaten, aufraeumen, salz, salzAufraeumen };
