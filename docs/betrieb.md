# Betriebshandbuch

Ergänzt den Abschnitt «Betrieb» im [README](../README.md): alles rund um den Code, das man zum Weiterarbeiten
braucht. Begründungen stehen in [entscheidungen.md](entscheidungen.md), offene Aufgaben als
[GitHub-Issues mit Label `backlog`](https://github.com/marcstae/fitundfun-webseite/issues?q=is%3Aissue+label%3Abacklog).
Interne Details wie Adressen, Konto- und Tunnel-Kennungen und die genauen Firewall-Regeln stehen nicht in diesem
öffentlichen Repo, sondern im **privaten Betriebsdokument** auf dem Server:
`~/security-maintenance/fitundfun/BETRIEB-PRIVAT.md`. Es ist gleich gegliedert wie diese Datei.

## 1. Überblick

```
Porkbun (Registrar) → Cloudflare (DNS, DNSSEC, Firewall, Tunnel) → Heimserver (Docker: web, pb) → Backups
```

| Adresse | Zweck |
|---|---|
| `https://fitund.fun` | Website (Next.js, Container `web`) |
| `https://api.fitund.fun` | PocketBase und öffentliche Medien (Container `pb`). Das Cockpit schreibt über den Webserver. |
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
| Cockpit (`/admin`) | Inhalte, Lagerpasswort, Statistik, Backups. Konten in PocketBase. |

## 3. Routinen

| Wann | Was |
|---|---|
| Nach jedem Merge | Deploy laut README (`scripts/deploy.sh`), vorher nachsehen, dass niemand speichert; den Datenvergleich (`scripts/datenstand.py`) macht `deploy.sh` selbst («Datenstand: …» im Log), danach `bash tests/produktion.sh`. |
| Vor grösseren Änderungen | `bash tests/alle.sh` auf einer Datenkopie, siehe README «Lokal entwickeln». |
| Update-Runde | Dependabot-PRs prüfen. PocketBase von Hand prüfen, siehe README «Wartung». Issues mit Label `wartung` durchgehen. |
| Nach DNS-, Cloudflare- oder Domain-Änderungen | `bash tests/produktion.sh`. Er prüft auch DNSSEC, Weiterleitungen und CORS. |
| Monatlich | Search Console: Seiten indexiert, Sitemap gelesen? |
| Jedes Jahr am 1. Oktober | nichts zu tun: Das Saison-Salz der Statistik wird automatisch erneuert, alte Saisons verschwinden nach der Aufbewahrung. |

**Backups, drei Ebenen:**
1. **Cockpit-Backups:** täglich 03:00, Zips in `BACKUP_DIR`, Download und Wiederherstellung im Cockpit. Alte räumt der Zeitplan selbst auf.
2. **Deploy-Kopien:** vor jedem Deploy, in `DEPLOY_BACKUP_DIR`, die neuesten 5 bleiben (E-16). Meilensteine markiert eine Datei `BEHALTEN`.
3. **Kopien bei Datenkorrekturen:** `pre-<zweck>-<UTC>` im gleichen Ordner. Solche Kopien nach Prüfung von Hand aufräumen.

Eine Wiederherstellung im Cockpit meldet alle Familien ab (E-28). In `BACKUP_DIR` liegt bis dahin die Datei `.wiederhergestellt`. Erst beim geplanten Neustart trägt PocketBase den Backup-Namen ein. Bleibt die Datei leer, ist der Ausgang unklar. Den Datenstand vor weiteren Änderungen prüfen.

Kann PocketBase die Markierung nicht lesen oder die Freischaltungen nicht zurücksetzen, bricht der Start ab. Den Fehler im PocketBase-Log prüfen, die Ursache beheben und erneut starten. Die Markierung stehen lassen, damit der nächste Start die Abmeldung nachholt.

### Deploy und Wiederherstellung ab Migration 45

- Vor dem Deploy das bisherige `FAMILY_ACCESS_SECRET` separat vom Datenbackup sichern. Migration 46 braucht mindestens 32 Zeichen. Frühere Backups können das Lagerpasswort im Klartext enthalten.
- Beim Wechsel von zwei Sammlungen auf `dokumente` ändern sich Tabellen, Speicherpfade und die Prüfsumme des Lagerpassworts. Der Datenvergleich meldet das als Abweichung. Die neue Version läuft bereits und der Tag `deployed` zeigt auf diesen Stand. Keine automatische Rücksicherung, da sie zwischenzeitliche Änderungen überschreiben könnte.
- Den Vergleich prüfen, insbesondere Anzahl pro Lager, IDs, Zeitstempel, Schutzstatus und Dateiinhalt. Mit `python3 scripts/dokumente_pruefen.py <Kopie-vorher> <pb_data>` die Migration von Schema 44 prüfen, bevor jemand Dokumente bearbeitet. Der Vergleich braucht Python ab 3.11. Bei unerwarteten Unterschieden Schreibzugriffe stoppen, die Kopie mit `BEHALTEN` markieren und die Rückkehr zu Code und Daten des vorherigen Stands gemäss README prüfen.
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

**PocketBase:** SMTP ist aus, PocketBase verschickt keine Mails.

## 5. Stolpersteine

| Beobachtung | Ursache und Lösung |
|---|---|
| `curl` bekommt 403 | Bot-Regel: Browser-Kennung setzen (`-A "Mozilla/5.0 … Chrome/…"`). `/login` und `/admin` stellen auch Browsern eine kurze, unsichtbare Prüfung. |
| Browser: «DNS-Adresse nicht gefunden», `dig` liefert SERVFAIL | Ein Resolver hält nach einem Nameserver-Wechsel noch alte Daten. Mit DNS-over-HTTPS prüfen (`tests/produktion.sh` macht das). Öffentliche Resolver heilen nach Ablauf der TTL. |
| Cockpit meldet 403 beim Speichern | `SITE_URL` muss der öffentlichen Browser-Adresse inklusive Protokoll und ggf. Port entsprechen. Die alte Domain leitet auf diese Adresse weiter. |
| Anmeldungen teilen sich ein Limit | Prüfen, ob der Tunnel `CF-Connecting-IP` setzt und der Proxy diesen Wert bis zum Webserver erhält. Direkte Zugriffe am Tunnel vorbei gesperrt lassen. |
| Mehrere Einträge in `einstellungen` | Vor einer Bereinigung Backup erstellen und die Felder, Dateien und Aufbewahrungsfrist abgleichen. Bei uneindeutiger Frist bleibt das Löschen alter Statistikereignisse ausgesetzt. |
| Google: «Zugriffsverbot (403)» | Cloudflare-Sicherheitsereignisse für Googlebot ansehen. «Block AI training crawlers» → «Training» muss auf «Allow» stehen; «Nur Schweiz…» → verifizierte Bots müssen ausgenommen sein (E-14). |
| Google meldet «Seite mit Weiterleitung» | Bei `http` und `www` ist das gewollt (E-13). In der Search Console die Beispiele öffnen und die Zieladresse unter `https://fitund.fun/` prüfen. |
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
| Secrets (`.env`) | Server, Projektordner, Rechte 600 | Neu erzeugen nach README «Installation». Sicherungen `.env.vor-*` daneben, nach einiger Zeit löschen. |
| Daten (`pb_data`) | Server | Sicherung siehe Abschnitt 3 |
| Interne Details | privates Betriebsdokument auf dem Server | IPs, Kennungen, genaue Regeln, Verlauf der Datenkorrekturen |
| Lokale Datenkopie für Tests | `.pb-local/` (gitignored) | aus einem Backup-Zip neu erzeugen, siehe `tests/umgebung.sh` |
| Einmal-Skripte (Umami-Import, Zeitkorrektur) | nicht aufbewahrt | Ergebnis und Vorgehen in E-10 und E-12 |
| Einstellungen bei Cloudflare, Porkbun, Google | in den jeweiligen Konten | Stand in Abschnitt 4 |
