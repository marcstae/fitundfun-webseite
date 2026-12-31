/// <reference path="../pb_data/types.d.ts" />
// Ausgangskorb für den Webserver (src/features/post/versand.ts). Der Schlüssel von SMTP2GO liegt nur dort.

routerAdd("POST", "/api/post/naechste", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const mail = require(`${__hooks}/post.js`).reservieren();
  if (!mail) return e.noContent(204);
  const felder = ["an", "antwort_an", "betreff", "html", "text", "pdf"];
  return e.json(200, { id: mail.id, versuche: mail.getInt("versuche"), ...Object.fromEntries(felder.map((f) => [f, mail.getString(f)])) });
});

routerAdd("PUT", "/api/post/{id}", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  require(`${__hooks}/post.js`).ergebnis(e.request.pathValue("id"), e.requestInfo().body);
  return e.noContent(204);
});

// Nochmals senden, von der Lagerleitung ausgelöst (der Webserver prüft die Sitzung).
routerAdd("POST", "/api/post/{id}/nochmals", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  $app.runInTransaction((tx) => {
    const mail = tx.findRecordById("post", e.request.pathValue("id"));
    if (mail.getString("updated") !== e.requestInfo().body.stand) throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    if (!["fehler", "unklar"].includes(mail.getString("status"))) throw new ApiError(409, "Diese Mail ist schon unterwegs oder verschickt.");
    if (tx.findRecordById(mail.getString("bezug_art"), mail.getString("bezug")).getString("status") === "storniert") throw new ApiError(409, "Der Eintrag zu dieser Mail ist storniert.");
    mail.set("an", e.requestInfo().body.an);
    mail.set("status", "wartend");
    mail.set("versuche", 0);
    mail.set("fehler", "");
    mail.set("naechster", new Date());
    tx.save(mail);
  });
  return e.noContent(204);
});

// Unklares ist doch angekommen. `gesendet` bleibt leer: Der Tag ist unbekannt und zählt nicht ins Tageslimit.
routerAdd("POST", "/api/post/{id}/angekommen", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  $app.runInTransaction((tx) => {
    const mail = tx.findRecordById("post", e.request.pathValue("id"));
    if (mail.getString("status") !== "unklar") throw new ApiError(409, require(`${__hooks}/cockpit.js`).GEAENDERT);
    mail.set("status", "gesendet");
    mail.set("fehler", "");
    tx.save(mail);
  });
  return e.noContent(204);
});

// Das PDF zu einer Mail. Mails von vor Migration 58 kennen ihre Fassung nicht und bekommen die neueste.
routerAdd("GET", "/api/post/{id}/pdf", (e) => {
  require(`${__hooks}/zugang.js`).nurWebsite(e);
  const mail = $app.findRecordById("post", e.request.pathValue("id"));
  const eintrag = $app.findRecordById(mail.getString("bezug_art"), mail.getString("bezug"));
  const datei = mail.getString("datei") || eintrag.getStringSlice("pdf").at(-1); // auch bei nur einer Datei eine Liste
  if (!datei) throw new NotFoundError("Kein PDF vorhanden.");
  const fsys = $app.newFilesystem();
  try {
    fsys.serve(e.response, e.request, `${eintrag.baseFilesPath()}/${datei}`, datei);
  } finally {
    fsys.close();
  }
});

// Liegt noch etwas im Korb (Ausfall, Neustart, Tageslimit), den Versand anstossen.
cronAdd("post", "*/5 * * * *", () => {
  const offen = $app.findRecordsByFilter("post", '(status = "wartend" && naechster <= @now) || status = "sendet"', "", 1, 0);
  if (!offen.length) return;
  try {
    $http.send({
      url: `${$os.getenv("WEB_INTERNAL_URL") || "http://web:3000"}/api/post`,
      method: "POST",
      headers: { "X-Website-Schluessel": $os.getenv("REVALIDATE_SECRET") },
      timeout: 10,
    });
  } catch (err) {
    console.log("fitundfun: Versand nicht angestossen, nächster Versuch in fünf Minuten:", err);
  }
});
