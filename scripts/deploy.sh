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
  while IFS= read -r d; do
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
  local daten="${PB_DATA_DIR:-./pb_data}" alt neu ziel

  # Der Tag «deployed» zeigt auf den Code, der läuft. HEAD kann nach einem abgebrochenen Lauf schon weiter sein.
  alt=$(git rev-parse --short refs/tags/deployed 2>/dev/null) ||
    { echo "Tag «deployed» fehlt: einmal «git tag deployed <laufender Commit>» setzen." >&2; exit 1; }
  git pull --ff-only
  neu=$(git rev-parse --short HEAD)
  echo "Deploy $alt -> $neu"

  docker compose build --pull

  # Im Namen auch der bisherige Commit: Zum Zurückgehen braucht es Daten und Code von vorher.
  ziel="$DEPLOY_BACKUP_DIR/pre-$neu-von-$alt-$(date -u +%Y%m%dT%H%M%SZ)"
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
  aufraeumen "$DEPLOY_BACKUP_DIR" "${DEPLOY_BACKUP_BEHALTEN:-5}"

  # Secret über stdin, nicht in der Prozessliste.
  printf '{"secret":"%s"}' "$REVALIDATE_SECRET" |
    curl -fsS -o /dev/null -X POST http://127.0.0.1:3843/api/revalidate -H 'content-type: application/json' --data @-
  echo "Fertig: $neu läuft, Cache neu aufgebaut."
}

# Nur ausführen, nicht beim Einlesen durch den Test (tests/deploy-aufraeumen.sh).
[ "${BASH_SOURCE[0]}" != "$0" ] || main "$@"
