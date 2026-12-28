<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/panorama-nacht.webp">
  <img src="docs/bilder/panorama.webp" alt="«Noch 40-mal schlafen.» steht über dem verschneiten Lagerhaus in Brigels. Eine Familie fährt auf Ski vorbei. Vorne zeigt ein Handy den Lagerpass für das nächste Lager und die Dokumente.">
</picture></p>

# fit&fun Brigels

Seit 2007 verbringen Familien gemeinsam eine Skiwoche in Brigels, Graubünden. Heute sind es rund 75 Leute, alle auf Einladung. Hier liegt der Code ihrer Website und des Cockpits, in dem ein einziger Lagerleiter alles organisiert.

**[Website ansehen](https://fitund.fun)** · [Demo starten](#demo-starten) · [Dokumentation](#weiterlesen)

## Der Link bleibt, der Plan ändert sich

Der Link zum Zimmerplan steckt längst in allen Postfächern, da tauschen zwei Familien ihr Zimmer. Die Lagerleitung ersetzt die Datei im Cockpit, mehr nicht. **Wer die alte Mail öffnet, sieht den neuen Plan.**

<p><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/gleicher-link-standbild.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/gleicher-link-nacht.webp">
  <img src="docs/bilder/gleicher-link.webp" alt="Animation: Im Januar geht der Link zum Zimmerplan an alle. Am Abend vor der Abreise tauschen Familie Murmel und Familie Dachs die Zimmer 2 und 5. Am Reisetag zeigt derselbe Link den neuen Plan.">
</picture></p>

## Vom Packen bis zu den Fotos

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/lagerwoche-nacht.webp">
  <img src="docs/bilder/lagerwoche.webp" alt="Drei Handys stehen im Schnee. Packen: Im Lagerhaus gibt es Bettzeug, Hausschuhe muss man mitnehmen. Skifahren: Der Lagerpass zeigt 21 von 23 offenen Pisten und 128 Zentimeter Schnee, darunter die Dokumente. Erinnern: das Fotoarchiv eines früheren Lagers.">
</picture></p>

Die Website ist fürs Handy gebaut. Programm und Lagerinfos sind für alle offen. Zimmerplan, Teilnehmerliste, Fotos und Anmeldung öffnet das gemeinsame Lagerpasswort, einmal pro Gerät.

## Von der Anmeldung zur Rechnung

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/anmeldung-nacht.webp">
  <img src="docs/bilder/anmeldung.webp" alt="Drei Schritte. Anmelden: Familie Muster erfasst am Handy vier Personen. Bestätigen: Die Lagerleitung bekommt ein PDF mit Lagertagen, Skipässen, Niveau und Allergien. Bezahlen: Die Familie erhält eine Rechnung mit QR-Einzahlungsschein.">
</picture></p>

Früher füllten die Familien ein Dokument aus, und der Lagerleiter tippte es ab. Heute melden sie sich am Handy an, er prüft und bestätigt. Aus Alter, Nächten und Skipass entsteht der Entwurf der Rechnung. Verschickt wird erst, was er freigibt.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/cockpit-nacht.webp">
  <img src="docs/bilder/cockpit.webp" alt="Das Cockpit zählt mit: 49 Personen, 47 Skipässe, 47 auf der Piste und 1 Allergie. Darunter stehen Ski und Snowboard nach Niveau, von Anfänger bis Fortgeschritten, und wer eine Gruppe leiten könnte.">
</picture></p>

Aus denselben Angaben entsteht, was das Lager sonst noch braucht: Personen pro Nacht, Skipässe zum Bestellen, Skigruppen nach Niveau, Allergien für die Küche. Auch Einladungen verschickt das Cockpit, mit Links statt Anhängen.

## Vier technische Entscheide

- **Ein Link meint das Dokument, nicht die Datei.** In der Adresse zählt nur die ID, der Dateiname ist Zierde. Bei jedem Aufruf sucht [`download.ts`](src/features/dokumente/download.ts) die neuste Fassung und prüft den Zugang.
- **Zuerst speichern, dann senden.** Anmeldung, PDF und Mails landen in [einer Transaktion](pb/pb_hooks/anmeldung.pb.js). Reisst die Verbindung mitten im [Versand](src/features/post/versand.ts), weiss niemand, ob die Mail ankam. Dann entscheidet ein Mensch, statt dass sie doppelt hinausgeht.
- **Statistik ohne Cookies.** Wer ein PDF aus einer Mail öffnet, lädt nie eine Seite. Darum zählt [der Server](src/features/statistik/erfassung.ts). Jeden 1. Oktober löscht er die IP-Adressen der alten Saison und den Schlüssel, der Besuche wiedererkennt.
- **Kein Deploy ohne Datenvergleich.** [`deploy.sh`](scripts/deploy.sh) kopiert die Datenbank, während sie stillsteht. Nach dem Start zeigen [Prüfsummen je Spalte](scripts/datenstand.py), ob alle Inhalte noch dieselben sind.

## Durch den Tunnel ins Lagerhaus

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/architektur.svg#nacht">
  <img src="docs/bilder/architektur.svg" alt="Familien und Lagerleitung gelangen durch den Cloudflare Tunnel, gezeichnet als Tunnel durch einen Berg, zum Heimserver. Er ist ein aufgeschnittenes Lagerhaus: oben Next.js mit Website und Cockpit, im Keller PocketBase mit Daten und Dateien, zuunterst die Sicherungen. An einem Lift hängen die Dienste für Schnee, Adressen und Mails.">
</picture></p>

Alles läuft in [zwei Containern](docker-compose.yml) auf einem Heimserver. Er baut den Tunnel selbst auf und braucht keine Portfreigabe. Website und Cockpit sind mit Next.js 16, React 19, TypeScript und Tailwind CSS 4 gebaut, PocketBase speichert in SQLite. Der [Aufbau](docs/aufbau.md) zeigt, wo welche Daten liegen, wie lange sie bleiben und wie sie geschützt sind.

## Demo starten

Die Demo läuft lokal mit eigener Datenbank, Testkonto und Platzhaltern statt echter Dokumente. Du brauchst Node.js 26, Bash, Python ab 3.12, `sqlite3`, `openssl`, `curl`, `lsof` und [PocketBase](https://pocketbase.io/docs/) in der [Version aus dem Dockerfile](pb/Dockerfile) unter `.pb-local/pocketbase`. Die Ports 3100 und 8091 müssen frei sein.

```bash
git clone https://github.com/marcstae/fitundfun-webseite.git && cd fitundfun-webseite
npm ci && mkdir -p .test
export S=$(mktemp -d "$PWD/.test/demo.XXXXXXXX")
TEST_DIR="$S" TEST_DATEN=synthetisch bash tests/umgebung.sh
```

Die [Website](http://localhost:3100) öffnet Geschütztes mit dem Passwort aus `$S/lager-pw`. Im [Cockpit](http://localhost:3100/admin) meldest du dich als `test-cockpit@example.invalid` mit dem Passwort aus `$S/ed-pw` an. Zum [Beenden](docs/entwicklung.md#demo-beenden) genügen zwei Befehle.

## Weiterlesen

[Aufbau und Datenschutz](docs/aufbau.md) · [Entwickeln und testen](docs/entwicklung.md) · [Betrieb und Wiederherstellung](docs/betrieb.md) · [Warum etwas so ist](docs/entscheidungen.md) · [Offene Aufgaben](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog)

<sub>Alle Bilder zeigen die Demo mit erfundenen Familien, Beträgen, Kontodaten, Pisten- und Schneewerten. Im Fotoarchiv stehen Illustrationen statt Familienfotos, für die Lagerwoche wurde das Datum simuliert. App-Icon, Illustrationen, Bildmontagen und Architekturbild sind mit KI entstanden.</sub>
