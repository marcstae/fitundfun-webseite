# Entwickeln, testen und warten

Die [Demo im README](../README.md#demo-starten) zeigt Website und Cockpit mit Beispieldaten. Hier geht es um die Arbeit am Code. Wie die Teile zusammenspielen, steht im [Aufbau](aufbau.md), alles zum Server im [Betriebshandbuch](betrieb.md).

## Demo beenden

Beende beide Server im selben Terminal. Lösche danach nur das angezeigte Verzeichnis. Es enthält Zugangsdaten und Logs.

```bash
source tests/prozesse.sh && stoppe_server next 3100 && stoppe_server pb 8091
echo "$S"
```

## Code prüfen

Mit **Node.js 26 und npm** kannst du direkt loslegen. Die Unit-Tests brauchen keine Datenbank.

```sh
npm audit --include=dev
npm ci
npm test
```

## Mit eigener Datenbank entwickeln

Du brauchst OpenSSL und [PocketBase](https://ganigeorgiev.com/pocketbase/pocketbase/releases) in der [Version aus dem Dockerfile](../pb/Dockerfile) unter `.pb-local/pocketbase`.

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

**Terminal 1** startet PocketBase. Beim ersten Start versucht Migration 17, die Lagerdokumente von Jimdo zu laden. Behandle die Datenbank deshalb vertraulich. Für einen Lauf ohne diesen Import eignet sich die [Demo](../README.md#demo-starten).

```sh
set -a
. ./.env.local
set +a
.pb-local/pocketbase serve --http=127.0.0.1:8090 \
  --dir=.pb-local/dev-data --migrationsDir=pb/pb_migrations \
  --hooksDir=pb/pb_hooks --automigrate=false
```

**Terminal 2** startet Next.js mit `npm run dev -- --hostname 127.0.0.1`. Öffne [localhost:3000](http://localhost:3000) oder das [lokale Cockpit](http://localhost:3000/admin). Melde dich mit `ADMIN_EMAIL` und `ADMIN_PASSWORD` aus `.env.local` an und ändere das Startpasswort.

## Tests und Build

[![CI auf main](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml)

Die [CI](../.github/workflows/ci.yml) vergleicht für jeden Pull Request die Metadaten und SHA-256-Prüfsummen der Dokumente vor und nach der Migration ab Schema 44. In Chrome prüft sie unter anderem, ob der Zurück-Knopf ungespeicherte Eingaben schützt.

```sh
npm run typecheck
npm run lint
npm test
npm run build
bash tests/deploy-aufraeumen.sh
E2E=1 bash tests/integration.sh
```

Beende vor dem Integrationstest die Demo. Beide verwenden dieselben Ports. Für die Browserläufe brauchst du zusätzlich Chrome. Andere Programmpfade kannst du über `CHROME` und `PB_BIN` setzen. **Beim Produktionsbuild muss `E2E` fehlen**, da es zusätzliche Testseiten aktiviert.

### Statistik, Backups und Wiederherstellung testen

Der [Gesamtlauf](../tests/alle.sh) verändert Daten und spielt Backups ein. Mit Beispieldaten lässt er sich so starten.

```sh
TEST_DATEN=synthetisch bash tests/alle.sh
```

Für den Test mit einer entpackten Datenkopie verwende `bash tests/alle.sh`. Standard ist `.pb-local/pb_data`. Über `TEST_DATEN` kannst du einen anderen Kopiepfad angeben. Verwende dafür niemals das laufende Datenverzeichnis.

Entferne nach der Auswertung das Verzeichnis des jeweiligen Testlaufs unter `.test/`. Es enthält Zugangsdaten, Logs und Screenshots.

## Wartung

Änderungen laufen über einen Branch und einen Pull Request. Nach erfolgreicher CI übernimmt der Inhaber den Merge. [Dependabot](../.github/dependabot.yml) prüft npm-Pakete und GitHub Actions.

- **TypeScript** prüft mit Version 7 über `@typescript/native`. Der Paketname `typescript` verweist für typescript-eslint vorerst auf Version 6. Die Ausnahme ist in [#21](https://github.com/marcstae/fitundfun-webseite/issues/21) dokumentiert.
- **ESLint 10** läuft mit den Standardeinstellungen von npm. Bei `npm ci` warnen die Versionsangaben von `eslint-plugin-react`, `eslint-plugin-import` und `eslint-plugin-jsx-a11y`. Die [Vergleichstests](entscheidungen.md#e-37-lint-prüfung-parallel-ausführen) dokumentieren den Wechsel.
- **Next.js** liefert die zur installierten Version passenden Anleitungen unter `node_modules/next/dist/docs/`. Vor Änderungen dort nachlesen.
- **PocketBase** im [Dockerfile](../pb/Dockerfile) samt beiden SHA-256-Prüfsummen aktualisieren. Schemaänderungen als neue [Migration](../pb/pb_migrations) anhängen.
- **App-Icons** in [favicon.svg](favicon.svg) ändern und mit `node scripts/favicon.mjs` neu erzeugen.
- **Bilder im README** zeigen die Demo mit erfundenen Familien. Jedes gibt es für Tag und Nacht (`-nacht`), dazu ein Standbild der Animation für reduzierte Bewegung. `bilder/architektur.svg` enthält beide Fassungen und die Schrift Fredoka, Texte und Farben lassen sich direkt in der Datei ändern.
