/// <reference path="../pb_data/types.d.ts" />
// Kopie der echten Daten auf der Testseite entschärfen. scripts/testseite.sh legt die Markierung beim
// Einspielen an, auf der echten Seite gibt es sie nie.
onBootstrap((e) => {
  e.next();
  const marke = `${$app.dataDir()}/.testkopie`;
  try {
    $os.stat(marke);
  } catch {
    return;
  }
  const settings = $app.settings();
  settings.backups.cron = "";
  $app.save(settings);
  require(`${__hooks}/post.js`).anhalten("fehler", "Testkopie: nicht verschickt");
  $os.remove(marke);
  console.log("fitundfun: Testkopie ohne Nachtbackups und ohne wartende Post");
});
