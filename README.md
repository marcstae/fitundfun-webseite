<p><a href="https://fitund.fun"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/kopf-nacht.webp">
  <img src="docs/bilder/kopf.webp" alt="«Weniger Papier, mehr Piste.» An einem Sessellift hängen Bildschirme statt Gondeln: der Lagerpass mit dem Knopf zum Anmelden, die Zusage «Ihr seid dabei» und eine Rechnung mit QR-Code. Zuoberst sitzen zwei Skifahrer. Im Tal liegt das verschneite Lagerhaus.">
</picture></a></p>

<h1 align="center">fit&amp;fun Brigels</h1>

<p align="center">
  Die Website eines Familien-Skilagers in Graubünden.<br>
  Von der Anmeldung über die QR-Rechnung bis zum Fotoalbum.
</p>

<p align="center">
  <a href="https://fitund.fun"><strong>Website ansehen</strong></a> ·
  <a href="#ein-lagerjahr">Rundgang</a> ·
  <a href="#alles-was-sie-kann">Funktionen</a> ·
  <a href="#so-ist-sie-aufgebaut">Aufbau</a> ·
  <a href="#demo-starten">Demo</a> ·
  <a href="#weiterlesen">Dokumentation</a>
</p>

<p align="center">
  <a href="https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml"><img src="https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI auf main"></a><br>
  <sub>Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PocketBase · SQLite · Docker</sub>
</p>

Seit 2007 verbringen Familien gemeinsam eine Skiwoche in Brigels. Heute sind es rund 75 Leute, alle auf Einladung, und eine einzige Person organisiert das Ganze. Ihr nimmt diese Website den Papierkram ab.

Die Familien finden Programm, Zimmerplan, Pistenbericht und Fotos auf dem Handy, ohne dass jemand ein Konto braucht. Die Lagerleitung arbeitet im Cockpit, dem geschützten Teil der Website.

