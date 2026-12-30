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

const GEAENDERT = "Dieser Eintrag wurde inzwischen geändert. Bitte deine Eingaben vor dem Neuladen kopieren.";
const EINZELN = {
  links: ["titel", "url"],
  kontaktgruppen: ["name"],
  kontakte: ["name", "gruppe"],
  dokumente: ["name"],
  seiten: ["titel", "inhalt", "bilder"],
  lagerplanung: ["anmeldung_ab", "anmeldung_bis", "mail_an", "tarife", "konto", "zahlbar_bis"],
  adressen: ["name", "email", "aktiv", "notiz"],
  rundmails: ["betreff", "inhalt", "knopf", "dokumente", "gruppe", "ohne"],
  einstellungen: ["hero_titel", "hero_willkommen", "hero_video", "hero_poster", "akzentfarbe", "akzentfarbe_dunkel", "statistik_aufbewahrung"],
};
// Bei diesen Feldern hängt der Schutz vom Stand aller zugehörigen Angaben ab.
const GESCHUETZT = {
  dokumente: ["sensibel", "datei"],
  kontakte: ["email", "email_geschuetzt", "telefon", "telefon_geschuetzt"],
  lagerpasswort: ["cookie_version"],
};

/** Nur geänderte Felder vergleichen. Beim Schutz müssen auch die zugehörigen Angaben noch stimmen. */
function standPruefen(e) {
  if (e.hasSuperuserAuth()) return e.next();
  const name = e.collection.name;
  const body = e.requestInfo().body;
  const vorher = stand(body);
  const alt = e.record.original();
  const felder = (EINZELN[name] || []).filter((feld) =>
    feld in body || feld + "-" in body || feld + "+" in body || e.record.getUnsavedFiles(feld)?.length
  );
  const zusammen = GESCHUETZT[name] || [];
  if (name === "lagerpasswort" || zusammen.some((feld) => e.record.get(feld) !== alt.get(feld))) {
    felder.push(...zusammen);
  }
  // Zwei parallele Anfragen können dasselbe Original haben. Erst unter der Schreibsperre vergleichen.
  e.app.runInTransaction((tx) => {
    const aktuell = JSON.parse(JSON.stringify(tx.findRecordById(name, e.record.id)));
    for (const feld of felder) vergleichen(vorher, aktuell, feld);
    // Die Regel der Sammlung galt vor der Sperre: Inzwischen kann die Rundmail hinausgegangen sein.
    if (name === "rundmails" && aktuell.status !== "entwurf") throw new ApiError(409, GEAENDERT);
    if (name === "seiten" && "daten" in body) {
      // Hausname und Fussnote z. B. teilen sich eine JSON-Spalte, sind aber unabhängig bearbeitbar.
      const delta = JSON.parse(e.record.getString("daten") || "null");
      if (!delta || typeof delta !== "object" || Array.isArray(delta)) throw new BadRequestError("Ungültige Seitendaten");
      for (const key of Object.keys(delta)) vergleichen(vorher.daten, aktuell.daten, key);
      e.record.set("daten", { ...aktuell.daten, ...delta });
    }
    e.record.ignoreUnchangedFields(true);
    e.app = tx;
    e.next();
  });
}

function stand(body) {
  try {
    return JSON.parse(body.vorher) || {};
  } catch {
    return {};
  }
}

function vergleichen(vorher, aktuell, feld) {
  if (JSON.stringify(vorher?.[feld]) !== JSON.stringify(aktuell?.[feld])) throw new ApiError(409, GEAENDERT);
}

function lagerPruefen(lager, daten) {
  const jahr = lager.getFloat("jahr");
  const von = lager.getString("datum_von").slice(0, 10);
  const bis = lager.getString("datum_bis").slice(0, 10);
  const anzahl = lager.getFloat("teilnehmer");
  const ungueltig = (roh, tag) => roh && (typeof roh !== "string" || !tag || !roh.startsWith(tag));
  if ((daten.teilnehmer != null && !Number.isSafeInteger(daten.teilnehmer)) ||
      ungueltig(daten.datum_von, von) || ungueltig(daten.datum_bis, bis) ||
      !Number.isInteger(jahr) || jahr < 1900 || jahr > 2100 || !Number.isSafeInteger(anzahl) || anzahl < 0 ||
      (!!von !== !!bis) || (lager.getString("status") === "veroeffentlicht" && !von) || von > bis ||
      (von && ![von, bis].some((datum) => datum.startsWith(jahr + "-")))) {
    throw new BadRequestError("Lagerjahr, Zeitraum oder Teilnehmerzahl ungültig.");
  }
}

function telefonPruefen(telefon) {
  if (!telefon) return;
  if (typeof telefon !== "string" || !/^\+?[\d\s()/.-]+$/.test(telefon) ||
      telefon.replace(/\D/g, "").replace(/^00/, "").length < 3) {
    throw new BadRequestError("Ungültige Telefonnummer.");
  }
}

module.exports = { schluessel, passwortSchuetzen, standPruefen, stand, vergleichen, lagerPruefen, telefonPruefen, EINZELN, GEAENDERT };
