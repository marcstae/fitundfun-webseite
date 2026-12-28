#!/usr/bin/env bash
# Prüft aufraeumen() aus scripts/deploy.sh: neueste N Kopien bleiben, BEHALTEN bleibt und zählt nicht mit,
# fremde Ordner bleiben. Aufruf: bash tests/deploy-aufraeumen.sh
set -euo pipefail
. "$(dirname "$0")/../scripts/deploy.sh"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
for t in 20261101T000000Z 20261102T000000Z 20261103T000000Z 20261104T000000Z 20261105T000000Z; do mkdir "$T/pre-a-von-b-$t"; done
mkdir "$T/pre-wartung-20261106T000000Z"            # neueste Kopie, anderer Zweck
mkdir "$T/pre-c-von-d-20261001T000000Z"; touch "$T/pre-c-von-d-20261001T000000Z/BEHALTEN"
mkdir "$T/fremder-ordner"
mkdir "$T/pre-privat-Z"
for wert in 0 -1 fünf 100000000000000000000; do
  if aufraeumen "$T" "$wert" 2>/dev/null; then exit 1; fi
  [ -d "$T/pre-a-von-b-20261101T000000Z" ] || exit 1
done
aufraeumen "$T" 3 > /dev/null
ist=$(cd "$T" && ls -1 | sort | tr '\n' ' ')
soll="fremder-ordner pre-a-von-b-20261103T000000Z pre-a-von-b-20261104T000000Z pre-a-von-b-20261105T000000Z pre-c-von-d-20261001T000000Z pre-privat-Z pre-wartung-20261106T000000Z "
[ "$ist" = "$soll" ] || { echo "✘ aufraeumen: erwartet «${soll}», ist «${ist}»"; exit 1; }
aufraeumen "$T/leer-gibt-es-nicht" 3   # kein Ordner: nichts tun, kein Fehler
echo "✔ aufraeumen: neueste 3 bleiben, BEHALTEN und fremde Ordner bleiben"

# Ein abweichender Datenstand nach dem Start ist ein Fehler. Kein echtes Git, Docker oder Netzwerk.
mkdir -p "$T/scripts" "$T/pb_data" "$T/kopien/pre-a-von-b-20260101T000000Z"
cp "$(dirname "$0")/../scripts/deploy.sh" "$T/scripts/"
echo alt > "$T/pb_data/data.db"
cat > "$T/.env" <<'ENV'
DEPLOY_BACKUP_DIR=./kopien
DEPLOY_BACKUP_BEHALTEN=1
PB_DATA_DIR=./pb_data
REVALIDATE_SECRET=test
git() { echo abc123; }
docker() { if [ "$2" = up ]; then echo neu > pb_data/data.db; fi; }
python3() { cp "$2/data.db" "$3"; }
curl() { cat > cache-erneuert; }
ENV
if bash "$T/scripts/deploy.sh" > "$T/lauf.log" 2>&1; then exit 1; fi
[ -s "$T/cache-erneuert" ] && [ -d "$T/kopien/pre-a-von-b-20260101T000000Z" ] || exit 1
grep -q 'Kopien behalten' "$T/lauf.log"
echo "✔ deploy: abweichender Datenstand meldet Fehler und behält alle Kopien"

# Eine Migration ergänzt nur: kein Fehler, und die alte Kopie darf weg.
rm -f "$T/cache-erneuert"; echo alt > "$T/pb_data/data.db"; rm -rf "$T"/kopien/pre-abc123-*
sed -i.bak 's/echo neu > pb_data/printf "alt\\nneu\\n" > pb_data/' "$T/.env"
bash "$T/scripts/deploy.sh" > "$T/lauf.log" 2>&1 || { cat "$T/lauf.log"; exit 1; }
grep -q 'Nur Neues dazugekommen' "$T/lauf.log" && [ -s "$T/cache-erneuert" ] || { cat "$T/lauf.log"; exit 1; }
echo "✔ deploy: neue Sammlungen und Felder sind kein Fehler"
