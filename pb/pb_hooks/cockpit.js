function schluessel() {
  const secret = $os.getenv("FAMILY_ACCESS_SECRET");
  if (secret.length < 32) throw new Error("FAMILY_ACCESS_SECRET fehlt oder zu kurz");
  return $security.hs256("fitundfun-anzeige-v1", secret).slice(0, 32);
}

function passwortSchuetzen(e) {
  const wert = e.record.getString("passwort");
  if (wert && wert !== e.record.original().getString("passwort")) {
    e.record.set("passwort", $security.encrypt(wert, schluessel()));
  }
  if (e.record.isNew()) e.next();
  else standPruefen(e);
}

const GEAENDERT = "Dieser Eintrag wurde inzwischen geändert. Bitte die Seite neu laden.";
const GESCHUETZT = {
  dokumente: ["sensibel", "datei"],
  kontakte: ["email", "email_geschuetzt", "telefon", "telefon_geschuetzt"],
  lagerpasswort: ["cookie_version"],
};

/**
 * Schutz und geschützte Angaben nur ändern, wenn das Formular («vorher») den aktuellen Stand kannte.
 * Sonst macht ein alter Tab Geschütztes öffentlich oder legt eine Teilnehmerliste in ein inzwischen
 * öffentliches Dokument. Fehlt «vorher» (Cockpit vor diesem Stand geladen), gilt er als veraltet.
 */
function standPruefen(e) {
  if (e.hasSuperuserAuth()) return e.next();
  const alt = e.record.original();
  const felder = GESCHUETZT[e.collection.name];
  if (e.collection.name !== "lagerpasswort" && !felder.some((feld) => e.record.get(feld) !== alt.get(feld))) {
    return e.next();
  }
  let vorher = {};
  try {
    vorher = JSON.parse(e.requestInfo().body.vorher) || {};
  } catch {}
  // Zwei parallele Anfragen können dasselbe Original haben. Erst unter der Schreibsperre vergleichen.
  e.app.runInTransaction((tx) => {
    const aktuell = tx.findRecordById(e.collection.name, e.record.id);
    if (felder.some((feld) => vorher[feld] !== aktuell.get(feld))) throw new ApiError(409, GEAENDERT);
    e.app = tx;
    e.next();
  });
}

module.exports = { schluessel, passwortSchuetzen, standPruefen, GEAENDERT };
