# Betriebshandbuch

Hier findest du die [Installation](#installation), die [Arbeit im Cockpit](#lager-veröffentlichen-und-zimmerplan-ersetzen), den [Deploy](#deploy), die [Wiederherstellung](#wiederherstellung) und die Konfiguration ausserhalb des Codes.
Begründungen stehen in [entscheidungen.md](entscheidungen.md), offene Aufgaben als
[GitHub-Issues mit Label `backlog`](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+label%3Abacklog).
Interne Details wie Adressen, Konto- und Tunnel-Kennungen und die genauen Firewall-Regeln stehen nicht in diesem
öffentlichen Repo, sondern im **privaten Betriebsdokument** auf dem Server:
`~/security-maintenance/fitundfun/BETRIEB-PRIVAT.md`. Es ist gleich gegliedert wie diese Datei.

## 1. Überblick

Wie die Dienste zusammenspielen, wo welche Daten liegen und wie sie geschützt sind, steht im [Aufbau](aufbau.md).

```
Porkbun (Registrar) → Cloudflare (DNS, DNSSEC, Firewall, Tunnel) → Heimserver (Docker: web, pb) → Backups
```

| Adresse | Zweck |
|---|---|
| `https://fitund.fun` | Website (Next.js, Container `web`) |
| `https://api.fitund.fun` | Bilder und Video der Website (Container `pb`). Alles andere an PocketBase ist von aussen gesperrt (E-53). |
| `https://test.fitund.fun` | [Testseite](#testseite) mit eigenen Daten, nur aus der Schweiz erreichbar |
| `https://www.fitund.fun` | leitet auf `fitund.fun` |
| `https://fitundfun.marcstaeuble.ch/…` | alte Domain, leitet dauerhaft (301) mit Pfad auf `fitund.fun/…` |

Der Server baut den Cloudflare Tunnel von sich aus auf. Die Container lauschen nur lokal (siehe `docker-compose.yml`).

## 2. Zugänge

Hier steht nur, **was** es gibt. Zugangsdaten liegen beim Inhaber im Passwortmanager bzw. auf dem Server.

| Was | Wofür |
|---|---|
| GitHub-Repo | Code, CI, Issues. Mergen macht der Inhaber. |
| Server (SSH) | Deploy, `.env` mit allen Secrets, Backups |
| Cloudflare-Konto | Zone `fitund.fun` und `marcstaeuble.ch`, Tunnel, Firewall-Regeln |
| Porkbun-Konto | Registrar von `fitund.fun`: Nameserver, DS-Eintrag, Verlängerung (Auto-Renew an) |
| Google Search Console | Domain-Property `fitund.fun`, Sitemap, Indexierung |
| SMTP2GO | Versand aller Mails, eigener SMTP-Benutzer für die Website, Versandprotokoll |
| Cockpit (`/admin`) | Anmeldungen, Rechnungen, E-Mail an Familien, Inhalte, Lagerpasswort, Statistik, Backups. Konten in PocketBase. |

## 3. Routinen

### Installation

1. Auf dem Linux-Server [Docker Compose](../docker-compose.yml) und Cloudflare Tunnel einrichten. [`.env.example`](../.env.example) als `.env` mit Rechten `600` anlegen. Adressen und das erste Administratorkonto eintragen.
2. Für `FAMILY_ACCESS_SECRET` und `REVALIDATE_SECRET` jeweils separat `openssl rand -hex 32` ausführen. Den Familienschlüssel getrennt vom Datenbackup sichern. Für `PB_DATA_DIR`, `BACKUP_DIR` und `DEPLOY_BACKUP_DIR` drei getrennte Verzeichnisse verwenden.
3. Mit `docker compose up -d --build --wait` starten. Im Cockpit das Startpasswort ändern und unter **Konto** das Lagerpasswort setzen.

### Lager veröffentlichen und Zimmerplan ersetzen

1. In der **Übersicht** oder unter **Alle Lager** ein neues Lager anlegen. Es steht danach als Entwurf im Menü.
2. Im Lager unter **Einrichten** erledigen, was gelb ist: Datum, Anmeldezeitraum, Preise, Konto. Preise und Konto schlägt das Cockpit vom letzten Lager vor, sie gelten erst nach dem Speichern. Zuoberst steht, was für die Online-Anmeldung noch fehlt. Ohne Anmeldezeitraum gibt es keine.
3. Unter **Dokumente** hochladen. Neue Dokumente sind auf **Nur mit Lagerpasswort** voreingestellt.
4. Die Vorschau ansehen und unter **Einrichten** veröffentlichen, sobald das bisherige Lager vorbei ist. Dieses wandert dabei sofort ins Archiv.
5. Beim Zimmerplan **Link kopieren** wählen und in die Mail einfügen.
6. Ändert sich der Plan, denselben Eintrag über den Stift öffnen und die Datei unter **Neue Fassung** ersetzen. Löschen und Neuanlegen macht den verschickten Link ungültig.

### Regelmässige Aufgaben

| Wann | Was |
|---|---|
| Nach jedem Merge | Vor dem [Deploy](#deploy) nachsehen, dass niemand speichert. `scripts/deploy.sh` vergleicht den Datenstand. Anschliessend `bash tests/produktion.sh` ausführen. |
| Vor grösseren Änderungen | `bash tests/alle.sh` auf einer Datenkopie, siehe [Tests und Build](entwicklung.md#tests-und-build). |
| Alle vier Wochen | Update-Runde: alle Produkte der Tabelle unter [Wartung](entwicklung.md#wartung) prüfen, auch die ohne Dependabot. Dependabot-PRs und Issues mit Label `wartung` durchgehen. Auch ohne neuen Code deployen, damit die Basis-Images ihre Sicherheitskorrekturen bekommen. |
| Jährlich vor dem Öffnen der Anmeldung | [Pentest](#pentest) |
| Nach DNS-, Cloudflare- oder Domain-Änderungen | `bash tests/produktion.sh`. Er prüft auch DNSSEC, Weiterleitungen und CORS. |
| Monatlich | Search Console: Seiten indexiert, Sitemap gelesen? |
| Jedes Jahr am 1. Oktober | nichts zu tun: Das Saison-Salz der Statistik wird automatisch erneuert, alte Saisons verschwinden nach der Aufbewahrung. |

### Pentest

Seit E-42 speichert die Website Adressen, Geburtsdaten und Allergien, seit E-43 auch Rechnungen. Deshalb gehört mindestens einmal im Jahr und nach grösseren Änderungen am Zugang ein Angriffstest dazu. **Der erste ist vor der ersten echten Anmeldung fällig.**

- **Nur die eigenen Systeme und nur die Testseite.** Dort liegen eigene Daten, und Mails gehen nur an Testadressen. Keine Lasttests, sie träfen den ganzen Server. Die echte Seite wird nur von aussen lesend geprüft.
- **Umfang:**
  - Zugang ohne Konto, mit Lagerpasswort, mit Familienkonto und als Lagerleitung, jeweils über die Website und direkt über `api.fitund.fun`
  - Erraten von Passwörtern, Sitzungen, Abmelden, gefälschte Absender-IP
  - fremde Anmeldungen, Rechnungen und geschützte Dateien über geratene Kennungen
  - eingeschleustes HTML, Formeln, Kopfzeilen und Links in Formular, PDF, Mail und Excel-Export
  - Uploads und das Einspielen präparierter Backups
  - Abhängigkeiten, Images, HTTP-Kopfzeilen, TLS, DNS und Mail-Schutz
- **Funde** mit Schweregrad ins private Betriebsdokument. Öffentlich werden sie erst mit der Korrektur. Zu jedem behobenen Fund gehört ein Test unter `tests/`.
- **Zuletzt durchgeführt:** 29. Dezember 2026, mit demselben Code auf einer lokalen Instanz. Testseite und echte Seite nur lesend, weil die Lagerleitung gerade testete. Der Durchgang auf der Testseite selbst steht noch aus.

### Von der Testseite zur echten Seite

Entwickelt wird direkt auf der [Testseite](#testseite), ohne CI und ohne Merge. Ist der Stand gut, führt ein Befehl ihn auf die echte Seite. Entscheid und Gründe stehen in E-48.

```sh
SERVER=<ssh-name> bash scripts/live.sh
```

1. **Erster Aufruf.** Er prüft, dass genau dieser Stand auf der Testseite läuft, und meldet Werte, die in der `.env` der echten Seite fehlen. Neue Migrationen probt er auf dem neuesten echten Backup, **das ersetzt alle Testdaten**. Dann eröffnet er den Pull Request und wartet auf die CI.
2. **Merge** auf GitHub. Das ist die Freigabe.
3. **Derselbe Aufruf nochmals.** Er rollt aus, wenn `main` genau dem getesteten Stand entspricht und gerade niemand speichert. Danach prüft er die öffentliche Seite.

Vor der Migrationsprobe müssen der Tag `laeuft`, der ausgecheckte Stand im Testordner und der freigegebene Stand übereinstimmen. Auf der Testseite und vor dem Live-Build stoppen geänderte oder unversionierte Dateien den Ablauf. Mit `git status` prüfen und lokale Arbeit sichern. Ignorierte Dateien wie `.env` und die Datenbank bleiben im Ordner.

Bei jedem Hindernis hält er an und sagt, was zu tun ist. Eine dringende Korrektur geht weiterhin über einen eigenen Zweig ab `main`.

### Deploy

Vor dem ersten Einsatz den laufenden Commit mit `git tag deployed <commit>` markieren. Für ältere Datenstände zuerst die Hinweise zum [Schemawechsel](#deploy-und-wiederherstellung-ab-migration-45) und zum [Jimdo-Archiv](#einmaliger-import-des-jimdo-archivs-mit-migration-50) lesen.

1. Nach grüner CI und Merge im Requestlog prüfen, dass niemand im Cockpit speichert.
2. Auf dem Server im Projektordner `bash scripts/deploy.sh` ausführen. [Das Skript](../scripts/deploy.sh) baut die Images, stoppt PocketBase für die Kopie und vergleicht nach dem Start den [Datenstand](../scripts/datenstand.py).
3. **Meldet der Vergleich eine Abweichung, läuft die neue Version bereits.** Vor weiteren Schreibzugriffen den Unterschied klären. Anmeldungen und Mails, die während des Deploys dazukamen, zählen nicht als Abweichung. Wer die Kopie einspielt, löscht sie: vorher den aktuellen Stand sichern. Nach erfolgreicher Prüfung die öffentliche Website mit `bash tests/produktion.sh` testen.

### Testseite

Entscheid und Schutz stehen in E-41. Alle Befehle verweigern die Arbeit, wenn die `.env` zur echten Seite gehört.

| Wo | Befehl | Wirkung |
|---|---|---|
| Laptop | `SERVER=<ssh-name> bash scripts/testseite.sh deploy` | aktueller Arbeitsstand auf die Testseite, auch ohne Commit |
| Server | `bash scripts/testseite.sh mail` | SMTP-Benutzer von SMTP2GO und erlaubte Testadressen setzen, prüft die Anmeldung |
| Server | `bash scripts/testseite.sh daten` | neuestes echtes Backup einspielen, **ersetzt alle Testdaten** |

### Mailversand

1. In der `.env` stehen `SMTP2GO_BENUTZER`, `SMTP2GO_PASSWORT` und `MAIL_NUR_AN`. Auf der echten Seite ist `MAIL_NUR_AN=*`, auf der Testseite nur freigegebene Adressen. Fehlt einer der Werte, geht keine Mail hinaus.
2. Bei SMTP2GO bleiben Öffnungs- und Klickverfolgung **aus**. Sonst führen Links über eine fremde Adresse.
3. Antworten der Familien gehen an den Absender auf `fitund.fun`. Cloudflare leitet sie weiter (**E-Mail → Email Routing**). In der Testphase ist das Ziel der Inhaber. **Vor der ersten echten Einladung** dort die Adresse der Lagerleitung als Ziel hinzufügen. Sie muss den Link in der Bestätigungsmail von Cloudflare anklicken. Danach die Regel umstellen und eine Antwort testen. Die Zieladressen stehen im privaten Betriebsdokument.
4. Nach Änderungen an DNS oder SMTP2GO eine Testmail an Gmail, Bluewin, Proton und Outlook schicken. Im Quelltext müssen DKIM und DMARC auf `pass` stehen.
5. Kommt eine Mail nicht an, zeigt das Cockpit sie beim Eintrag. «Nochmals senden» erlaubt eine andere Adresse. Was SMTP2GO angenommen hat und später zurückkommt, steht nur im Protokoll von SMTP2GO.

### Sicherungen

1. **Cockpit-Backups** entstehen täglich um 03:00 Uhr als ZIP in `BACKUP_DIR`. Download, Wiederherstellung und Aufbewahrung verwaltet die Lagerleitung im Cockpit.
2. **Deploy-Kopien** liegen in `DEPLOY_BACKUP_DIR`. Nach erfolgreichem Vergleich und Cache-Aufbau bleiben standardmässig die neuesten fünf Kopien sowie alle zusätzlich mit `BEHALTEN` markierten Stände (E-16).
3. **Kopien bei Datenkorrekturen** tragen im selben Ordner den Namen `pre-<zweck>-<UTC>`. Nach der Prüfung von Hand aufräumen.

### Wiederherstellung

- **Inhalte zurückholen.** Unter **Backups** ein ZIP einspielen. Anmeldungen und Rechnungen, die neuer sind, gehen verloren. Das Cockpit nennt ihre Zahl, ausser bei hochgeladenen oder von Hand in den Ordner kopierten Dateien: Dort ist unbekannt, wie alt der Inhalt ist. **Fehlen danach Rechnungen, die schon verschickt sind, vergibt das Cockpit ihre Nummern nochmals.** Vor dem nächsten Versand mit den verschickten PDFs abgleichen. Wartende Mails aus dem Backup werden nicht verschickt und stehen auf «unklar». PocketBase sichert vorher den aktuellen Stand. Danach gilt das Lagerpasswort aus dem Backup. Alle Familien geben es einmal neu ein. Wurde es zwischenzeitlich geändert, unter **Konto** wieder das neue setzen.
- **Ein Deployment zurücknehmen.** Schreibzugriffe stoppen, aktuellen Stand sichern und PocketBase anhalten. Deploy-Kopie und dazugehörigen Code gemeinsam wiederherstellen. Nach dem Neustart den Tag `deployed` auf den laufenden Commit setzen. Eine manuelle Rücksicherung lässt Freischaltungen bestehen. Hat sich das Lagerpasswort seither geändert, ein neues setzen.
- **Zugang wiederherstellen.** Über die Serverkonsole ein temporäres PocketBase-Superuser-Konto anlegen. Das Dashboard über einen SSH-Tunnel öffnen, in `users` ein temporäres Passwort setzen und `muss_passwort_aendern` aktivieren. Das Superuser-Konto anschliessend löschen.

Beim Einspielen im Cockpit legt PocketBase die Datei `.wiederhergestellt` in `BACKUP_DIR` an. Erst beim geplanten Neustart trägt es den Backup-Namen ein und meldet die Familien ab (E-28). Bleibt die Datei leer, ist der Ausgang unklar. Den Datenstand vor weiteren Änderungen prüfen.

Kann PocketBase die Markierung nicht lesen oder die Freischaltungen nicht zurücksetzen, bricht der Start ab. Den Fehler im PocketBase-Log prüfen, die Ursache beheben und erneut starten. Die Markierung stehen lassen, damit der nächste Start die Abmeldung nachholt.

### Deploy und Wiederherstellung ab Migration 45

- Vor dem Deploy das bisherige `FAMILY_ACCESS_SECRET` separat vom Datenbackup sichern. Migration 46 braucht mindestens 32 Zeichen. Frühere Backups können das Lagerpasswort im Klartext enthalten.
- Migration 45 führt die beiden Dokumentensammlungen in `dokumente` zusammen. Migration 46 verschlüsselt den Anzeigewert des Lagerpassworts. Beim Wechsel von Schema 44 auf 46 ändern sich Tabellen, Speicherpfade und die Prüfsumme des Lagerpassworts. Der Datenvergleich meldet das mit einem Fehlerstatus. Die neue Version läuft bereits und der Tag `deployed` zeigt auf diesen Stand. Keine automatische Rücksicherung, da sie zwischenzeitliche Änderungen überschreiben könnte.
- Vor der nächsten Bearbeitung die Dokumente mit Python ab 3.11 vergleichen. `KOPIE_VORHER` ist der Kopiepfad im Deploy-Log, `PB_DATA_DIR` das aktuelle Datenverzeichnis.

  ```sh
  python3 scripts/dokumente_pruefen.py "$KOPIE_VORHER" "$PB_DATA_DIR"
  ```

- Anzahl pro Lager, IDs, Zeitstempel, Schutzstatus und Dateiinhalt prüfen. Bei unerwarteten Unterschieden Schreibzugriffe stoppen, die Kopie mit `BEHALTEN` markieren und die [Wiederherstellung von Code und Daten](#wiederherstellung) prüfen.
- Bei Schlüsselwechsel bleibt die Passwortprüfung über den vorhandenen Hash möglich. Das Cockpit kann den alten Anzeigewert dann nicht entschlüsseln. Das bekannte Passwort erneut speichern, um die Anzeige wiederherzustellen.
- Aufräumen läuft nur nach erfolgreichem Vergleich und erfolgreicher Cache-Erneuerung. `DEPLOY_BACKUP_BEHALTEN` muss eine positive ganze Zahl sein.

### Einmaliger Import des Jimdo-Archivs mit Migration 50

Beim ersten Deploy mit den Migrationen 50 und 51 das private Betriebsdokument unter «Jimdo-Archiv» beachten. Es enthält den einmaligen Compose-Aufruf für das vorbereitete Datenpaket und den Abgleich nach dem Deploy. Die öffentlichen Migrationen legen die geschützte Sammlung an und begrenzen sie auf archivierte Lager bis und mit 2022. Ein regulärer Start lädt keine Archivfotos von Jimdo.

Der Datenvergleich zeigt die neue Sammlung, sechs weitere geschützte Dokumente, die Archivseite und ergänzte Lagerbeschreibungen. Der Deploy behält die Kopien bei dieser Abweichung. Die bisherigen Dokumente, Freigaben und Immich-Alben müssen unverändert bleiben. Nach dem Abgleich prüfen, dass das Lagerpasswort auch für Vorschaubilder nötig ist. Anschliessend den neuen Stand inklusive Dateien sichern.

## 4. Konfiguration ausserhalb des Codes

**Cloudflare, Zone `fitund.fun`.** Gleich eingestellt wie `marcstaeuble.ch`, Ausnahme ist die Länderregel:
- **SSL:** Full (strict), mindestens TLS 1.2, Always Use HTTPS
- **Leistung:** Early Hints, Speed Brain
- **Statistik:**
  - Managed Transform «Add visitor location headers», er liefert Kanton und Ort
  - Transform Rule «Netz an die Website» (Request Header): setzt `x-client-asn` auf `ip.src.asnum`. Daraus zeigt das Cockpit den Anbieter (E-17).
- **Schutz:** Bot Fight Mode, AI Labyrinth, Client-side security, Erkennung geleakter Zugangsdaten ohne Rate-Limit-Regel
- **AI Crawler and Agent access policies** (Security → Settings → Bot traffic): Search, Training, Agents auf «Allow». «Training: Block» sperrt auch Googlebot und BingBot (E-14, Nachtrag).
- **Firewall-Regeln, in dieser Reihenfolge:**
  1. Ausnahme fürs eigene Monitoring
  2. Bot-Prüfung für Skripte, Rechenzentren und die Pfade `/login` und `/admin`
  3. KI-Crawler und Archive sperren
  4. nur CH, LI, DE, AT, FR und IT, ausser von Cloudflare verifizierte Bots (E-14)
- **Weiterleitung:** `www` → Root
- **DNS:** Tunnel-Einträge für `fitund.fun`, `www` und `api`. TXT für SPF, DMARC und die Google-Bestätigung. DNSSEC aktiv.

**Cloudflare, Zone `marcstaeuble.ch`:** Weiterleitungsregel «fitundfun.marcstaeuble.ch → fitund.fun» (301, Pfad und Parameter bleiben, dazu `?alt=1`: daran erkennt die Statistik die alte Adresse, E-18) und der Tunnel-Eintrag für `fitundfun.marcstaeuble.ch`. **Beides muss bleiben.**

**Porkbun:** Nameserver `kirk.ns.cloudflare.com` und `mary.ns.cloudflare.com`, DS-Eintrag für DNSSEC. Bei Porkbun selbst stehen keine DNS-Einträge mehr.

**Server-`.env`:** `SITE_URL=https://fitund.fun`, `NEXT_PUBLIC_PB_URL=https://api.fitund.fun` (wird beim Build eingebacken), `PB_ORIGINS=https://fitund.fun`. Die übrigen Werte sind Secrets, siehe `.env.example`.

**PocketBase:** SMTP ist aus. Mails verschickt der Webserver über SMTP2GO.

## 5. Stolpersteine

Der erste Blick bei einem Fehler: auf dem Server im Projektordner `docker compose logs --since 15m web pb`.

| Beobachtung | Ursache und Lösung |
|---|---|
| `curl` bekommt 403 | Bot-Regel: Browser-Kennung setzen (`-A "Mozilla/5.0 … Chrome/…"`). `/login` und `/admin` stellen auch Browsern eine kurze, unsichtbare Prüfung. |
| Browser: «DNS-Adresse nicht gefunden», `dig` liefert SERVFAIL | Ein Resolver hält nach einem Nameserver-Wechsel noch alte Daten. Mit DNS-over-HTTPS prüfen (`tests/produktion.sh` macht das). Öffentliche Resolver heilen nach Ablauf der TTL. |
| iPhone: Ein Tipp auf eine Leiste am unteren Rand trifft, was darunter liegt | Fehler in Safari (gesehen am 29. Dezember 2026): Nach dem Schliessen der Tastatur stimmt die Lage klebender Leisten (`position: sticky`) beim Tippen nicht. Der Scroll-Ruck in [`site-chrome.tsx`](../src/components/site-chrome.tsx) behebt es für alle Seiten. Chrome zeigt den Fehler nicht, prüfen lässt er sich nur im iOS-Simulator oder auf dem iPhone. |
| Cockpit meldet 403 beim Speichern | `SITE_URL` muss der öffentlichen Browser-Adresse inklusive Protokoll und ggf. Port entsprechen. Die alte Domain leitet auf diese Adresse weiter. |
| PocketBase antwortet mit 404, obwohl es läuft | Der Aufruf kommt unter einem fremden Namen an. Intern gelten nur `pb`, `localhost` und `127.0.0.1` ([`aussen.pb.js`](../pb/pb_hooks/aussen.pb.js), E-53). Das Dashboard über einen SSH-Tunnel auf `localhost` öffnen. |
| Anmeldungen teilen sich ein Limit | Prüfen, ob der Tunnel `CF-Connecting-IP` setzt und der Proxy diesen Wert bis zum Webserver erhält. Direkte Zugriffe am Tunnel vorbei gesperrt lassen. |
| Mehrere Einträge in `einstellungen` | Vor einer Bereinigung Backup erstellen und die Felder, Dateien und Aufbewahrungsfrist abgleichen. Bei uneindeutiger Frist bleibt das Löschen alter Statistikereignisse ausgesetzt. |
| Google: «Zugriffsverbot (403)» | Cloudflare-Sicherheitsereignisse für Googlebot ansehen. «Block AI training crawlers» → «Training» muss auf «Allow» stehen; «Nur Schweiz…» → verifizierte Bots müssen ausgenommen sein (E-14). |
| Google meldet «Seite mit Weiterleitung» | Bei `http` und `www` ist das gewollt (E-13). In der Search Console die Beispiele öffnen und die Zieladresse unter `https://fitund.fun/` prüfen. |
| Google meldet «Durch robots.txt-Datei blockiert» | Bei `/login` und `/api/…` (vor allem Dokument-Links) ist das gewollt, [`robots.ts`](../src/app/robots.ts) sperrt genau diese Pfade. In der Search Console die Beispiele öffnen. Steht dort eine andere Adresse, die ausgelieferte `robots.txt` mit `robots.ts` vergleichen. |
| Google konnte die Sitemap nicht abrufen | `https://fitund.fun/sitemap.xml` in der URL-Prüfung live testen. Nach erfolgreichem Abruf unter «Sitemaps» erneut einreichen und dort den Status und die erkannten Seiten prüfen. |
| Plötzlich Besuche aus fernen Ländern | Scanner. Neue Zertifikate erscheinen in den Certificate-Transparency-Logs, Scanner kommen innerhalb von Minuten. Die Länderregel hält sie fern; einzelne Einträge nach E-12 entfernen. |
| Test-Downloads verfälschen die Statistik | Für Live-Tests `bash tests/produktion.sh` verwenden. Auch bei `HEAD` die Testbot-Kennung aus dem Skript mitsenden, weil Cloudflare daraus einen `GET` machen kann (E-23). |

**DNS-Regeln, die man nicht vergessen darf:**
- **Nameserver wechseln:** Beim alten Anbieter alle Einträge löschen. Sonst lernen manche Resolver die alten Daten immer wieder.
- **DS-Eintrag:** erst setzen, wenn die alten Nameserver überall abgelaufen sind, mindestens die NS-TTL, besser einen Tag.
- **DNSSEC ausschalten oder Nameserver wechseln:** **zuerst** den DS-Eintrag beim Registrar löschen, dann eine Stunde warten (E-15).

## 6. Was nicht im Repo liegt

| Was | Wo | Hinweis |
|---|---|---|
| Secrets (`.env`) | Server, Projektordner, Rechte 600 | Siehe [Installation](#installation). Für eine Rücksetzung benötigte Schlüssel getrennt vom Projekt und vom Datenbackup geschützt aufbewahren. Ablageort im privaten Betriebsdokument vermerken. Überflüssige Kopien löschen. |
| Daten (`pb_data`) | Server | Sicherung siehe Abschnitt 3 |
| Interne Details | privates Betriebsdokument auf dem Server | IPs, Kennungen, genaue Regeln, Verlauf der Datenkorrekturen |
| Lokale Datenkopie für Tests | `.pb-local/` (gitignored) | aus einem Backup-Zip neu erzeugen, siehe `tests/umgebung.sh` |
| Einmal-Skripte (Umami-Import, Zeitkorrektur) | nicht aufbewahrt | Ergebnis und Vorgehen in E-10 und E-12 |
| Einstellungen bei Cloudflare, Porkbun, Google | in den jeweiligen Konten | Stand in Abschnitt 4 |
