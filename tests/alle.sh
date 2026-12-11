#!/usr/bin/env bash
# Alle Tests auf frischer Datenkopie: Unit, Server-Grenzfälle, Statistik im Browser, Website-E2E,
# Datenvergleich, Logs, Backup, Saisons, Grafiken. Aufruf: bash tests/alle.sh [--ohne-build]
# Voraussetzungen siehe tests/umgebung.sh. Danach laufen die Test-Server weiter (Ports 3100, 8091).
set -u
R=$(cd "$(dirname "$0")/.." && pwd)
# Arbeitsordner (gitignored): Datenkopie, Wegwerf-Konten und -Secrets, Logs, Screenshots.
S=${TEST_DIR:-$R/.test}
cd "$R"
fehler=0
echo "== Unit-Tests"; npm test 2>&1 | grep -E "^ℹ (pass|fail)" ; npm test > /dev/null 2>&1 || fehler=1
# Ohne Server laufen die Tests nur in Folgefehler: bei gescheitertem Setup mit seinem Log abbrechen.
echo "== Setup"; setup=$(bash tests/umgebung.sh "${1:-}" 2>&1) || { echo "$setup" | tail -30; echo "== Ergebnis: FEHLER (Setup)"; exit 1; }; echo "$setup" | tail -1
Q='select slug||"|"||titel||"|"||coalesce(daten,"") from seiten order by slug; select hero_titel||"|"||akzentfarbe from einstellungen; select jahr||"|"||titel||"|"||status from lager order by jahr; select titel||"|"||url||"|"||sort from links order by sort; select id||"|"||name from dokumente order by id; select id||"|"||name from dokumente_intern order by id; select count(*) from kontakte; select count(*) from kontaktgruppen;'
sqlite3 $S/pb_data/data.db "$Q" > $S/vorher-e2e.txt
echo "== Server-Grenzfälle"; bash tests/server.sh > $S/server-test.out; r=$?; echo "$(grep -c '^✔' $S/server-test.out) ok, $(grep -c '^✘' $S/server-test.out) Fehler"; grep '^✘' $S/server-test.out; [ $r = 0 ] || fehler=1
sqlite3 $S/pb_data/data.db "delete from statistik"
sleep 61
echo "== Statistik im Browser"; node tests/statistik.mjs > $S/statistik-browser.out; r=$?; echo "$(grep -c '^✔' $S/statistik-browser.out) ok"; grep -E '^✘|BESTANDEN' $S/statistik-browser.out; [ $r = 0 ] || fehler=1
sleep 61
echo "== Website-E2E"; E2E_EDITOR_EMAIL=test-cockpit@example.invalid E2E_EDITOR_PASSWORT="$(cat $S/ed-pw)" E2E_LAGERPASSWORT="$(cat $S/lager-pw)" node tests/website.mjs http://localhost:3100 > $S/e2e.out; r=$?; echo "$(grep -c '^✔' $S/e2e.out) ok"; grep -E '^✘|BESTANDEN|FEHLER' $S/e2e.out; [ $r = 0 ] || fehler=1
echo "== Daten nach den Tests"; sqlite3 $S/pb_data/data.db "$Q" > $S/nachher-e2e.txt
# Erwartet (tests/website.mjs, Kopf): Ohne eigenen Kontakt-Datensatz legt das erste Speichern ihn mit Standardwerten an.
KS='kontakt|Kontakt|{"notfall":{"name":"Pistenrettung Brigels","telefon":"+41 81 920 14 34"}}'
grep -qxF "$KS" $S/vorher-e2e.txt || { grep -vxF "$KS" $S/nachher-e2e.txt > $S/nachher-ohne.txt; mv $S/nachher-ohne.txt $S/nachher-e2e.txt; echo "(Kontakt-Datensatz mit Standardwerten neu angelegt, erwartet)"; }
diff $S/vorher-e2e.txt $S/nachher-e2e.txt && echo "identisch ($(wc -l < $S/vorher-e2e.txt | tr -d ' ') Zeilen)" || fehler=1
echo "== PocketBase-Log (Hooks laden, keine Fehler)"; if grep -iE "error|exception|panic" $S/pb.log | grep -v "Wiederherstellung von kaputt" ; then fehler=1; else echo "sauber"; fi
echo "== Server-Log"; grep -iE "error|⨯|nicht lesbar|nicht gespeichert|nicht erreichbar" $S/next.log | grep -v "SITE_URL" | head -10 || true
echo "== Backup (Zugriff, Inhalt, Wiederherstellung, Upload, Zeitplan)"; node tests/backup.mjs > $S/backup-test.out; r=$?; echo "$(grep -c '^✔' $S/backup-test.out) ok"; grep -E '^✘|BESTANDEN' $S/backup-test.out; [ $r = 0 ] || fehler=1
echo "== PocketBase-Log nach dem Backup-Test"; if grep -iE "error|exception|panic" $S/pb.log | grep -vi "Wiederherstellung von hochgeladen_" ; then fehler=1; else echo "sauber"; fi
echo "== Saisons (Knöpfe, Zahlen, Herkunft, Regionen, Aufbewahrung, Löschen)"; node tests/saisons.mjs > $S/saison-test.out; r=$?; echo "$(grep -c '^✔' $S/saison-test.out) ok"; grep -E '^✘|BESTANDEN' $S/saison-test.out; [ $r = 0 ] || fehler=1
echo "== Grafiken (Kennzahlen, 48 Stunden, Langzeit, Saisonkurven, Heatmap, Geräte, Dokumente)"; node tests/grafiken.mjs > $S/grafik-test.out; r=$?; echo "$(grep -c '^✔' $S/grafik-test.out) ok"; grep -E '^✘|BESTANDEN' $S/grafik-test.out; [ $r = 0 ] || fehler=1
echo "== Hinweise (Safari, beliebte Dokumente, Mobilfunk-IP, Raten, Sperre, Ausland, Darstellung)"; node tests/hinweise.mjs > $S/hinweise-test.out; r=$?; echo "$(grep -c '^✔' $S/hinweise-test.out) ok"; grep -E '^✘|BESTANDEN' $S/hinweise-test.out; [ $r = 0 ] || fehler=1
echo "== Ergebnis: $([ $fehler = 0 ] && echo ALLES GRÜN || echo FEHLER)"
exit $fehler
