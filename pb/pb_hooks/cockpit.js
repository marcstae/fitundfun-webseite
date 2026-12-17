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
  e.next();
}

const GEAENDERT = "Dieser Eintrag wurde inzwischen geändert. Bitte die Seite neu laden.";
const GESCHUETZT = {
  dokumente: ["sensibel", "datei"],
  kontakte: ["email", "email_geschuetzt", "telefon", "telefon_geschuetzt"],
};

/**
 * Schutz und geschützte Angaben nur ändern, wenn das Formular («vorher») den aktuellen Stand kannte.
 * Sonst macht ein alter Tab Geschütztes öffentlich oder legt eine Teilnehmerliste in ein inzwischen
 * öffentliches Dokument. Fehlt «vorher» (Cockpit vor diesem Stand geladen), gilt er als veraltet.
 * ponytail: ohne Transaktion, zwischen Lesen und Speichern liegen Millisekunden. PocketBase schreibt nur
 * geänderte Felder, gleichzeitige Änderungen an verschiedenen Feldern bleiben also beide erhalten.
 */
function standPruefen(e) {
  let vorher = {};
  try {
    vorher = JSON.parse(e.requestInfo().body.vorher) || {};
  } catch {}
  const alt = e.record.original();
  const felder = GESCHUETZT[e.collection.name];
  const aendert = felder.some((feld) => String(e.record.get(feld)) !== String(alt.get(feld)));
  const veraltet = felder.some((feld) => String(vorher[feld]) !== String(alt.get(feld)));
  if (aendert && veraltet && !e.hasSuperuserAuth()) throw new ApiError(409, GEAENDERT);
  e.next();
}

module.exports = { schluessel, passwortSchuetzen, standPruefen, GEAENDERT };
