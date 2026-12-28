// Wer darf was? Gemeinsame Prüfungen aller Hooks. PocketBase führt jeden Hook isoliert aus, deshalb require().

/** Dieselbe Regel wie das Cockpit: Lagerleitung mit eigenem Passwort. */
function nurCockpit(konto) {
  if (
    !konto ||
    konto.collection().name !== "users" ||
    konto.get("rolle") !== "editor" ||
    konto.get("muss_passwort_aendern")
  ) {
    throw new ForbiddenError("Nur für die Lagerleitung.");
  }
}

/** Aufrufe vom Webserver, die nicht zu einer Cockpit-Sitzung gehören: Statistik, Anmeldung, Mailversand. */
function nurWebsite(e) {
  const schluessel = $os.getenv("REVALIDATE_SECRET");
  if (schluessel.length < 16 || !$security.equal(e.request.header.get("X-Website-Schluessel"), schluessel)) {
    throw new ForbiddenError("Nicht erlaubt.");
  }
}

module.exports = { nurCockpit, nurWebsite };
