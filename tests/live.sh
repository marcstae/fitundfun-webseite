#!/usr/bin/env bash
# Prüft scripts/live.sh mit echtem Git, aber nachgestelltem Server und GitHub. Aufruf: bash tests/live.sh
set -euo pipefail
R=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
mkdir -p "$T/bin" "$T/server/docker-compose"; export T
# ssh führt den Befehl im nachgestellten Heimordner des Servers aus, gh merkt sich nur seine Aufrufe.
cat > "$T/bin/ssh" <<'X'
#!/usr/bin/env bash
cd "$T/server" && exec bash -c "$2"
X
cat > "$T/bin/gh" <<'X'
#!/usr/bin/env bash
echo "gh $*" >> "$T/gh.log"
case "$*" in
  "pr list"*"--state open"*) [ ! -e "$T/pr" ] || echo "https://example.invalid/pr/1" ;;
  "pr create"*) touch "$T/pr" "$T/ci-kommt-noch"; echo "https://example.invalid/pr/1" ;;
  "pr checks"*) if [ -e "$T/ci-kommt-noch" ]; then rm "$T/ci-kommt-noch"; echo "no checks reported on the 'neu' branch" >&2; exit 1; fi; [ ! -e "$T/ci-rot" ] ;;
  *) echo "unerwartet: gh $*" >&2; exit 1 ;;
