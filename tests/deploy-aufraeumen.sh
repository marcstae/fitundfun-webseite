#!/usr/bin/env bash
# Prüft aufraeumen() aus scripts/deploy.sh: neueste N Kopien bleiben, BEHALTEN bleibt und zählt nicht mit,
# fremde Ordner bleiben. Aufruf: bash tests/deploy-aufraeumen.sh
set -euo pipefail
. "$(dirname "$0")/../scripts/deploy.sh"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
for t in 20261101T000000Z 20261102T000000Z 20261103T000000Z 20261104T000000Z 20261105T000000Z; do mkdir "$T/pre-a-von-b-$t"; done
mkdir "$T/pre-wartung-20261106T000000Z"            # neueste Kopie, anderer Zweck
mkdir "$T/pre-alt-von-x-20261001T000000Z"; touch "$T/pre-alt-von-x-20261001T000000Z/BEHALTEN"
mkdir "$T/fremder-ordner"
aufraeumen "$T" 3 > /dev/null
ist=$(cd "$T" && ls -1 | sort | tr '\n' ' ')
soll="fremder-ordner pre-a-von-b-20261104T000000Z pre-a-von-b-20261105T000000Z pre-alt-von-x-20261001T000000Z pre-wartung-20261106T000000Z "
[ "$ist" = "$soll" ] || { echo "✘ aufraeumen: erwartet «${soll}», ist «${ist}»"; exit 1; }
aufraeumen "$T/leer-gibt-es-nicht" 3   # kein Ordner: nichts tun, kein Fehler
echo "✔ aufraeumen: neueste 3 bleiben, BEHALTEN und fremde Ordner bleiben"
