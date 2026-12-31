# Entscheidungen

Warum die Website so ist, wie sie ist. Ein Eintrag pro Entscheid, neueste unten. Wer etwas davon ändern will,
ändert zuerst hier den Eintrag (Status «ersetzt durch E-…») und begründet die neue Entscheidung.

Format: **Datum** · **Entscheid** · **Begründung** · **Folgen** (was man deswegen tun oder lassen muss).

---

### E-01 Dokumente statt Verkauf
- **Datum:** 2026-11-12
- **Entscheid:** Die Website dient dazu, die Dokumente des Lagers schnell an alle Familien zu bringen. Sie wirbt und verkauft nicht.
- **Begründung:** Das Lager ist nur auf Einladung. Preise stehen im Lagerbeschrieb. Rund 80 % der Besuche kommen vom Handy.
- **Folgen:** Keine Preise auf der Website, auch nicht im Anmeldeformular. Seit E-43 stehen Tarife im Cockpit, sichtbar nur für die Lagerleitung. Die Dokumente des aktuellen Lagers stehen zuerst und sind auf dem Handy mit wenigen Tipps erreichbar. Der Ton ist schlicht und freundlich, ohne Werbesprache.

### E-02 Dokument-Links sind dauerhaft
- **Datum:** 2026-11-12
- **Entscheid:** Jeder Dokument-Link (`/api/download/<sammlung>/<id>/<datei>`) bleibt gültig, auch wenn eine neue Fassung hochgeladen wird. Ein geschützter Link führt ohne Freischaltung zur Passwortabfrage und danach direkt zur Datei.
- **Begründung:** Die Lagerleitung schickt den Familien Links direkt per Mail, etwa auf Teilnehmerliste, Zimmerplan oder Letzte Info. Auf Jimdo brachen solche Links.
- **Folgen:** Im Cockpit «Fassung hochladen, Link behalten». Links nie umbauen; bei einem Domainwechsel die alte Domain dauerhaft mit Pfad weiterleiten (siehe E-13).

### E-03 Inhalte von Jimdo übernommen
Den Nachimport der Galerien und weiteren Archivunterlagen regelt E-36.

