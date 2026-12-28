#!/usr/bin/env bash
# Testseite neben der echten Seite: eigener Ordner, eigene Container, eigene Daten (docs/betrieb.md).
#   Auf dem Laptop:   SERVER=<ssh-name> bash scripts/testseite.sh deploy
#     Bringt den aktuellen Arbeitsstand direkt auf die Testseite, auch ohne Commit. Er geht per SSH auf den
#     Server und nicht über GitHub: Entwürfe werden so nicht öffentlich.
#   Auf dem Server, im Ordner der Testseite:
#     bash scripts/testseite.sh einrichten   einmalig: .env mit eigenen Schlüsseln
#     bash scripts/testseite.sh login        Passwort für den Browser-Login setzen
#     bash scripts/testseite.sh mail         SMTP-Benutzer von SMTP2GO und erlaubte Testadressen setzen
#     bash scripts/testseite.sh start        bauen und starten
#     bash scripts/testseite.sh daten        neuestes Backup der echten Seite einspielen (ersetzt alle Testdaten)
set -euo pipefail

ORDNER=${TEST_ORDNER:-docker-compose/fitundfun-test}

env_laden() {
  [ -f .env ] || { echo "Zuerst: bash scripts/testseite.sh einrichten" >&2; exit 1; }
  set -a; . ./.env; set +a
  # Nie die Container oder Daten der echten Seite treffen.
  [ "${STACK:-fitundfun}" != fitundfun ] && [[ "${PB_DATA_DIR:-}" == *"$STACK"* ]] ||
    { echo "Diese .env gehört nicht zur Testseite." >&2; exit 1; }
}

compose() { docker compose -f docker-compose.yml -f compose.test.yml "$@"; }

deploy() {
  : "${SERVER:?SSH-Name des Servers setzen, z. B. SERVER=meinserver}"
  cd "$(git rev-parse --show-toplevel)"
  # Auch neue Dateien mitnehmen, ohne den eigenen Index oder Zweig zu verändern.
  local index stand
  index=$(mktemp); trap "rm -f '$index'" EXIT
  cp "$(git rev-parse --git-path index)" "$index"
  GIT_INDEX_FILE=$index git add -A
  stand=$(git commit-tree "$(GIT_INDEX_FILE=$index git write-tree)" -p HEAD -m "Testseite: Stand von $(git branch --show-current)")
  ssh "$SERVER" "mkdir -p '$ORDNER' && cd '$ORDNER' && git init -q"
  git push -q --force "$SERVER:$ORDNER" "$stand:refs/heads/eingang"
  ssh "$SERVER" "cd '$ORDNER' && git reset -q --hard eingang && git clean -qfd && { [ ! -f .env ] || bash scripts/testseite.sh start; }"
}

# Über stdin, damit das Passwort nicht in der Prozessliste steht.
verschluesseln() {
  printf '%s\n%s\n' "$1" "$1" | docker run --rm -i caddy:2.11-alpine caddy hash-password 2>/dev/null | grep -oE '\$2[aby]\$.{56}'
}

einrichten() {
  [ ! -e .env ] || { echo ".env besteht schon." >&2; exit 1; }
  local basis=$HOME/docker-data/fitundfun-test
  mkdir -p "$basis/pb_data" "$basis/pb_backups"
  umask 077
  cat > .env <<ENV
STACK=fitundfun-test
TEST_PORT=3943
SITE_URL=https://test.fitund.fun
NEXT_PUBLIC_PB_URL=https://test.fitund.fun/medien
PB_ORIGINS=https://test.fitund.fun
PB_DATA_DIR=$basis/pb_data
BACKUP_DIR=$basis/pb_backups
# Woher «daten» die Kopie nimmt, nur lesend.
ECHTE_BACKUPS=$HOME/docker-data/fitundfun-webseite/pb_backups
FAMILY_ACCESS_SECRET=$(openssl rand -hex 32)
REVALIDATE_SECRET=$(openssl rand -hex 32)
# Bis «login» gilt ein zufälliges Passwort, das niemand kennt: Die Testseite bleibt zu.
TEST_LOGIN_HASH='$(verschluesseln "$(openssl rand -hex 24)")'
# Nur an diese Adressen gehen Mails, kommagetrennt. Alles andere landet bei der ersten.
MAIL_NUR_AN=
SMTP2GO_BENUTZER=
SMTP2GO_PASSWORT=
ENV
  echo "Weiter mit: bash scripts/testseite.sh login"
}

# In einfachen Anführungszeichen: Sonst ersetzen Compose und Bash die $-Teile.
setzen() {
  (umask 077; { grep -v "^$1=" .env; printf "%s='%s'\n" "$1" "$2"; } > .env.neu)
  mv .env.neu .env
}

