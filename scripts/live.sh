#!/usr/bin/env bash
# Vom Stand auf der Testseite zur echten Seite. Auf dem Laptop, im Zweig, der gerade auf der Testseite läuft:
#   SERVER=<ssh-name> bash scripts/live.sh
# Erster Aufruf: prüft, probt die Datenbankänderungen und eröffnet den Pull Request. Die Freigabe ist der Merge.
# Nach dem Merge derselbe Aufruf nochmals: rollt genau diesen Stand aus und prüft die öffentliche Seite.
# Ohne Rückfragen, etwa für Claude: PROBE=ja (ersetzt die Testdaten), TROTZDEM=ja (auch wenn gerade jemand speichert).
set -euo pipefail

TEST=${TEST_ORDNER:-docker-compose/fitundfun-test}
ECHT=${LIVE_ORDNER:-docker-compose/fitundfun-webseite}

halt() { echo "✘ $*" >&2; exit 1; }
ja() { # <Frage> <Antwort aus der Umgebung>
  [ "${2:-}" = ja ] && return
  [ -t 0 ] || halt "$1 (Abbruch, ohne Terminal keine Rückfrage)"
  local antwort; read -rp "$1 (ja/nein) " antwort; [ "$antwort" = ja ] || halt "Abgebrochen."
}

vorbereiten() {
  git merge-base --is-ancestor origin/main HEAD ||
    halt "main ist weiter als dieser Zweig. Zuerst «git merge origin/main», auf die Testseite bringen und dort nochmals anschauen."

  # Bestehende Migrationen sind auf der echten Seite schon gelaufen (E-04).
  local geaendert neu
  geaendert=$(git diff --name-only --diff-filter=MDR origin/main HEAD -- pb/pb_migrations)
  [ -z "$geaendert" ] || halt "Bestehende Migration geändert: $geaendert"

  # Werte, die docker-compose.yml erwartet, in der .env der echten Seite aber fehlen. Nur Namen, nie Werte.
  local gesetzt name
  gesetzt=" $(ssh "$SERVER" "grep -oE '^[A-Z0-9_]+=.' '$ECHT/.env' | cut -d= -f1 | sort -u" | tr '\n' ' ') "
  for name in $(grep -oE '\$\{[A-Z0-9_]+:\?' docker-compose.yml | tr -d '${:?' | sort -u); do
    [[ "$gesetzt" == *" $name "* ]] || halt "In der .env der echten Seite fehlt $name, sie würde nicht starten."
  done
  for name in $(grep -oE '\$\{[A-Z0-9_]+:-\}' docker-compose.yml | tr -d '${:}-' | sort -u); do
    [[ "$gesetzt" == *" $name "* ]] || echo "! In der .env der echten Seite fehlt $name. Ohne den Wert bleibt die Funktion dort aus."
  done

  neu=$(git diff --name-only --diff-filter=A origin/main HEAD -- pb/pb_migrations | wc -l | tr -d ' ')
  if [ "$neu" != 0 ]; then
    ja "$neu neue Migrationen auf dem neuesten echten Backup proben? Das ersetzt alle Testdaten." "${PROBE:-}"
    ssh "$SERVER" "$teststand && bash scripts/testseite.sh daten" || halt "Die Probe ist gescheitert. Stand der Testseite prüfen. Auf der echten Seite ist nichts passiert."
    echo "✔ Migrationen laufen auf den echten Daten"
  fi

  git push -q -u origin "$zweig"
  # Nur offene: «gh pr view» fände auch den schon gemergten Pull Request der letzten Freigabe.
  local pr
  pr=$(gh pr list --head "$zweig" --state open --json url --jq '.[0].url // empty')
  [ -n "$pr" ] || pr=$(gh pr create --base main --head "$zweig" --fill)
  echo "CI läuft, rund drei Minuten …"
  # Gleich nach dem Eröffnen kennt GitHub die Prüfungen noch nicht, und gleich nach dem Push zeigt es noch die des vorigen Stands.
  local bekannt=
  for _ in {1..24}; do
    if [ "$(gh pr view "$pr" --json headRefOid --jq .headRefOid)" = "$(git rev-parse HEAD)" ] && [[ "$(gh pr checks "$pr" 2>&1)" != *"no checks reported"* ]]; then bekannt=ja; break; fi
    sleep 5
  done
  [ -n "$bekannt" ] || halt "GitHub hat die Prüfung dieses Stands noch nicht begonnen. Bitte in ein paar Minuten nochmals aufrufen: $pr"
  gh pr checks "$pr" --watch --fail-fast >/dev/null || halt "Die CI ist nicht grün: $pr"
  echo "✔ CI grün. Freigeben mit Merge: $pr"
  echo "Danach nochmals: SERVER=$SERVER bash scripts/live.sh"
}