> **Stand Januar 2027.** Auf [fitund.fun](https://fitund.fun) laufen Lagerseite, Dokumente, Archiv, Statistik und Sicherungen. Online-Anmeldung, QR-Rechnungen und Mails an die Familien sind gebaut und werden auf einer Testseite ausprobiert. Sie kommen mit [Pull Request 81](https://github.com/marcstae/fitundfun-webseite/pull/81) dazu und sind fürs Lager 2028 vorgesehen. Was dazugehört, ist hier mit&nbsp;<sup>2028</sup> markiert.

## Ein Lagerjahr

### Anmelden: drei Schritte am Handy&nbsp;<sup>2028</sup>

<p><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/formular-standbild.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/formular-nacht.webp">
  <img src="docs/bilder/formular.webp" alt="Animation «In drei Schritten angemeldet»: Familie Muster tippt ihre Strasse und wählt einen Adressvorschlag. Dann erfasst sie vier Personen mit Tagen, Skipass, Niveau und Allergien. Nach dem Absenden steht auf dem Handy: «Hoi Familie Muster, die Anmeldung ist eingegangen».">
</picture></p>

Bisher füllten die Familien ein Dokument aus, und die Lagerleitung tippte es ab. Künftig genügt ein Durchgang am Handy für die ganze Familie. Die Adresse schlägt das amtliche Verzeichnis von swisstopo vor. Bis zum Absenden bleiben die Eingaben auf dem Gerät gespeichert, auch im Funkloch. Danach geht eine Kopie als PDF an die Familie, und mit der Zusage der Lagerleitung ist sie definitiv dabei.

### Abrechnen: QR-Rechnung aus der Anmeldung&nbsp;<sup>2028</sup>

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/rechnung-nacht.webp">
  <img src="docs/bilder/rechnung.webp" alt="Links «Das Cockpit rechnet.»: Für vier Personen stehen Lager, Skipass und Kurtaxe bereit, darunter das Total von CHF 2’062.00 und der Knopf «Geprüft». Rechts «Die Familie scannt.»: dieselben Beträge als PDF-Rechnung mit Empfangsschein und QR-Zahlteil.">
</picture></p>

Mit der Zusage entsteht der Rechnungsentwurf von selbst, aus Alter, Nächten, Skipass und Kurtaxe. Die Lagerleitung prüft jeden einzeln und kann jeden Betrag ändern. Für Ski-Leiter und Küchenteam genügt ein Klick auf «Gratis», und der Grund steht auf der Rechnung. Bei der Familie landet ein PDF mit Schweizer QR-Zahlteil.

### Planen: vier Listen aus denselben Angaben&nbsp;<sup>2028</sup>

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/zahlen-nacht.webp">
  <img src="docs/bilder/zahlen.webp" alt="«Wer schläft, wer fährt, wer isst was.» Vier Karten aus dem Cockpit: Personen pro Nacht als Balken, Skipässe zum Bestellen, Gruppen für Ski und Snowboard nach Niveau mit möglichen Leitern, dazu Allergien und vegetarisches Essen mit Namen.">
</picture></p>

Niemand tippt etwas ein zweites Mal. Aus den Anmeldungen entstehen die Belegung pro Nacht, die Bestellliste für die Skipässe, die Gruppen nach Niveau und die Liste für die Küche. Auch wer später anreist, auswärts schläft oder einen Skitag auslässt, wird richtig gezählt.

### Ändern: neuer Plan, gleicher Link

<p><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/gleicher-link-standbild.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/gleicher-link-nacht.webp">
  <img src="docs/bilder/gleicher-link.webp" alt="Animation: Im Januar geht der Link zum Zimmerplan an alle. Am Abend vor der Abreise tauschen Familie Murmel und Familie Dachs die Zimmer 2 und 5. Am Reisetag zeigt derselbe Link den neuen Plan.">
</picture></p>

Der Zimmerplan ist längst verschickt, da tauschen zwei Familien ihr Zimmer. Die Lagerleitung ersetzt die Datei im Cockpit und spart sich die zweite Mail. **Der Link aus der ersten zeigt den neuen Plan.**

### Nachsehen: Ist der Plan angekommen?

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/statistik-nacht.webp">
  <img src="docs/bilder/statistik.webp" alt="«Nach jeder Mail ein Gipfel.» Das Diagramm zeigt Besucher und Downloads über 30 Tage mit drei Spitzen, jeweils nach einer Dokumentänderung. Daneben steht pro Dokument, wie viele es geöffnet haben: beim Zimmerplan 51 Personen seit der Änderung am 27. Dezember.">
</picture></p>

Das Cockpit zeigt pro Dokument, wie viele es seit der letzten Änderung geöffnet haben. Downloads zählt der Server selbst. Darum erscheint auch, wenn jemand ein PDF direkt aus der Mail öffnet und die Website gar nie sieht. Cookies braucht es dafür keine.

### Skifahren: die Woche im Hosensack

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/lagerwoche-nacht.webp">
  <img src="docs/bilder/lagerwoche.webp" alt="Drei Handys stehen im Schnee. Packen: Im Lagerhaus gibt es Bettzeug, Hausschuhe muss man mitnehmen. Skifahren: Der Lagerpass zeigt 21 von 23 offenen Pisten und 128 Zentimeter Schnee, darunter die Dokumente. Erinnern: das Fotoarchiv eines früheren Lagers.">
</picture></p>

Vor der Abreise zählt der Lagerpass die Nächte, in Brigels die offenen Pisten und Anlagen. Die Schneehöhe kommt von einer Messstation des SLF auf 2191 Metern. Zimmerplan, Teilnehmerliste und Fotos öffnet ein gemeinsames Lagerpasswort, einmal pro Gerät. Zu Hause geht es im Archiv weiter, zurück bis 2007.

## Alles, was sie kann

### Für die Familien

| Funktion | Was sie bringt |
| --- | --- |
| **Anmeldung**&nbsp;<sup>2028</sup> | Kontakt, Personen, Absenden. Einmal für die ganze Familie, mit Adressvorschlägen. |
| **QR-Rechnung**&nbsp;<sup>2028</sup> | Kommt als PDF per Mail, mit Zahlteil für die Banking-App. |
| **Lagerpass** | Countdown und Schneehöhe, in der Lagerwoche die offenen Pisten und Anlagen. |
| **Dokumente** | Programm, Packliste, Zimmerplan. Verschickte Links bleiben gültig, auch nach einer neuen Fassung. |
| **Lagerpasswort** | Eines für alle, einmal pro Gerät. Ein Link aus der Mail führt danach direkt zum Dokument. |
| **Lagerhaus** | Anreise, Betten, Essen und was in den Koffer gehört. |
| **Fotos und Archiv** | Alle Lager seit 2007. In die Alben ab 2023 können die Familien eigene Fotos hochladen. |
| **Kontakte** | Anrufen mit einem Tipp, die Pistenrettung steht zuoberst. |

### Für die Lagerleitung

| Funktion | Was sie bringt |
| --- | --- |
| **Übersicht** | Zeigt für jedes Lager, was steht und was noch fehlt. |
| **Anmeldungen**&nbsp;<sup>2028</sup> | Prüfen, korrigieren, zusagen. Ausnahmen Tag für Tag, dazu eine Excel-Liste mit Versionsnummer. |
| **Rechnungen**&nbsp;<sup>2028</sup> | Einzeln prüfen, zusammen verschicken, bezahlt abhaken, stornieren. |
| **Mail an Familien**&nbsp;<sup>2028</sup> | Einladen und erinnern, auch nur jene, die noch fehlen. Mit Vorschau und Testmail. |
| **Dokumente** | Hochladen, schützen, ersetzen, sortieren. Den Link kopiert ein Klick. |
| **Inhalte** | Startseite, Lagerhaus, Kontakte, Links und Archiv selbst bearbeiten. |
| **Veröffentlichen** | Entwurf ansehen, freigeben, und das bisherige Lager wandert ins Archiv. |
| **Statistik** | Besuche, Downloads und Herkunft pro Saison. Ungewöhnliches erscheint als Hinweis. |
| **Sicherungen** | Jede Nacht automatisch. Herunterladen und zurückspielen geht im Browser. |
| **Zu zweit arbeiten** | Widersprechen sich zwei Änderungen, warnt das Cockpit, und die Eingabe bleibt stehen. |

## So ist sie aufgebaut

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/architektur.svg#nacht">
  <img src="docs/bilder/architektur.svg" alt="Familien und Lagerleitung gelangen durch den Cloudflare Tunnel, gezeichnet als Tunnel durch einen Berg, zum Heimserver. Er ist ein aufgeschnittenes Lagerhaus: oben Next.js mit Website und Cockpit, im Keller PocketBase mit Daten und Dateien, zuunterst die Sicherungen. An einem Lift hängen die Dienste für Schnee, Adressen und Mails.">
</picture></p>

Alles läuft in [zwei Containern](docker-compose.yml) auf einem Heimserver. Next.js liefert Website und Cockpit, PocketBase hält Daten und Dateien. Nur der Webserver spricht mit PocketBase, von aussen sind dort [einzig Dateien](pb/pb_hooks/aussen.pb.js) erreichbar. Den Cloudflare Tunnel baut der Server selbst auf, eine Portfreigabe braucht es nicht.

| Womit | Wofür |
| --- | --- |
| Next.js, React, TypeScript, Tailwind CSS | Website, Cockpit und Schnittstellen in einer Anwendung |
| PocketBase mit SQLite | Daten, Dateien, Zugriffsregeln und nächtliche Aufgaben |
| pdfkit, swissqrbill, nodemailer&nbsp;<sup>2028</sup> | PDF, QR-Zahlteil und Mails |
| SLF, Surselva Tourismus, swisstopo&nbsp;<sup>2028</sup> | Schneehöhe, Pisten und Adressen |
| Immich | Fotoalben ab 2023 |
| Docker Compose, Cloudflare Tunnel | Betrieb auf dem Heimserver |
| GitHub Actions, Dependabot | Prüfung jedes Pull Requests und Updates |

Der Code ist nach Fachbereichen geordnet. Bei den Dokumenten etwa liegen Oberfläche, Regeln und Tests im selben Ordner. [ESLint](eslint.config.mjs) achtet darauf, dass gemeinsamer Code nie von einem Fachbereich abhängt.

```text
src/app         Routen für Website, Cockpit und API
src/features    Fachbereiche wie lager, dokumente und statistik
src/components  gemeinsame Oberfläche
src/lib         gemeinsame Hilfsfunktionen
pb              PocketBase mit Migrationen und Hooks
tests           Prüfungen mit Datenbank und Browser
scripts         Deploy und Datenvergleich
docs            Aufbau, Betrieb, Entwicklung, Entscheidungen
```

## Knifflige Stellen

| Was schiefgehen kann | Was die Website macht |
| --- | --- |
| **Der Link ist verschickt, die Datei ändert sich.** | In der Adresse zählt nur die Kennung des Dokuments. Bei jedem Aufruf sucht der [Download](src/features/dokumente/download.ts) die neuste Fassung und prüft den Zugang. |
| **Jemand tippt zweimal auf «Absenden».**&nbsp;<sup>2028</sup> | Jedes Formular hat eine eigene Kennung. Im Test kommen sechs Anfragen gleichzeitig, und es entsteht [eine Anmeldung](https://github.com/marcstae/fitundfun-webseite/blob/5a2947d79e58332c16d19061535d8e5ba0ac369c/pb/pb_hooks/anmeldung.pb.js). |
| **Der Mailserver verstummt mitten im Versand.**&nbsp;<sup>2028</sup> | Anmeldung, PDF und Mails sind da schon zusammen gespeichert. Was sicher nicht hinausging, kommt [nochmals dran](https://github.com/marcstae/fitundfun-webseite/blob/5a2947d79e58332c16d19061535d8e5ba0ac369c/src/features/post/versand.ts). Ist es unklar, entscheidet ein Mensch, damit keine Mail doppelt ankommt. |
| **Nach der Freigabe ändert sich ein Preis.**&nbsp;<sup>2028</sup> | Die [Freigabe](https://github.com/marcstae/fitundfun-webseite/blob/5a2947d79e58332c16d19061535d8e5ba0ac369c/src/features/rechnung/lage.ts) gilt nur für die Fassung, die auf dem Bildschirm stand. Ändern sich Betrag, Konto oder Adresse, muss die Rechnung nochmals geprüft werden. |
| **Zwei Personen speichern gleichzeitig.** | [PocketBase](pb/pb_hooks/cockpit.js) vergleicht die geänderten Felder in derselben Transaktion, in der es speichert. Sind es verschiedene, gelten beide Änderungen. Ist es dasselbe, meldet das Cockpit den Konflikt. |
| **Ein PDF aus einer Mail lädt nie eine Seite.** | Darum zählt der [Server](src/features/statistik/erfassung.ts) die Downloads und nicht ein Skript im Browser. |
| **Das SLF antwortet nicht.** | Die Lagerseite erscheint trotzdem. Ein [Messwert](src/features/lager/schnee.ts), der älter als dreieinhalb Stunden ist, verschwindet, statt falsch stehen zu bleiben. |
| **Ein Update verändert unbemerkt Daten.** | [`deploy.sh`](scripts/deploy.sh) kopiert die Datenbank, während sie stillsteht. Nach dem Start vergleicht es [Prüfsummen je Spalte](scripts/datenstand.py). |

Zu jeder dieser Stellen gibt es einen Test. Die [CI](.github/workflows/ci.yml) spielt bei jedem Pull Request Website und Cockpit in Chrome durch.

## Daten und Sicherheit

- **Wer was sieht.** Programm und Lagerinfos sind offen. Zimmerplan, Teilnehmerliste und Fotos öffnet das Lagerpasswort. Anmeldungen und Rechnungen&nbsp;<sup>2028</sup> sieht nur die Lagerleitung.
- **Was wieder verschwindet.** 60 Tage nach dem Lager löscht der Server Allergien, PDFs und Mails zur Anmeldung, nach zwei Jahren die ganze Anmeldung&nbsp;<sup>2028</sup>. In Sicherungen bleiben die Angaben, bis auch diese ablaufen.
- **Ohne Cookies heisst nicht ohne Daten.** Die Statistik speichert IP-Adresse, Ort, Netz und Browser. Jeden 1. Oktober löscht der Server die IP-Adressen und den Schlüssel, der Besuche wiedererkennt.
- **Raten wird gebremst.** Nach zehn falschen Lagerpasswörtern ist eine Stunde Pause. Ein neues Lagerpasswort beendet alle bisherigen Freischaltungen.
- **Zurück geht auch.** Eine Sicherung lässt sich im Cockpit zurückspielen. Vorher sichert PocketBase den aktuellen Stand.

## Bewusst weggelassen

- **Alle Anmeldungen auf einmal bestätigen.** Dann schaut sie niemand mehr an.
- **Preise auf der Website.** Das Lager ist nur auf Einladung, die Seite muss nichts verkaufen.
- **Bankabgleich.** «Bezahlt» hakt die Lagerleitung von Hand ab.
- **Öffnungs- und Klickverfolgung in Mails.** Links sollen auf die eigene Adresse zeigen.
- **Deploy aus GitHub heraus.** Das Repo ist öffentlich, der Zugang zum Heimserver soll es nicht werden.

Warum etwas so ist und was verworfen wurde, steht in über 40 [Entscheidungen](docs/entscheidungen.md).

## Demo starten

[fitund.fun](https://fitund.fun) ist nur aus der Schweiz und den Nachbarländern erreichbar. Die Demo läuft überall, mit eigener Datenbank, Testkonto und Platzhaltern statt echter Dokumente. Du brauchst Node.js 26, Bash, Python ab 3.12, `sqlite3`, `openssl`, `curl` und `lsof`. Die Ports 3100 und 8091 müssen frei sein.

1. Repo holen und Pakete installieren. Wer auch Anmeldung und Rechnungen&nbsp;<sup>2028</sup> ausprobieren will, wechselt vor `npm ci` mit `git switch anmeldung` den Zweig.

   ```bash
   git clone https://github.com/marcstae/fitundfun-webseite.git && cd fitundfun-webseite
   npm ci && mkdir -p .test .pb-local
   ```

2. [PocketBase](https://ganigeorgiev.com/pocketbase/pocketbase/releases) in der [Version aus dem Dockerfile](pb/Dockerfile) herunterladen und das Programm als `.pb-local/pocketbase` ablegen.

3. Demo bauen und starten.

   ```bash
   export S=$(mktemp -d "$PWD/.test/demo.XXXXXXXX")
   TEST_DIR="$S" TEST_DATEN=synthetisch bash tests/umgebung.sh
   ```

| Adresse | Zugang |
| --- | --- |
| [Website](http://localhost:3100) | Lagerpasswort aus `$S/lager-pw` |
| [Cockpit](http://localhost:3100/admin) | `test-cockpit@example.invalid` mit dem Passwort aus `$S/ed-pw` |

Zum [Beenden](docs/entwicklung.md#demo-beenden) genügt ein Befehl.

## Weiterlesen

| Dokument | Inhalt |
| --- | --- |
| [Aufbau](docs/aufbau.md) | Wo welche Daten liegen, wie lange sie bleiben und wie sie geschützt sind |
| [Entwicklung](docs/entwicklung.md) | Lokal arbeiten, testen und aktualisieren |
| [Betrieb](docs/betrieb.md) | Installieren, deployen und wiederherstellen |
| [Entscheidungen](docs/entscheidungen.md) | Warum etwas so ist und was verworfen wurde |
| [Offene Aufgaben](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog) | Was als Nächstes kommt |

<sub>Alle Bilder zeigen die Demo mit erfundenen Familien, Beträgen, Kontodaten, Besuchszahlen, Pisten- und Schneewerten. Für Anmeldung und Lagerwoche wurde die Uhr verstellt, das Datum des Lagers 2028 ist ein Beispiel. Im Fotoarchiv stehen Illustrationen statt Familienfotos. App-Icon, Illustrationen, Bildmontagen und Architekturbild sind mit KI entstanden.</sub>