esac
X
printf '#!/usr/bin/env bash\nshift 0; exec "$@"\n' > "$T/bin/setsid"
printf '#!/bin/sh\n' > "$T/bin/sleep" # nicht wirklich warten
chmod +x "$T"/bin/*; export PATH="$T/bin:$PATH" SERVER=test

git init -q --bare "$T/origin.git"; git -C "$T/origin.git" symbolic-ref HEAD refs/heads/main
git clone -q "$T/origin.git" "$T/laptop" 2>/dev/null; cd "$T/laptop"; git checkout -q -b main
mkdir -p scripts tests pb/pb_migrations; cp "$R/scripts/live.sh" "$R/scripts/schreibzugriffe.py" scripts/
echo 'echo "deploy" >> "$T/deploy.log"' > scripts/deploy.sh; echo 'echo "geprüft" >> "$T/deploy.log"' > tests/produktion.sh
echo '[ "$1" = daten ] && echo "probe" >> "$T/deploy.log"' > scripts/testseite.sh
printf 'x: ${PFLICHT:?fehlt}\ny: ${WAHL:-}\n' > docker-compose.yml; echo alt > pb/pb_migrations/1.js
git add -A; git commit -qm start; git push -q origin main
git clone -q "$T/origin.git" "$T/server/docker-compose/fitundfun-webseite"; cd "$T/server/docker-compose/fitundfun-webseite"
printf 'PFLICHT=ja\nPB_DATA_DIR=./pb_data\n' > .env; mkdir pb_data
log() { python3 -c 'import sqlite3,sys,time; c=sqlite3.connect("pb_data/auxiliary.db"); c.execute("create table if not exists _logs(created,data)"); c.execute("delete from _logs"); [c.execute("insert into _logs values(?,?)",(time.strftime("%Y-%m-%d %H:%M:%S",time.gmtime()),"{\"method\":\"POST\",\"url\":\"%s\"}"%u)) for u in sys.argv[1:]]; c.commit()' "$@"; }
log /api/files/token /api/collections/users/auth-refresh
test_auf() { rm -rf "$T/server/docker-compose/fitundfun-test"; git clone -q "$T/laptop" "$T/server/docker-compose/fitundfun-test"; git -C "$T/server/docker-compose/fitundfun-test" checkout -q "$(git -C "$T/laptop" rev-parse HEAD)"; git -C "$T/server/docker-compose/fitundfun-test" tag -f laeuft > /dev/null; }
cd "$T/laptop"

soll() { # <Fall> <Exitcode> <Text in der Ausgabe>
  local code=0; bash scripts/live.sh > "$T/aus" 2>&1 < /dev/null || code=$?
  [ "$code" = "$2" ] && grep -qF -- "$3" "$T/aus" || { echo "✘ $1 (Exit $code)"; cat "$T/aus"; exit 1; }
  echo "✔ $1"
}
soll "nicht auf main" 1 "Im Zweig aufrufen"
git checkout -q -b neu; echo a > a; soll "nichts Uncommittetes" 1 "Zuerst alles committen"
git add -A; git commit -qm a; mkdir -p "$T/server/docker-compose/fitundfun-test"; git clone -q "$T/origin.git" "$T/server/docker-compose/fitundfun-test"
soll "nur was auf der Testseite läuft" 1 "läuft ein anderer Stand"
test_auf; git -C "$T/server/docker-compose/fitundfun-test" tag -d laeuft > /dev/null; soll "Bau auf der Testseite gescheitert" 1 "läuft ein anderer Stand"
echo geändert > pb/pb_migrations/1.js; git commit -qam m; test_auf; soll "bestehende Migration geändert" 1 "Bestehende Migration geändert"
git reset -q --hard HEAD~1; sed -i.bak 's/$/ /;s/PFLICHT/ANDERE/' docker-compose.yml; rm docker-compose.yml.bak; git commit -qam c; test_auf; soll "Pflichtwert fehlt auf der echten Seite" 1 "fehlt ANDERE"
git reset -q --hard HEAD~1; echo neu > pb/pb_migrations/2.js; sed -i.bak 's/deploy"/neues deploy"/' scripts/deploy.sh; rm scripts/deploy.sh.bak; git add -A; git commit -qm n; test_auf
soll "Probe ersetzt Testdaten nur nach Rückfrage" 1 "Das ersetzt alle Testdaten"
[ ! -e "$T/deploy.log" ] && [ ! -e "$T/pr" ] || { echo "✘ bis hier darf nichts passiert sein"; exit 1; }
touch "$T/ci-rot"; PROBE=ja soll "rote CI hält an" 1 "CI ist nicht grün"; rm "$T/ci-rot"
PROBE=ja soll "Probe, Pull Request, grüne CI" 0 "Freigeben mit Merge"
grep -q "fehlt WAHL" "$T/aus" && [ "$(grep -c 'pr create' "$T/gh.log")" = 1 ] && ! grep -q deploy "$T/deploy.log" || { echo "✘ Hinweis, ein PR, noch kein Deploy"; exit 1; }
# main ist inzwischen weiter: ein anderer Pull Request wurde gemergt.
git clone -q "$T/origin.git" "$T/andere"; (cd "$T/andere"; echo b > b; git add -A; git commit -qm b; git push -q origin main)
PROBE=ja soll "main ist weiter" 1 "main ist weiter"
git fetch -q; git merge -q --no-edit origin/main; test_auf; PROBE=ja soll "nach dem Nachführen wieder bereit" 0 "Freigeben mit Merge"
(cd "$T/andere"; git fetch -q; git merge -q --no-ff --no-edit origin/neu; git push -q origin main)
(cd "$T/server/docker-compose/fitundfun-webseite"; log /api/collections/seiten/records/x)
soll "nicht, während jemand speichert" 1 "wurde gespeichert"
(cd "$T/server/docker-compose/fitundfun-webseite"; log /api/files/token)
soll "nach dem Merge: ausrollen und prüfen" 0 "Live:"
[ "$(tail -n 2 "$T/deploy.log" | tr '\n' ' ')" = "neues deploy geprüft " ] || { echo "✘ Reihenfolge oder altes deploy.sh"; cat "$T/deploy.log"; exit 1; }
# Nächste Freigabe aus demselben Zweig: Der alte Pull Request ist gemergt, es braucht einen neuen.
rm "$T/pr"; git fetch -q; git merge -q --ff-only origin/main; echo c > c; git add -A; git commit -qm c; test_auf
soll "zweite Freigabe aus demselben Zweig" 0 "Freigeben mit Merge"
[ "$(grep -c 'pr create' "$T/gh.log")" = 2 ] || { echo "✘ kein neuer Pull Request"; exit 1; }
echo "✔ live: alle Schritte in der richtigen Reihenfolge"
