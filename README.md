<p align="center">
  <a href="https://fitund.fun"><img src="docs/bilder/panorama.webp" alt="«Noch 46-mal schlafen.» Zwei Handys zeigen den Lagerpass mit den Dokumenten und den Zimmerplan. Dahinter liegt das verschneite Lagerhaus in Brigels unter einer roten Sonne."></a>
</p>

<h1 align="center"><img src="src/app/icon.png" width="44" height="44" align="absmiddle" alt=""> fit&amp;fun Brigels</h1>

<p align="center">
  <strong>Rund 75 Leute, eine Skiwoche, ein gemeinsames Passwort.</strong><br>
  Website und Cockpit für ein Familienlager in Graubünden.
</p>

<p align="center">
  <a href="https://fitund.fun"><strong>Website ansehen ↗</strong></a> ·
  <a href="#demo-starten">Demo starten</a> ·
  <a href="#was-technisch-dahintersteckt">Technik</a> ·
  <a href="#im-alltag">Im Alltag</a> ·
  <a href="docs/betrieb.md">Betriebshandbuch</a>
</p>

<p align="center">
  <a href="https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml"><img src="https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI auf main"></a><br>
  <sub>Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PocketBase · SQLite · Docker</sub>
</p>

<div align="center">

| 20 | 110 | 1 | 0 |
| :---: | :---: | :---: | :---: |
| <sub>Lagerjahre<br>seit 2007</sub> | <sub>Dokumente<br>übernommen</sub> | <sub>Passwort<br>für alle</sub> | <sub>Cookies für<br>Statistik</sub> |

</div>

## Neue Fassung, gleicher Link

Zwei Familien tauschen am Abend vor der Abreise die Zimmer. Der Link zum Zimmerplan steckt längst in allen Postfächern. **Er zeigt trotzdem den neuen Plan.**

<div align="center">
  <a href="docs/bilder/gleicher-link-standbild.webp">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/gleicher-link-standbild.webp">
      <img src="docs/bilder/gleicher-link.webp" alt="Animation in drei Schritten: Im Januar geht der Link zum Zimmerplan per Mail raus. Am Abend vor der Abreise ersetzt die Lagerleitung den Plan im Cockpit. Derselbe Link zeigt auf dem Handy die neue Fassung mit den getauschten Zimmern 4 und 7.">
    </picture>
  </a>
</div>

## Eine Skiwoche auf dem Handy

