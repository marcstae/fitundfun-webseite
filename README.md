<h1 align="center"><img src="src/app/icon.png" width="44" height="44" align="absmiddle" alt="Bommelmütze"> fit&amp;fun Brigels</h1>

<p align="center">
  <strong><a href="https://fitund.fun">fitund.fun ↗</a></strong> ·
  <a href="#cockpit">Cockpit</a> ·
  <a href="#technik">Technik</a> ·
  <a href="#lokal-entwickeln">Demo</a>
</p>

**«Wie oft müssen wir noch schlafen?»** Bis zum Familienlager zählt der Lagerpass die Nächte, ab der Anreise die offenen Pisten und Anlagen.

<a href="docs/screenshot-website.webp">
  <picture>
    <source media="(max-width: 520px)" srcset="docs/screenshot-lagerpass.webp">
    <img src="docs/screenshot-website.webp" alt="Der Lagerpass auf dem Handy mit Schneehöhe, Packliste und geschütztem Zimmerplan. Die Gesamtansicht zeigt auch das Lagerhaus Albin und die Startseite mit dem Panorama von Brigels.">
  </picture>
</a>

<p align="center"><em>Die Screenshots zeigen Beispieldaten.</em></p>

## Die Skiwoche im Blick

- **Beim Packen** hilft der Blick ins [Lagerhaus Albin](https://fitund.fun/lagerhaus). Das Bettzeug ist da, die Hausschuhe müssen mit.
- **Beim Frühstück** öffnet ein Tipp auf die Pisten oder Anlagen den passenden Abschnitt im Wintersportbericht. Bei der Schneehöhe stehen Messort und Uhrzeit.
- **Nach der Heimreise** geht es im [Archiv](https://fitund.fun/lager) zurück bis 2007. Die Fotos der Lager bis und mit 2022 lassen sich direkt auf der Website durchblättern. Ab 2023 öffnen sich die Alben in Immich.

Die [Dokumente](https://fitund.fun/dokumente) stehen direkt unter dem Lagerpass. Für den Zimmerplan, die Teilnehmerliste und die Fotos genügt ein gemeinsames Lagerpasswort. Die Familien brauchen kein eigenes Konto.

## Cockpit

Am Abend vor der Abreise tauschen zwei Familien die Zimmer. Die Lagerleitung ersetzt den Plan im [Cockpit](https://fitund.fun/admin). **Der Link aus der ersten Mail öffnet die neue Fassung.** Auch wer zuerst das Lagerpasswort eingeben muss, landet direkt beim Zimmerplan.

[![Die Cockpit-Übersicht zeigt das veröffentlichte Lager 2027 und den Entwurf für 2028. Häkchen und Hinweise zeigen, welche Angaben noch fehlen.](docs/screenshot-cockpit.webp)](docs/screenshot-cockpit.webp)

<details>
<summary><strong>Ein Lager veröffentlichen und eine Datei ersetzen</strong></summary>

1. Unter **Lager** einen Entwurf anlegen, Reisedaten eintragen und Dokumente hochladen. Für Zimmerpläne und Teilnehmerlisten die Voreinstellung **Nur mit Lagerpasswort** beibehalten.
2. Unter **Konto** das Lagerpasswort prüfen. Ein Passwortwechsel beendet bestehende Freischaltungen.
3. Die Änderungen speichern, die Vorschau prüfen und das Lager veröffentlichen. Dabei wandert das bisherige Lager automatisch ins Archiv.
4. Am Zimmerplan **Link kopieren** wählen. Bei Änderungen denselben Eintrag über den Stift öffnen und unter **Neue Fassung** die Datei ersetzen. Löschen und Neuanlegen macht den alten Link ungültig.

</details>

<details>
<summary><strong>Statistik und Datenschutz</strong></summary>

Wie haben sich die Downloads seit der letzten Korrektur entwickelt? Die orange Raute zeigt, wann sich zuletzt ein Dokument geändert hat. Die Lagerleitung kann einzelne Tage öffnen und die Werte auch als Tabelle lesen.

[![Statistik mit vier Kennzahlen und einem 30-Tage-Diagramm für Besucher und Downloads. Eine orange Raute markiert die letzte Dokumentänderung.](docs/screenshot-statistik.webp)](docs/screenshot-statistik.webp)

Die [Statistik](src/features/statistik/erfassung.ts) erfasst auch direkte Downloads aus Mails. Sie kommt ohne eigene Cookies aus und speichert unter anderem IP-Adresse, Besucher-Hash, Browserkennung, Ort und Netz. Am 1. Oktober löscht PocketBase die bisherigen IP-Adressen und das Salz der abgelaufenen Saison. Die weitere Aufbewahrung legt die Lagerleitung im Cockpit fest.

</details>

## Technik

**Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PocketBase · SQLite**

Die [Next.js-Routen](src/app) setzen Website und Cockpit aus [Fachbereichen](src/features) zusammen. Dort liegen Oberfläche, Datenzugriff und Tests beieinander.

- **Dauerhafte Links.** Die [Dokument-ID](src/features/dokumente/links.ts) bleibt beim Ersetzen einer Datei erhalten. Bei jedem [Download](src/features/dokumente/download.ts) prüft der Server den aktuellen Schutzstatus, auch bei alten Links mit `dokumente_intern`.
- **Gleichzeitiges Bearbeiten.** Zwei Personen können parallel den Hausnamen und die Fussnote ändern. Bearbeiten beide dasselbe Feld, meldet [PocketBase](pb/pb_hooks/cockpit.js) einen Konflikt. Die zweite Eingabe bleibt zum Kopieren erhalten.
- **Schnee und Pisten.** Der [Lagerpass](src/features/lager/lager-kopf.tsx) blendet veraltete [SLF-Messwerte](src/features/lager/schnee.ts) aus. Fehlt der [Bericht von Surselva](src/features/lager/pisten.ts), bleiben die Links ohne Zahlen sichtbar. So lässt sich ein Ausfall von einer Sperrung unterscheiden.
- **Veröffentlichen.** In [einer Transaktion](pb/pb_hooks/cockpit.pb.js) speichert PocketBase das neue Lager samt Fotoalbum und archiviert das bisherige.
- **Zugriff.** Ein HttpOnly-Cookie enthält das Token der [Cockpit-Sitzung](src/features/auth/actions.ts). Für [Familien](src/features/auth/family-access.ts) prüft der Server das Lagerpasswort gegen einen scrypt-Hash.

[Architekturentscheidungen](docs/entscheidungen.md) · [Betriebshandbuch](docs/betrieb.md) · [Backlog](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog)

## Lokal entwickeln

Mit **Node.js 26 und npm** kannst du direkt den Code prüfen. Die Unit-Tests brauchen keine Datenbank.

```sh
git clone https://github.com/marcstae/fitundfun-webseite.git
cd fitundfun-webseite
npm audit --include=dev
npm ci
npm test
```

Für die Website brauchst du ausserdem OpenSSL und [PocketBase](https://ganigeorgiev.com/pocketbase/pocketbase/releases) in der [Version aus dem Dockerfile](pb/Dockerfile). Lege die ausführbare Datei für dein System unter `.pb-local/pocketbase` ab.

<details>
<summary><strong>Website und Cockpit mit Beispieldaten ausprobieren</strong></summary>

Die [Demo](tests/umgebung.sh) erstellt eine eigene Datenbank mit lokalen PDF-Platzhaltern und Testkonten. Du brauchst Bash, Python ab 3.12, die SQLite-Kommandozeile, curl, lsof und die freien Ports 3100 und 8091.

```bash
mkdir -p .test
S=$(mktemp -d "$PWD/.test/demo.XXXXXXXX")
TEST_DIR="$S" TEST_DATEN=synthetisch bash tests/umgebung.sh
```

- **[Website](http://localhost:3100)** – Öffne ein Dokument mit Schloss. Das Lagerpasswort steht in `$S/lager-pw`.
- **[Cockpit](http://localhost:3100/admin)** – Melde dich mit `test-cockpit@example.invalid` und dem Passwort aus `$S/ed-pw` an. Für die Screenshots wurden weitere Lager und Statistiken ergänzt.

Beende beide Server im selben Terminal. Lösche danach nur das erzeugte Demo-Verzeichnis. Es enthält Zugangsdaten und Logs.

```bash
source tests/prozesse.sh
stoppe_server next 3100
stoppe_server pb 8091
echo "$S"
```

</details>

<details>
<summary><strong>Mit eigener Datenbank und automatischem Neuladen entwickeln</strong></summary>

Lege in einer frischen Arbeitskopie die lokale Konfiguration an. Falls `.env.local` bereits existiert, ergänze fehlende Werte von Hand und behalte die Schlüssel.

```sh
(
  umask 077
  set -C
  cat > .env.local <<ENV
SITE_URL=http://localhost:3000
NEXT_PUBLIC_PB_URL=http://127.0.0.1:8090
WEB_INTERNAL_URL=http://localhost:3000
ADMIN_EMAIL=leitung@example.invalid
ADMIN_PASSWORD=$(openssl rand -hex 16)
FAMILY_ACCESS_SECRET=$(openssl rand -hex 32)
REVALIDATE_SECRET=$(openssl rand -hex 32)
ENV
)
```

**Terminal 1** startet PocketBase. Beim ersten Start versucht Migration 17, die Lagerdokumente von Jimdo zu laden. Behandle die Datenbank deshalb vertraulich. Für einen Lauf ohne diesen Import eignet sich die Demo oben.

```sh
set -a
. ./.env.local
set +a
.pb-local/pocketbase serve --http=127.0.0.1:8090 \
  --dir=.pb-local/dev-data --migrationsDir=pb/pb_migrations \
  --hooksDir=pb/pb_hooks --automigrate=false
```

**Terminal 2** startet Next.js mit `npm run dev -- --hostname 127.0.0.1`. Öffne [localhost:3000](http://localhost:3000) oder das [lokale Cockpit](http://localhost:3000/admin). Melde dich mit `ADMIN_EMAIL` und `ADMIN_PASSWORD` aus `.env.local` an und ändere das Startpasswort.

</details>

## Tests und Build

[![CI auf main](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml)

Die [CI](.github/workflows/ci.yml) vergleicht für jeden Pull Request die Metadaten und SHA-256-Prüfsummen der Dokumente vor und nach der Migration ab Schema 44. In Chrome prüft sie unter anderem, ob der Zurück-Knopf ungespeicherte Eingaben schützt.

```sh
npm run typecheck
npm run lint
npm test
npm run build
bash tests/deploy-aufraeumen.sh
E2E=1 bash tests/integration.sh
```

Beende vor dem Integrationstest die Demo. Beide verwenden dieselben Ports. Für die Browserläufe brauchst du zusätzlich Chrome. Andere Programmpfade kannst du über `CHROME` und `PB_BIN` setzen. **Beim Produktionsbuild muss `E2E` fehlen**, da es zusätzliche Testseiten aktiviert.

<details>
<summary><strong>Statistik, Backups und Wiederherstellung testen</strong></summary>

Der [Gesamtlauf](tests/alle.sh) verändert Daten und spielt Backups ein. Mit Beispieldaten lässt er sich so starten.

```sh
TEST_DATEN=synthetisch bash tests/alle.sh
```

Für den Test mit einer entpackten Datenkopie verwende `bash tests/alle.sh`. Standard ist `.pb-local/pb_data`. Über `TEST_DATEN` kannst du einen anderen Kopiepfad angeben. Verwende dafür niemals das laufende Datenverzeichnis.

Entferne nach der Auswertung das Verzeichnis des jeweiligen Testlaufs unter `.test/`. Es enthält Zugangsdaten, Logs und Screenshots.

</details>

## Betrieb

Website und Cockpit laufen mit PocketBase auf einem Heimserver. Ein Cloudflare Tunnel verbindet ihn mit [fitund.fun](https://fitund.fun). Vor jedem Deploy sichert [das Skript](scripts/deploy.sh) die Datenbank samt Dateien und vergleicht den Datenstand nach dem Start.

[Installation](docs/betrieb.md#installation) · [Deploy](docs/betrieb.md#deploy) · [Sicherungen](docs/betrieb.md#sicherungen) · [Wiederherstellung](docs/betrieb.md#wiederherstellung) · [Fehlersuche](docs/betrieb.md#5-stolpersteine)

## Wartung

Änderungen laufen über einen Branch und einen Pull Request. Nach erfolgreicher CI übernimmt der Inhaber den Merge. [Dependabot](.github/dependabot.yml) prüft npm-Pakete und GitHub Actions.

<details>
<summary><strong>Versionen, Migrationen und App-Icons pflegen</strong></summary>

- **TypeScript** prüft mit Version 7 über `@typescript/native`. Der Paketname `typescript` verweist für typescript-eslint vorerst auf Version 6. Die Ausnahme ist in [#21](https://github.com/marcstae/fitundfun-webseite/issues/21) dokumentiert.
- **ESLint 10** läuft mit den Standardeinstellungen von npm. Bei `npm ci` warnen die Versionsangaben von `eslint-plugin-react`, `eslint-plugin-import` und `eslint-plugin-jsx-a11y`. Die [Vergleichstests](docs/entscheidungen.md#e-37-lint-prüfung-parallel-ausführen) dokumentieren den Wechsel.
- **Next.js** liefert die zur installierten Version passenden Anleitungen unter `node_modules/next/dist/docs/`. Vor Änderungen dort nachlesen.
- **PocketBase** im [Dockerfile](pb/Dockerfile) samt beiden SHA-256-Prüfsummen aktualisieren. Schemaänderungen als neue [Migration](pb/pb_migrations) anhängen.
- **App-Icons** in [favicon.svg](docs/favicon.svg) ändern und mit `node scripts/favicon.mjs` neu erzeugen.

</details>
