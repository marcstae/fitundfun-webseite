#!/usr/bin/env bash
# Alle Tests auf frischer Datenkopie: Unit, Server-Grenzfälle, Statistik im Browser, Website-E2E,
# Datenvergleich, Logs, Backup, Saisons, Grafiken. Aufruf: bash tests/alle.sh [--ohne-build]
# Voraussetzungen siehe tests/umgebung.sh. Eigene Server werden nach dem Lauf beendet.
set -u
R=$(cd "$(dirname "$0")/.." && pwd)
# Arbeitsordner (gitignored): Datenkopie, Wegwerf-Konten und -Secrets, Logs, Screenshots.
cd "$R"
umask 077
mkdir -p .test
S=$(mktemp -d "${TEST_DIR:-$R/.test}/lauf.XXXXXXXX") || exit 1
export TEST_DIR=$S
echo "Testlauf $S"
source tests/prozesse.sh
trap 'stoppe_server next 3100; stoppe_server pb 8091' EXIT
fehler=0

testlauf() {
  local log="$S/$2.out"
  echo "== $1"
  shift 2
  if ! "$@" > "$log"; then
    echo "Testlauf fehlgeschlagen, siehe $log" >&2
    fehler=1
  fi
  echo "$(grep -c '^✔' "$log") ok"
  grep -E '^✘|BESTANDEN|FEHLER' "$log" || true
}

echo "== Unit-Tests"
npm test 2>&1 | grep -E "^ℹ (pass|fail)|^✖"
[ "${PIPESTATUS[0]}" = 0 ] || fehler=1
# Ohne Server laufen die Tests nur in Folgefehler: bei gescheitertem Setup mit seinem Log abbrechen.
echo "== Setup"; setup=$(bash tests/umgebung.sh "${1:-}" 2>&1) || { echo "$setup" | tail -30; echo "== Ergebnis: FEHLER (Setup)"; exit 1; }; echo "$setup" | tail -1
Q='select slug||"|"||titel||"|"||coalesce(daten,"") from seiten order by slug; select hero_titel||"|"||akzentfarbe from einstellungen; select jahr||"|"||titel||"|"||status from lager order by jahr; select titel||"|"||url||"|"||sort from links order by sort; select id,name,sensibel,sort from dokumente order by id; select count(*) from kontakte; select count(*) from kontaktgruppen;'
sqlite3 "$S/pb_data/data.db" "$Q" > "$S/vorher-e2e.txt" || exit 1
testlauf "Server-Grenzfälle" server-test bash tests/server.sh
sqlite3 "$S/pb_data/data.db" "delete from statistik" || exit 1
testlauf "Statistik im Browser" statistik-browser node tests/statistik.mjs
E2E_EDITOR_EMAIL=test-cockpit@example.invalid E2E_EDITOR_PASSWORT="$(cat "$S/ed-pw")" E2E_LAGERPASSWORT="$(cat "$S/lager-pw")" \
  testlauf "Website-E2E" e2e node tests/website.mjs http://localhost:3100
echo "== Daten nach den Tests"; sqlite3 "$S/pb_data/data.db" "$Q" > "$S/nachher-e2e.txt" || exit 1
# Erwartet (tests/website.mjs, Kopf): Ohne eigenen Kontakt-Datensatz legt das erste Speichern ihn mit Standardwerten an.
KS='kontakt|Kontakt|{"notfall":{"name":"Pistenrettung Brigels","telefon":"+41 81 920 14 34"}}'
grep -qxF "$KS" $S/vorher-e2e.txt || { grep -vxF "$KS" $S/nachher-e2e.txt > $S/nachher-ohne.txt; mv $S/nachher-ohne.txt $S/nachher-e2e.txt; echo "(Kontakt-Datensatz mit Standardwerten neu angelegt, erwartet)"; }
diff $S/vorher-e2e.txt $S/nachher-e2e.txt && echo "identisch ($(wc -l < $S/vorher-e2e.txt | tr -d ' ') Zeilen)" || fehler=1
echo "== PocketBase-Log (Hooks laden, keine Fehler)"; if grep -iE "error|exception|panic" $S/pb.log | grep -v "Wiederherstellung von kaputt" ; then fehler=1; else echo "sauber"; fi
echo "== Server-Log"; grep -iE "error|⨯|nicht lesbar|nicht gespeichert|nicht erreichbar" $S/next.log | grep -v "SITE_URL" | head -10 || true
testlauf "Backup (Zugriff, Inhalt, Wiederherstellung, Upload, Zeitplan)" backup-test node tests/backup.mjs
echo "== PocketBase-Log nach dem Backup-Test"; if grep -iE "error|exception|panic" $S/pb.log | grep -vi "Wiederherstellung von hochgeladen_" ; then fehler=1; else echo "sauber"; fi
testlauf "Saisons (Knöpfe, Zahlen, Herkunft, Regionen, Aufbewahrung, Löschen)" saison-test node tests/saisons.mjs
testlauf "Grafiken (Kennzahlen, 48 Stunden, Langzeit, Saisonkurven, Heatmap, Geräte, Dokumente)" grafik-test node tests/grafiken.mjs
testlauf "Hinweise (Safari, beliebte Dokumente, Mobilfunk-IP, Raten, Sperre, Ausland, Darstellung)" hinweise-test node tests/hinweise.mjs
testlauf "Anmeldung (Zeitraum, Zugriff, Doppelte, Mailversand, Cockpit, Formular am Handy)" anmeldung-test node tests/anmeldung.mjs
echo "== Ergebnis: $([ $fehler = 0 ] && echo ALLES GRÜN || echo FEHLER)"
exit $fehler
