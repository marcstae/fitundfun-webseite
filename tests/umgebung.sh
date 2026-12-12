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
[ -f "$DATEN/data.db" ] || { echo "Keine Datenkopie in $DATEN (TEST_DATEN setzen)." >&2; exit 1; }
[ -x "$PB" ] || { echo "PocketBase fehlt: $PB (PB_BIN setzen)." >&2; exit 1; }
mkdir -p "$S"
kill $(lsof -tiTCP:3100 -sTCP:LISTEN) $(lsof -tiTCP:8091 -sTCP:LISTEN) 2>/dev/null || true
sleep 1
# -p: Dateizeiten bleiben (Migration 39 liest daraus created/updated der Dokumente).
rm -rf "$S/pb_data" && cp -Rp "$DATEN" "$S/pb_data"
umask 077
for f in su-pw ed-pw lager-pw; do openssl rand -hex 12 > "$S/$f"; done
openssl rand -base64 48 | tr -d '\n' > "$S/fam-secret"
openssl rand -hex 24 > "$S/rev-secret"
"$PB" superuser upsert test-su@example.invalid "$(cat $S/su-pw)" --dir "$S/pb_data" > /dev/null

export TZ=Europe/Zurich FAMILY_ACCESS_SECRET="$(cat $S/fam-secret)" REVALIDATE_SECRET="$(cat $S/rev-secret)" WEB_INTERNAL_URL=http://localhost:3100
# Daten-Cache von Next aus früheren Läufen gehört zu einer anderen Datenkopie.
rm -rf .next/cache/fetch-cache
nohup "$PB" serve --http 127.0.0.1:8091 --dir "$S/pb_data" --automigrate=false \
  --hooksDir pb/pb_hooks --migrationsDir pb/pb_migrations > "$S/pb.log" 2>&1 &
for i in $(seq 1 40); do curl -sf http://127.0.0.1:8091/api/health > /dev/null && break; sleep 0.5; done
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
H=$(node --input-type=module -e "import { hashLagerpasswort } from './src/lib/family-access.ts'; console.log(await hashLagerpasswort(process.argv[1]))" "$(cat $S/lager-pw)" 2>/dev/null)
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
  rm -rf .next/cache/fetch-cache .next/dev
  npm run build > "$S/build.log" 2>&1 || { tail -30 "$S/build.log"; exit 1; }
  echo "Build ok"
fi
nohup npx next start -p 3100 > "$S/next.log" 2>&1 &
for i in $(seq 1 40); do curl -sf -o /dev/null http://localhost:3100/login && break; sleep 0.5; done
echo "Next bereit"