| Vor der Abreise | In Brigels | Wieder zu Hause |
| :---: | :---: | :---: |
| <img src="docs/bilder/handy-koffer.webp" width="230" alt="Die Seite zum Lagerhaus Albin mit Winterplakat und den Hinweisen «Bettzeug vorhanden» und «Hausschuhe mitnehmen»"> | <img src="docs/bilder/handy-woche.webp" width="230" alt="Lagerpass während der Woche: 21 von 23 Pisten und 11 von 12 Anlagen offen"> | <img src="docs/bilder/fotos.webp" width="230" alt="Fotoarchiv eines früheren Lagers mit sechs Vorschaubildern"> |
| **Koffer packen.** Das Bettzeug ist im [Lagerhaus](https://fitund.fun/lagerhaus), die Hausschuhe müssen mit. | **Pisten prüfen.** Der Lagerpass zeigt, was offen ist und wie viel Schnee liegt. | **Fotos anschauen.** Das [Archiv](https://fitund.fun/lager) reicht bis 2007 zurück. |

Packliste und Programm sind öffentlich. Dokumente mit Namen und alle Fotos sind mit dem Lagerpasswort geschützt. Wer es einmal eingibt, bleibt auf diesem Gerät freigeschaltet.

## Ein Cockpit für die Lagerleitung

| Lager vorbereiten und veröffentlichen | Sehen, ob der neue Plan geöffnet wird |
| :---: | :---: |
| [![Cockpit-Übersicht mit dem Entwurf 2028 und dem aktiven Lager 2027. Häkchen und Hinweise zeigen, was noch fehlt.](docs/bilder/cockpit.webp)](docs/bilder/cockpit.webp) | [![Statistik über 30 Tage mit Besuchern und Downloads. Eine orange Raute markiert die letzte Dokumentänderung.](docs/bilder/statistik.webp)](docs/bilder/statistik.webp) |

- **Veröffentlichen:** Das neue Lager geht online, das bisherige wandert automatisch ins Archiv.
- **Zu zweit arbeiten:** Verschiedene Felder lassen sich gleichzeitig ändern. Beim selben Feld [warnt das Cockpit](docs/bilder/konflikt.webp), und die Eingabe bleibt erhalten.
- **Zurückholen:** Jede Nacht entsteht eine Sicherung. Sie lässt sich direkt im Cockpit einspielen.

<details>
<summary><strong>Kurzanleitung: Lager veröffentlichen und Zimmerplan ersetzen</strong></summary>

1. Unter **Lager** einen Entwurf anlegen, die Reisedaten eintragen und Dokumente hochladen. Neue Dokumente sind auf **Nur mit Lagerpasswort** voreingestellt.
2. Unter **Konto** das Lagerpasswort prüfen.
3. Speichern, die Vorschau ansehen und das Lager veröffentlichen.
4. Beim Zimmerplan **Link kopieren** wählen und in die Mail einfügen.
5. Ändert sich der Plan, denselben Eintrag über den Stift öffnen und die Datei unter **Neue Fassung** ersetzen. Löschen und Neuanlegen macht den verschickten Link ungültig.

</details>

## Was technisch dahintersteckt

| Problem | Lösung |
| --- | --- |
| **Verschickte Links** zeigen nach einer Korrektur auf die alte Datei. | Der Link enthält die ID des Dokuments. Der [Download](src/features/dokumente/download.ts) liefert dazu immer die aktuelle Datei und prüft bei jedem Aufruf den Schutz. |
| **PDF-Links aus Mails** laden keine Seite. Eine Statistik im Browser sieht sie nicht. | Der [Server zählt](src/features/statistik/erfassung.ts) Downloads selbst. Einmal im Jahr löscht er die IP-Adressen und den Schlüssel, der Besuche wiedererkennt. |
| **Zwei Personen** speichern gleichzeitig. | [PocketBase](pb/pb_hooks/cockpit.js) vergleicht die geänderten Felder innerhalb der Schreibtransaktion und meldet Konflikte mit `409`. |
| **Ein Update** darf keine Daten verändern. | Das [Deploy-Skript](scripts/deploy.sh) kopiert die Datenbank bei gestopptem PocketBase. Nach dem Start [vergleicht es Prüfsummen](scripts/datenstand.py). |
| **Ein gemeinsames Passwort** lädt zum Ausprobieren ein. | Nach zehn Fehlversuchen pro IP-Adresse ist [eine Stunde Pause](src/features/auth/family-access.ts). Ein neues Passwort beendet alle Freischaltungen. |
| **Schnee- und Pistendaten** kommen von fremden Diensten. | Antworten sie nicht, erscheint die Lagerseite trotzdem. Veraltete [Messwerte](src/features/lager/schnee.ts) verschwinden, die Links zum [Pistenbericht](src/features/lager/pisten.ts) bleiben. |

### Architektur

Alles läuft mit [Docker Compose](docker-compose.yml) auf einem Heimserver. Er baut den Cloudflare Tunnel selbst auf und braucht dafür keine Portfreigabe.

![Lagerleitung und Familien erreichen den Webdienst über einen Tunnel. Dieser liest und schreibt in PocketBase und fragt Schnee- und Pistendaten ab. PocketBase erstellt tägliche Sicherungen. Fotoalben ab 2023 öffnen sich direkt in Immich.](docs/bilder/architektur.svg)

<details>
<summary><strong>Der Weg des Zimmerplans in fünf Schritten</strong></summary>

1. **Im Cockpit.** Der [Dokumenteditor](src/features/dokumente/dokument-editor.tsx) schickt die neue Datei zusammen mit dem Stand, den die Lagerleitung vor sich hatte. Der [Webdienst](src/app/api/cockpit/%5B...pfad%5D/route.ts) prüft Herkunft und Sitzung und reicht den Upload weiter.
2. **In PocketBase.** Ein [Hook](pb/pb_hooks/cockpit.js) vergleicht diesen Stand mit der Datenbank. Hat inzwischen jemand die Datei ersetzt, antwortet er mit `409 Conflict`. Sonst kommt die neue Datei an denselben Eintrag. Seine ID bleibt gleich.
3. **Auf der Website.** Nach dem Speichern verwirft der Webdienst den [Zwischenspeicher](src/lib/cache.ts) der öffentlichen Seiten.
4. **Beim Antippen.** Der [Download](src/features/dokumente/download.ts) sucht das Dokument über die ID. Der Dateiname dient nur der Lesbarkeit. Fehlt die Freischaltung, leitet `303 See Other` [zum Lagerpasswort](docs/bilder/link-passwort.webp) und merkt sich das Ziel.
5. **Auf dem Handy.** Der Webdienst reicht die Datei durch. Zugangstoken und interne Adresse bleiben auf dem Server. Mit `max-age=0` fragt der Browser beim nächsten Öffnen wieder nach.

Ältere Links mit `dokumente_intern` [funktionieren weiter](src/features/dokumente/links.ts), auch wenn sich die Sichtbarkeit ändert.

</details>

<details>
<summary><strong>Wo welche Daten liegen und wie lange</strong></summary>

| Ort | Inhalt und Lebensdauer |
| --- | --- |
| Browser | Ein signiertes Cookie für die [Freischaltung](src/features/auth/family-access.ts), höchstens 400 Tage ab dem letzten geöffneten Dokument mit Schloss. Es enthält das Lagerpasswort nicht. Die [Cockpit-Sitzung](src/features/auth/actions.ts) läuft nach sieben Tagen ab, wenn sie nicht erneuert wird. |
| Webdienst | Öffentliche Listen für bis zu fünf Minuten sowie die letzten Schnee- und Pistenwerte. Geschützte Angaben gehören nicht in diesen Zwischenspeicher. |
| PocketBase | Lager, Dokumente, Archivfotos, Kontakte und Statistik in SQLite und im Dateispeicher unter `pb_data`. |
| Immich | Die Fotos ab 2023. Die Website kennt nur den Link zum Album. |
| Sicherungen | Standardmässig täglich um 03.00 Uhr ein ZIP mit Datenbank und Dateien. Vor jedem Deploy kommt eine eigene Kopie dazu. |

Die Statistik speichert unter anderem IP-Adresse, Browserkennung, Ort und Netz. Am 1. Oktober beginnt eine neue Saison. Dann löscht PocketBase die IP-Adressen und den Schlüssel der alten Besucherkennungen. Die übrigen Angaben bleiben standardmässig für die laufende und zwei abgeschlossene Saisons.

</details>

<details>
<summary><strong>Wie die Angaben geschützt sind</strong></summary>

| Situation | Was passiert |
| --- | --- |
| Jemand leitet den Link zum Zimmerplan weiter. | Ohne Freischaltung erscheint die Passwortabfrage. |
| Jemand probiert Passwörter durch. | Pro IP-Adresse sind zehn Fehlversuche in einer Stunde möglich, für alle zusammen fünfzig. |
| Das Lagerpasswort ist in falsche Hände geraten. | Die Lagerleitung setzt ein neues. Alle bisherigen Freischaltungen enden sofort. |
| Eine alte Sicherung wird eingespielt. | Es gilt das Lagerpasswort aus der Sicherung. Alle Geräte müssen sich neu freischalten. |
| Eine Anfrage kommt aus einem anderen Land. | Cloudflare lässt die Schweiz, Liechtenstein, Deutschland, Österreich, Frankreich und Italien durch. Verifizierte Suchmaschinen dürfen zusätzlich zugreifen. |

PocketBase speichert das Lagerpasswort als scrypt-Hash. Damit die Lagerleitung es im Konto nachsehen kann, liegt daneben eine verschlüsselte Fassung. Wer den Server verwaltet, kann auf die gespeicherten Daten zugreifen.

</details>

## Im Alltag

| Ich möchte … | So geht es |
| --- | --- |
| lokal entwickeln | [Eigene Datenbank einrichten](docs/entwicklung.md#mit-eigener-datenbank-entwickeln), danach `npm run dev` |
| Code prüfen | `npm run typecheck && npm run lint && npm test` |
| alles testen | `TEST_DATEN=synthetisch bash tests/alle.sh` ([Voraussetzungen](docs/entwicklung.md#tests-und-build)) |
| deployen | Nach dem Merge auf dem Server `bash scripts/deploy.sh`, dann `bash tests/produktion.sh` ([Ablauf](docs/betrieb.md#deploy)) |
| etwas zurückholen | [Sicherung einspielen oder Deployment zurücknehmen](docs/betrieb.md#wiederherstellung) |
| einen Fehler finden | [Stolpersteine](docs/betrieb.md#5-stolpersteine), auf dem Server `docker compose logs --since 15m web pb` |
| Pakete oder PocketBase aktualisieren | [Wartung](docs/entwicklung.md#wartung) |
| wissen, warum etwas so ist | [Entscheidungen](docs/entscheidungen.md) |
| sehen, was ansteht | [Offene Aufgaben](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog) |

```text
src/app         Routen für Website, Cockpit und API
src/features    Fachbereiche: anmeldung, auth, backups, dokumente, familie, inhalte, lager, planung, post, rechnung, rundmail, statistik
src/components  gemeinsame Oberfläche
src/lib         gemeinsame Hilfsfunktionen
pb              PocketBase mit Migrationen und Hooks
tests           Prüfungen mit Datenbank und Browser
scripts         Deploy, Datenvergleich, App-Icons
docs            Betrieb, Entwicklung, Entscheidungen
```

## Demo starten

Die Demo läuft lokal mit eigener Datenbank, Testkonten und PDF-Platzhaltern. Du brauchst **Node.js 26**, Bash, Python ab 3.12, die SQLite-Kommandozeile, OpenSSL, curl und lsof. [PocketBase](https://ganigeorgiev.com/pocketbase/pocketbase/releases) muss in der [Version aus dem Dockerfile](pb/Dockerfile) unter `.pb-local/pocketbase` liegen. Die Ports 3100 und 8091 müssen frei sein.

```bash
git clone https://github.com/marcstae/fitundfun-webseite.git
cd fitundfun-webseite
npm ci
mkdir -p .test
S=$(mktemp -d "$PWD/.test/demo.XXXXXXXX")
TEST_DIR="$S" TEST_DATEN=synthetisch bash tests/umgebung.sh
```

| Adresse | Anmeldung |
| --- | --- |
| [Website](http://localhost:3100) | Das Lagerpasswort steht in `$S/lager-pw`. |
| [Cockpit](http://localhost:3100/admin) | `test-cockpit@example.invalid` mit dem Passwort aus `$S/ed-pw` |

Zum Ausprobieren im Cockpit einen Dokumentlink kopieren, die Datei ersetzen und den Link noch einmal öffnen.

<details>
<summary><strong>Demo beenden</strong></summary>

Beende beide Server im selben Terminal. Lösche danach nur das angezeigte Verzeichnis. Es enthält Zugangsdaten und Logs.

```bash
source tests/prozesse.sh
stoppe_server next 3100
stoppe_server pb 8091
echo "$S"
```

</details>

---

<sub>Die Screenshots stammen aus der Demo mit zusätzlichen Beispieldaten. Familien, Zimmerplan, Statistik und Pistenzahlen sind erfunden. Im Archivbild stehen Illustrationen anstelle von Familienfotos. Für die Lagerwoche wurde das Datum simuliert. App-Icon, Bildmontagen und die Illustrationen von Lagerpass und Lagerhaus sind mit KI entstanden.</sub>
