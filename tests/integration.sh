#!/usr/bin/env bash
# Neue Datenbank mit lokalen Beispieldateien, auch für CI ohne private Datenkopie.
set -euo pipefail
R=$(cd "$(dirname "$0")/.." && pwd)
cd "$R"
umask 077
mkdir -p .test
S=$(mktemp -d "$R/.test/integration.XXXXXXXX")
echo "Testlauf $S"
export TEST_DIR=$S TEST_DATEN=synthetisch
source tests/prozesse.sh
trap 'stoppe_server next 3100; stoppe_server pb 8091' EXIT
bash tests/umgebung.sh "${1:-}"
E2E_EDITOR_EMAIL=test-cockpit@example.invalid E2E_EDITOR_PASSWORT="$(cat "$S/ed-pw")" E2E_LAGERPASSWORT="$(cat "$S/lager-pw")" \
  node tests/website.mjs http://localhost:3100
if [ "${E2E:-}" = 1 ]; then node tests/schutz.mjs http://localhost:3100; fi
node tests/cockpit.mjs
node tests/anmeldung.mjs

# Eine verworfene Liste darf nach dem Neustart nicht von der Festplatte zurückkehren.
stoppe_server next 3100
for i in {1..30}; do
  curl -sf -o /dev/null http://localhost:3100/login || break
  sleep 0.1
done
P=http://127.0.0.1:8091
starte_next

# Wie beim Deploy bleibt Next während der Datenkopie online. Nur die eigene Testinstanz stoppen.
W=http://localhost:3100
# Nur die Startseite vorladen. Links und Lagerhaus dürfen noch keinen Cache-Eintrag haben.
curl -fsS "$W/" > "$S/start.html"
grep -q "/lager/2027" "$S/start.html"
stoppe_server pb 8091
for i in {1..30}; do
  curl -sf -o /dev/null http://127.0.0.1:8091/api/health || break
  sleep 0.1
done
curl -fsS "$W/lager/2027" > "$S/ausfall.html"
# React kann benachbarte Textknoten in der Überschrift durch einen Kommentar trennen.
grep -Eq '<h1[^>]*>Lager (<!-- -->)?2027</h1>' "$S/ausfall.html"
grep -q "Aktualisierte Lagerbeschreibung" "$S/ausfall.html"
grep -q "Dokumente sind vorübergehend nicht erreichbar" "$S/ausfall.html"
if grep -q "https://example.invalid/test" "$S/ausfall.html"; then exit 1; fi
curl -fsS "$W/kontakt" > "$S/kontakt.html"
grep -q "Kontaktliste ist vorübergehend nicht erreichbar" "$S/kontakt.html"
echo "✔ Nach einem Neustart bleibt die neue Lagerseite ohne PocketBase verfügbar und das geschützte Album gesperrt"

# Ein Abbruch vor dem geplanten Neustart hinterlässt eine leere Markierung.
db="$S/pb_data/data.db"
marke="$S/pb_data/backups/.wiederhergestellt"
touch "$marke"
# Wartende Post aus einem Backup ging vielleicht längst hinaus: nicht nochmals senden.
sqlite3 -cmd ".timeout 10000" "$db" "insert into post (id,an,betreff,html,text,status,created,updated) values ('backuppost00001','a@example.ch','x','x','x','wartend','2027-01-01 00:00:00.000Z','2027-01-01 00:00:00.000Z')"
kennung=$(sqlite3 "$db" "select cookie_version from lagerpasswort")
sqlite3 "$db" "create trigger schreibfehler before update on lagerpasswort begin select raise(abort,'Test-Schreibfehler'); end;"
start=( "${PB_BIN:-.pb-local/pocketbase}" migrate up --dir "$S/pb_data" --hooksDir pb/pb_hooks --migrationsDir pb/pb_migrations )
if "${start[@]}" > "$S/abbruch.log" 2>&1; then exit 1; fi
grep -q Test-Schreibfehler "$S/abbruch.log"
test -f "$marke"
sqlite3 "$db" "drop trigger schreibfehler"
"${start[@]}"
test ! -e "$marke"
test "$(sqlite3 "$db" "select status from post where id='backuppost00001'")" = unklar
test "$kennung" != "$(sqlite3 "$db" "select cookie_version from lagerpasswort")"
echo "✔ Bei Schreibfehler startet PocketBase erst, wenn die alten Freischaltungen ungültig sind"
