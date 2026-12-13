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

module.exports = { schluessel, passwortSchuetzen };
