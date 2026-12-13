#!/usr/bin/env bash
# Frische Testumgebung: Datenkopie, Test-PocketBase :8091, Wegwerf-Konten und -Secrets, Next-Build :3100.
# Startet die Server im Hintergrund (Logs in $S). Aufruf: bash tests/umgebung.sh [--ohne-build]
# Braucht eine Datenkopie (nie die echten Daten: Tests ändern und setzen zurück, löschen Statistik) und
# das PocketBase-Binary in der Version aus pb/Dockerfile:
#   TEST_DATEN (Standard .pb-local/pb_data, z. B. ein entpacktes Backup-Zip), PB_BIN (Standard .pb-local/pocketbase).
# Dazu sqlite3, openssl, curl, lsof, python3; für die Browser-Tests Chrome (Pfad über CHROME).
set -euo pipefail
R=$(cd "$(dirname "$0")/.." && pwd)
# Arbeitsordner (gitignored): Datenkopie, Wegwerf-Konten und -Secrets, Logs, Screenshots.
S=${TEST_DIR:-$R/.test}
DATEN=${TEST_DATEN:-.pb-local/pb_data}
PB=${PB_BIN:-.pb-local/pocketbase}
cd "$R"
[ "$DATEN" = synthetisch ] || [ -f "$DATEN/data.db" ] || { echo "Keine Datenkopie in $DATEN (TEST_DATEN setzen)." >&2; exit 1; }
[ -x "$PB" ] || { echo "PocketBase fehlt: $PB (PB_BIN setzen)." >&2; exit 1; }
umask 077
mkdir -p "$S"
[ ! -e "$S/pb_data" ] || { echo "Daten existieren schon. Leeres TEST_DIR wählen." >&2; exit 1; }
if lsof -nP -iTCP:3100 -iTCP:8091 -sTCP:LISTEN >/dev/null; then
  echo "Testport belegt. Server zuerst beenden." >&2; exit 1
fi
for f in su-pw ed-pw lager-pw; do openssl rand -hex 12 > "$S/$f"; done
openssl rand -base64 48 | tr -d '\n' > "$S/fam-secret"
openssl rand -hex 24 > "$S/rev-secret"
export TZ=Europe/Zurich FAMILY_ACCESS_SECRET="$(cat "$S/fam-secret")" REVALIDATE_SECRET="$(cat "$S/rev-secret")" WEB_INTERNAL_URL=http://localhost:3100
if [ "$DATEN" = synthetisch ]; then
  # Nur in der Testkopie den historischen Jimdo-Download durch eine lokale PDF ersetzen.
  export ADMIN_EMAIL=bootstrap@example.invalid ADMIN_PASSWORD="$(openssl rand -hex 16)" TEST_PDF="$S/test.pdf"
  printf '%%PDF-1.4\n%%Test\n' > "$TEST_PDF"
  # Erst bis 44. Beim Start migriert PocketBase die Beispiel-Dokumente wie beim Deploy.
  mkdir "$S/migrations"
  cp pb/pb_migrations/17000000{[0-3]?,4[0-4]}_*.js "$S/migrations/"
  sed 's/fileFromURL(DOWNLOAD + pfad, 120)/fileFromPath($os.getenv("TEST_PDF"))/' pb/pb_migrations/1700000017_import_jimdo.js > "$S/migrations/1700000017_import_jimdo.js"
  ! grep -q fileFromURL "$S/migrations/1700000017_import_jimdo.js" || exit 1
  "$PB" migrate up --dir "$S/pb_data" --hooksDir pb/pb_hooks --migrationsDir "$S/migrations" > "$S/migration.log"
  cp -Rp "$S/pb_data" "$S/vor-migration"
else
  # Dateizeiten für Migration 39 erhalten.
  cp -Rp "$DATEN" "$S/pb_data"
fi
"$PB" superuser upsert test-su@example.invalid "$(cat "$S/su-pw")" --dir "$S/pb_data" > /dev/null

# Der laufende Test braucht einen stabilen Server, auch wenn der Editor die Hooks berührt.
nohup "$PB" serve --hooksWatch=false --http 127.0.0.1:8091 --dir "$S/pb_data" --automigrate=false \
  --hooksDir pb/pb_hooks --migrationsDir pb/pb_migrations > "$S/pb.log" 2>&1 < /dev/null &