ausrollen() {
  local schreibt
  schreibt=$(ssh "$SERVER" "cd '$ECHT' && set -a && . ./.env && set +a && python3 -" < scripts/schreibzugriffe.py) || halt "Schreibzugriffe nicht lesbar."
  [ -z "$schreibt" ] || { echo "$schreibt"; ja "In den letzten 15 Minuten wurde gespeichert. Trotzdem ausrollen?" "${TROTZDEM:-}"; }
  ssh "$SERVER" "cd '$ECHT' && $sauber" || halt "Live-Ordner geändert oder nicht lesbar. Nichts gebaut. Bitte auf dem Server git status prüfen."
  # Losgelöst: Ein Abbruch der Verbindung trifft den Deploy nicht. Zuerst holen, damit schon das neue deploy.sh läuft.
  ssh "$SERVER" "cd '$ECHT' && log=\$(mktemp /tmp/fitundfun-deploy.XXXXXX) && { setsid nohup bash -c 'git pull -q --ff-only && [ \$(git rev-parse HEAD^{tree}) = $stand ] && ERWARTET=$stand bash scripts/deploy.sh; echo EXIT=\$?' > \"\$log\" 2>&1 < /dev/null & } && until grep -q '^EXIT=' \"\$log\"; do sleep 3; done; tail -n 12 \"\$log\"; grep -q '^EXIT=0' \"\$log\"" ||
    halt "Der Deploy meldet einen Fehler. Zuerst die Ausgabe oben und docs/betrieb.md «Deploy» lesen. Die Kopie erst einspielen, wenn klar ist, was seither dazukam: Neue Anmeldungen gingen dabei verloren."
  bash tests/produktion.sh || halt "Der neue Stand läuft, aber die öffentliche Prüfung schlägt an."
  echo "✔ Live: $(git log -1 --format=%h origin/main)"
}

: "${SERVER:?SSH-Name des Servers setzen, z. B. SERVER=meinserver}"
cd "$(git rev-parse --show-toplevel)"
zweig=$(git branch --show-current)
[ -n "$zweig" ] && [ "$zweig" != main ] || halt "Im Zweig aufrufen, der auf der Testseite läuft."
zustand=$(git status --porcelain -unormal)
[ -z "$zustand" ] || halt "Zuerst alles committen, sonst geht etwas anderes live, als du getestet hast."
git fetch -q origin main
stand=$(git rev-parse 'HEAD^{tree}')
sauber='zustand=$(git status --porcelain -unormal) && [ -z "$zustand" ]'
# Nach einem fehlgeschlagenen Build kann «laeuft» noch stimmen, während «daten» schon andere Migrationen liest.
teststand="cd '$TEST' && $sauber && [ \"\$(git rev-parse -q --verify 'laeuft^{tree}')\" = '$stand' ] && [ \"\$(git rev-parse 'HEAD^{tree}')\" = '$stand' ]"
ssh "$SERVER" "$teststand" ||
  halt "Auf der Testseite läuft ein anderer Stand. Zuerst «SERVER=$SERVER bash scripts/testseite.sh deploy» und dort anschauen."
echo "✔ Genau dieser Stand läuft auf der Testseite"
if [ "$(git rev-parse 'origin/main^{tree}')" = "$stand" ]; then ausrollen; else vorbereiten; fi
