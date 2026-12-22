# <img src="src/app/icon.png" width="44" height="44" align="absmiddle" alt="Bommelmütze"> fit&amp;fun Brigels

**Ein Link, auch wenn sich der Plan ändert.** Am Abend vor der Abreise ins Familienlager tauschen Kellers und Mosers die Zimmer. Die Lagerleitung ersetzt den Zimmerplan. Wer den Link aus der Mail vom Januar antippt, sieht die neue Fassung.

![Links wählt die Lagerleitung im Cockpit eine neue Datei für den Zimmerplan. Rechts zeigt ein Handy den geänderten Plan. Dazwischen steht «Neue Fassung, gleicher Link».](docs/bilder/zimmerplan.webp)

Auf [fitund.fun](https://fitund.fun) finden die Familien alles für die Skiwoche in Brigels: Packliste, Wochenprogramm, Zimmerplan und später die Fotos. Sie brauchen kein eigenes Konto. Die Lagerleitung pflegt die Seiten im Cockpit.

[Lagerpass](#noch-46-mal-schlafen) · [Lagerhaus](#was-muss-in-den-koffer) · [Dokumente](#ein-schloss-für-den-zimmerplan) · [Fotos](#nach-der-heimreise) · [Cockpit](#das-cockpit-der-lagerleitung) · [Statistik](#ist-der-neue-plan-angekommen) · [Architektur](#architektur-und-datenfluss) · [Demo](#selbst-ausprobieren)

## Noch 46-mal schlafen

«Wie oft müssen wir noch schlafen?» Bis zur Abreise zählt der Lagerpass die Nächte. Daneben steht, wie viel Schnee bei der Messstation Val Miez auf 2191 Metern liegt. Während der Lagerwoche zeigt er, wie viele Pisten und Anlagen offen sind.

<p align="center">
  <img src="docs/bilder/lagerpass-vorher.webp" width="48%" alt="Vor dem Lager: «Noch 46-mal schlafen» und 79 Zentimeter Schnee">
  <img src="docs/bilder/lagerpass-woche.webp" width="48%" alt="Während des Lagers: 21 von 23 Pisten und 11 von 12 Anlagen offen, 128 Zentimeter Schnee">
</p>

Ein Tipp auf die Pisten oder Anlagen öffnet den passenden Abschnitt im Wintersportbericht. Die Dokumente stehen direkt unter dem Pass.

<details>
<summary>Und wenn der Pistenbericht ausfällt?</summary>

Dann bleiben die Links ohne Zahlen stehen. So sieht ein Ausfall nicht aus wie ein gesperrtes Skigebiet.

| Angabe | Quelle | Abruf | Bei einem Ausfall |
| --- | --- | --- | --- |
| Schneehöhe | [SLF](src/features/lager/schnee.ts) | Höchstens alle 30 Minuten | Die letzte Messung bleibt, bis sie dreieinhalb Stunden alt ist. |
| Pisten und Anlagen | [Surselva Tourismus](src/features/lager/pisten.ts) | Während des Lagers höchstens alle 5 Minuten | Statt der Zahlen steht «Zum Bericht». |

</details>

## Was muss in den Koffer?

Die Hausschuhe müssen mit, das Bettzeug ist schon da. Das steht direkt unter dem Winterplakat vom [Lagerhaus Albin](https://fitund.fun/lagerhaus). Weiter unten geht es ums Parkieren, den Lunch für die Piste, das Zusammenleben im Haus und die Lagerabende.

[![Die Seite zum Lagerhaus Albin mit Winterplakat, Adresse und vier Hinweisen: Bettzeug vorhanden, Hausschuhe mitnehmen, 3 Mahlzeiten, Nachtruhe ab 22 Uhr](docs/bilder/lagerhaus.webp)](https://fitund.fun/lagerhaus)

## Ein Schloss für den Zimmerplan

Packliste und Wochenprogramm öffnen sich sofort. Zimmerplan und Teilnehmerliste enthalten Namen und tragen deshalb ein Schloss. Dafür gibt es ein gemeinsames **Lagerpasswort**.

<p align="center">
  <img src="docs/bilder/link-passwort.webp" width="32%" alt="Der Link aus der Mail führt zur Abfrage des Lagerpassworts">
  <img src="docs/bilder/link-zimmerplan.webp" width="32%" alt="Nach dem Freischalten öffnet sich der Zimmerplan. Zimmer 4 und Zimmer 7 sind als neu markiert.">
  <img src="docs/bilder/link-offen.webp" width="32%" alt="Zurück auf der Lagerseite sind die Schlösser bei Zimmerplan und Teilnehmerliste offen">
</p>

Der Link aus der Mail führt zuerst zum Passwort und danach direkt zum Plan. Das Gerät merkt sich den Zugang. Beim nächsten Mal genügt ein Tipp.

<details>
<summary>Wie lange bleibt ein Handy freigeschaltet?</summary>

Höchstens 400 Tage ab dem letzten geöffneten Dokument mit Schloss. Wer jeden Winter dabei ist, gibt das Passwort deshalb selten neu ein. Setzt die Lagerleitung ein anderes Lagerpasswort, müssen alle Geräte das neue eingeben.

</details>

## Nach der Heimreise

Im [Archiv](https://fitund.fun/lager) geht es zurück bis 2007. Bis und mit 2022 lassen sich die Fotos mit dem Lagerpasswort direkt auf der Website durchblättern. Ab 2023 öffnet sich das Album in Immich. Dort können die Familien auch eigene Bilder hochladen.

<p align="center">
  <img src="docs/bilder/fotos.webp" width="36%" alt="Die Fotos eines früheren Lagers als Raster mit sechs Vorschaubildern">
  <img src="docs/bilder/foto-gross.webp" width="36%" alt="Ein Bild in der Grossansicht mit Pfeilen zum Blättern">
</p>

Hier stehen Illustrationen der Website anstelle von Familienfotos.

## Das Cockpit der Lagerleitung

Das Lager 2027 ist online, 2028 liegt als Entwurf bereit. Häkchen zeigen, was schon da ist. Beim Entwurf fehlen noch Dokumente, Fotoalbum und Video. Beim Veröffentlichen wandert das bisherige Lager automatisch ins Archiv.

![Die Cockpit-Übersicht mit dem Entwurf für 2028 und dem aktiven Lager 2027. Häkchen und orange Hinweise zeigen, welche Angaben vorhanden sind.](docs/bilder/cockpit.webp)

**Zwei Personen können gleichzeitig arbeiten.** Eine korrigiert die Adresse des Lagerhauses, die andere den Namen. Beides wird gespeichert. Ändern beide dieselbe Fussnote, gewinnt die erste. Die zweite Person bekommt einen Hinweis und behält ihren Text im Formular.

<p align="center"><img src="docs/bilder/konflikt.webp" width="48%" alt="Die Fussnote «Skischuhe bleiben im Skiraum.» steht noch im Formular. Darunter meldet das Cockpit, dass der Eintrag inzwischen geändert wurde."></p>

<details>
<summary>Ein Lager veröffentlichen und den Zimmerplan ersetzen</summary>

1. Unter **Lager** einen Entwurf anlegen, die Reisedaten eintragen und Dokumente hochladen. Neue Dokumente sind auf **Nur mit Lagerpasswort** voreingestellt.
2. Unter **Konto** das Lagerpasswort prüfen.
3. Speichern, die Vorschau ansehen und das Lager veröffentlichen.
4. Beim Zimmerplan **Link kopieren** wählen und in die Mail einfügen.
5. Ändert sich der Plan, denselben Eintrag über den Stift öffnen und die Datei unter **Neue Fassung** ersetzen. Wer das Dokument löscht und neu anlegt, macht den verschickten Link ungültig.

</details>

## Ist der neue Plan angekommen?

Die orange Raute markiert die letzte Änderung an einem Dokument. Danach sieht die Lagerleitung, ob die Downloads steigen. Auch wer den Link direkt aus der Mail öffnet, wird gezählt.

![Die Statistik über 30 Tage mit Besuchern, Seitenaufrufen, Downloads und Freischaltungen. Eine orange Raute markiert die letzte Dokumentänderung.](docs/bilder/statistik.webp)

<details>
<summary>Was die Statistik speichert und wann sie es löscht</summary>

Die [Erfassung](src/features/statistik/erfassung.ts) kommt ohne eigene Cookies aus. Sie speichert unter anderem IP-Adresse, Browserkennung, Ort und Netz sowie eine Kennung, die pro Saison neu berechnet wird. Besuche mit Cockpit-Anmeldung und erkannte Bots zählen nicht.

Am 1. Oktober beginnt eine neue Saison. Dann löscht PocketBase die IP-Adressen und den Schlüssel der alten Kennungen. Die übrigen Angaben bleiben standardmässig für die laufende und zwei abgeschlossene Saisons. Die Lagerleitung kann diese Frist im Cockpit ändern.

</details>

## Architektur und Datenfluss

Website und Cockpit laufen mit [Docker Compose](docker-compose.yml) auf einem Heimserver. Er baut den Cloudflare Tunnel selbst auf und braucht dafür keine Portfreigabe.

![Lagerleitung und Familien erreichen den Webdienst über einen Tunnel. Dieser liest und schreibt in PocketBase und fragt Schnee- und Pistendaten ab. PocketBase erstellt tägliche Sicherungen. Fotoalben ab 2023 öffnen sich direkt in Immich.](docs/bilder/architektur.svg)

Die Pfeile zeigen, wer die Anfrage startet. Next.js 16 und React 19 liefern Website und Cockpit. PocketBase speichert Inhalte und Dateien. Öffentliche Medien aus dem Cockpit, etwa ein eigenes Hausbild, lädt der Browser direkt über `api.fitund.fun`. Der Code ist nach [Fachbereichen](src/features) gegliedert.

### Der Zimmerplan vom Cockpit bis aufs Handy

1. **Im Cockpit.** Der [Dokumenteditor](src/features/dokumente/dokument-editor.tsx) schickt die neue Datei zusammen mit dem Stand, den die Lagerleitung vor sich hatte. Der [Webdienst](src/app/api/cockpit/%5B...pfad%5D/route.ts) prüft Herkunft und Sitzung und reicht den Upload weiter.
2. **In PocketBase.** Ein [Hook](pb/pb_hooks/cockpit.js) vergleicht diesen Stand innerhalb der Schreibtransaktion mit der Datenbank. Hat inzwischen jemand die Datei ersetzt, antwortet er mit `409 Conflict`. Sonst kommt die neue Datei an denselben Eintrag. Seine ID bleibt gleich.
3. **Auf der Website.** Nach dem Speichern verwirft der Webdienst den [Zwischenspeicher](src/lib/cache.ts) der öffentlichen Seiten.
4. **Beim Antippen.** Der [Download](src/features/dokumente/download.ts) sucht das Dokument über die ID. Der Dateiname im Link dient nur der Lesbarkeit. Fehlt die Freischaltung, leitet `303 See Other` zum Lagerpasswort und merkt sich das Ziel.
5. **Auf dem Handy.** Der Webdienst holt die Datei aus PocketBase und reicht sie durch. Zugangstoken und interne Adresse bleiben auf dem Server. Mit `max-age=0` fragt der Browser beim nächsten Öffnen wieder nach.

<details>
<summary>Warum enthalten manche Links «dokumente_intern»?</summary>

Früher lagen geschützte Dokumente in einer eigenen Sammlung. Heute entscheidet ein Feld beim Dokument. [Beide Linkformen](src/features/dokumente/links.ts) funktionieren weiter, auch wenn die Lagerleitung die Sichtbarkeit ändert. Der Server prüft bei jedem Aufruf den aktuellen Schutz.

</details>

### Wo die Daten bleiben

| Ort | Inhalt und Lebensdauer |
| --- | --- |
| Browser | Ein signiertes Cookie für die [Freischaltung](src/features/auth/family-access.ts), höchstens 400 Tage. Es enthält das Lagerpasswort nicht. Die [Cockpit-Sitzung](src/features/auth/actions.ts) läuft nach sieben Tagen ab, wenn sie nicht erneuert wird. Skripte können beide Cookies nicht lesen. |
| Webdienst | Öffentliche Listen für bis zu fünf Minuten sowie die letzten Schnee- und Pistenwerte. Geschützte Angaben gehören nicht in diesen Zwischenspeicher. |
| PocketBase | Lager, Dokumente, Archivfotos, Kontakte und Statistik in SQLite und im Dateispeicher unter `pb_data`. |
| Immich | Die Fotos ab 2023. Die Website kennt nur den Link zum Album. |
| Sicherungen | Täglich um 03.00 Uhr ein ZIP mit Datenbank und Dateien. Zeitplan und Anzahl lassen sich im Cockpit ändern. Vor jedem Deploy kommt eine eigene Kopie dazu. |

### Wie die Angaben geschützt sind

| Situation | Was passiert |
| --- | --- |
| Jemand leitet den Link zum Zimmerplan weiter. | Ohne Freischaltung erscheint die Passwortabfrage. |
| Jemand probiert Passwörter durch. | Nach zehn Fehlversuchen ist für diese IP-Adresse eine Stunde Pause. Für alle zusammen liegt die Grenze bei fünfzig. |
| Das Lagerpasswort ist in falsche Hände geraten. | Die Lagerleitung setzt ein neues. Alle bisherigen Freischaltungen enden sofort. |
| Eine alte Sicherung wird eingespielt. | Es gilt das Lagerpasswort aus der Sicherung. Alle Geräte müssen sich neu freischalten. |
| Eine Anfrage kommt aus einem anderen Land. | Cloudflare lässt die Schweiz, Liechtenstein, Deutschland, Österreich, Frankreich und Italien durch. Verifizierte Suchmaschinen dürfen zusätzlich zugreifen. |

PocketBase speichert das Lagerpasswort als scrypt-Hash. Damit die Lagerleitung es im Konto nachsehen kann, liegt daneben eine verschlüsselte Fassung. Wer den Server verwaltet, kann auf die gespeicherten Daten zugreifen.

<details>
<summary>Aktualisieren, ohne Dokumente zu verlieren</summary>

Das [Deploy-Skript](scripts/deploy.sh) baut die neue Version, während die alte weiterläuft. Danach stoppt es PocketBase kurz und kopiert die Datenbank samt Dateien. Scheitert die Kopie, startet wieder die bisherige Version.

Nach dem Start vergleicht das Skript den [Datenstand](scripts/datenstand.py) mit der Kopie. Bei einer Abweichung bricht es mit einer Meldung ab und behält alle Kopien. Die neue Version läuft dann bereits. Das [Betriebshandbuch](docs/betrieb.md#deploy) beschreibt die Prüfung und die [Wiederherstellung](docs/betrieb.md#wiederherstellung).

</details>

<details>
<summary>Fehlersuche, wenn ein Dokument nicht aufgeht</summary>

Zuerst im Cockpit prüfen, ob das Lager veröffentlicht ist und der Eintrag noch existiert. Bei einem gelöschten Dokument meldet der alte Link «Nicht gefunden». Diese Befehle zeigen auf dem Server den Zustand der Container und die letzten Meldungen.

```sh
docker compose ps
docker compose logs --since 15m --tail 100 web pb
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3843/
```

Der letzte Aufruf prüft nur die Website auf dem Server selbst. Antwortet sie dort mit `200`, liegt der Fehler eher beim Tunnel, bei DNS oder bei einer Firewall-Regel. Weitere Fälle stehen unter [Stolpersteine](docs/betrieb.md#5-stolpersteine).

</details>

## Selbst ausprobieren

Die Demo läuft lokal mit eigener Datenbank, Testkonten und PDF-Platzhaltern. Du brauchst **Node.js 26**, Bash, Python ab 3.12, die SQLite-Kommandozeile, OpenSSL, curl und lsof. [PocketBase](https://ganigeorgiev.com/pocketbase/pocketbase/releases) muss in der [Version aus dem Dockerfile](pb/Dockerfile) unter `.pb-local/pocketbase` liegen. Die Ports 3100 und 8091 müssen frei sein.

```bash
git clone https://github.com/marcstae/fitundfun-webseite.git
cd fitundfun-webseite
npm ci
mkdir -p .test
S=$(mktemp -d "$PWD/.test/demo.XXXXXXXX")
TEST_DIR="$S" TEST_DATEN=synthetisch bash tests/umgebung.sh
```

Öffne auf der [Website](http://localhost:3100) ein Dokument mit Schloss. Das Lagerpasswort steht in `$S/lager-pw`. Im [Cockpit](http://localhost:3100/admin) meldest du dich mit `test-cockpit@example.invalid` und dem Passwort aus `$S/ed-pw` an. Ersetze dort ein Dokument und öffne den alten Link noch einmal.

<details>
<summary>Demo beenden</summary>

Beende beide Server im selben Terminal. Lösche danach nur das angezeigte Verzeichnis. Es enthält Zugangsdaten und Logs.

```bash
source tests/prozesse.sh
stoppe_server next 3100
stoppe_server pb 8091
echo "$S"
```

</details>

**[Entwickeln, testen und warten →](docs/entwicklung.md)**

[Betriebshandbuch](docs/betrieb.md) · [Entscheidungen](docs/entscheidungen.md) · [Offene Aufgaben](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog)

---

Die Screenshots stammen aus der Demo mit zusätzlichen Beispieldaten. Familien, Zimmerplan, Statistik und Pistenzahlen sind erfunden. Für die Lagerwoche wurde das Datum simuliert.

Das App-Icon, das Titelbild sowie die Illustrationen von Lagerpass und Lagerhaus sind mit KI entstanden.
