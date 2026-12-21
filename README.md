# fit&fun Familienlager Brigels

[**fitund.fun**](https://fitund.fun) · [Cockpit](https://fitund.fun/admin) · [Betriebshandbuch](docs/betrieb.md) · [Architekturentscheidungen](docs/entscheidungen.md) · [Backlog](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog)

Vom Anmeldeformular bis zur Packliste finden Familien hier alles für ihre Skiwoche in Brigels. Für Zimmerpläne, Kontaktangaben und Fotos genügt ein gemeinsames Lagerpasswort. Ersetzt die Lagerleitung eine Datei, führt der Link aus der ersten Mail direkt zur neuen Version.

[![Startseite mit dem Panorama von Brigels und Dokumente auf dem Handy, mit Beispieldaten](docs/screenshot-website.webp)](docs/screenshot-website.webp)

**Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PocketBase · SQLite**

<details>
<summary><strong>Cockpit und Statistik ansehen</strong></summary>

Die Übersicht zeigt, welches Lager online ist und was im nächsten Entwurf noch fehlt. In der Statistik sieht die Lagerleitung unter anderem, wie oft Familien ein Dokument heruntergeladen haben. Alle Screenshots zeigen Beispieldaten.

[![Cockpit mit aktivem Lager und Entwurf für das Folgejahr](docs/screenshot-cockpit.webp)](docs/screenshot-cockpit.webp)

[![Statistik mit Besucherzahlen, Downloads und Freischaltungen über 30 Tage](docs/screenshot-statistik.webp)](docs/screenshot-statistik.webp)

</details>

<details>
<summary><strong>Ein Lager veröffentlichen und Dokumente teilen</strong></summary>

1. Im Cockpit unter **Lager** einen Entwurf anlegen, Reisedaten eintragen und Dokumente hinzufügen. Neue Dokumente sind standardmässig geschützt. Zimmerpläne und Teilnehmerlisten auf **Nur mit Lagerpasswort** belassen.
2. Unter **Konto** das Lagerpasswort prüfen. Ein neues Passwort beendet bestehende Freischaltungen.
3. Die Vorschau öffnen und das Lager veröffentlichen. PocketBase archiviert dabei das bisherige Lager und speichert das neue samt Fotoalbum in einer Transaktion.
4. Am Dokument **Link kopieren** wählen. Für Korrekturen die Datei im selben Eintrag ersetzen. Löschen und Neuanlegen macht den verschickten Link ungültig.

</details>

<details>
<summary><strong>Lokal entwickeln</strong></summary>

Du brauchst Node.js 26, npm, OpenSSL und die ausführbare Datei `.pb-local/pocketbase` in der [Version aus dem Dockerfile](pb/Dockerfile). In einer frischen Arbeitskopie die lokale Konfiguration erzeugen. Eine vorhandene `.env.local` von Hand ergänzen und die Schlüssel behalten.

```sh
npm ci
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

**Terminal 1** startet PocketBase. Die erste Migration des Jimdo-Archivs lädt Dateien aus dem Netz. Der Integrationstest unten verwendet lokale Beispiel-PDFs.

```sh
set -a
. ./.env.local
set +a
.pb-local/pocketbase serve --http=127.0.0.1:8090 \
  --dir=.pb-local/dev-data --migrationsDir=pb/pb_migrations \
  --hooksDir=pb/pb_hooks --automigrate=false
```

**Terminal 2** startet die Website mit `npm run dev`. Öffne [localhost:3000](http://localhost:3000) oder das [lokale Cockpit](http://localhost:3000/admin). Verwende beim ersten Login `ADMIN_EMAIL` und `ADMIN_PASSWORD` aus `.env.local` und ändere das Passwort im Cockpit.

</details>

<details>
<summary><strong>Tests und Build</strong></summary>

| Prüfung | Befehl |
| --- | --- |
| Typen, Lint und Unit-Tests | `npm run typecheck && npm run lint && npm test` |
| Sicherheitsprüfung aller npm-Pakete und Produktionsbuild | `npm audit --include=dev && npm run build` |
| Aufbewahrung der Deploy-Kopien | `bash tests/deploy-aufraeumen.sh` |
| Migration, Zugriffsrechte, Website und Speicherschutz mit Beispieldaten | `E2E=1 bash tests/integration.sh` |
| Gesamtlauf inklusive Statistik und Wiederherstellung auf einer Datenkopie | `bash tests/alle.sh` |

Die [CI](.github/workflows/ci.yml) vergleicht bei der Migration ab Schema 44 Metadaten und SHA-256-Prüfsummen. `E2E=1` aktiviert zusätzliche Testseiten und muss beim Produktionsbuild fehlen.

Für Browserläufe brauchst du Chrome, Bash, Python ab 3.12, SQLite CLI, curl, OpenSSL, lsof und die freien Ports 3100 und 8091. Andere Programmpfade lassen sich über `CHROME` und `PB_BIN` setzen.

**Nur mit Datenkopie ausführen.** `tests/alle.sh` testet auch Schreibzugriffe und das Einspielen von Backups. Lege eine entpackte Kopie unter `.pb-local/pb_data` ab oder setze `TEST_DATEN` auf den Kopiepfad. Lösche das jeweilige [Testverzeichnis](tests/umgebung.sh) unter `.test/` nach der Auswertung. Es enthält Zugangsdaten, Logs und Screenshots.

</details>

<details>
<summary><strong>Architektur und Datenschutz</strong></summary>

- **Aufbau** der Website und des Cockpits nach [Fachbereichen](src/features). Dort liegen Abfragen, Aktionen, Oberfläche und Tests beieinander. Die [Next.js-Routen](src/app) setzen die Seiten zusammen. [Gemeinsame Komponenten](src/components) und [Hilfsfunktionen](src/lib) bleiben unabhängig. [PocketBase](pb/pb_hooks/cockpit.pb.js) bündelt zusammengehörige Schreibvorgänge in Transaktionen.
- **Zugriff** erfolgt für die Lagerleitung über ein [HttpOnly-Sitzungscookie](src/features/auth/admin-auth.ts). Für Familien prüft der Server das [Lagerpasswort](src/features/auth/family-access.ts) gegen einen scrypt-Hash. Bei jedem [Download](src/app/api/download) entscheidet der aktuelle Schutzstatus, auch bei alten Links über `dokumente_intern`.
- **Statistik** erfasst [Aufrufe und Downloads](src/features/statistik) ohne eigene Cookies. Sie speichert unter anderem IP-Adresse, Besucher-Hash, Browserkennung, Ort und Netz. Beim Saisonwechsel am 1. Oktober löscht PocketBase das alte Saison-Salz und die bisherigen IP-Adressen. Die weitere Aufbewahrung steuert die Lagerleitung im Cockpit.

</details>

<details>
<summary><strong>Betrieb, Installation und Wiederherstellung</strong></summary>

### Installation

1. Auf dem Linux-Server [Compose](docker-compose.yml) und [Cloudflare Tunnel](docs/betrieb.md) prüfen. [`.env.example`](.env.example) als `.env` mit Dateirechten `600` anlegen. Adressen und erstes Administratorkonto eintragen.
2. Für `FAMILY_ACCESS_SECRET` und `REVALIDATE_SECRET` jeweils separat `openssl rand -hex 32` ausführen. Den Familienschlüssel getrennt vom Datenbackup sichern. Für `PB_DATA_DIR`, `BACKUP_DIR` und `DEPLOY_BACKUP_DIR` getrennte Verzeichnisse verwenden.
3. `docker compose up -d --build --wait` ausführen, das Startpasswort ändern und unter **Konto** das Lagerpasswort setzen.

### Deploy

Vor dem ersten Einsatz von [deploy.sh](scripts/deploy.sh) den laufenden Commit mit `git tag deployed <commit>` markieren. Nach erfolgreicher CI und Merge sicherstellen, dass niemand im Cockpit speichert. Auf dem Server `bash scripts/deploy.sh` ausführen.

**Wechsel von Schema 44 auf 46** – Vorher `FAMILY_ACCESS_SECRET` separat sichern. Migration 45 führt Dokumente zusammen, Migration 46 verschlüsselt den Anzeigewert des Lagerpassworts. Der Datenvergleich meldet Abweichungen und das Skript endet mit Fehlerstatus, obwohl die neue Version bereits läuft. Vor weiteren Schreibzugriffen [die Änderungen prüfen](docs/betrieb.md#deploy-und-wiederherstellung-ab-migration-45).

```sh
python3 scripts/dokumente_pruefen.py "$KOPIE_VORHER" "$PB_DATA_DIR"
```

`KOPIE_VORHER` bezeichnet den Kopiepfad im Deploy-Log, `PB_DATA_DIR` das aktuelle Datenverzeichnis. Nach erfolgreicher Prüfung die öffentliche Website mit `bash tests/produktion.sh` testen.

### Wiederherstellung

- **Inhalte** im Cockpit unter **Backups** aus einem Zip wiederherstellen. PocketBase sichert vorher den aktuellen Stand. Danach gilt das Lagerpasswort aus dem Backup, und alle Familien geben es einmal neu ein. Wurde es seither geändert, unter **Konto** wieder das neue setzen.
- **Deployment zurücknehmen** – Schreibzugriffe stoppen, aktuellen Stand sichern und PocketBase anhalten. Die Deploy-Kopie und den dazugehörigen Code gemeinsam wiederherstellen. Nach dem Neustart den Tag `deployed` auf den laufenden Commit setzen. Eine Kopie von Hand meldet die Familien nicht ab: Wurde das Lagerpasswort seither geändert, danach ein neues setzen.
- **Zugang verloren** – Über die Serverkonsole ein temporäres PocketBase-Superuser-Konto anlegen. Das Dashboard über einen SSH-Tunnel öffnen, in `users` ein temporäres Passwort setzen und `muss_passwort_aendern` aktivieren. Das Superuser-Konto anschliessend löschen.

</details>

<details>
<summary><strong>Wartung</strong></summary>

- Schemaänderungen als neue [Migration](pb/pb_migrations) anhängen. Vor Next.js-Änderungen die mitgelieferten Anleitungen unter `node_modules/next/dist/docs/` lesen.
- [Dependabot](.github/dependabot.yml) betreut npm und GitHub Actions. Für [TypeScript](https://github.com/marcstae/fitundfun-webseite/issues/21) gilt vorübergehend eine Ausnahme. Bei PocketBase-Updates Version und beide SHA-256-Prüfsummen im [Dockerfile](pb/Dockerfile) aktualisieren.
- Bei ESLint 10 warnt `npm ci` derzeit wegen der Versionsangaben von `eslint-plugin-react`, `eslint-plugin-import` und `eslint-plugin-jsx-a11y`. [Next.js unterstützt ESLint 10](https://nextjs.org/docs/app/api-reference/config/eslint). Die Installation und `npm run lint` funktionieren mit den Standardeinstellungen von npm.
- Für die App-Icons [favicon.svg](docs/favicon.svg) bearbeiten und `node scripts/favicon.mjs` ausführen.

</details>
