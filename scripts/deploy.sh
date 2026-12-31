#!/usr/bin/env bash
# Deploy auf dem Server, im Projektordner: scripts/deploy.sh (erst wenn CI grün ist).
# Baut, solange alles läuft; stoppt pb kurz und kopiert pb_data nach DEPLOY_BACKUP_DIR; startet und
# wartet, bis beide Container gesund sind; baut den Cache der Website neu auf.
# Bricht bei jedem Fehler ab. Scheitert die Kopie, startet es das bisherige pb wieder: Neue
# Migrationen laufen nie ohne Backup.
set -euo pipefail

# Alte Kopien in DEPLOY_BACKUP_DIR wegräumen: Die neuesten «behalten» (Standard 5) bleiben, ebenso jede Kopie
# mit einer Datei BEHALTEN darin (z. B. Stand vor einem grossen Umbau; zählt nicht mit). Nur Ordner pre-…-<UTC>.
aufraeumen() {
  local ordner=$1 behalten=${2:-5} n=0 d
  [[ "$behalten" =~ ^[1-9][0-9]{0,8}$ ]] || { echo "Ungültige Anzahl Deploy-Kopien" >&2; return 1; }
  while IFS= read -r d; do
    [[ "${d##*/}" =~ ^pre-[0-9a-f]+-von-[0-9a-f]+-[0-9]{8}T[0-9]{6}Z$ ]] || continue
    [ ! -L "$d" ] || continue
    [ -e "$d/BEHALTEN" ] && continue
    n=$((n + 1))
    [ "$n" -le "$behalten" ] && continue
    rm -rf -- "$d" && echo "Alte Kopie gelöscht: ${d##*/}"
  done < <(for d in "$ordner"/pre-*Z; do [ -d "$d" ] && printf '%s %s\n' "${d##*-}" "$d"; done | sort -r | cut -d' ' -f2-)
}

# Alles in einer Funktion: «git pull» kann dieses Skript ändern, Bash liest es dann nicht mitten im Lauf neu.
main() {
  cd "$(dirname "$0")/.."
  set -a; . ./.env; set +a
  : "${DEPLOY_BACKUP_DIR:?in .env setzen: Ordner für die Kopie von pb_data vor jedem Deploy}"
  local daten="${PB_DATA_DIR:-./pb_data}" alt neu ziel zustand

  # Der Tag «deployed» zeigt auf den Code, der läuft. HEAD kann nach einem abgebrochenen Lauf schon weiter sein.
  alt=$(git rev-parse --short refs/tags/deployed 2>/dev/null) ||
    { echo "Tag «deployed» fehlt: einmal «git tag deployed <laufender Commit>» setzen." >&2; exit 1; }
  git pull --ff-only
  # Von live.sh: Nur dieser Stand ist geprüft. Kam inzwischen noch ein Merge dazu, nichts bauen.
  [ -z "${ERWARTET:-}" ] || [ "$(git rev-parse 'HEAD^{tree}')" = "$ERWARTET" ] ||
    { echo "main ist seit der Prüfung weiter. Nichts gebaut, nichts geändert." >&2; exit 1; }
  # Docker liest die Dateien im Arbeitsverzeichnis, auch solche ausserhalb des letzten Commits.
  zustand=$(git status --porcelain -unormal)
  [ -z "$zustand" ] || { echo "Lokale Änderungen auf dem Server. Nichts gebaut. Bitte git status prüfen." >&2; exit 1; }
  neu=$(git rev-parse --short HEAD)
  echo "Deploy $alt -> $neu"

  docker compose build --pull

  # Im Namen auch der bisherige Commit: Zum Zurückgehen braucht es Daten und Code von vorher.
  ziel="$DEPLOY_BACKUP_DIR/pre-$neu-von-$alt-$(date -u +%Y%m%dT%H%M%SZ)"
  [ -f "$daten/data.db" ] && [ ! -e "$ziel" ] && [ ! -L "$ziel" ] ||
    { echo "Datenbank fehlt oder Backup-Ziel existiert bereits." >&2; exit 1; }
  # Ausdrückliche Prüfungen statt eines ERR-Traps: Der feuert unter set -e nicht in jeder Bash-Version.
  # Solange pb steht, startet jeder Abbruch (Ctrl-C, SSH-Verbindung weg) es wieder: zuerst halbe Kopie
  # weg und pb starten, erst dann melden (ein echo ins geschlossene Terminal scheitert).
  trap 'rm -rf "$ziel"; docker compose start pb; echo "Abgebrochen: das bisherige pb läuft wieder." >&2; exit 130' INT TERM HUP
  docker compose stop pb
  if ! (umask 077 && mkdir -p "$DEPLOY_BACKUP_DIR" && cp -a "$daten" "$ziel" && chmod 700 "$ziel"); then
    rm -rf "$ziel"
    docker compose start pb
    echo "Kopie fehlgeschlagen: das bisherige pb läuft wieder, nichts migriert." >&2
    exit 1
  fi
  trap - INT TERM HUP
  echo "Backup: $ziel"

  if ! docker compose up -d --wait --wait-timeout 300; then
    echo "Start fehlgeschlagen. Zurück: docker compose stop pb; pb_data durch $ziel ersetzen;" \
      "git reset --hard $alt; docker compose up -d --build" >&2
    exit 1
  fi
  git tag -f deployed >/dev/null

  # Datenstand: die Kopie (pb stand still, also exakt vorher) gegen jetzt; Statistik ausgenommen. Erst nach dem
  # Start, damit pb nicht länger steht. Die Ausgabe zu vorher nennt auch die Schreibzugriffe der letzten Stunde.
  # Was seit der Kopie dazukam, eine Anmeldung oder eine verschickte Mail, ist kein Fehler.
  local vorher nachher
  vorher=$(mktemp) nachher=$(mktemp)
  trap "rm -f '$vorher' '$nachher'" EXIT # auch bei Abbruch (Bash führt EXIT auch bei INT/TERM aus)
  local vergleich=0
  if python3 scripts/datenstand.py "$ziel" "$vorher" && python3 scripts/datenstand.py "$daten" "$nachher" >/dev/null; then
    diff "$vorher" "$nachher" || vergleich=$?
    # Nur neue Zeilen: Eine Migration hat Sammlungen oder Felder ergänzt, alles Bisherige ist unverändert.
    if [ "$vergleich" = 1 ] && [ -z "$(diff "$vorher" "$nachher" | grep '^<')" ]; then
      echo "Nur Neues dazugekommen, alles Bisherige unverändert"
      vergleich=0
    fi
  else
    vergleich=2
  fi

  # Secret über stdin, nicht in der Prozessliste.
  printf '{"secret":"%s"}' "$REVALIDATE_SECRET" |
    curl -fsS -o /dev/null -X POST http://127.0.0.1:3843/api/revalidate -H 'content-type: application/json' --data @-
  if [ "$vergleich" != 0 ]; then
    echo "$neu läuft, Datenvergleich fehlgeschlagen oder abweichend. Kopien behalten. Vor weiterem Deploy prüfen (docs/betrieb.md)." >&2
    exit "$vergleich"
  fi
  echo "Datenstand in Ordnung"
  aufraeumen "$DEPLOY_BACKUP_DIR" "${DEPLOY_BACKUP_BEHALTEN:-5}"
  echo "Fertig: $neu läuft, Cache neu aufgebaut."
}

# Nur ausführen, nicht beim Einlesen durch den Test (tests/deploy-aufraeumen.sh).
[ "${BASH_SOURCE[0]}" != "$0" ] || main "$@"