echo $! > "$S/pb.pid"
for i in $(seq 1 40); do curl -sf http://127.0.0.1:8091/api/health > /dev/null && break; sleep 0.5; done
curl -sf http://127.0.0.1:8091/api/health > /dev/null
if [ "$DATEN" = synthetisch ]; then
  python3 scripts/dokumente_pruefen.py "$S/vor-migration" "$S/pb_data"
fi
# Die Tests zählen ab null; ein echtes Backup bringt Besuche und das echte Saison-Salz mit.
sqlite3 "$S/pb_data/data.db" "delete from statistik; delete from statistik_salz"

P=http://127.0.0.1:8091
token() { curl -s -X POST "$P/api/collections/$1/auth-with-password" -H 'content-type: application/json' \
  -d "{\"identity\":\"$2\",\"password\":\"$3\"}" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])'; }
T=$(token _superusers test-su@example.invalid "$(cat $S/su-pw)"); echo "$T" > "$S/su-token"
# Login-Limit (10 je Minute, Migration 16) nur in der Testkopie anheben: Die Browser-Tests melden sich kurz
# hintereinander an; alle.sh wartete dafür zweimal 61 s. Die Regel bleibt aktiv, nur mit höherer Grenze.
curl -sf -X PATCH "$P/api/settings" -H "Authorization: $T" -H 'content-type: application/json' \
  -d '{"rateLimits":{"enabled":true,"rules":[{"label":"*:authWithPassword","audience":"","duration":60,"maxRequests":100}]}}' > /dev/null
EP=$(cat $S/ed-pw)
curl -sf -X POST "$P/api/collections/users/records" -H "Authorization: $T" -H 'content-type: application/json' \
  -d "{\"email\":\"test-cockpit@example.invalid\",\"password\":\"$EP\",\"passwordConfirm\":\"$EP\",\"rolle\":\"editor\",\"verified\":true,\"muss_passwort_aendern\":false}" > /dev/null
token users test-cockpit@example.invalid "$EP" > "$S/ed-token"
H=$(node --input-type=module -e "import { hashLagerpasswort } from './src/features/auth/family-access.ts'; console.log(await hashLagerpasswort(process.argv[1]))" "$(cat $S/lager-pw)" 2>/dev/null)
LID=$(sqlite3 "$S/pb_data/data.db" "select id from lagerpasswort limit 1")
curl -sf -X PATCH "$P/api/collections/lagerpasswort/records/$LID" -H "Authorization: $T" -H 'content-type: application/json' \
  -d "{\"password_hash\":\"$H\",\"passwort\":\"$(cat $S/lager-pw)\"}" > /dev/null
node -e '
const PocketBase = require("pocketbase").default ?? require("pocketbase"); const fs = require("fs"); const S = process.argv[1];
(async () => { const pb = new PocketBase("http://127.0.0.1:8091");
await pb.collection("users").authWithPassword("test-cockpit@example.invalid", fs.readFileSync(S + "/ed-pw", "utf8").trim());
fs.writeFileSync(S + "/ed-cookie", pb.authStore.exportToCookie({ httpOnly: false }).split(";")[0], { mode: 0o600 }); })();' "$S"
echo "PocketBase bereit, letzte Migration: $(sqlite3 "$S/pb_data/data.db" "select max(file) from _migrations where file like '17000%'")"

export NEXT_PUBLIC_PB_URL=$P PB_INTERNAL_URL=$P
if [ "${1:-}" != "--ohne-build" ]; then
  npm run build -- ${NEXT_BUILD_FLAGS:-} > "$S/build.log" 2>&1 || { tail -30 "$S/build.log"; exit 1; }
  echo "Build ok"
fi
source "$R/tests/prozesse.sh"
starte_next
# Wie beim Deploy den Build-Cache verwerfen, auch wenn der Build ohne Datenbank entstand.
printf '{"secret":"%s"}' "$REVALIDATE_SECRET" |
  curl -fsS -o /dev/null -X POST http://localhost:3100/api/revalidate -H 'content-type: application/json' --data @-
echo "Next bereit"