- **Datum:** 2026-11-12, ergänzt 2026-12-08
- **Entscheid:** Die Migration `1700000017_import_jimdo.js` übernimmt beim ersten Start 110 Dokumente von 2011–2026. Teilnehmerlisten, Zimmerpläne und «Infos Leitende» kommen als geschützte Dokumente. Dazu kommen 11 Sponsorenlogos, die später entfernt wurden. Seit dem 8.12.2026 ist `fitund.fun` die Hauptseite. Die Jimdo-Seite läuft noch eine Weile parallel.
- **Begründung:** Alles soll auf einer eigenen, gepflegten Seite liegen.
- **Folgen:** Bewusst nicht übernommen:
  - Fotogalerien 2007–2010, weil Kinder darauf zu sehen sind; Fotos gehören ins geschützte Album.
  - zwei Blogeinträge
  - sechs Mini-Fotos von 2006

  `quelle_url` für 2007–2010 zeigt noch auf Jimdo. Was auf Jimdo noch fehlt, gleicht der Backlog-Eintrag «Jimdo-Seite vollständig abgleichen» ab (#25).

### E-04 Schema nur über angehängte Migrationen
- **Datum:** 2026-11-12
- **Entscheid:** Jede Schema- oder Datenänderung ist eine **neue** Migration mit der nächsten Nummer. Bestehende werden nie geändert.
- **Begründung:** Migrationen sind auf dem Server gelaufen und lassen sich nicht zurücknehmen.
- **Folgen:** Vor jedem Deploy ein Backup (macht `scripts/deploy.sh`). Einmalige Datenkorrekturen mit personenbezogenen oder zeitlichen Daten nicht als Migration ins öffentliche Repo, sondern direkt auf dem Server mit Backup (siehe E-12).

### E-05 Gestaltung schlicht, Entwürfe zuerst als Vorschau
- **Datum:** 2026-11-15, ergänzt 2026-11-16 und 2026-12-08
- **Entscheid:** Gestaltung wird anhand von Vorschaubildern entschieden, erst danach committet. Das Repository ist öffentlich und dient als Referenz.
- **Begründung:** Entwürfe auf `main` sind sofort öffentlich, und eine Rücknahme bleibt in der Historie.
- **Folgen:**
  - **Abgelehnt, nicht erneut vorschlagen:**
    - Dokumente-Karte mit Countdown und Schneehöhe im Startvideo
    - ein Griff im Handy-Menü
  - **Nicht gewählt, nur auf Nachfrage nennen:**
    - sichtbare Desktop-Navigation
    - Inhalt an den Rahmen gebunden
    - Titel und Knöpfe als ein Block
  - **Gewählt:**
    - Startseite mit Video, Datum, Titel und zwei Knöpfen
    - Handy-Menü mit Fusszeile unten (Abstand oben siehe E-27)
    - Admin-Navigation mit festen Gruppen nach Aufgabe: «Lagerbetrieb», «Website» und «Verwaltung» (seit E-42), auf dem Handy zum Aufklappen. Seit E-50 stehen statt «Lagerbetrieb» die Lager selbst im Menü

### E-06 Eigene Statistik statt Umami, ohne Cookie-Banner
- **Datum:** 2026-12-08
- **Entscheid:** Die Website zählt selbst:
  - Seitenaufrufe per Beacon
  - Downloads auf dem Server, auch direkt aus Mails geöffnete

  Dabei gelten diese Grenzen:
  - Es gibt keine Cookies und keinen localStorage.
  - ~~IP-Adressen werden nicht gespeichert.~~ Seit E-17 schon, bis zum Saisonende.
  - ~~Als Region wird der Kanton erfasst, keine Stadt.~~ Seit E-17 auch der Ort.
- **Begründung:** PDF-Links aus Mails laden nie eine Seite mit Tracker. Datensparsamkeit ohne Banner.
- **Folgen:** Nicht gezählt werden Bots, Link-Vorschauen und alles, solange man im Cockpit angemeldet ist. Dieselbe Person, dasselbe Dokument am selben Tag zählt einmal. Die Region braucht in Cloudflare «Add visitor location headers».

### E-07 Wiedererkennung über eine Saison
- **Datum:** 2026-12-08
- **Entscheid:** Besucher werden als Hash aus Salz, IP und Browser erkannt. Das Salz gilt je Saison (1. Oktober bis 30. September), liegt in PocketBase und wird am 1. Oktober gelöscht. Vorher galt ein Tagessalz.
- **Begründung:** Wiederkehrende Familien sollen als eine Person zählen. An der Generalversammlung besprochen, alle waren einverstanden, dass in diesem Mass erhoben wird.
- **Folgen:** Auf der Kontaktseite steht kein Statistik-Hinweis, das ist so beschlossen. Besucherzahlen über mehrere Tage sind erst ab 8.12.2026 vergleichbar (`einstellungen.statistik_eindeutig_ab`); die Seite unterdrückt Vergleiche davor.

### E-08 Aufbewahrung der Statistik in Saisons
- **Datum:** 2026-12-08
- **Entscheid:** Standard ist die laufende Saison plus zwei abgeschlossene, wählbar sind 1, 2, 5 oder unbegrenzt. Der Server löscht nachts ganze Saisons.
- **Begründung:** Zwei vollständige Saisons für den Vergleich, nicht mehr als nötig.
- **Folgen:** Beim Verkleinern fragt das Cockpit nach.

### E-09 Statistik-Seite ohne Erklärtexte
Aufbau und Zeiträume der Übersicht sind seit dem 21. Dezember 2026 in E-33 beschrieben, die Aufschlüsselung nach Dienst in E-34.

- **Datum:** 2026-12-08
- **Entscheid:** Die Zahlen stehen ohne Hinweistexte. Es gibt keinen Kasten «So wird gezählt». Zeiträume sind 7 Tage, 30 Tage, 12 Monate, Alle und die Saisons. Oben stehen die letzten 48 Stunden und die Langzeit-Kurve, Webmail ist als «E-Mail» zusammengefasst.
- **Begründung:** Wunsch der Lagerleitung: schlicht, das Wichtigste auf einen Blick.
- **Folgen:** Die Zählweise steht hier (E-06, E-07) und im Code, nicht auf der Seite.

### E-10 Umami-Daten übernommen, Umami bleibt für andere Seiten
- **Datum:** 2026-12-08
- **Entscheid:** Übernommen wurden 855 Aufrufe vom 13.11. bis 8.12.2026, mit `quelle = 'umami'`. Ihre Uhrzeit wurde am 8.12. aus der Umami-Datenbank nachgetragen, direkt auf dem Server mit Backup und ohne Zeitstempel im Repo. Der Umami-Beacon ist ausgebaut.
- **Begründung:** Lückenlose Statistik ab dem ersten Tag.
- **Folgen:** Den Umami-Server nicht löschen, er zählt noch andere Websites.

### E-11 Ablauf bei Änderungen
- **Datum:** 2026-11-16, bestätigt 2026-12-08
- **Entscheid:** Jede Änderung läuft so:
  1. Branch und Pull Request, CI muss grün sein.
  2. Der Inhaber mergt selbst.
  3. Danach Deploy mit `scripts/deploy.sh`, Backup und Datenvergleich vorher und nachher (`scripts/datenstand.py`).
- **Begründung:** Möglichst kurze Ausfallzeit, absolut kein Datenverlust.
- **Folgen:**
  - **Kein Deploy ohne Kopie von `pb_data`.**
  - **Vor dem Deploy:** prüfen, dass niemand im Cockpit speichert. Das zeigt das Requestlog.
  - **Tests:** nur auf einer Datenkopie, nie auf echten Daten. `tests/produktion.sh` liest nur.

### E-12 Datenkorrekturen auf dem Server
- **Datum:** 2026-12-08
- **Entscheid:** Einmalige Korrekturen laufen so: `pb` stoppen, Kopie von `pb_data` anlegen, jede Zeile mit Prüfung ändern, `pb` wieder starten. Danach Datenvergleich. Beispiele: Test-Downloads und Scanner-Aufrufe entfernen, Umami-Zeiten setzen.
- **Begründung:** Das Repo ist öffentlich, solche Daten gehören nicht hinein. Eine Migration wäre für Einmaliges zu schwer.
- **Folgen:** Jede Korrektur im privaten Betriebsdokument vermerken.

### E-13 Domain fitund.fun
- **Datum:** 2026-12-08
- **Entscheid:**
  - **Hauptdomain:** `fitund.fun`, PocketBase für den Browser unter `api.fitund.fun`.
  - **`www.fitund.fun`:** leitet auf die Hauptdomain.
  - **`fitundfun.marcstaeuble.ch`:** leitet **dauerhaft (301)** mit Pfad und Parametern weiter.
  - **Die alte API-Adresse:** ist abgeschaltet.
- **Begründung:** Eigene, kurze Domain. Alte Links aus Mails müssen weiter funktionieren (E-02).
- **Folgen:**
  - **Weiterleitung:** Die Regel in der Zone `marcstaeuble.ch` und der Tunnel-Eintrag `fitundfun.marcstaeuble.ch` bleiben dauerhaft.
  - **Die alte Domain** nie für etwas anderes verwenden: Browser haben die 301 gespeichert.
  - **Familien:** geben das Lagerpasswort nach dem Wechsel einmal neu ein, Cookies gelten pro Domain.
  - **Cockpit-Logins:** Die Benutzernamen sind nur Kennungen und bleiben gültig, auch wenn sie die alte Domain enthalten.

### E-14 Zugang nur aus der Schweiz und den Nachbarländern
- **Datum:** 2026-12-08
- **Entscheid:** Auf `fitund.fun` kommen nur Anfragen aus CH, LI, DE, AT, FR und IT durch. Ausnahme sind von Cloudflare verifizierte Bots, also Suchmaschinen und Link-Vorschauen. KI-Crawler und Archive bleiben gesperrt.
- **Begründung:** Die Familien leben in der Schweiz. Scanner, die eine neue Domain über die Certificate-Transparency-Logs finden, sollen die Statistik nicht verfälschen. Google muss die Seite trotzdem lesen können, damit sie für «fitundfun brigels» auffindbar ist.
- **Folgen:** Familien in den Ferien ausserhalb dieser Länder kommen nicht an die Dokumente. Ohne die Bot-Ausnahme sieht Google 403.
- **Nachtrag 2026-12-11:** Google sah trotzdem 403. Grund war Cloudflares «AI Crawler and Agent access policies» mit «Training: Block»: Cloudflare zählt Googlebot, BingBot und Applebot auch zu den Training-Crawlern. «Training» steht jetzt auf «Allow (do not block)» (wie bei `geissbergyogis.ch`). KI-Crawler und Archive sperrt weiterhin die eigene Firewall-Regel. `robots.txt` bittet Google mit `Google-Extended: Disallow`, die Seite nicht für das Training von Gemini zu nutzen; die Suche bleibt. Die KI-Antworten in der Google-Suche lassen sich davon nicht trennen. Die Zone `marcstaeuble.ch` erlaubt weiterhin ganz Europa, ihre anderen Dienste sind davon betroffen.

### E-15 DNSSEC und Mail-Schutz
Seit E-42 verschickt die Domain Mails über SMTP2GO und empfängt sie über Cloudflare Email Routing. SPF erlaubt darum zusätzlich Cloudflare. DMARC bleibt streng, die eigenen Mails bestehen über die DKIM-Signatur von SMTP2GO.

- **Datum:** 2026-12-08
- **Entscheid:**
  - **DNSSEC:** in Cloudflare signiert, DS-Eintrag beim Registrar Porkbun.
  - **Mail:** SPF `v=spf1 -all` und DMARC `p=reject`, weil die Domain keine Mails verschickt.
  - **Google:** Bestätigung der Search Console per TXT-Eintrag.
- **Begründung:**
  - DNSSEC schützt vor gefälschten DNS-Antworten.
  - SPF und DMARC verhindern gefälschte Absender, etwa Phishing an Familien.
- **Folgen:**
  - **Nameserver wechseln oder DNSSEC ausschalten:** **zuerst** den DS-Eintrag bei Porkbun löschen und eine Stunde warten. Sonst ist die Domain für prüfende Resolver nicht mehr erreichbar.
  - **Mails über die Domain:** SPF und DMARC vorher anpassen.
  - **Den TXT-Eintrag von Google** nicht löschen.

### E-16 Aufbewahrung der Deploy-Kopien
- **Datum:** 2026-12-08
- **Entscheid:** `scripts/deploy.sh` behält die neuesten 5 Kopien in `DEPLOY_BACKUP_DIR` (`DEPLOY_BACKUP_BEHALTEN`). Kopien mit einer Datei `BEHALTEN` löscht es nie, etwa den Stand vor einem grossen Umbau.
- **Begründung:** Jeder Deploy legt etwa 72 MB dazu. Die täglichen Cockpit-Backups decken die Tage ab.
- **Folgen:** Meilensteine von Hand mit `BEHALTEN` markieren, mit einem Satz zum Grund.

### E-17 Statistik je Person und Hinweise
- **Datum:** 2026-12-10
- **Entscheid:** Zu jedem Ereignis speichert die Statistik zusätzlich:
  - die IP-Adresse
  - den Ort laut Cloudflare
  - das Netz (AS-Nummer, angezeigt als Anbieter wie «green.ch»)
  - die ganze Browserkennung

  Neu zählt auch ein falsches Lagerpasswort als Ereignis («fehlversuch»). Die Übersicht bleibt, wie sie ist. Dazu kommen:
  - **eine Unterseite «Hinweise».** Sie zeigt Ungewöhnliches mit allem zur Einordnung, also Einstieg, Lagerpasswort, Dokumente und Zusammenhänge. Darunter stehen alle Personen mit Lagerpasswort.
  - **eine Zeile oben in der Übersicht,** nur solange es neue Hinweise gibt
  - **«Gesehen»** je Hinweis, mit Konto und Zeit (`statistik_gesehen`). Tut eine Person danach Neues, ist ihr Hinweis wieder neu.
  - **eine Detailseite je Person** mit Einschätzung, Gerät und Anschluss, Dokumenten, Zusammenhängen (gleiche IP, dieselben Dokumente innert einer Stunde) und dem vollständigen Verlauf
  - **Darstellung als Dashboard** (Nachtrag vom gleichen Tag, Wunsch: «zeigen, was die Daten meinen»). Personen heissen nach Gerät und Ort, etwa «Windows-Computer aus Frauenfeld TG», nicht nach dem Kanton. Jede Karte hat:
    - eine Einschätzung: «Wahrscheinlich eine Lagerfamilie», «Genauer anschauen» oder «Nicht eindeutig» (`einschaetzung` in `src/features/statistik/hinweise.ts`)
    - einen Titel als verständlichen Satz
    - Belege als Grafik: Lagerjahr-Streifen, Besuchsverlauf, Wochensäulen mit der Linie für das Übliche
    - die Einordnung «Was auffällt» und «Was für eine Lagerfamilie spricht»

    Oben auf der Seite stehen Kennzahlen und zwei Übersichten: Lagerjahre je Person und Lagerpasswort je Tag. Statusfarben nur mit Symbol und Text.
  - **ein Klick auf ein Dokument** zeigt, wer es geladen hat

  Einen Hinweis gibt es bei:
  - geschützten Dokumenten aus mindestens 3 Lagerjahren
  - mindestens 3 falschen Lagerpasswörtern
  - mindestens 10 verschiedenen Dokumenten in einer Minute (Doppel-Abrufe von Safari zählen einmal)
  - Zugriff aus dem Netz eines Rechenzentrums
  - Zugriff aus dem Ausland, aber nur zusammen mit einem anderen Grund (Nachbarländer sind erlaubt, Ferien häufig)
  - einer Woche mit doppelt so vielen Seitenaufrufen wie üblich und mindestens 100 mehr. Massstab ist der Median der 4 Wochen davor, die erste, meist angebrochene Woche zählt nicht.
  - einem Tag mit mindestens 10 falschen Lagerpasswörtern von mindestens 3 Geräten (Raten mit wechselndem Gerät)

  Weitere Regeln (nach Grenzfall-Tests vom 10.12.2026):
  - **Gesehen bleibt gesehen,** bis ein Grund dazukommt oder grösser wird. Neue Seitenaufrufe allein öffnen nichts.
  - **Texte nennen keine Reihenfolge,** etwa «3-mal falsch, einmal richtig», weil die Zahlen sie nicht kennen.
  - **Downloads zählen je Dokument und Tag,** wie in der Übersicht.
  - **«Dieselben Dokumente innert einer Stunde»** gilt nur für seltene Dokumente (höchstens 5 Personen). Der aktuelle Zimmerplan am Mail-Abend verbindet niemanden.
  - **«Gleiche IP»** gilt nur am selben Tag im selben Kanton, weil Mobilfunk IPs teilt.
  - **Nach der Sperre** (10 Versuche pro Stunde und IP) zählen weitere Versuche als falsch. Sperrt nur das globale Limit, zählen sie nicht, weil es dann auch eine Familie mit richtigem Passwort sein kann.
- **Begründung:**
  - **Auslöser:** Am 10.12.2026 hat jemand mit gültigem Lagerpasswort die Teilnehmerlisten aller Jahre seit 2015 geladen. Der Einstieg über den Link aus der Lager-Mail zeigte: sehr wahrscheinlich eine Lagerfamilie. Herausfinden liess sich das nur von Hand, aus Cloudflare-Logs und Datenbankabfragen.
  - **Ton:** Die Hinweise sind sachlich formuliert und ohne Warnfarben. Meist steckt eine Familie dahinter, passiert ist nichts.
  - **Erlaubnis:** Der Inhaber hat ausdrücklich erlaubt, dafür von E-06 abzuweichen.
- **Folgen:**
  - **IP-Adressen** löscht der Server am Saisonende zusammen mit dem Salz (`salzAufraeumen`). Ort, Netz und Browser bleiben für die Statistik.
  - **Ohne die Cloudflare-Regeln** bleibt das jeweilige Feld leer: Das Netz braucht die Transform Rule «Netz an die Website» (siehe `docs/betrieb.md`), der Ort den Managed Transform «Add visitor location headers».
  - **Grenzen ändern:** `GRENZEN` und `WOCHE` in `src/features/statistik/hinweise.ts`, `MAX_PERSONEN` (höchstens 500 Personen für Hinweise, die Seite meldet es) in `pb/pb_hooks/statistik.js`.
  - **Tests:** `tests/hinweise.mjs` (Teil von `tests/alle.sh`) prüft die Grenzfälle mit erfundenen Daten.
  - **Nachgetragen** wurden die Daten vor dem 10.12.2026 aus den Cloudflare-Logs: IP, Browser und Netz, Ort nur vereinzelt. Das Vorgehen steht im privaten Betriebsdokument.
  - **Was fehlt:** Anmeldeversuche im Cockpit und von Cloudflare blockierte Anfragen stehen weiter nur in den Logs von PocketBase und Cloudflare.

### E-18 Reiter «Besucher», Hinweise für die ganze Website, Einstiegs-Adresse
Den Weg von der Tages- zur Stundenansicht und die Zeitreihen der Übersicht aktualisiert E-33. Die Abfragen für Vergleich und Wochenhinweis trennt E-34.

- **Datum:** 2026-12-10
- **Entscheid:** Die Statistik hat drei Reiter:
  - **Übersicht:** Ein Klick auf «Besucher» (Kachel, Tag in der Langzeit-Grafik, Stunde in «Letzte 48 Stunden») öffnet den Reiter «Besucher» für diesen Tag oder diese Stunde.
  - **Besucher:** Zeitstrahl eines Tages, eine Zeile je Haushalt. Ein Haushalt sind Geräte mit gleicher IP im selben Kanton. Jede Marke öffnet ihr Ereignis. Darunter steht je Haushalt jedes Ereignis in einer eigenen Zeile, neueste zuoberst; aufgeklappt mit Uhrzeit auf die Sekunde und ganzer URL. Mit `?dokument=` zeigt der Reiter, wer ein Dokument geladen hat.
  - **Hinweise:** wichtige Ereignisse der ganzen Website als Zeilen, die zur Detailansicht aufklappen. Dazu Kennzahlen der letzten 30 Tage, Besucher je Tag mit den Tagen der Hinweise und das Lagerpasswort je Tag.

  Die Detailseite einer Person zeigt «Besuche nach Tag», die Einstiegs-URL, den Haushalt und den Verlauf, neueste zuoberst. Zu jedem Ereignis speichert die Statistik den Host (`host`, Migration 42). Die Weiterleitung der alten Adresse hängt `?alt=1` an; das Beacon und die Download-Route lesen es, das Beacon nimmt es aus der Adresszeile.
- **Begründung:** Wunsch der Lagerleitung: nachvollziehen, wer was gemacht hat, kompakt und einheitlich, mit allen Angaben auf einen Klick. Die Hinweise sollen für die ganze Website nützen, nicht nur für einen Einzelfall. Wer noch über alte Links kommt, zeigt, wann die alte Adresse wegfallen kann.
- **Weggefallen:**
  - «Dieselben Dokumente innert einer Stunde»: meist Zufall.
  - «Auf einen Blick» auf der Detailseite: ersetzt durch «Besuche nach Tag».
  - Die Grafik «Wie viele Lagerjahre öffnen die Personen?»: zu speziell.
- **Folgen:**
  - **Saisonwechsel:** Das Salz und die IPs einer Saison werden am 1. Oktober gelöscht. Zusammenhänge (Personen, Haushalte, Verlauf) gibt es deshalb nur innerhalb einer Saison. Dieselbe Familie erscheint in jeder Saison als neue Person, Zahlen je Saison bleiben richtig.
  - **Datenmenge:** Lasttest mit 6 Saisons (die laufende und 5 zurück), 288 545 Ereignissen, rund 130 pro Tag. Die Datenbank wird 131 MB gross. Dauer der Seiten:

    | Seite | Dauer (PR #30) | seit 11.12. |
    |---|---|---|
    | Übersicht «Alle» | 3,6 s | 3,8 s |
    | 30 Tage | 0,7 s | 0,6 s |
    | Hinweise (500 auffällige Personen) | 2,6 s | 0,4 s |
    | Tag | 0,4 s | 0,4 s |
    | Person | 0,3 s | 0,01 s |

    Seit dem 11.12.: Index `idx_statistik_ip` (Migration 43) für «weitere Geräte im Haushalt», sonst las jede Personenseite die ganze Tabelle. Vergleichszeitraum und Wochen-Hinweis holen mit `teil=kurz` nur Summen, Tage, Wochen, Seiten und Herkunft. «Letzte 48 Stunden» grenzt zusätzlich über `tag` ein. Die vier Unterabfragen für den Einstieg bleiben: Eine ROW_NUMBER-CTE war langsamer (0,47 statt 0,31 s).

    Hinweise betrachten deshalb nur die letzten 400 Tage (höchstens 500 Personen, `MAX_PERSONEN`), der Wochenvergleich die letzten 30 Wochen. Die Personen-Abfrage nutzt den Index `idx_statistik_besucher`, der neue Index `idx_statistik_dokument` beschleunigt «Wer hat es geladen».
  - **Ohne `?alt=1`** in der Cloudflare-Regel erscheinen alle Besuche als `fitund.fun`.
  - **Aus PR #29 übernommen:** Falsche Lagerpasswörter zählen in der Übersicht nicht als Besuch. Der Raten-Hinweis nennt nur, wer an diesem Tag falsch eingab (`falschVon`). Eine IP aus einer früheren Saison heisst «am Saisonende gelöscht». Prozente ergeben zusammen genau 100.

### E-19 Cockpit über den Webserver, Dokumente in einer Sammlung

Am 13.12.2026 ergänzen wir E-02, E-11 und E-16.

Die Lagerleitung meldet sich am Webserver an. Nur dieser spricht aus dem Cockpit mit PocketBase. Ein HttpOnly-Cookie ersetzt die im Browser gespeicherte SDK-Sitzung. Die Anzeige des Lagerpassworts bleibt für die Lagerleitung verfügbar. Für die Anzeige wird es verschlüsselt, für die Prüfung bleibt der scrypt-Hash massgebend.

Änderungen, die zusammengehören, führt PocketBase in einer Transaktion aus. Dazu gehören Lager, bisheriges aktives Lager und Fotoalbum sowie die Sortierung einer Liste. Die Dokument-ID bleibt auch bei einem Wechsel der Sichtbarkeit gleich. Die Zugriffsregel prüft den aktuellen Datensatz. Der alte Sammlungsname in einem Link oder einem Statistikereignis bleibt lesbar.

Der Webserver erneuert betroffene Seiten nach erfolgreichem Speichern. Abfragen zu Cockpit-Inhalten werden nur innerhalb eines Renderdurchlaufs geteilt. So kann nach einer Wiederherstellung kein zweiter dauerhafter Abfragecache veraltete IDs liefern.

Bei unklarer Aufbewahrung bleiben die Statistikereignisse erhalten. Die planmässige Löschung von IP-Adressen und Saison-Salz bleibt unabhängig davon. Bei einem fehlgeschlagenen oder abweichenden Deploy-Vergleich bleiben alle Kopien zur Prüfung erhalten. Automatisch aufgeräumt werden nur eindeutig benannte Deploy-Kopien.

### E-20 Öffentliche Daten bei kurzen Ausfällen und Cockpit hinter dem Tunnel

Ergänzung zu E-19. Next.js speichert die anonym gelesenen Listen für Lager, Links, Seiten und Einstellungen über einzelne Anfragen hinweg. Nach fünf Minuten kann es sie erneuern. Speichern, Deploy und Wiederherstellung verwerfen Daten und Seiten gemeinsam. Der Build ohne PocketBase schreibt keine leeren Listen in diesen Datencache. Das Cockpit liest weiterhin direkt. Kontakte, Dokumente, Albumlinks und Freischaltungen brauchen eine aktuelle Zugriffsprüfung.

Bei der Anmeldung reicht der Webserver nur eine gültige IP aus `CF-Connecting-IP` an PocketBase weiter (Migration 32). Schreibanfragen an die Cockpit-API werden gegen die öffentliche Adresse aus `SITE_URL` geprüft. Der interne Hostname kann sich auf dem Weg durch den Proxy ändern.

Wenn mehrere Formulare beim Öffnen noch keine Einstellungs-ID hatten, sucht PocketBase die Einstellungen beim Speichern erneut. Suche und Speichern laufen in einer Transaktion. Bereits vorhandene Duplikate werden nicht automatisch zusammengeführt, weil Dateien und Aufbewahrungsfristen voneinander abweichen können.

### E-21 Code nach Fachbereichen ordnen

Am 14. Dezember 2026 haben wir die Website und das Cockpit in sechs [Fachbereiche](../src/features) gegliedert. In `auth`, `backups`, `dokumente`, `inhalte`, `lager` und `statistik` liegen jeweils Oberfläche, Fachregeln und Tests zusammen. Wer zum Beispiel die Aufbewahrung ändert, findet die Berechnung und ihre Grenzfälle in `statistik/zeitraum.ts` und `statistik/zeitraum.test.ts`. Die nächtliche Löschung bleibt in PocketBase.

Die Routen unter `src/app` lesen Parameter, steuern Navigation und setzen Seiten zusammen. Die Fachbereiche kapseln die Datenabfragen für diese Seiten. Nur gemeinsam verwendete Komponenten gehören nach `src/components`, technische Hilfsfunktionen nach `src/lib`. ESLint verhindert Importe aus den Fachbereichen und Routen in den gemeinsamen Code, aus den Routen in die Fachbereiche und direkte PocketBase-Importe in TSX-Dateien.

Seit dem 28. Dezember 2026 gibt es zwölf Fachbereiche. Welcher welchen verwenden darf, steht in `FACHBEREICHE` in `eslint.config.mjs`. Kreise sind damit ausgeschlossen, ein neuer Bereich muss zuerst eingetragen werden.

`npm test` findet alle `*.test.ts` unter `src`. Die Tests mit PocketBase und Browser bleiben unter `tests/`, weil sie mehrere Bereiche zusammen prüfen.

### E-22 Nach einem Webserver-Neustart den aktuellen Stand lesen

Ergänzung zu E-20 vom 14. Dezember 2026. Next.js konnte eine bereits verworfene Lagerliste und die alte Startseite von der Festplatte laden. Nach einem Neustart passte der Link zu den Dokumenten dadurch nicht mehr zum veröffentlichten Lager.

Der [öffentliche Cache](../src/lib/cache.ts) gilt pro Webserver-Prozess. Die Seiten entstehen bei der Anfrage aus den gemeinsam gespeicherten Listen. Damit kann keine ältere HTML-Kopie die erneuerten Daten verdecken. Beim ersten Abruf nach einem Neustart muss PocketBase erreichbar sein. Bereits geladene Listen überbrücken anschliessend kurze Ausfälle. Dokumente, Freischaltungen und Albumlinks bleiben vom Cache ausgenommen.

`tests/integration.sh` speichert eine Änderung, startet den Webserver vor dem nächsten Lesen neu, lädt die Startseite und stoppt die Testdatenbank. Die Lagerseite muss dann die neue Beschreibung zeigen und den geschützten Albumlink zurückhalten.

### E-23 Produktionscheck von der Downloadstatistik ausschliessen

Ergänzung zu E-06 und E-12 vom 14. Dezember 2026. [Cloudflare kann bei einem Cache-Miss eine `HEAD`-Anfrage als `GET` weiterleiten](https://developers.cloudflare.com/cache/concepts/cache-behavior/). Mit der bisherigen Browserkennung sah die Linkprüfung für den Webserver wie ein normaler PDF-Abruf aus.

[`tests/produktion.sh`](../tests/produktion.sh) sendet deshalb zusätzlich `fitundfun-Testbot/1.0` im User-Agent. Der bestehende Botfilter ignoriert solche Abrufe. `tests/server.sh` prüft mit derselben Kennung, dass ein `GET` die Datei ausliefert und der Zähler unverändert bleibt.

Für eine rückwirkende Korrektur reicht die alte Browserkennung allein nicht aus. Wir gleichen auch Dokument, Zeitpunkt und die drei unmittelbar folgenden Anfragen an `/api/health` mit dem Requestlog ab.

### E-24 Winterplakat für das Lagerhaus

Die randlose Gestaltung ist seit dem 28. Dezember 2026 durch E-39 abgelöst. Plakat, Motive und Texte bleiben. Statt eines Hausbilds gibt es seither Fotos für die einzelnen Hinweise (E-40).

Am 14. Dezember 2026 wurde für `/lagerhaus` das Winterplakat gewählt (E-05). Das Motiv ist eine Illustration des Ferienheims Albin nach der [Winteransicht des Hauses](https://www.ferienheim-albin.ch/). Das Video und die Gestaltung der Startseite bleiben eigenständig. Das Plakat hat keine kleine Überschrift über dem Namen, damit unter den Knöpfen Luft bleibt. Das Haus heisst darauf «Lagerhaus Albin», der Routenknopf «Google Maps».

Die Symbole Anreise, Essen, Bett und Spiele bestimmen die Motive auch nach dem Umsortieren. Das Hausbild aus dem Cockpit erscheint bei geschlossenen Hinweisen und bei anderen Symbolen. Ohne eigenes Foto dient die Anreise als Hausbild. Die Illustrationen in `public/lagerhaus` wurden mit Bildgenerierung erstellt. Der Blick von der Via Plaun Rueun über den Hang, das Dachzimmer und der Spielraum orientieren sich an den [Fotos des Ferienheims Albin](https://www.ferienheim-albin.ch/unser-haus).

«Gut zu wissen» bleibt eine kurze Orientierung zum Haus. Die Standardtexte kommen ohne Links, Jahreszahlen und Wochenprogramm aus, damit sie über mehrere Lager hinweg passen. Migration 48 ersetzt nur die unveränderten Texte aus Migration 47. Im Datenvergleich können sich `seiten.inhalt` und `seiten.daten` ändern.

Einträge mit Titel und Text lassen sich mit `details` und `summary` ohne JavaScript aufklappen. Einzelne Titel oder Texte bleiben direkt sichtbar. Das erste aufklappbare Thema ist beim Seitenaufruf offen.

### E-25 Lagerpass auf den Jahresseiten

Motiv und Aufteilung am Desktop sind seit dem 28. Dezember 2026 durch E-40 abgelöst.

Am 16. Dezember 2026 wurde für `/lager/[jahr]` der Lagerpass ohne Wappen gewählt. Das Motiv in `public/lagerpass.webp` ist eine generierte Illustration nach Fotos der [Bergbahnen Brigels](https://www.brigels-bergbahnen.ch/bilder-videos). Das Titelbild aus dem Cockpit bleibt auf der Startseite. Unter dem Datum stehen je nach Lager der Countdown, die Teilnehmerzahl und die aktuelle Schneehöhe mit Quellenangabe. Fehlen alle drei, entfällt dieser Teil des Passes.

Die Dokumente bleiben direkt unter dem Pass (E-01). Steht das Lagerjahr am Anfang oder Ende eines Dokumentnamens, blenden wir es dort optisch aus. Screenreader lesen den vollständigen Namen vor. Dateinamen und Links bleiben erhalten (E-02).

### E-26 Direkter Zugang zum Fotoalbum

Seit dem 16. Dezember 2026 fragt `/fotos` bei Bedarf selbst nach dem Lagerpasswort. Sobald die Freischaltung gilt, leitet der Server im selben Tab direkt zum neuesten verfügbaren Album weiter. So erscheint beim Öffnen von «Fotos & Videos» keine Lagerseite für ein anderes Jahr. Der Albumlink bleibt bis zur Freischaltung auf dem Server. Bestehende Links zu einem bestimmten Jahr mit `?fotos=1#fotos` funktionieren weiterhin.

### E-27 Kopfzeile und Handymenü

Seit dem 17. Dezember 2026 richten sich Logo und Menü auf allen öffentlichen Seiten nach dem Winterplakat. Auf dem Video sind sie weiss. Auf den hellen Inhaltsseiten bleibt die Kopfzeile beim Scrollen erreichbar und hat dieselbe Farbe wie der Hintergrund. Das offene Handymenü lässt oben eine Kopfzeile Platz und zeigt das Logo nur im Menü als Link zur Startseite.

Die ganze Lagerkarte öffnet die Lagerseite. Die Dokumente stehen dort gleich unter dem Lagerpass. Beim Hochwischen geben das Menü und die beiden Knöpfe der Startseite leicht nach, wenn der Inhalt schon vollständig sichtbar ist. Bei reduzierter Bewegung entfällt dieser Effekt.

Dialoge richten sich nach dem sichtbaren Bildschirmausschnitt (`visualViewport`). So bleibt bei eingeblendeter Tastatur Platz unter «Freischalten», auch wenn der Browser die Seite beim Fokussieren verschiebt.

### E-28 Veraltete Tabs, Wiederherstellung und gezählte Besuche

Am 17. Dezember 2026 haben wir die Befunde eines Code-Reviews umgesetzt.

**Veraltete Tabs** schicken bei Dokumenten und Kontakten nur geänderte Felder und dazu den geladenen Stand (`vorher`). [PocketBase](../pb/pb_hooks/cockpit.js) prüft Schutz, Datei, E-Mail und Telefonnummer in derselben Transaktion, in der es die Änderung speichert. Bei einem Konflikt antwortet es mit 409. Umbenennen geht weiterhin und lässt den Schutz stehen. Beim Lager werden Status und Albumlink verglichen. Beim Lagerpasswort verhindert die Prüfung der Zugangskennung, dass eine gleichzeitige Änderung den Anzeigewert vom gültigen Passwort trennt. Wir vergleichen die Werte selbst, weil `kontakte` und `lager` kein Änderungsdatum haben und es sich bei `dokumente` schon beim Sortieren ändert.

**Wiederherstellung:** Sie meldet alle Familien ab, weil das Backup auch früher entzogene Freischaltungen zurückbringt. Die Kennung in `cookie_version` ist deshalb zufällig statt fortlaufend. Dasselbe Passwort nochmals zu speichern, beendet keine Freischaltung. Das Cockpit meldet Erfolg oder Fehlschlag nur, wenn PocketBase ihn bestätigt. Sonst nennt es das Ergebnis unklar und verspricht keine unveränderten Daten. Im Datenvergleich ändert sich nach einer Wiederherstellung die Zeile `lagerpasswort`.

**Statistik:** Ergänzung zu E-06. Nur eine von PocketBase bestätigte Cockpit-Anmeldung nimmt Besuche von der Zählung aus. Lässt sie sich nicht prüfen, zählt der Besuch. Die Aufbewahrung ist gesperrt, solange Statistik oder Einstellungen nicht geladen sind, weil dann die Warnung vor dem Löschen fehlen würde.

**Bewusst nicht umgesetzt:** Die Statistik bleibt im Umfang von E-17 und E-18 und wächst nur bei einem konkreten Bedarf. Wer heute ein Cockpit-Konto hat, darf auch Backups herunterladen und wiederherstellen. Bekommen weitere Personen ein Konto, zuerst die Backup-Rechte von der Inhaltspflege trennen.

### E-29 Gleicher Schneestand auf dem Lagerpass

Der Ort des Quellenlinks wurde in E-30 geändert.

Am 18. Dezember 2026 ergänzen wir E-25. Nach einer Besuchspause lieferte der Server zuerst noch die alte Schneehöhe und erneuerte sie im Hintergrund. Das nächste Gerät sah bereits den neuen Wert. Beim Zurückgehen konnte der Browser wiederum einen früheren Lagerpass anzeigen.

Alle Besuche teilen sich pro Webserver-Prozess für 30 Minuten einen [SLF-Abruf](../src/features/lager/schnee.ts). Nach Ablauf wartet auch der erste Besuch auf das Ergebnis. Beim Zurückgehen und bei erneut sichtbarem Tab prüft der Lagerpass dieselbe Frist. Er gleicht die Geräteuhr dafür mit der Serverzeit ab. Bei einem Ausfall gilt die letzte gültige Messung wie auf der [SLF-Karte](https://www.slf.ch/de/lawinenbulletin-und-schneesituation/messwerte/details-zur-schneemessung/) höchstens 210 Minuten.

Der Pass nennt Messort, Höhe und Schweizer Messzeit. Die [Station Val Miez](https://measurement-api.slf.ch/public/api/imis/station/TUM2/measurements) misst Naturschnee auf 2191 m. Der [Schneebericht der Bergbahnen Brigels](https://snow.myswitzerland.com/schneebericht/bergbahnen-brigels-ag-126/) unterscheidet Dorf und Pisten. Der direkte Abruf bei den Bergbahnen verlangt eine Autorisierung, der [WISPO-Datenbezug](https://www.stnet.ch/de/marketing/digital-marketing/daten-export/export-wintersportbericht-wispo/) eine Vereinbarung. Wir bleiben bei der [öffentlichen Mess-API des SLF](https://www.slf.ch/de/services-und-produkte/slf-datenservice/) und verlinken die Quelle im Pass.

### E-30 Offene Pisten und Anlagen während des Lagers

Den Ort des Quellenlinks zur Schneehöhe regelt seit dem 21. Dezember 2026 E-32.

Am 18. Dezember 2026 ergänzen wir E-25 und E-29. Vom Anreise- bis zum Abreisetag eines veröffentlichten Lagers (Zürcher Kalender) zeigen wir im Platz des Countdowns die offenen Pisten und Anlagen. Beide Zahlen verlinken direkt auf den passenden Abschnitt im [Wintersportbericht von Surselva Tourismus](https://www.surselva.info/de/wintersportbericht/berichte/winterbericht). So passen sie mit der Schneehöhe in eine Zeile. Die Dokumente bleiben gleich darunter. Der [Quellenlink für die Schneehöhe](https://www.slf.ch/de/services-und-produkte/slf-datenservice/) steht gut sichtbar am Ende der Lagerseite.

Der Server liest bei Bedarf alle fünf Minuten die [JSON-Daten des Berichts](https://api.surselva.info/de/wintersportbericht/berichte/winterbericht). Massgeblich sind die Summen für `breil-brigels`. Das Zählen der Pisten pro Lift würde mehrere doppelt erfassen. Ändert sich das Datenformat oder fällt der Bericht aus, bleiben die Links ohne Zahlen stehen. Null zeigen wir nur, wenn der Bericht tatsächlich null offene Pisten oder Anlagen meldet.

### E-31 Sitemap ohne geschätzte Änderungsdaten

Am 18. Dezember 2026 enthielt die [Sitemap](../src/app/sitemap.ts) für die Startseite bei jedem Abruf eine neue Änderungszeit. Beim Lager 2027 stand der künftige Anreisetag darin. Wir lassen das optionale Feld `lastmod` weg, bis sich die letzte inhaltliche Änderung einer Seite verlässlich bestimmen lässt. [Google berücksichtigt nur verlässliche Änderungsdaten](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=de).

### E-32 Schneequelle direkt beim Messwert

Seit dem 21. Dezember 2026 verlinkt die Schneehöhe im Lagerpass wieder direkt auf das SLF. Das Kürzel «SLF» neben dem Messwert hält die [Quelle](https://www.slf.ch/de/services-und-produkte/slf-datenservice/) sichtbar. Die separate Zeile unter «Alle Lager» entfällt.

### E-33 Aktivität auf der Statistik-Übersicht

Am 21. Dezember 2026 ändern wir die [Statistik-Übersicht](../src/features/statistik/components/uebersicht.tsx). Die bisherige Wochenkurve verdeckte einzelne Spitzentage. Die vier Kennzahlen zeigen den Vorwert und die Veränderung, soweit vergleichbar. Im gemeinsamen Diagramm lassen sich Besucher, Seitenaufrufe, Downloads und Freischaltungen einzeln und zusammen betrachten. Die gestrichelten Linien zeigen auf Wunsch den Vergleichszeitraum. Die Besuchersumme vergleichen wir erst, wenn auch der Vergleichszeitraum unter das Saison-Salz aus E-07 fällt.

24 und 48 Stunden umfassen 96 Viertel- bzw. Halbstunden einschliesslich des laufenden Intervalls. Die letzten sieben Kalendertage zeigen Stunden, längere Zeiträume einzelne Tage. Die zusätzliche 48-Stunden-Grafik zeigt immer die jüngste Aktivität. Alle Zeiten richten sich nach der Schweiz. PocketBase zählt die vorhandenen Ereignisse je Intervall. Wer mehrmals kommt, kann in mehreren Intervallen erscheinen und zählt in der Besuchersumme der Saison einmal. Die Übersicht erfasst keine zusätzlichen Daten.

Ziehen vergrössert einen Ausschnitt. Ein Tag öffnet den Stundenverlauf, eine Stunde den Besucherzeitstrahl. Auf dem Handy zeigt der erste Tipp die Werte. Die Tabelle führt direkt zum jeweiligen Tag oder zur Stunde. Die Dokumentbalken zählen verschiedene Besucher im gewählten Zeitraum. Die Markierungen zeigen pro Dokument die letzte gespeicherte Änderung. Dazu kann auch eine Umbenennung gehören. Frühere Fassungen sind nicht gespeichert.

### E-34 Herkunft von Seitenaufrufen und Downloads

Am 21. Dezember 2026 ergänzen wir E-09 und E-18. Die [Übersicht](../src/features/statistik/components/ranglisten.tsx) zeigt pro Kategorie die Zahl verschiedener Besucher. Wer über Gmail und Bluewin Mail kommt, zählt bei beiden Diensten und einmal unter «E-Mail». Wer auch über eine Suchmaschine kommt, zählt in beiden Kategorien. Beim Wochenhinweis beziehen sich die Anteile deshalb auf alle verschiedenen Besucher der Woche. Die Übersicht zeigt je Kategorie die zehn häufigsten Quellen.

Die [Zuordnung](../src/features/statistik/herkunft.ts) gilt für Seiten, Downloads, Hinweise und den Verlauf. Der Browser übermittelt der Statistik vom Verweis nur den Servernamen oder die App-Kennung samt Protokoll. Bei Downloads wertet der Server den Referer aus. Bei internen Dokumentlinks fehlt dieser absichtlich. Meldet der Browser `Sec-Fetch-Site: same-origin`, bleibt der Download ohne neue Herkunft. Bekannte Maildomains wie `email.bluewin.ch` zählen als Webmail. Das Portal `bluewin.ch`, die kombinierte App und frühere Einträge «Bluewin» bleiben davon getrennt. Die Symbole stammen aus der Website, damit keine Herkunftsdomain an einen Bilderdienst geht.

Auch für frühere Saisons wird eine gespeicherte Domain bei der Anzeige mit denselben Regeln ausgewertet. In der Rangliste und im Verlauf zählen die frühere Domain und der neue Dienstname als dieselbe Quelle. Die gespeicherten Originalwerte bleiben erhalten. Pauschale Angaben wie «E-Mail» lassen keinen Rückschluss auf den Anbieter zu.

Fehlt ein verwertbarer Hinweis, zeigt die Statistik «Direkt / unbekannt». Der kopierte Dokumentlink bleibt unverändert. Es gibt keine zusätzlichen Cookies oder Datenbankfelder. Das Feld `quelle` für den alten Umami-Import bleibt erhalten.

[PocketBase](../pb/pb_hooks/statistik.js) zählt gleiche Kombinationen von Quellen zusammen. Die Übersicht erhält dafür keine Besucherkennungen. Für den Vergleich reichen Summen und Zeitreihen (`teil=vergleich`), für einen Wochenhinweis Summen, Seiten und Herkunft (`teil=woche`). Der Saisonvergleich braucht pro Tag nur die Downloads.

### E-35 Gleichzeitiges Bearbeiten und gültige Inhalte im Cockpit

Am 21. Dezember 2026 erweitern wir E-28. Beim Bearbeiten von Lagern, Seiten, Website-Einstellungen, Kontakten, Gruppen, Dokumenten und Links sendet das Cockpit die Änderungen und den geladenen Stand. [PocketBase](../pb/pb_hooks/cockpit.js) vergleicht die betroffenen Felder in der Schreibtransaktion. So können zwei Personen Hausnamen und Fussnote gleichzeitig bearbeiten. Jeder Abschnitt im JSON-Feld der Seite wird einzeln verglichen. Eine Liste wie die Kurzfakten bleibt eine Einheit. Bei widersprüchlichen Änderungen antwortet der Server mit 409. Die eigene Eingabe bleibt zum Kopieren im Formular. Vor dem Neuladen müssen ungespeicherte Änderungen gesichert werden. Beim Lager werden Status und Album weiterhin gemeinsam geprüft.

Das Lagerjahr liegt zwischen 1900 und 2100 und entspricht dem Start- oder Endjahr. Bei einem Jahreswechsel zeigen die Daten beide Jahre. Für Entwürfe und das Archiv darf der ganze Zeitraum fehlen. Die Vorschau zeigt den gespeicherten Stand. Eine leere Teilnehmerzahl und 0 bedeuten beide «keine Angabe», da PocketBase dafür denselben Wert speichert. Bei der Einleitung des Lagerhauses und der Infoüberschrift bleibt bewusst gelöschter Text leer.

[Migration 49](../pb/pb_migrations/1700000049_website_bilder.js) beschränkt neue Haus- und Vorschaubilder auf JPEG, PNG oder WebP bis 5 MiB. Vorhandene Bilder bleiben unverändert. Die Reihenfolge der Kontakte wird innerhalb jeder Gruppe bearbeitet. Ein Gruppenwechsel erfolgt über das Auswahlfeld. Ist der Bearbeitungsstand der Statistikhinweise unbekannt, zeigt das Cockpit eine Fehlermeldung und verzichtet auf die Anzahl neuer Hinweise.

### E-36 Geschützte Archivfotos und bearbeitbare Lagerübersicht

Am 21. Dezember 2026 ergänzen wir E-03 und E-26. Alte Jimdo-Galerien sollen auch nach dem Ende der früheren Website verfügbar bleiben. [Migration 50](../pb/pb_migrations/1700000050_archivfotos.js) legt die Sammlung an. [Migration 51](../pb/pb_migrations/1700000051_archivfotos_bis_2022.js) begrenzt sie auf archivierte Lager bis einschliesslich 2022. Ab 2023 und für den direkten Einstieg über `/fotos` bleibt Immich zuständig. Das Cockpit zeigt bei einem bestehenden Immich-Album ohne lokale Bilder keinen zusätzlichen Upload.

Jedes Bild hat einen eigenen geschützten Datensatz. Die Website prüft bei jeder Vorschau und jedem grossen Bild den Familienzugang oder die Cockpit-Sitzung. So kann die Lagerleitung ein Bild löschen, ohne andere Uploads zu überschreiben. Der Jimdo-Quelllink bleibt im Cockpit, weil die alte Website Teilnehmerlisten und Fotos frei zeigt. Die Dateien und der einmalige Import liegen ausserhalb des öffentlichen Repos (E-04).

Beim [Abgleich mit Jimdo](https://github.com/marcstae/fitundfun-webseite/issues/25) passten alle 110 unterschiedlichen Downloads bytegenau zum Bestand. Ein Download von 2026 und ein Foto von 2009 kamen doppelt vor. Für 2007 bis 2010 bleiben 255 einzelne Fotos. Die 51 Bilder ohne Jahresangabe ordnen wir aufgrund der abgebildeten Urkunden und des Uploads im November 2015 dem Lager 2015 zu. Die beiden Picasa-Links von 2011 und 2012 führten auf Fehlerseiten. Aus drei Teilnehmerlisten, zwei Blogbeiträgen samt Kommentaren und einem Rückblick auf die frühere Seite entstanden sechs geschützte Dokumente.

Unter **Website → Lagerarchiv** bearbeitet die Lagerleitung Überschriften, Einleitung und Kartentexte von `/lager`. Die Zeitspanne ergibt sich aus den Lagern. Eine Beschreibung beim einzelnen Jahr hat Vorrang vor dem allgemeinen Kartentext.

### E-37 Lint-Prüfung parallel ausführen

#### Nachtrag zum [Upgrade auf ESLint 10](https://github.com/marcstae/fitundfun-webseite/issues/22)

Am 21. Dezember 2026 wechseln wir auf ESLint 10.17.0 und entfernen die Dependabot-Ausnahme. [Next.js unterstützt ESLint 10](https://nextjs.org/docs/app/api-reference/config/eslint) seit `eslint-config-next` 16.4.0. Drei Plugins geben weiterhin höchstens ESLint 9 an. Deshalb warnt `npm ci`, `npm ls eslint` meldet einen Konflikt und `npm ci --strict-peer-deps` scheitert. Die reguläre Installation und der Lint-Lauf gelingen ohne Sonderoptionen. In 1’231 Vergleichsfällen bleiben alle 795 Meldungen samt Fundstellen und automatischen Korrekturen erhalten.

#### Ursprünglicher Vergleich mit ESLint 9

Am 21. Dezember 2026 ergänzen wir E-21. Bei `npm run lint` bestimmt ESLint mit [`--concurrency auto`](https://eslint.org/blog/2025/08/multithread-linting/), wie viele Dateien es parallel prüft. In zehn lokalen Vergleichen sank die Laufzeit im Median von 3,89 auf 3,28 Sekunden. Bei 1’231 Prüffällen waren alle 666 Fehler und 129 Warnungen samt Fundstellen identisch.

Mit den bisherigen React-Regeln lief die Kombination aus Oxlint und ESLint langsamer als ESLint allein mit derselben Parallelisierung. Die schnellere Variante nutzte [experimentelle React-Compiler-Regeln](https://oxc.rs/docs/guide/usage/linter/plugins). Wir behalten die Next.js-Regeln und die Importgrenzen aus E-21 bei. Das [Upgrade auf ESLint 10](https://github.com/marcstae/fitundfun-webseite/issues/22) bleibt offen.

### E-38 npm-Pakete vor der Installation prüfen

Seit dem 21. Dezember 2026 prüft die [CI](../.github/workflows/ci.yml) mit [`npm audit --include=dev`](https://docs.npmjs.com/cli/v11/commands/npm-audit/) die Versionen aus `package-lock.json`. Auch Entwicklungswerkzeuge wie ESLint führen Code in der CI aus. Meldet npm eine bekannte Schwachstelle, stoppt der Lauf vor der Installation. Die Prüfung ersetzt keine Sicherheitsupdates für Pakete ausserhalb des regulären Supports.

### E-39 Lagerhaus im Stil der übrigen Seiten

Adresse auf dem Plakat und Hausbild sind durch E-40 abgelöst, Höhe der Karte und Laden der Bilder durch E-49.

Am 28. Dezember 2026 wurde für `/lagerhaus` die breite Variante gewählt (E-05). Das Winterplakat steht jetzt in einer Karte wie der Lagerpass. Kurzfakten und Hinweise sehen aus wie die Dokumentenliste. Farben, Schriftgrössen, Knöpfe und Kopfzeile entsprechen den übrigen Seiten, die Sonderregeln für das Lagerhaus fallen weg. Die Kurzfakten verwenden dieselben Symbole wie das Cockpit. Nicht gewählt wurde eine schmale Spalte wie auf den Jahresseiten.

Ab 1024 px steht das Bild links neben den Hinweisen. Sind alle zugeklappt, erscheint dort das Hausbild aus dem Cockpit oder ohne eigenes Foto die Anreise. Auf schmaleren Bildschirmen steht das Bild im geöffneten Hinweis. Das eigene Foto erscheint dort nur bei Symbolen ohne Illustration.

Next.js verkleinert die Illustrationen passend zum Gerät. Bilder zugeklappter Hinweise laden erst beim Öffnen. Auf einem simulierten Handy mit gedrosseltem Netz war das Plakat nach 1,6 statt 4,1 Sekunden da, geladen wurden 493 statt 919 KB. Das eigene Hausbild kommt unverkleinert von PocketBase.

### E-40 Neuer Lagerpass und eigene Fotos fürs Lagerhaus

Am 28. Dezember 2026 wurden die neuen Karten gewählt (E-05). Text auf einem Bild braucht freie Fläche. Beim alten Lagerpass lag das Datum auf der Bergkante, beim Lagerhaus berührte die Adresse die Sonne.

**Lagerpass:** Das Motiv in `public/lagerpass.webp` wurde neu generiert, für Handy und Desktop dasselbe. Der Sessellift hat jetzt ein Seil bergauf, ein Seil talwärts und Stützen, die beide tragen. Links ist der Himmel für den Text frei. Schmale Karten zeigen darum nur den rechten Teil des breiten Bildes. Auf dem Handy bleibt die Karte gleich hoch wie vorher. Nicht gewählt wurde eine höhere Karte mit eigenem Handymotiv.

**Lagerseite am Desktop:** Ab 1024 px ist die Seite so breit wie das Lagerhaus und folgt drei Regeln. Was zusammengehört, steht beisammen: Der Pass beantwortet wann, wo und wie viel Schnee. Der Weg zum Lagerhaus steht deshalb im Streifen unter dem Bild statt am Seitenende, die Teilnehmerzahl beim Datum. Der Streifen hat gleich breite Felder wie die Kurzfakten beim Lagerhaus. Das Wichtigste kommt zuerst: Die Dokumente folgen direkt darunter in zwei Spalten, zuerst links von oben nach unten. Danach kommen die Fotos, zuletzt Infos und allgemeine Links nebeneinander. Alles richtet sich nach denselben Kanten und einer Mittellinie. Auf dem Handy bleibt die Reihenfolge aus E-01.

Nicht gewählt wurde ein Pass mit weissem Abschnitt rechts und den Infos als Seitenspalte. Countdown und Schnee standen dort verloren im Leeren, der Weg zum Lagerhaus weit weg vom Datum. Grundlage sind Beobachtungen der Nielsen Norman Group: [Nähe](https://www.nngroup.com/articles/gestalt-proximity/) und [gemeinsame Fläche](https://www.nngroup.com/articles/common-region/) zeigen Zusammengehörigkeit, [rechte Spalten](https://www.nngroup.com/articles/fight-right-rail-blindness/) werden oft übersehen, und [gestreckte Handylayouts](https://www.nngroup.com/articles/content-dispersion/) kosten am Desktop Zeit.

**Lagerhaus:** Die Adresse steht nicht mehr auf dem Plakat. Sie bleibt im Cockpit, weil der Google-Maps-Link sie braucht. Das Hausbild entfällt. Dafür kann jeder Hinweis unter «Gut zu wissen» ein eigenes Foto haben. Ohne Foto zeigen Anreise, Essen, Bett und Spiele weiterhin ihre Illustration (seit E-49 ein Foto des Hauses), andere Symbole kein Bild.

Das Cockpit verkleinert Fotos im Browser auf 1600 px und speichert sie als JPEG. Dabei fallen Aufnahmeort und Kameradaten weg. Ein Hinweis merkt sich sein Foto über eine Kennung, mit der auch der Dateiname in `seiten.bilder` beginnt. So bleibt es beim Umsortieren am richtigen Ort. Beim Speichern löscht das Cockpit Dateien, die kein Hinweis mehr verwendet, beim ersten Mal auch das frühere Hausbild.

Fotos mit Personen gehören ins Cockpit und nicht ins öffentliche Repo. Einzige Ausnahme ist das Foto des Küchenteams mit Einwilligung der drei Personen (E-49). Screenshots aus Google Street View verwenden wir nicht. Google erlaubt auf Websites [nur die eingebettete Ansicht](https://about.google/brand-resource-center/products-and-services/geo-guidelines/).

### E-41 Testseite neben der echten Website

Am 28. Dezember 2026 kam `test.fitund.fun` dazu. Neues wird dort ausprobiert, bevor ein Pull Request entsteht. Die Testseite läuft auf demselben Server mit eigenem Ordner, eigenen Daten, Schlüsseln und Containern. `scripts/testseite.sh` spielt auf Wunsch das neueste echte Backup ein.

Der Zugang ist auf die Schweiz beschränkt. Das Browser-Passwort davor entfiel am 28. Dezember 2026, damit die Lagerleitung ohne Umweg testen kann. Geschützte Dokumente, Anmeldung und Cockpit verlangen wie auf der echten Seite ihr eigenes Passwort. PocketBase ist von aussen nicht erreichbar, Dateien liefert Caddy über dieselbe Adresse aus. Beim Einspielen werden Nachtbackups und wartende Mails der Kopie abgeschaltet. Mails gehen nur an Adressen aus `MAIL_NUR_AN`, alle anderen werden an die erste davon umgeleitet. Ohne Eintrag wird nichts verschickt.

Der Stand kommt per SSH auf den Server und nicht über GitHub, weil das Repo öffentlich ist.

### E-42 Online-Anmeldung

Bisher füllten die Familien ein Dokument aus, und die Lagerleitung tippte es ab. Jetzt melden sie sich hinter dem Lagerpasswort auf der Seite des Lagers an. Das Formular ist fürs iPhone gebaut und hat drei Schritte: Kontakt, Personen, Absenden. Eingaben bleiben bis zum Absenden auf dem Gerät.

**Der Knopf gehört zum Lagerpass.** Er steht dort unten, blau wie die übrigen Knöpfe auf hellem Grund, mit der Frist im Knopf. Auf dem Handy füllt er die Breite. Das Orange der Startseite wurde verglichen und verworfen. So folgen die Dokumente weiterhin direkt auf den Pass (E-25). Ersetzt wurde ein blauer Balken über die ganze Breite, der zwischen Pass und Dokumenten wie ein Fremdkörper wirkte. Ausserhalb des Anmeldezeitraums sieht der Pass aus wie vorher.

**Zuerst speichern, dann senden.** Anmeldung, PDF und Mails entstehen in einer Transaktion. Alle Mails liegen im Ausgangskorb `post`. Ist SMTP2GO nicht erreichbar, folgt später ein neuer Versuch. Bleibt offen, ob eine Mail ankam, wird sie nicht automatisch wiederholt. Die Lagerleitung sendet sie nochmals oder hakt sie als angekommen ab. Jedes Formular hat eine eigene Kennung, darum zählt ein Doppelklick einmal. Verschickt wird per SMTP mit einem eigenen Benutzer statt über die Schnittstelle von SMTP2GO. So braucht es keinen API-Schlüssel, und ein anderer Anbieter wäre nur eine Adresse in der `.env` (`SMTP2GO_URL`).

**Schreiben nur über den Webserver.** PocketBase war beim Entscheid öffentlich erreichbar, seit E-53 gibt es nach aussen nur Dateien heraus. Anmeldungen, Rechnungen und Mails lassen sich deshalb weder mit dem Familienkonto noch ohne Konto lesen oder anlegen. Tarife und Konto liegen in `lagerplanung`, weil `lager` öffentlich lesbar ist.

**Eingegangen ist noch nicht zugesagt.** Nach dem Absenden bekommt die Familie eine Mail, dass die Anmeldung eingegangen ist. Definitiv dabei ist sie erst, wenn die Lagerleitung im Cockpit bestätigt. Dann folgt die zweite Mail. Bestätigen geht nur auf der Seite der einzelnen Anmeldung, danach folgt gleich die nächste. Wurde die Anmeldung oder der Lagerzeitraum geändert, während die Seite offen war, geht keine Zusage hinaus. Passen gebuchte Tage nicht mehr ins Lager, muss die Lagerleitung die Kürzung beim Speichern bestätigen. Ein Knopf für alle zusammen wurde verworfen, weil niemand die Anmeldungen dann anschaut. Wer storniert und wieder angemeldet wird, braucht eine neue Zusage. Beim Stornieren entfallen die ausstehenden Versandaufträge zur Anmeldung und zu ihren Rechnungen. Eine offene Rechnung, die die Familie nie bekommen hat, wird ebenfalls storniert. Eine bereits verbuchte Zahlung bleibt erhalten. Eine Rechnung entsteht erst mit der Bestätigung (E-43).

**Das PDF ist die Unterlage der Lagerleitung.** Format wie bei den bisherigen Dokumenten: Anmeldung quer, Rechnung hoch. Es hat eine Zeile je Person und zeigt die Lagerwoche als Kästchen: Ausgefüllt heisst anwesend, mit Kreuz mit Skipass, ein Strich heisst nicht da. Ein leeres Kästchen läse sich wie «nicht da». Alles bleibt auch schwarz-weiss gedruckt lesbar. Das Original bleibt bei Korrekturen erhalten. Dokumente enthalten Angaben und keine Anleitungen.

**Löschfristen.** 60 Tage nach dem Lager verschwinden Allergien, PDFs und die Mails zur Anmeldung, nach zwei Jahren die ganze Anmeldung. Backups enthalten sie bis zum Ablauf ihrer eigenen Aufbewahrung.

**Antworten gehen an die Adresse auf `fitund.fun`.** In keiner Mail an die Familien steht eine private Adresse. Wohin Antworten gelangen, entscheidet allein die Weiterleitung bei Cloudflare. Wechselt die Zuständigkeit, ändert sich nur diese Regel.

Die Bilder stecken in der Mail, weil die Ländersperre aus E-14 Bildabrufe der Mailanbieter blockieren kann.

### E-43 Rechnungen: Das Cockpit schlägt vor, die Lagerleitung gibt frei

Mit der Bestätigung einer Anmeldung entsteht von selbst ein Entwurf, seit dem 29. Dezember 2026 auch ohne Knopf. Ändern sich Preise, Frist oder Anmeldung, zieht er nach. Hat die Lagerleitung einen Betrag selbst geändert, bleibt er stehen, und ein Hinweis steht daneben. Erstellt und nachgeführt wird beim Öffnen der Rechnungen, die Übersicht zählt schon vorher mit.

**Verschickt wird nur, was einzeln geprüft ist.** Jede Rechnung braucht ein «Geprüft», danach folgt gleich die nächste. Erst wenn keine mehr offen ist, lassen sich alle zusammen senden. Die Freigabe gilt genau für das, was auf dem Bildschirm stand: Ändert sich danach etwas, auch das Konto, der Zahlteil, das Lagerdatum, die Zusage oder die E-Mail-Adresse, muss sie nochmals angeschaut werden. «Alle senden» verschickt nur die Rechnungen, die gerade in der Liste standen. Die Sperre sitzt auch in der Datenbank ([`rechnung.pb.js`](../pb/pb_hooks/rechnung.pb.js)). Was gilt, steht an einer Stelle: [`lage.ts`](../src/features/rechnung/lage.ts).

Braucht eine Familie keine Rechnung, kommt der Entwurf mit «Keine Rechnung» zu den stornierten. Von selbst entsteht je Zusage nur eine Rechnung, jede weitere ist ein Entscheid. Sagt eine Familie ab und kommt doch, entsteht mit der neuen Zusage wieder ein Entwurf.

Die Lagerleitung kann jeden Betrag ändern. Nach dem Versand ist die Rechnung unveränderlich, eine Korrektur läuft über Storno und eine neue Rechnung. Die Nummer entsteht erst beim Senden, damit gelöschte Entwürfe keine Lücke hinterlassen. Speichert jemand, während das PDF entsteht, geht nichts hinaus: PDF, Mail und gespeicherte Beträge sind immer dieselbe Fassung. Bricht das Senden nach der Nummer ab, behält der Entwurf sie.

Diese Annahmen sind mit der Lagerleitung noch zu bestätigen:
- Es zählt das Alter am ersten Lagertag.
- Eine Teilwoche kostet Nächte mal Nachtpreis, höchstens die Wochenpauschale. Ohne eigenen Nachtpreis gilt ein Siebtel der Woche, auf 10 Franken aufgerundet. In den bisherigen Lagerbeschrieben steht nie ein Preis pro Nacht, die Formel trifft die einzige bekannte Rechnung. Darum lässt sich der Preis je Altersstufe überschreiben.
- Wer nur tagsüber da ist, zahlt weder Lagerkosten noch Kurtaxe, ausser es ist ein eigener Preis abgemacht.
- Fehlt ein Preis, bleibt er offen und die Rechnung lässt sich nicht senden.
- Ein Gratis-Skipass kostet auch kein Kartendepot, etwa bei kleinen Kindern oder Leitern (Annahme vom 30. Dezember 2026). Verlangt die Bergbahn das Depot trotzdem, trägt es die Lagerleitung als «Betrag» ein.
- Wird das Lager verschoben, bleiben die Tage der Anmeldungen stehen. Liegen sie ausserhalb, steht das bei jeder betroffenen Anmeldung, und ihre Rechnung wartet, bis die Lagerleitung die Tage geprüft hat.

Auf der Rechnung stehen zusätzlich der Rechnungssteller mit Kontakt, «Zahlbar bis» und die Grundlage (Datum der Anmeldung und Lagerbeschrieb). Laut Recherche vom 28. Dezember 2026 schreibt das Gesetz ohne Mehrwertsteuerpflicht nichts davon vor. Es zeigt aber, wer fordert und worauf die Forderung beruht. Bewusst fehlen Unterschrift, Mahngebühr und jeder Hinweis auf Mehrwertsteuer. Der Rechnungssteller ist der Inhaber des Kontos, das unter «Einrichten» steht. Ist nichts zu bezahlen, fehlt er.

Beträge sind ganze Rappen. Der Einzahlungsschein braucht eine normale IBAN, keine QR-IBAN. «Bezahlt» wird von Hand abgehakt, einen Bankabgleich gibt es nicht.

### E-44 Rundmails und Adressen

Einladungen und Erinnerungen verschickt das Cockpit. Jede Person bekommt eine eigene Mail und sieht die Adressen der anderen nicht. Dokumente sind Links statt Anhänge, damit auch eine spätere Fassung stimmt (E-02).

Empfänger sind alle, die Angemeldeten oder die noch nicht Angemeldeten. Ändert sich die Liste zwischen Prüfen und Senden, fragt das Cockpit nach. Wer im Adressbuch inaktiv ist, bekommt keine Einladungen mehr, aber weiterhin Mails zur eigenen Anmeldung.

Der Gratis-Tarif von SMTP2GO erlaubt 200 Mails am Tag und 1000 im Monat. Rundmails hören deshalb bei 180 auf und laufen am nächsten Tag weiter. So bleibt Platz für Bestätigungen und Rechnungen.

Nicht gebaut sind Rückmeldungen über unzustellbare Mails. «Verschickt» heisst, dass SMTP2GO die Mail angenommen hat.

### E-45 Gestaltung der Mails

Am 28. Dezember 2026 wurde die Textliste durch Bausteine ersetzt. Oben stehen wie auf den PDFs das Brigels-Logo, der Name des Lagers und das Datum. Danach kommt das Wichtigste und dann je Person oder Thema ein eigenes Feld. Die Angaben stehen in jedem Feld am gleichen Platz, so vergleicht man, ohne zu lesen. Farbe trägt Bedeutung: Blau heisst eingegangen, Grün bestätigt, Orange ist für Allergien reserviert.

**Dunkelmodus:** Viele lesen auf dem iPhone im Dunkelmodus. Proton und Gmail rechnen die Farben selbst um. Weiss wird zum Hintergrund der App, eine hellblaue Fläche dagegen zu kräftigem Blau. Darum ist die Mail randlos weiss, Felder sind fast weiss, und Warnungen haben einen Rand statt einer Fläche. Ein Test hält das fest. Das schwarze Logo sitzt auf einem weissen Schild, das man nur im Dunkeln sieht. Nicht gewählt wurden ein farbiger Rahmen und das Bild des Lagerpasses im Kopf: Der Rahmen wirkte im Dunkeln fremd, das Bild machte die Mail schwerer.

**Mail an die Lagerleitung:** Oben steht, wer kommt («Familie Muster» und alle Vornamen), was zu beachten ist und der Knopf zum Bestätigen. Einzelheiten und Kontakt folgen darunter.

Symbole stehen immer neben einem Wort. Sie sind PNG, weil Outlook kein SVG zeigt, und kommen mit `node scripts/mailbilder.mjs` aus derselben Sammlung wie im Cockpit. Ohne Bilder bleibt jede Mail verständlich, dazu gibt es immer eine Fassung als reinen Text. Neue Mails setzen die Bausteine aus `src/features/post/mail.ts` zusammen.

Anrede ist «Hoi Familie …», wenn mindestens zwei Angemeldete den Nachnamen der Kontaktperson teilen, auch als Teil eines Doppelnamens. Sonst ist es ihr Vorname. Meldet ein Elternteil nur die Kinder an, heisst es «Lina und Ben sind dabei» statt «Ihr seid dabei». Die Regeln stammen aus den Namensformen der Teilnehmerlisten 2009 bis 2026 und sind mit erfundenen Namen getestet. Die Mails stehen für Andreas allein, deshalb kein «wir».

Grundlage sind Empfehlungen zu [Gruppierung und Weissraum](https://www.braze.com/resources/articles/order-confirmation-email), zur [Reihenfolge in Bestätigungsmails](https://moosend.com/blog/transactional-email-best-practices/) und zu [blockierten Bildern](https://www.litmus.com/blog/the-ultimate-guide-to-email-image-blocking).

### E-46 Adressvorschläge von swisstopo

Beim Tippen der Strasse schlägt das Formular Adressen aus dem amtlichen Verzeichnis vor (seit dem 28. Dezember 2026). Ein Tipp füllt Strasse, Postleitzahl und Ort aus. Gewählt wurde die Suche von [geo.admin.ch](https://docs.geo.admin.ch/access-data/search.html) statt Google Maps: amtliche Daten, kostenlos, ohne Schlüssel und ohne Konto.

Die Abfrage läuft über unseren Server. swisstopo sieht deshalb die getippte Strasse, aber weder Gerät noch Person. Gespeichert wird nichts. Die [Nutzungsbedingungen](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste) verlangen eine Quellenangabe: «© swisstopo» steht winzig in der Ecke der offenen Liste, sonst nirgends. Die Textsuche liefert höchstens 50 Treffer (für Hausnummern siehe E-54). Darum fragt der Server zusätzlich gezielt nach dem Kanton, aus dem die Anfrage kommt, und stellt die getippte Hausnummer voran.

Es bleibt ein Vorschlag. Adressen im Ausland oder in Neubauten tippt man einfach fertig, ebenso wenn der Dienst ausfällt. Füllt das iPhone die Adresse selbst aus und steht sie genau so im Verzeichnis, bleibt das Feld still. Sonst erscheinen Vorschläge. Als angemessen gelten laut Betreiber im Schnitt 20 Anfragen pro Minute, davon sind wir weit entfernt.

### E-47 Cockpit: Zuerst die Aufgabe, dann die Zahlen

Unter «Anmeldungen» steht zuoberst, was zu tun ist, seit E-50 nur noch nach dem Satz zum Stand der Anmeldung. Eine Anmeldung öffnet sich zum Lesen und nicht als Formular, unten stehen die drei möglichen Schritte. Die Zahlen fürs Lager waren vorher vier Textkästen. Jetzt sind es vier Zahlen, und ein Tipp öffnet genau ein Thema in der Form, die man dafür braucht: Personen pro Nacht als Balken, Skipässe als Bestellliste, Gruppen nach Niveau als Feld, Allergien mit Namen.

**Farben der Knöpfe im Lagerbetrieb:** Grün sagt zu oder schliesst ab (Bestätigen, Bezahlt). Rot storniert oder löscht. Blau ist alles andere, auch Senden. Gelb markiert, was auf die Lagerleitung wartet.

**Excel-Version:** Die Nummer steigt nur, wenn sich der Inhalt der Liste seit dem letzten Download geändert hat. Sie steht auf dem Knopf und im Dateinamen.

### E-48 Freigabe durch den Merge, ohne CI beim Entwickeln

Seit dem 28. Dezember 2026 läuft die CI nur noch bei der Freigabe. Änderungen kommen in ein bis zwei Minuten direkt auf die Testseite. `scripts/live.sh` macht aus dem Stand, der dort gefallen hat, den Pull Request und nach dem Merge den Deploy.

Die Prüfungen im Skript stellen sicher, dass nichts Ungetestetes live geht. Verglichen wird der Inhalt aller Dateien, nicht der Name des Zweigs. Ist `main` inzwischen weiter, muss der gemeinsame Stand nochmals auf die Testseite. Pro Freigabe gibt es einen Pull Request, denn nur der Gesamtstand wurde getestet.

**Verworfen:** ein Deploy aus GitHub Actions. Das Repo ist öffentlich, und GitHub bräuchte Zugang zum Heimserver. Auch das fertige Image der Testseite lässt sich nicht übernehmen, weil die Adresse der Website fest eingebaut ist.

### E-49 Lagerhaus: niedrigere Karte, echte Fotos, schneller Wechsel

Am 29. Dezember 2026 gewünscht: Die Karte war zu hoch, und beim Öffnen eines Hinweises erschien kurz das Foto des ersten.

**Karte:** Das Plakat ist jetzt so hoch wie das Bild im Lagerpass. Auf dem Handy steht das Haus unter dem Namen und braucht darum etwas mehr Platz. Ab 640 px stehen Name und Haus nebeneinander.

**Fotos:** Anreise, Essen, Bett und Spiele zeigen statt der Illustrationen Fotos von der [Website des Ferienheims Albin](https://www.ferienheim-albin.ch/unser-haus), mit Zustimmung des Hausbesitzers. Beim Lunch steht das eigene Küchenteam. Sein Foto wurde links und oben mit KI erweitert, damit die drei in jedem Ausschnitt mittig stehen. Die Personen selbst sind unverändert, dort liegen die Originalpixel. Alle drei sind einverstanden, dass das Foto auf der Website und im öffentlichen Repo steht (bestätigt am 30. Dezember 2026). Ein eigenes Foto aus dem Cockpit geht weiterhin vor. Das Plakat bleibt eine Illustration.

**Laden:** Alle vier Fotos laden im Voraus, mit tiefer Priorität hinter dem Plakat. Bis eines da ist, deckt eine helle Fläche das Bild darunter zu. Die Dateien in `public/lagerhaus` sind fertig verkleinert, als AVIF und für ältere Geräte als WebP. Der Server rechnet nichts mehr um, das kostete nach jedem Deploy beim ersten Aufruf bis zu einer halben Sekunde je Bild. Auf einem simulierten Handy kostet die Seite mit allen Fotos 625 statt 860 KB. Browser behalten die Bilder eine Woche, darum bekommt ein ersetztes Bild einen neuen Namen.

### E-50 Cockpit: Ein Lager, ein Ort

Seit dem 29. Dezember 2026. Das Cockpit war nach Funktionen gegliedert, die Lagerleitung denkt aber in Lagern. Um die Anmeldung fürs nächste Lager zu öffnen, brauchte es drei Orte, und «Einstellungen» öffnete dabei das laufende Lager.

**Aufbau:** Im Menü stehen die Lager, an denen gearbeitet wird. Jedes hat die Reiter Einrichten, Dokumente, Anmeldungen, Rechnungen und «E-Mail an Familien», und alles liegt unter `/admin/lager/<id>`. Kein Bereich wählt von sich aus ein Lager. Ein Eintrag öffnet sich nur unter seinem eigenen Lager. Was für alle gilt, etwa das Adressbuch, steht unter «Verwaltung». `/admin/anmeldungen/<id>` bleibt als Kurzlink für die Mails und führt auch nach dem Login ans Ziel.

**Übersicht:** Jedes Lager hat dieselben fünf Zeilen, in derselben Reihenfolge und mit denselben Namen wie die Reiter. Jede sagt, wie es steht und was offen ist, und führt zum Reiter, der gleich heisst. Direkte Sprünge zu einzelnen Aufgaben gab es zuerst. Sie führten bei jedem Lager woandershin, und das verwirrte.

**Listen** bei Anmeldungen und Rechnungen sind nach Stand gruppiert. Zuoberst steht, was zu tun ist, und jeder Eintrag steht genau einmal da. Die Farben bedeuten überall dasselbe ([`gruppe.tsx`](../src/app/admin/gruppe.tsx)). Die Zahlen fürs Lager haben eine eigene Ansicht, weil sie sonst die Liste zerreissen.

**Einrichten ist eine Liste.** Jeder Abschnitt zeigt seinen Stand und klappt an Ort und Stelle auf. Offen ist immer nur einer, damit klar ist, was «Speichern» sichert. Gelb heisst offen, gestrichelt heisst nicht nötig. Preise und Konto vom letzten Lager sind Vorschläge und gelten erst nach dem Speichern. Das Lagerpasswort gilt für alle Lager und steht unter «Konto». In der Liste erscheint es nur, wenn keines gesetzt ist.

**Veröffentlichen** wird erst zur Aufgabe, wenn das laufende Lager vorbei ist, weil dieses dabei ins Archiv kommt. Früher geht es auch, nach einer Warnung.

**Eine Regel:** [`stand.ts`](../src/features/planung/stand.ts) sagt als einzige Stelle, ob die Anmeldung offen ist, was fehlt und wie das heisst. Website, Formular, Übersicht, Einrichten und Rundmails fragen dort. Ein Lager ohne Anmeldezeitraum hat keine Online-Anmeldung und wird auch nicht daran erinnert.

**Nicht gewählt:** Nur ein Verweis von der Lagerseite auf die Einstellungen, weil alles verstreut bliebe. Ein Umschalter für das ganze Cockpit, weil man leicht übersieht, welches Lager gerade gewählt ist ([versteckte Zustände](https://www.nngroup.com/articles/modes/)). Weitere Grundlagen: [Aufgabenlisten von GOV.UK](https://design-system.service.gov.uk/patterns/complete-multiple-tasks/), [klare Menünamen](https://www.nngroup.com/articles/category-names-suck/) und [Aufbau nach Objekten](https://alistapart.com/article/object-oriented-ux/).

**Preis:** Vom Menü zu den Anmeldungen sind es zwei Klicks statt einem, von der Übersicht weiterhin einer. Auf dem Handy lassen sich die Reiter seitlich schieben.

### E-51 Ausnahmen bei einer Anmeldung

Seit dem 29. Dezember 2026. Das Formular der Familien kennt An- und Abreise, mindestens eine Nacht und einen Skipass am Stück. Das genügt fast immer und bleibt darum einfach. Den Rest trägt die Lagerleitung im Cockpit nach.

**Jeder Tag einzeln:** «Tagsüber da», «Schläft im Haus» und «Skipass» lassen sich je Tag antippen. So gehen auch Tagesbesuche, auswärts schlafen, zwischendurch weg und einzelne Pistentage. Gespeichert wird nur, was vom Üblichen abweicht. Wer wann da ist, schläft und fährt, weiss allein [`personen.ts`](../src/features/anmeldung/personen.ts). Ansicht, PDF, Mail, Excel, Küchenzahlen und Rechnung fragen dort.

**Eigener Preis:** Je Person lassen sich Lager, Skipass und Kurtaxe überschreiben. Er gehört zur Anmeldung und nicht zur Rechnung, damit er auch nach einer Korrektur gilt. Leer heisst berechnet, 0 heisst gratis.

**Skipass mit Lücken:** Skipässe gelten nur am Stück. Was jemand zahlt, der dazwischen einen Tag aussetzt, weiss der Tarif nicht. Der Preis bleibt darum offen, und die Lagerleitung trägt ihn ein.

**Nur im Cockpit:** Schickt jemand über das Formular einen Preis oder eine Ausnahme mit, fällt sie weg.

**Preise eintragen:** Die Jüngsten stehen zuoberst. Eingegeben wird nur, bis zu welchem Alter eine Stufe gilt, die nächste schliesst von selbst an. In den bisherigen Lagerbeschrieben schliessen die Stufen lückenlos aneinander an, einzig der Tarif für Lernende und Studierende mit Ausweis gilt daneben und behält eigene Grenzen.

### E-52 Leiter und Küche kommen gratis

Seit dem 29. Dezember 2026. Wer eine Ski- oder Boardgruppe leitet oder in der Küche hilft, bezahlt nichts.

**In der Anmeldung nur ein Hinweis:** «Potenzieller Ski- / Board-Leiter» heisst es wörtlich wie im bisherigen Anmeldeformular. Das Häkchen ändert keinen Preis, denn ob jemand wirklich leitet, entscheidet die Lagerleitung erst später.

**Entschieden wird beim Prüfen der Rechnung.** «Gratis» setzt alle Beträge einer Person auf 0, auch ihr Kartendepot. Ein Grund ist Pflicht und steht auch auf der Rechnung. Einzelne Beträge lassen sich danach wieder eintragen, etwa wenn jemand den Skipass selbst bezahlt. «Doch nicht gratis» holt die berechneten Preise zurück. Auch beim Ändern eines einzelnen Skipasspreises folgt das automatische Depot dem Preis. Manuell geänderte oder gelöschte Depotzeilen bleiben in der Hand der Lagerleitung.

**Rechnung über 0 Franken:** Sie lässt sich verschicken wie jede andere und ist damit erledigt. Wer keine verschicken will, wählt «Keine Rechnung».

**Nicht gebaut:** Rollen mit eigenen Preisen, weil der Entscheid ohnehin je Person fällt. Sackgeld, weil es die Lagerleitung bar auszahlt.

### E-53 PocketBase gibt nach aussen nur Dateien heraus

Seit dem 29. Dezember 2026.

**Nur Dateien:** Unter `api.fitund.fun` sind einzig Dateien und die Statusabfrage erreichbar. Browser brauchen dort nichts anderes, denn Website und Cockpit sprechen intern mit PocketBase. Die Sperre erkennt interne Aufrufe am Hostnamen und lässt unbekannte Namen nicht durch. Sie steht im Code und nicht bei Cloudflare, damit ein Test sie prüft.

**Grenzen zählen je Anschluss:** Bei IPv6 wählt jedes Gerät seine Adresse in einem grossen Netz selbst. Gezählt wird darum das Netz (/56).

### E-54 Hausnummern bei der Anmeldung

Seit dem 31. Dezember 2026 öffnet ein Leerschlag nach dem Strassennamen die Liste der Hausnummern. Dasselbe gilt, wenn jemand einen Vorschlag ohne Nummer wählt. Dann steht auch die PLZ fest. Wer «1» tippt, kann weiter «10» oder «12a» wählen. Bereits vorhandene Treffer grenzt das Formular sofort ein.

Bei häufigen Namen wie «Bahnhofstrasse» enthält die Textsuche aus E-46 oft nur Strassen ohne Nummer. Darum fragt die Website die Eingänge direkt im [amtlichen Gebäudeadressverzeichnis](https://docs.geo.admin.ch/access-data/find-features.html) ab. Bei bekannter PLZ sucht sie zuerst die Strasse im passenden Ort. Die Zahl der Treffer pro Abfrage ist begrenzt. Bei weiteren Ziffern sucht die Website gezielt nach der Nummer. Freie Eingabe und automatisches Ausfüllen bleiben möglich.
