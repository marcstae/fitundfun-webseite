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
