/// <reference path="../pb_data/types.d.ts" />
// Lagerinfos 2027. Nur unveränderte Standardtexte ersetzen, auch bei umsortierten Hinweisen.
migrate(
  (app) => {
    const [seite] = app.findRecordsByFilter("seiten", 'slug = "lagerhaus"', "", 1, 0);
    if (!seite) return;

    const daten = JSON.parse(seite.getString("daten") || "null");
    let geaendert = false;
    if (daten?.hinweis === "Stand: Lagerunterlagen 2026. Für künftige Lager gelten die jeweiligen aktuellen Lagerinfos.") {
      daten.hinweis = "Die Zeiten stammen aus dem Wochenprogramm 2027. Die Hinweise zu Hausregeln, Gepäck, Parkieren und Lunch beruhen auf den Lagerinfos 2026.";
      geaendert = true;
    }
    const texte = new Map([
      [
        "Individuelle Anreise am Samstag, Hausbezug ab 16 Uhr. Zum Ausladen kurz vor dem Haus halten, danach auf dem Gemeindeparkplatz beim Restaurant Tödi parkieren.",
        "Am Samstag, 6. Februar, reist ihr individuell an. Ab 16 Uhr könnt ihr vor dem Haus ausladen und eure Zimmer beziehen. Parkiert danach bitte auf dem Gemeindeparkplatz beim Restaurant Tödi. Um 18 Uhr begrüssen wir euch beim Abendessen.",
      ],
      [
        "Am Vorabend bei der Küche anmelden und einen Tagesrucksack mitbringen. Tee steht immer bereit, die Kaffeemaschine ist gratis nutzbar.",
        "Von Sonntag bis Freitag gibt es um 12.30 Uhr Mittagessen. Ihr bleibt auf der Piste? Fragt am Vorabend in der Küche nach einem Lunch und nehmt einen Tagesrucksack mit.",
      ],
      [
        "Essen und Trinken gehören in die Gemeinschaftsräume. Im ganzen Haus und auf den Balkonen gilt Rauchverbot. Zimmerwechsel bitte mit der Lagerleitung absprechen.",
        "Bitte esst und trinkt in den Gemeinschaftsräumen und sprecht Zimmerwechsel mit der Lagerleitung ab. Im Haus und auf den Balkonen gilt Rauchverbot. Am Samstag, 13. Februar, räumen wir gemeinsam auf. Nach dem Abschiedsfrühstück könnt ihr ab 10.30 Uhr abreisen.",
      ],
      [
        "Spiele, Bücher oder ein Musikinstrument sind willkommen. Für Tischtennis eigene Schläger und Bälle mitbringen; Beamer und Soundanlage sind vorhanden.",
        "Am Montag gibt es Fondue und Karaoke, am Donnerstag Disco. Am Freitag könnt ihr den Bunten Abend mitgestalten. Im Spielzimmer stehen zwei Töggelikästen und ein Tischtennistisch. Bringt dafür eigene Schläger und Bälle mit.",
      ],
    ]);
    for (const info of Array.isArray(daten?.infos) ? daten.infos : []) {
      if (!texte.has(info?.text)) continue;
      info.text = texte.get(info.text);
      geaendert = true;
    }
    if (geaendert) seite.set("daten", daten);

    if (seite.getString("inhalt") === "<p>Das Ferienheim Albin in Brigels ist unser Zuhause während der Lagerwoche. Hier essen wir gemeinsam und verbringen die Abende mit Spielen und Lagerprogramm.</p>") {
      seite.set("inhalt", '<p>Vom 6. bis 13. Februar 2027 wohnen wir im Ferienheim Albin (Casa Crestneder) in Brigels. Das Wochenprogramm findet ihr bei den <a href="/lager/2027">Lagerinfos 2027</a>.</p>');
      geaendert = true;
    }
    if (geaendert) app.save(seite);
  },
  () => {}
);
