<div align="center">

<img src="src/app/icon.png" width="88" alt="">

# fit&fun Website

**Dokumente, Infos und Fotos für ein Familien-Skilager in Brigels.**<br>
Gepflegt von einer Lagerleitung ohne Technikkenntnisse, betrieben auf einem Heimserver hinter einem Cloudflare Tunnel.

[![CI](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcstae/fitundfun-webseite/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PocketBase](https://img.shields.io/badge/PocketBase-0.42-B8DBE4?logo=pocketbase&logoColor=black)
![Docker](https://img.shields.io/badge/Docker_Compose-2496ED?logo=docker&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare_Tunnel-F38020?logo=cloudflare&logoColor=white)

[**Live ansehen**](https://fitund.fun) · [Funktionen](#-funktionen) · [Architektur](#-architektur) · [DevOps](#-devops) · [Betrieb](#-betrieb)

<img src="docs/screenshots-handy.webp" alt="Startseite, Menü und Lagerseite mit Dokumenten auf dem Handy" width="100%">

</div>

Die Website ersetzt eine Jimdo-Seite. Über 100 Dokumente seit 2011 hat eine Datenmigration übernommen. Rund 80 % der Aufrufe kommen vom Handy, darum ist alles mobile-first gebaut: Die Dokumente des aktuellen Lagers sind zwei Fingertipps entfernt.

## ✨ Funktionen

| 👨‍👩‍👧 Für Familien | 🛠️ Für die Lagerleitung (Cockpit) |
|---|---|
| **Dokumente zuerst:** alle PDFs des Lagers auf einer Seite, mit einem Tipp geöffnet | **Übersicht:** Entwurf und aktives Lager im Fokus, fehlende Angaben auf einen Blick |
| **Lagerpasswort einmal pro Gerät:** schaltet geschützte Dokumente, Fotoalbum und Kontaktangaben für 400 Tage frei | **Lager-Lebenszyklus:** Entwurf → veröffentlicht → archiviert; die Datenbank erlaubt nur ein aktives Lager |
| **Links aus Mails bleiben gültig,** auch nach einer neuen Fassung; ohne Passwort erst zur Abfrage, dann direkt zur Datei | **Dokumente:** hochladen, neue Fassung ersetzen, sortieren, Link für Mails kopieren; neue Dokumente sind standardmässig geschützt |
| **Live-Schneehöhe** vom SLF-Messnetz und Countdown «Noch 86-mal schlafen» | **Inhalte:** Kontakte mit eigenen Gruppen und Sichtbarkeit pro Telefon und E-Mail, Lagerhaus, nützliche Links |
| **Kontakt mit Anruf-Links** (E.164), die Pistenrettung immer sichtbar | **Design ohne Code:** Startbild, Video und zwei Akzentfarben mit WCAG-Kontrastprüfung (≥ 4.5:1) |
| **Lagerhaus, Fotos und Video:** Route in Google Maps, Immich-Album, YouTube ohne Cookies | **Nichts geht verloren:** Backups mit Zeitplan, Download und Wiederherstellung; Rückfrage bei ungespeicherten Änderungen, auch beim Zurück-Knopf |

<p align="center"><img src="docs/screenshot-cockpit.webp" alt="Cockpit-Übersicht mit Entwurf und aktivem Lager" width="88%"></p>

## 🧱 Architektur

```mermaid
flowchart TB
  U["Familien und Lagerleitung"] -->|HTTPS| CF["Cloudflare Edge<br/>TLS, Bot-Schutz"]
  CF ---|"Tunnel, vom Server aus aufgebaut"| H
  subgraph H["Heimserver"]
    direction LR
    T["cloudflared"] -->|"172.17.0.1:3843"| W["web: Next.js 16<br/>SSR, Server Actions"]
    T -->|"172.17.0.1:8090"| P["pb: PocketBase 0.42<br/>API, Auth, Dateien"]
    W -->|"intern pb:8090"| P
    P --- D[("pb_data und Backups<br/>SQLite, Uploads, Zip täglich")]
  end
  H -.->|"Schneehöhe, Cache 30 Min."| S["SLF-Messnetz"]
```

Geschütztes verlässt PocketBase nie direkt Richtung Familien: `web` prüft das Lagerpasswort-Cookie und reicht Dateien selbst durch.

```mermaid
sequenceDiagram
  autonumber
  actor F as Familie
  participant W as web (Next.js)
  participant P as PocketBase
  F->>W: Link aus der Mail öffnen
  W->>W: Cookie prüfen (HMAC, Version des Passworts)
  alt noch nicht freigeschaltet
    W-->>F: 303 zur Passwortabfrage des Lagers
    F->>W: Lagerpasswort (Server Action, Limit pro IP)
    W->>P: Hash prüfen (scrypt) über ein internes Konto
    W-->>F: Cookie für 400 Tage, Datei öffnet sich direkt
  end
  W->>P: Datei mit Token des internen Kontos
  P-->>W: PDF
  W-->>F: PDF, ohne PocketBase-URL und Token
```

## 🔄 DevOps

| Praxis | Umsetzung | Wo |
|---|---|---|
| Continuous Integration | Typecheck, Lint, Unit-Tests, `npm audit` der Laufzeitpakete, Build und ein Browser-Test gegen das echte Next.js (headless Chrome über DevTools, ohne Test-Framework). Actions auf Commit-SHA gepinnt, nur Leserechte, zusätzlich jeden Montag. | [`ci.yml`](.github/workflows/ci.yml) |
| Abhängigkeiten | Dependabot wöchentlich für npm (gruppiert) und monatlich für Actions, neue Versionen erst nach 7 Tagen. Majors, die Next.js noch nicht trägt, bewusst ausgeschlossen. | [`dependabot.yml`](.github/dependabot.yml) |
| Container | Multi-Stage-Build mit `output: standalone`, Prozesse ohne Root-Rechte, Healthchecks, Log-Rotation (3 × 50 MB). | [`Dockerfile`](Dockerfile), [`pb/Dockerfile`](pb/Dockerfile) |
| Netzwerk | Ports nur an `127.0.0.1` und die Docker-Bridge gebunden, öffentlich nur über den Cloudflare Tunnel. Die Client-IP fürs Rate-Limit kommt aus `CF-Connecting-IP`. | [`docker-compose.yml`](docker-compose.yml) |
| Schema als Code | Über 30 PocketBase-Migrationen in JavaScript, nur angehängt, nie geändert; darunter die Übernahme von Jimdo. | [`pb/pb_migrations`](pb/pb_migrations) |
| Sicherheit | Zugriffsregeln pro Sammlung, Prüfung des Lagerpassworts über einen scrypt-Hash, signiertes Cookie, Limit von 10 Fehlversuchen pro IP und 50 insgesamt pro Stunde, Sicherheits-Header inklusive CSP. | [`family-access.ts`](src/lib/family-access.ts), [`next.config.mjs`](next.config.mjs) |
| Backup und Wiederherstellung | PocketBase sichert im laufenden Betrieb (`VACUUM INTO`, kein Stopp) täglich um 03:00 Schweizer Zeit in einen eigenen Ordner. Zeitplan, Download, Upload und Wiederherstellung im Cockpit über eigene Hooks mit der Cockpit-Regel statt eines Superusers; vorher entsteht ein Sicherheitsbackup. Eine neue `.env` gleicht der Start-Hook ab, und nach jedem Start (auch nach einer Wiederherstellung) verwirft er den Cache der Website. | [`backup.pb.js`](pb/pb_hooks/backup.pb.js), [`backup-verwaltung.tsx`](src/components/admin/backup-verwaltung.tsx) |
| Statistik | Eigene Zählung ohne Cookies und ohne IP-Adressen: Seitenaufrufe per Beacon, PDF-Downloads auf dem Server (auch direkt aus Mails geöffnete). Besucher als Hash mit einem Salz je Saison in PocketBase, das am 1. Oktober gelöscht wird (bis 8.12.2026 ein Tagessalz, darum erst danach über mehrere Tage vergleichbar). Bots, Link-Vorschauen und Cockpit-Besuche zählen nicht. Auswertung im Cockpit mit SQL im Hook, nach Zeitraum oder Saison (1. Oktober bis 30. September): letzte 48 Stunden, Besucher pro Tag oder Woche mit der Vorperiode, Saisonkurven ab Lagerbeginn, Heatmap Wochentag × Stunde, Reichweite je Dokument, Herkunft mit Webmail als «E-Mail». Aufbewahrung in ganzen Saisons, standardmässig zwei abgeschlossene. Löst Umami ab; dessen Daten ab 13.11.2026 sind übernommen. | [`statistik.ts`](src/lib/statistik.ts), [`statistik.pb.js`](pb/pb_hooks/statistik.pb.js) |
| Betrieb | Deploy nach grüner CI von Hand: bauen, Backup, starten, Cache neu aufbauen. | [Betrieb](#-betrieb), [`layout.tsx`](src/app/layout.tsx) |

## 🧰 Betrieb

Weiterführend: [Betriebshandbuch](docs/betrieb.md) (Domain, Cloudflare, Routinen, Stolpersteine, was nicht im Repo liegt), [Entscheidungen](docs/entscheidungen.md) (warum etwas so ist) und das [Backlog](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+is%3Aopen+label%3Abacklog) (offene Aufgaben).

<details>
<summary><b>💻 Lokal entwickeln</b></summary>

```sh
FAMILY_ACCESS_SECRET=dev-… ADMIN_EMAIL=… ADMIN_PASSWORD=… pocketbase serve --migrationsDir=pb/pb_migrations --hooksDir=pb/pb_hooks
NEXT_PUBLIC_PB_URL=http://127.0.0.1:8090 SITE_URL=http://localhost:3000 REVALIDATE_SECRET=dev FAMILY_ACCESS_SECRET=dev-… npm run dev
```

- Vor jedem Commit `npm run typecheck`, `npm run lint` und `npm test`.
- Browser-Test Speicherschutz (läuft auch in der CI): `E2E=1 npm run build && E2E=1 npx next start -p 3100 &`, danach `node tests/schutz.mjs http://localhost:3100`. Die Testseiten (`*.e2e.tsx`) kommen nur mit `E2E=1` in den Build.
- Alle Tests auf einer Datenkopie: `bash tests/alle.sh` (mit `--ohne-build`, wenn der Build aktuell ist). Startet eine Test-PocketBase (:8091) und `next start` (:3100) mit Wegwerf-Konten, dann Server-Grenzfälle, Statistik, ganze Website, Backup, Saisons und Grafiken im Browser. Braucht eine Datenkopie in `.pb-local/pb_data` (z. B. ein entpacktes Backup-Zip; nie die echten Daten) und das PocketBase-Binary aus `pb/Dockerfile` in `.pb-local/pocketbase`, dazu Chrome, `sqlite3` und `lsof`; Details im Kopf von [`tests/umgebung.sh`](tests/umgebung.sh). Danach die Server beenden und `.test/` löschen: Es enthält die Datenkopie.
- Schemaänderungen nur als **neue** Migration mit der nächsten Nummer. Bestehende sind auf dem Server gelaufen und bleiben unverändert, vorhandene Inhalte werden nie überschrieben.
- Diese Next.js-Version weicht von älteren ab: vorher `node_modules/next/dist/docs/` lesen.
- Favicon: Vorlage `docs/favicon.svg` bearbeiten, dann `node scripts/favicon.mjs` (schreibt `icon.png` und `apple-icon.png`).

</details>

<details>
<summary><b>🚀 Installation und Deploy</b></summary>

1. `.env.example` nach `.env` kopieren; `FAMILY_ACCESS_SECRET` und `REVALIDATE_SECRET` mit `openssl rand -base64 48` erzeugen. `BACKUP_DIR` auf einen eigenen Ordner setzen, am besten auf einem anderen Datenträger.
2. `docker compose up -d --build`. Migrationen laufen bei jedem Start, der erste übernimmt die Jimdo-Dokumente (≈ 60 MB).
3. Mit `ADMIN_EMAIL` und `ADMIN_PASSWORD` anmelden; das Cockpit verlangt sofort ein eigenes Passwort.
4. Unter Konto das Lagerpasswort setzen, vorher bleibt Geschütztes zu.

`NEXT_PUBLIC_PB_URL` wird beim Build eingebacken; mit `SITE_URL` und `PB_ORIGINS` auf die öffentlichen HTTPS-Adressen setzen. Upload-Limit des Proxys ≥ 60 MB. Tunnel-Ziele: `http://172.17.0.1:3843` und `:8090`.

**Deploy, erst wenn CI grün ist:** auf dem Server im Projektordner [`scripts/deploy.sh`](scripts/deploy.sh). Es zieht den neuen Stand, baut, solange alles läuft, stoppt `pb` kurz und kopiert `pb_data` nach `DEPLOY_BACKUP_DIR`, startet, wartet auf gesunde Container und baut den Cache neu auf. Bei jedem Fehler bricht es ab; scheitert die Kopie, läuft wieder das bisherige `pb`. Zur Kontrolle vorher und nachher [`scripts/datenstand.py`](scripts/datenstand.py) laufen lassen und vergleichen; es liest nur eine Kopie der Datenbank. Danach `bash tests/produktion.sh`: prüft die Live-Website (DNS, DNSSEC, Weiterleitungen, Seiten, CORS, Dokument-Links), nur lesend und ohne Statistik-Zählung. Das Skript behält in `DEPLOY_BACKUP_DIR` die neuesten 5 Kopien (`DEPLOY_BACKUP_BEHALTEN`); Kopien mit einer Datei `BEHALTEN` löscht es nie.

> **Wichtig:** Ohne Backup kein Start: Migrationen laufen beim Start von `pb` und lassen sich nicht zurücknehmen. Zurückgehen heisst `pb` stoppen, `pb_data` durch die Kopie `pre-<neu>-von-<alt>-…` ersetzen, `git reset --hard <alt>`, `docker compose up -d --build`. Der Git-Tag `deployed` (nur auf dem Server) merkt sich, welcher Commit läuft; vor dem ersten Lauf einmal `git tag deployed <laufender Commit>`.

</details>

<details>
<summary><b>🧯 Wenn etwas nicht stimmt</b></summary>

| Symptom | Ursache und Lösung |
|---|---|
| Familien müssen das Passwort neu eingeben | Ein **neues** Lagerpasswort meldet alle Geräte ab; dasselbe erneut speichern nicht. |
| Link aus einer Mail: «Nicht gefunden» | Dokument gelöscht oder Sichtbarkeit gewechselt: Link neu kopieren. |
| Speichern im Cockpit scheitert | Sitzung abgelaufen: neu anmelden. |
| `/_/` will einen Superuser anlegen | Es gibt bewusst keinen; die Einrichtung braucht einen Token aus den Logs. Nur im Notfall anlegen. |

**Server neu oder `.env` verloren:** Ein Backup-Zip ist der Inhalt von `pb_data`. Vor dem ersten Start `unzip <backup>.zip -d "$PB_DATA_DIR"`, eine neue `.env` aus `.env.example` anlegen, dann `docker compose up -d --build`. Es gelten die Konten aus dem Backup. Das Familienkonto gleicht PocketBase beim Start an das neue `FAMILY_ACCESS_SECRET` an; Familien geben das Lagerpasswort einmal neu ein. Läuft die Website schon, geht es auch im Cockpit unter *Backups* (Upload über Cloudflare bis 100 MB; grössere Zips mit `docker compose cp <backup>.zip pb:/pb/pb_data/backups/` ablegen).

**Admin-Passwort vergessen:** `docker compose exec pb /pb/pocketbase superuser upsert notfall@example.ch '<temporär>'`, über einen SSH-Tunnel (`ssh -L 8090:127.0.0.1:8090 <server>`, dann `http://localhost:8090/_/`) unter *users* ein temporäres Passwort setzen und `muss_passwort_aendern` einschalten (Stellvertretung: neuer Datensatz, `rolle` = editor, `verified`). Danach `superuser delete notfall@example.ch`.

</details>

<details>
<summary><b>🔧 Wartung</b></summary>

- Dependabot-Pull-Requests mergen, wenn CI grün ist, dann mit `--pull` deployen.
- `npm audit --omit=dev` muss 0 zeigen (prüft auch die CI); Meldungen nur in Entwicklungswerkzeugen betreffen die Website nicht.
- PocketBase sieht Dependabot nicht: Releases seit 0.41 unter [ganigeorgiev.com](https://ganigeorgiev.com/pocketbase/pocketbase/releases), nicht mehr auf GitHub. Bei jeder Update-Runde dort nachsehen; zum Anheben in `pb/Dockerfile` `PB_VERSION` und die beiden SHA-256 aus `checksums.txt` setzen. Offen: Update auf 0.43 ([#20](https://github.com/marcstae/fitundfun-webseite/issues/20)).

**Offene Übergangslösungen** (bei jeder Update-Runde prüfen und auflösen, sobald möglich):

| Thema | Heute | Auflösen, sobald | Dann |
|---|---|---|---|
| TypeScript 7 | `tsc` ist 7.0 (`@typescript/native`); `typescript` ist ein Alias auf `@typescript/typescript6`, weil typescript-eslint eine API braucht, die 7.0 nicht hat ([Microsofts Übergangsweg](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0)). Die npm-Warnung zum optionalen Peer `@typescript/native` ist erwartet. | TypeScript ≥ 7.1 stabil und von typescript-eslint unterstützt ([#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)): `npm view typescript-eslint@latest peerDependencies.typescript` | beide Einträge durch `typescript@^7.1` ersetzen, Dependabot-Ausnahme für den Major prüfen, volle CI inkl. `next build` ([#21](https://github.com/marcstae/fitundfun-webseite/issues/21)) |
| ESLint 10 | 9.39.5, upstream nicht mehr unterstützt | eslint-plugin-react, -import und -jsx-a11y (aus `eslint-config-next`) erlauben ESLint 10: `npm view eslint-plugin-react peerDependencies.eslint` | `eslint@^10`, Dependabot-Ausnahme entfernen, Lint ohne `--legacy-peer-deps` grün ([#22](https://github.com/marcstae/fitundfun-webseite/issues/22)) |

</details>
