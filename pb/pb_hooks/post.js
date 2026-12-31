// Ausgangskorb: Mails vergeben und Ergebnisse festhalten (post.pb.js). Verschickt wird vom Webserver.

// Gratis-Tarif von SMTP2GO: 200 Mails am Tag. Rundmails lassen Platz für Bestätigungen und Rechnungen.
const RUNDMAILS_PRO_TAG = 180;

const vor = (minuten) => new Date(Date.now() - minuten * 60000).toISOString().replace("T", " ");

/** Nächste fällige Mail reservieren. Zwei gleichzeitige Aufrufe bekommen nie dieselbe. */
function reservieren() {
  let mail = null;
  $app.runInTransaction((tx) => {
    // Der Webserver ist mitten im Versand ausgefallen: Ob die Mail ankam, weiss niemand. Nicht nochmals senden.
    for (const alt of tx.findRecordsByFilter("post", 'status = "sendet" && updated < {:seit}', "", 0, 0, { seit: vor(10) })) {
      alt.set("status", "unklar");
      alt.set("fehler", "Versand unterbrochen: vielleicht schon verschickt");
      tx.save(alt);
    }
    // Alphabetisch nach Art: Rundmails kommen zuletzt.
    const [naechste] = tx.findRecordsByFilter("post", 'status = "wartend" && naechster <= @now', "bezug_art,created", 1, 0);
    if (!naechste) return;
    if (naechste.getString("bezug_art") === "rundmails" &&
        tx.countRecords("post", $dbx.exp("gesendet > {:seit}", { seit: vor(24 * 60) })) >= RUNDMAILS_PRO_TAG) return;
    naechste.set("status", "sendet");
    naechste.set("versuche", naechste.getInt("versuche") + 1);
    tx.save(naechste);
    mail = naechste;
  });
  return mail;
}

/** Ergebnis eines Versands. Mit `warten` (Minuten) kommt die Mail nochmals an die Reihe. `an`: wohin sie wirklich ging. */
function ergebnis(id, { status, fehler, warten, an }) {
  $app.runInTransaction((tx) => {
    const mail = tx.findRecordById("post", id);
    if (mail.getString("status") !== "sendet") return;
    // Während des Versands storniert und nicht hinausgegangen: kein weiterer Versuch.
    if (!mail.getString("naechster") && ["wartend", "fehler"].includes(status)) {
      tx.delete(mail);
      if (mail.getString("bezug_art") === "rechnungen") nieBekommen(tx, mail.getString("bezug"));
      return;
    }
    mail.set("status", status);
    mail.set("fehler", String(fehler || "").slice(0, 500));
    if (status === "gesendet") mail.set("gesendet", new Date());
    // Während des Versands berichtigt: Ein weiterer Versuch geht an die neue Adresse, Verschicktes zeigt die alte.
    if (an && ["gesendet", "unklar"].includes(status)) mail.set("an", an);
    if (status === "wartend") mail.set("naechster", new Date(Date.now() + warten * 60000));
    tx.save(mail);
  });
}

/** Neue Mail zu einem Eintrag, in derselben Transaktion wie der Eintrag selbst. */
function einlegen(tx, mail, art, bezug) {
  const record = new Record(tx.findCollectionByNameOrId("post"));
  for (const feld of ["an", "antwort_an", "betreff", "html", "text", "pdf"]) record.set(feld, mail[feld] || "");
  record.set("bezug_art", art);
  record.set("bezug", bezug);
  // Text und PDF gehören zusammen: Eine spätere Korrektur legt eine neue Fassung ab, diese Mail behält ihre.
  if (mail.pdf) record.set("datei", tx.findRecordById(art, bezug).getStringSlice("pdf").at(-1) || "");
  record.set("status", "wartend");
  record.set("naechster", new Date());
  tx.save(record);
}

/**
 * Rechnung ohne Mail: Die Familie hat sie nie bekommen. Als «verschickt» stünde sie sonst unter den offenen Zahlungen, nach
 * einer neuen Zusage käme keine mehr, und die nächste nennte sie als ersetzt.
 */
function nieBekommen(tx, id) {
  const rechnung = tx.findRecordById("rechnungen", id);
  if (rechnung.getString("status") === "bezahlt" || !rechnung.getString("gesendet") || tx.countRecords("post", $dbx.hashExp({ bezug: id }))) return;
  rechnung.set("status", "storniert");
  rechnung.set("gesendet", "");
  tx.save(rechnung);
}

/** Storniert: Was noch nicht hinausging, bleibt da. Was gerade verschickt wird, bekommt ohne `naechster` keinen weiteren Versuch. */
function zuruecknehmen(tx, art, bezug) {
  for (const mail of tx.findRecordsByFilter("post", 'bezug_art = {:art} && bezug = {:bezug} && status = "sendet"', "", 0, 0, { art, bezug })) {
    mail.set("naechster", "");
    tx.save(mail);
  }
  for (const mail of tx.findRecordsByFilter("post", 'bezug_art = {:art} && bezug = {:bezug} && (status = "wartend" || status = "fehler")', "", 0, 0, { art, bezug })) tx.delete(mail);
  if (art === "rechnungen") nieBekommen(tx, bezug);
}

/** E-Mail-Adresse berichtigt: Was noch nicht hinausging, geht an die neue. */
function umadressieren(tx, art, bezug, alt, neu) {
  if (alt === neu) return;
  for (const mail of tx.findRecordsByFilter("post", 'bezug_art = {:art} && bezug = {:bezug} && (status = "wartend" || status = "fehler" || status = "sendet")', "", 0, 0, { art, bezug })) {
    // Bei der Kopie für die Lagerleitung ist nur die Antwortadresse die der Familie.
    const feld = mail.getString("antwort_an") ? "antwort_an" : "an";
    if (mail.getString(feld) !== alt) continue;
    mail.set(feld, neu);
    tx.save(mail);
  }
}

/** Alles Wartende stoppen: Nach dem Einspielen alter Daten ginge es sonst ein zweites Mal hinaus. */
function anhalten(status, fehler) {
  try {
    $app.findCollectionByNameOrId("post");
  } catch {
    return; // Datenstand von vor Migration 52
  }
  $app.db().newQuery("UPDATE post SET status = {:status}, fehler = {:fehler} WHERE status IN ('wartend', 'sendet')")
    .bind({ status, fehler }).execute();
}

module.exports = { reservieren, ergebnis, einlegen, zuruecknehmen, umadressieren, anhalten };
