# Nur eigene Testserver beenden. Ein belegter Port ist kein Grund, fremde Prozesse zu stoppen.
stoppe_server() {
  local pid
  [ -f "$S/$1.pid" ] || return 0
  pid=$(cat "$S/$1.pid")
  [[ "$pid" =~ ^[1-9][0-9]*$ ]] || return 1
  lsof -nP -a -p "$pid" -iTCP:"$2" -sTCP:LISTEN >/dev/null || return 0
  kill "$pid"
  # Der Port ist zu, bevor PocketBase die Datenbank geschlossen hat. Bis dahin ist sie gesperrt.
  for i in {1..100}; do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.1; done
}

starte_next() {
  export TZ=Europe/Zurich NEXT_PUBLIC_PB_URL=$P PB_INTERNAL_URL=$P WEB_INTERNAL_URL=http://localhost:3100 SITE_URL=http://localhost:3100
  # Mails gehen nur an den nachgebauten Mailserver (tests/mailserver.mjs), nie nach draussen.
  export SMTP2GO_URL=smtp://127.0.0.1:8025 SMTP2GO_BENUTZER=test SMTP2GO_PASSWORT=test MAIL_NUR_AN="${MAIL_NUR_AN-*}"
  export FAMILY_ACCESS_SECRET="$(cat "$S/fam-secret")" REVALIDATE_SECRET="$(cat "$S/rev-secret")"
  nohup node "$R/node_modules/next/dist/bin/next" start -H 127.0.0.1 -p 3100 >> "$S/next.log" 2>&1 < /dev/null &
  echo $! > "$S/next.pid"
  for i in $(seq 1 60); do
    curl -sf -o /dev/null http://localhost:3100/login && return 0
    sleep 0.5
  done
  return 1
}
