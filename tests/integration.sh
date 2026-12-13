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
node tests/cockpit.mjs
if [ "${E2E:-}" = 1 ]; then node tests/schutz.mjs http://localhost:3100; fi
