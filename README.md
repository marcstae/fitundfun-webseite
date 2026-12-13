# fit&fun Familienlager Brigels

[**Website öffnen**](https://fitund.fun) · [Cockpit](https://fitund.fun/admin) · [Betriebshandbuch](docs/betrieb.md) · [Architekturentscheidungen](docs/entscheidungen.md) · [Backlog](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog)

[![CI auf main](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml)

Familien finden auf [fitund.fun](https://fitund.fun) das Programm, die Anmeldung, die Anreise und die Fotos ihres Skilagers. Die Lagerleitung pflegt jedes Lager im Cockpit. Ersetzt sie etwa den Zimmerplan, führt der Link aus der ursprünglichen Mail direkt zur neuen Fassung.

![Startseite, Navigation und Dokumente des aktuellen Lagers auf dem Handy](docs/screenshots-handy.webp)

[Ein Lager veröffentlichen](#ein-lager-veröffentlichen) · [Lokal entwickeln](#lokal-entwickeln) · [Tests](#tests) · [Architektur](#architektur) · [Betrieb](#betrieb)

## Ein Lager veröffentlichen

1. Unter **Lager** einen Entwurf mit Jahr und Reisedaten anlegen. Die Vorschau ist nur für die angemeldete Lagerleitung sichtbar.
2. Programm, Dokumente und Fotoalbum ergänzen. Neue Dokumente sind standardmässig geschützt. Teilnehmerlisten und Zimmerpläne auf **Nur mit Lagerpasswort** belassen.
3. Unter **Konto** prüfen, ob ein Lagerpasswort gesetzt ist. Es schaltet auch das Fotoalbum und geschützte Kontaktangaben frei.
4. Den Entwurf veröffentlichen. PocketBase archiviert das bisher aktive Lager und speichert das neue Lager samt Fotoalbum in einer Transaktion. Scheitert ein Schritt, bleibt der bisherige Stand erhalten.
5. Beim Dokument **Link kopieren** wählen. Für spätere Korrekturen das bestehende Dokument bearbeiten und die Datei ersetzen. Löschen und neu anlegen erzeugt eine neue ID und bricht den verschickten Link.

Wer einen geschützten Link öffnet, gelangt nach der Passworteingabe direkt zur Datei. Die Freischaltung gilt pro Browser bis zu 400 Tage und verlängert sich bei geschützten Downloads. Ein neues Lagerpasswort beendet bestehende Freischaltungen. Wer dasselbe Passwort erneut speichert, erhält die bisherigen Freischaltungen.

<p>
  <img src="docs/screenshot-cockpit.webp" width="49%" alt="Cockpit mit Entwurf und aktivem Lager">
  <img src="docs/screenshot-statistik.webp" width="49%" alt="Besuche und Downloads in der Statistik mit Beispieldaten">
</p>

## Lokal entwickeln

Die Website verwendet Next.js 16, React 19, TypeScript und Tailwind CSS 4. PocketBase verwaltet Konten, SQLite und Dateien. Für die folgenden Befehle brauchst du Node.js 26, npm und OpenSSL. Lege die ausführbare PocketBase-Datei für dein System unter `.pb-local/pocketbase` ab. Die verwendete Version steht im [PocketBase-Dockerfile](pb/Dockerfile).

### Erster Start

Im Projektverzeichnis einer frischen Arbeitskopie ausführen. Falls bereits eine `.env.local` existiert, die Werte dort ergänzen und vorhandene Schlüssel beibehalten.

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

**Terminal 1** startet PocketBase mit einer eigenen Entwicklungsdatenbank. Beim ersten Start laufen die Migrationen. Der historische Jimdo-Import versucht dabei, Dokumente aus dem Netz zu laden. Für Tests mit lokalen Beispieldateien genügt der [Integrationstest](#tests).

```sh
set -a
. ./.env.local
set +a
.pb-local/pocketbase serve --http=127.0.0.1:8090 \
  --dir=.pb-local/dev-data --migrationsDir=pb/pb_migrations \
  --hooksDir=pb/pb_hooks --automigrate=false
```

**Terminal 2** startet Next.js. Es liest dieselbe `.env.local` automatisch.

```sh
npm run dev
```

Öffne [localhost:3000](http://localhost:3000) oder [das lokale Cockpit](http://localhost:3000/admin). Melde dich mit `ADMIN_EMAIL` und `ADMIN_PASSWORD` aus der lokalen Datei an. Beim ersten Login verlangt das Cockpit ein eigenes Passwort. Spätere Änderungen der Startwerte setzen das Konto nicht zurück.

## Tests

| Was du prüfen willst | Befehl |
| --- | --- |
| Typen, Lint und Unit-Tests | `npm run typecheck && npm run lint && npm test` |
| Produktionsbuild | `npm run build` |
| Laufzeitpakete auf bekannte Schwachstellen | `npm audit --omit=dev` |
| Aufbewahrung von Deploy-Kopien und Fehler beim Datenvergleich | `bash tests/deploy-aufraeumen.sh` |
| Neuinstallation, Migrationen, Zugriffsrechte, Website und Speicherschutz | `E2E=1 bash tests/integration.sh` |
| Gesamtlauf mit Datenkopie, Statistik, Grafiken und Backup-Restore | `bash tests/alle.sh` |

Die [CI](.github/workflows/ci.yml) verwendet lokale Beispiel-PDFs und temporäre Konten. Der Integrationstest baut zuerst Schema 44 auf und vergleicht nach der Migration Metadaten und SHA-256-Prüfsummen der Dokumente. `E2E=1` nimmt die speziellen Seiten für den Speicherschutz in den Testbuild auf. Für den Produktivbuild muss die Variable fehlen.

Für die Browserläufe brauchst du Chrome, Bash, Python 3.12 oder neuer, SQLite CLI, curl, OpenSSL und lsof. Über `CHROME` und `PB_BIN` kannst du andere Programmpfade angeben. Die Testserver belegen lokal die Ports 3100 und 8091 und stoppen am Ende des Laufs. Mit `--ohne-build` lässt sich ein passender, aktueller Build wiederverwenden.

> [!WARNING]
> Die Tests verändern Inhalte und stellen Backups wieder her. Verwende für `tests/alle.sh` eine entpackte **Datenkopie** unter `.pb-local/pb_data` oder setze `TEST_DATEN` auf deren Verzeichnis. Die [Testumgebung](tests/umgebung.sh) legt unter `.test/` für jeden Lauf eine Arbeitskopie mit Zugangsdaten, Logs und Screenshots an. Lösche sie nach der Auswertung.

## Architektur

```mermaid
flowchart LR
  Browser["Familien und Lagerleitung"] -->|HTTPS| Tunnel["Cloudflare Tunnel"]
  Tunnel -->|fitund.fun| Web["Next.js"]
  Tunnel -->|api.fitund.fun| PB["PocketBase"]
  Web -->|intern| PB
  PB --> Daten[("SQLite und Dateien")]
  PB --> Backups[("Backup-Zips")]
  Web -->|Schneehöhe| SLF["SLF-Messnetz"]
```

| Bereich | Einstieg in den Code |
| --- | --- |
| Öffentliche Seiten und Cockpit | [Routen](src/app), [Komponenten](src/components) und [öffentliche Abfragen](src/lib/data.ts) |
| Anmeldung und Berechtigungen | [Server Actions](src/features/auth/actions.ts), [Sitzungsprüfung](src/lib/admin-auth.ts) und [Cockpit-API](src/app/api/cockpit) |
| Lager, Dokumente und Kontakte | [Lager](src/features/lager), [Dokumentlinks](src/features/dokumente), [Inhalte](src/features/inhalte) und [Transaktionen](pb/pb_hooks/cockpit.pb.js) |
| Familienzugang | [Passwortprüfung und Freischaltung](src/lib/family-access.ts) und [Download-Route](src/app/api/download) |
| Statistik | [Erfassung und Auswertung](src/features/statistik) und [SQL-Abfragen](pb/pb_hooks/statistik.js) |
| Sicherung und Wiederherstellung | [Backup-Verwaltung](src/features/backups) und [PocketBase-Hooks](pb/pb_hooks/backup.pb.js) |

### Wer darf was lesen?

**Familien** brauchen kein eigenes Konto. Next.js prüft das Lagerpasswort gegen einen scrypt-Hash und setzt ein signiertes Cookie. Bei jedem Download entscheidet der aktuelle Datensatz über den Zugriff. Die URL-Präfixe `dokumente` und `dokumente_intern` bleiben für alte Links gültig. Beide führen zur Sammlung `dokumente` mit dem Schutzfeld `sensibel`.

**Die Lagerleitung** meldet sich über den Webserver an. Das Sitzungstoken liegt in einem HttpOnly-Cookie. Next.js lässt PocketBase die Sitzung bestätigen und begrenzt die erlaubten Schreibvorgänge. Nach dem Speichern verwirft Next.js den Seitencache. Für die Anzeige im Cockpit gibt es zusätzlich zum Hash eine verschlüsselte Kopie des Lagerpassworts.

**Die Statistik** erfasst Seitenaufrufe und Downloads auch aus direkt geöffneten Mail-Links. Sie verwendet keine eigenen Cookies. Gespeichert werden unter anderem Besucher-Hash, IP-Adresse, Browserkennung, Ort und Netz. Die Saison läuft vom 1. Oktober bis zum 30. September. Beim Wechsel löscht PocketBase das alte Saison-Salz und die IP-Adressen vergangener Saisons. Die übrige Aufbewahrung steuert die Lagerleitung im Cockpit. Hintergründe stehen in [E-17 bis E-19](docs/entscheidungen.md).

## Betrieb

### Installation

Die [Compose-Konfiguration](docker-compose.yml) ist für einen Linux-Server mit Docker-Bridge und Cloudflare Tunnel ausgelegt. Prüfe die Portbindungen in der Compose-Datei und die Cloudflare-Einstellungen im [Betriebshandbuch](docs/betrieb.md).

1. [`.env.example`](.env.example) als `.env` mit Dateirechten `600` anlegen. Für `FAMILY_ACCESS_SECRET` und `REVALIDATE_SECRET` jeweils separat `openssl rand -hex 32` ausführen. Den Familienschlüssel getrennt vom Datenbackup sichern.
2. `ADMIN_EMAIL` und `ADMIN_PASSWORD` für das erste Konto setzen. `SITE_URL`, `NEXT_PUBLIC_PB_URL` und `PB_ORIGINS` auf die öffentlichen HTTPS-Adressen abstimmen. Änderungen der Build-Variablen erfordern einen neuen Web-Build.
3. Für `PB_DATA_DIR`, `BACKUP_DIR` und `DEPLOY_BACKUP_DIR` getrennte Verzeichnisse wählen. Die täglichen Backups möglichst auf einem anderen Datenträger speichern.
4. `docker compose up -d --build --wait` ausführen. Im Cockpit das Startpasswort ändern und unter **Konto** das Lagerpasswort setzen.

### Deploy

Der Inhaber führt den Pull Request nach erfolgreicher CI zusammen. Vor dem ersten Einsatz von [`scripts/deploy.sh`](scripts/deploy.sh) auf dem Server den laufenden Commit mit `git tag deployed <commit>` markieren. Prüfe vor jedem Deploy, dass gerade niemand im Cockpit speichert.

```sh
bash scripts/deploy.sh
```

Das Skript baut die Images, stoppt PocketBase für die Datenkopie und startet die Container. Anschliessend vergleicht es den [Datenstand](scripts/datenstand.py) und erneuert den Cache. Nach erfolgreicher Prüfung bleiben standardmässig die fünf neuesten Deploy-Kopien sowie alle mit einer Datei `BEHALTEN` markierten Kopien erhalten.

> [!IMPORTANT]
> **Beim Wechsel von Schema 44 auf 46 meldet der Datenvergleich erwartete Unterschiede.** Migration 45 führt die Dokumente zusammen, Migration 46 verschlüsselt den Anzeigewert des Lagerpassworts. Bei einem abweichenden Vergleich läuft die neue Version bereits. Das Skript endet mit Fehlerstatus und behält alle Kopien. Prüfe die Änderungen vor weiteren Schreibzugriffen gemäss [Betriebshandbuch](docs/betrieb.md#deploy-und-wiederherstellung-ab-migration-45).

Setze `KOPIE_VORHER` auf den im Deploy-Log genannten Backup-Pfad und `PB_DATA_DIR` auf das aktuelle Datenverzeichnis.

```sh
python3 scripts/dokumente_pruefen.py "$KOPIE_VORHER" "$PB_DATA_DIR"
```

Nach der Datenprüfung kontrolliert `bash tests/produktion.sh` die öffentliche Website, DNS, Weiterleitungen, Sicherheitsheader und Dokumentlinks. Das Skript verwendet für Downloads nur HEAD-Anfragen.

### Wiederherstellung

- **Inhalte zurückholen** – Unter **Backups** ein Zip auswählen oder hochladen. Vor der Wiederherstellung legt PocketBase ein Sicherheitsbackup an. Den Zeitplan der täglichen Sicherung kann die Lagerleitung dort ändern.
- **Deployment zurücknehmen** – Schreibzugriffe stoppen und den aktuellen Stand sichern. PocketBase anhalten, die passende Deploy-Kopie und den dazugehörigen früheren Code gemeinsam wiederherstellen. Nach dem Neustart den Tag `deployed` auf den tatsächlich laufenden Commit setzen.
- **Server neu aufsetzen** – Das Backup-Zip vor dem ersten Start in ein leeres `PB_DATA_DIR` entpacken. Mit dem bisherigen `FAMILY_ACCESS_SECRET` bleibt der Anzeigewert des Lagerpassworts lesbar. Bei einem Schlüsselwechsel funktioniert die Prüfung über den Hash weiterhin. Für die Anzeige das bekannte Passwort erneut speichern.

<details>
<summary>Wenn die Lagerleitung den Zugang verliert</summary>

Über die Serverkonsole ein temporäres PocketBase-Superuser-Konto anlegen. Das PocketBase-Dashboard unter `/_/` über einen SSH-Tunnel öffnen. In `users` für die betroffene Person ein temporäres Passwort setzen und `muss_passwort_aendern` aktivieren. Anschliessend das temporäre Superuser-Konto löschen. Für den normalen Betrieb genügt die Rolle `editor`.

</details>

### Wartung

- Schemaänderungen als neue [Migration](pb/pb_migrations) anhängen. Bereits ausgeführte Migrationen bleiben unverändert.
- Vor Next.js-Änderungen die mitgelieferte Dokumentation unter `node_modules/next/dist/docs/` lesen.
- [Dependabot](.github/dependabot.yml) betreut npm und GitHub Actions. PocketBase separat prüfen und bei einem Update Version und beide SHA-256-Prüfsummen im [Dockerfile](pb/Dockerfile) aktualisieren.
- Die Übergangslösungen für [TypeScript](https://github.com/marcstae/fitundfun-webseite/issues/21) und [ESLint](https://github.com/marcstae/fitundfun-webseite/issues/22) sind im Backlog dokumentiert.
- Für die App-Icons [`docs/favicon.svg`](docs/favicon.svg) bearbeiten und `node scripts/favicon.mjs` ausführen.