login() {
  env_laden
  local eins zwei hash
  read -rsp "Neues Passwort für test.fitund.fun: " eins; echo
  read -rsp "Nochmals: " zwei; echo
  [ -n "$eins" ] && [ "$eins" = "$zwei" ] || { echo "Leer oder nicht gleich." >&2; exit 1; }
  hash=$(verschluesseln "$eins")
  setzen TEST_LOGIN_HASH "$hash"
  echo "Gesetzt. Benutzername: lager"
  if [ -n "$(docker ps -q --filter "name=^${STACK}-web$")" ]; then env_laden; compose up -d tor; fi
}

# Nur anmelden, nichts verschicken. Die Zugangsdaten gehen über stdin, nicht in die Prozessliste.
smtp_pruefen() {
  local u=${1//\\/\\\\} p=${2//\\/\\\\}
  printf 'url = "%s"\nuser = "%s:%s"\nrequest = "NOOP"\n' "${SMTP2GO_URL:-smtps://mail.smtp2go.com:465}" "${u//\"/\\\"}" "${p//\"/\\\"}" |
    curl -sS -m 30 -o /dev/null -K -
}

mail() {
  env_laden
  local benutzer passwort an adresse="[^][:space:],*'@]+@[^][:space:],*'@]+"
  read -rp "SMTP-Benutzer von SMTP2GO: " benutzer
  read -rsp "Passwort dazu (bleibt unsichtbar): " passwort; echo
  read -rp "Testmails nur an diese E-Mail-Adresse (mehrere mit Komma): " an
  an=${an// /}
  # Die .env setzt Werte in einfache Anführungszeichen.
  [ -n "$benutzer" ] && [ -n "$passwort" ] && [[ "$benutzer$passwort" != *"'"* ]] ||
    { echo "Benutzer oder Passwort ist leer oder enthält das Zeichen '. Nichts geändert." >&2; exit 1; }
  # Nie «*»: Von der Testseite ginge sonst Post an echte Familien.
  [[ "$an" =~ ^$adresse(,$adresse)*$ ]] || { echo "Das ist keine E-Mail-Adresse. Nichts geändert." >&2; exit 1; }
  smtp_pruefen "$benutzer" "$passwort" || { echo "Anmeldung bei SMTP2GO fehlgeschlagen. Nichts geändert." >&2; exit 1; }
  setzen SMTP2GO_BENUTZER "$benutzer"
  setzen SMTP2GO_PASSWORT "$passwort"
  setzen MAIL_NUR_AN "$an"
  echo "Anmeldung bei SMTP2GO klappt. Testmails gehen nur an: $an"
  if [ -n "$(docker ps -q --filter "name=^${STACK}-web$")" ]; then env_laden; compose up -d --wait web; fi
}

start() {
  env_laden
  # Wie scripts/deploy.sh: Sonst bleibt das zuerst geladene Node.js samt seinen Lücken.
  compose build --pull
  [ -f "$PB_DATA_DIR/data.db" ] || daten
  compose up -d --wait --wait-timeout 300
  # Caddy liest seine Datei nur beim Start.
  compose restart tor
  echo "Testseite läuft: $SITE_URL"
}

daten() {
  env_laden
  local zip
  zip=$(ls -t "$ECHTE_BACKUPS"/@auto_*.zip | head -1)
  [ -f "$zip" ] || { echo "Kein Backup in $ECHTE_BACKUPS" >&2; exit 1; }
  echo "Spiele ein: ${zip##*/}"
  compose build pb
  compose stop pb
  # Die Dateien gehören dem Benutzer im Container, deshalb dort löschen und entpacken.
  docker run --rm -v "$PB_DATA_DIR:/pb/pb_data" -v "$zip:/kopie.zip:ro" --entrypoint sh "$STACK-webseite-pb" -euc '
    find /pb/pb_data -mindepth 1 -delete
    unzip -q /kopie.zip -d /pb/pb_data
    touch /pb/pb_data/.testkopie'
  # Beim Start stellt PocketBase das Familienkonto auf den Schlüssel der Testseite um (backup.pb.js) und
  # entschärft die Kopie (testseite.pb.js): keine Nachtbackups, keine wartende Post der echten Seite.
  compose up -d --wait pb
  # Der Webserver hält Listen im Zwischenspeicher.
  [ -z "$(docker ps -q --filter "name=^${STACK}-web$")" ] || compose restart web
  echo "Testdaten sind auf dem Stand von ${zip##*/}"
}

case "${1:-}" in
  deploy | einrichten | login | mail | start | daten) "$1" ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
