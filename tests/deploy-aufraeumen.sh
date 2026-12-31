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
git() { if [ "$1" = status ]; then echo "${ZUSTAND:-}"; else echo abc123; fi; }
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

# live.sh hat einen Stand geprüft, danach kam noch ein Merge dazu: nichts bauen, nichts stoppen. Das Git oben meldet immer abc123.
rm -rf "$T/cache-erneuert" "$T"/kopien/pre-abc123-*
if ERWARTET=anderer bash "$T/scripts/deploy.sh" > "$T/lauf.log" 2>&1; then echo "✘ deploy: ungeprüfter Stand ausgerollt"; exit 1; fi
grep -q 'Nichts gebaut' "$T/lauf.log" && [ ! -e "$T/cache-erneuert" ] || { cat "$T/lauf.log"; exit 1; }
for datei in ' M src/datei.ts' '?? pb/pb_hooks/lokal.js'; do
  if ZUSTAND="$datei" ERWARTET=abc123 bash "$T/scripts/deploy.sh" > "$T/lauf.log" 2>&1; then exit 1; fi
  grep -q 'Lokale Änderungen' "$T/lauf.log" && [ ! -e "$T/cache-erneuert" ] || { cat "$T/lauf.log"; exit 1; }
done
ERWARTET=abc123 bash "$T/scripts/deploy.sh" > "$T/lauf.log" 2>&1 || { cat "$T/lauf.log"; exit 1; }
echo "✔ deploy: nur der Stand, den live.sh geprüft hat"

# Der echte Datenvergleich: Während des Deploys meldet sich eine Familie an und eine wartende Mail geht hinaus. Kein Fehler.
# Ändert sich dagegen etwas an den bisherigen Einträgen, fällt es auf.
V="$(cd "$(dirname "$0")/.." && pwd)/scripts/datenstand.py"; D="$T/daten"; mkdir -p "$D/storage"
db() { python3 -c 'import sqlite3, sys; v = sqlite3.connect(sys.argv[1]); v.executescript(sys.argv[2]); v.close()' "$D/data.db" "$1"; }
stand() { python3 "$V" "$D" "$T/$1" > /dev/null; }
# Wie deploy.sh: Neue Zeilen sind in Ordnung, fehlende oder geänderte nicht.
gleich() { stand jetzt; [ -z "$(diff "$T/kopie" "$T/jetzt" | grep "^<")" ]; }
db "create table _collections (name, type); insert into _collections values ('anmeldungen','base'), ('post','base'), ('lager','base');
    create table lager (id, titel); insert into lager values ('l1','Lager');
    create table anmeldungen (id, kontakt, created); insert into anmeldungen values ('a1','Muster','2028-01-01 11:59:59.900Z');
    create table post (id, an, status, versuche, naechster, fehler, gesendet, updated, created); insert into post values ('p1','a@example.ch','wartend',0,'','','','','2028-01-01 11:00:00.000Z'), ('p2','c@example.ch','gesendet',1,'','','gestern','','2028-01-01 10:00:00.000Z');"
stand kopie
db "insert into anmeldungen values ('a0','Neu','2028-01-01 12:00:00.100Z'); insert into post values ('p0','b@example.ch','wartend',0,'','','','','2028-01-01 12:00:00.100Z');
    update post set status = 'gesendet', versuche = 1, gesendet = 'jetzt', updated = 'jetzt';"
gleich || { echo "✘ Neue Anmeldung oder verschickte Mail gilt als Fehler"; diff "$T/kopie" "$T/jetzt"; exit 1; }
for schaden in "update anmeldungen set kontakt = 'X' where id = 'a1'" "delete from anmeldungen where id = 'a1'" "update post set an = 'x' where id = 'p1'" "delete from post where id = 'p1'" "update post set status = 'wartend', gesendet = '' where id = 'p2'" "update lager set titel = 'X'" "insert into lager values ('l2','Neu')"; do
  cp "$D/data.db" "$T/heil.db"; db "$schaden"
  if gleich; then echo "✘ Nicht bemerkt: $schaden"; exit 1; fi
  cp "$T/heil.db" "$D/data.db"
done
echo "✔ datenstand: Neues während des Deploys ist kein Fehler, Änderungen an Bisherigem schon"
