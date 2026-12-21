#!/usr/bin/env bash
# Grenzfälle der Erfassung auf der Website-Seite (Next.js :3100 → Test-PocketBase :8091), nach tests/umgebung.sh.
set -u
R=$(cd "$(dirname "$0")/.." && pwd)
# Arbeitsordner (gitignored): Datenkopie, Wegwerf-Konten und -Secrets, Logs, Screenshots.
S=${TEST_DIR:-$R/.test}
W=http://localhost:3100
P=http://127.0.0.1:8091
T=$(cat $S/su-token)
ET=$(cat $S/ed-token)
COOKIE=$(cat $S/ed-cookie)
IPHONE="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
WIN="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
# Ein öffentliches und ein geschütztes Dokument aus der Datenkopie
PUB=$(sqlite3 $S/pb_data/data.db "select id from dokumente where sensibel=0 and datei != '' limit 1")
INTERN=$(sqlite3 $S/pb_data/data.db "select id from dokumente where sensibel=1 and datei != '' limit 1")
fehler=0

anzahl() { sleep 0.6; sqlite3 $S/pb_data/data.db "select count(*) from statistik where typ='$1'"; }
pruefe() { # name erwartet ist
  if [ "$2" = "$3" ]; then echo "✔ $1"; else echo "✘ $1: erwartet $2, ist $3"; fehler=1; fi
}
beacon() { curl -s -o /dev/null -w "%{http_code}" -X POST $W/api/statistik -H "content-type: text/plain;charset=UTF-8" "$@"; }

# Seitenaufrufe
pruefe "Beacon antwortet 204" 204 "$(beacon -A "$IPHONE" -H 'CF-Connecting-IP: 198.51.100.1' -H 'CF-IPCountry: CH' -H 'CF-Region-Code: GR' --data '{"pfad":"/kontakt","referrer":""}')"
pruefe "Seitenaufruf gezählt" 1 "$(anzahl seite)"
beacon -A "WhatsApp/2.24.1 A" -H 'CF-Connecting-IP: 198.51.100.9' --data '{"pfad":"/kontakt","referrer":""}' >/dev/null
pruefe "Bot zählt nicht" 1 "$(anzahl seite)"
beacon -A "$IPHONE" --data '{"pfad":"/admin/statistik","referrer":""}' >/dev/null
beacon -A "$IPHONE" --data '{"pfad":"/login","referrer":""}' >/dev/null
beacon -A "$IPHONE" --data '{"pfad":"javascript:alert(1)","referrer":""}' >/dev/null
beacon -A "$IPHONE" --data '{"pfad":"/kontakt?mail=x@y.ch","referrer":""}' >/dev/null
beacon -A "$IPHONE" --data '{"pfad":42}' >/dev/null
pruefe "Cockpit, Login, fremde Pfade, Query-Strings zählen nicht" 1 "$(anzahl seite)"
pruefe "Kaputtes JSON → 400" 400 "$(beacon -A "$IPHONE" --data '{kaputt')"
pruefe "Zu grosser Inhalt → 413" 413 "$(beacon -A "$IPHONE" --data "{\"pfad\":\"/$(head -c 3000 /dev/zero | tr '\0' a)\"}")"
beacon -A "$IPHONE" -H "Cookie: $COOKIE" --data '{"pfad":"/kontakt","referrer":""}' >/dev/null
pruefe "Angemeldete Lagerleitung zählt nicht" 1 "$(anzahl seite)"
pruefe "GET auf Beacon-Route → 405" 405 "$(curl -s -o /dev/null -w "%{http_code}" $W/api/statistik)"

# Downloads
dl() { curl -s -o /dev/null -w "%{http_code}" "$W/api/download/$1/$2/datei.pdf" "${@:3}"; }
pruefe "Download liefert 200" 200 "$(dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.2' -H 'CF-IPCountry: DE')"
pruefe "Download gezählt" 1 "$(anzahl download)"
dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.2' >/dev/null
pruefe "Zweiter Abruf derselben Person wird gespeichert (Auswertung zählt einmal)" 2 "$(anzahl download)"
pruefe "HEAD liefert 200" 200 "$(curl -s -o /dev/null -w "%{http_code}" -I "$W/api/download/dokumente/$PUB/datei.pdf" -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.3')"
pruefe "HEAD zählt nicht" 2 "$(anzahl download)"
# Die tatsächliche Kennung des Live-Tests mit einem vom CDN umgeschriebenen GET prüfen.
testbot=$(sed -n 's/^UA="\(.*\)"$/\1/p' "$R/tests/produktion.sh")
pruefe "Produktionscheck hat eine eigene Kennung" ja "$([ -n "$testbot" ] && echo ja)"
pruefe "Produktionscheck bekommt die Datei" 200 "$(dl dokumente "$PUB" -A "$testbot")"
pruefe "Produktionscheck zählt auch als GET nicht" 2 "$(anzahl download)"
dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.3' -H 'Range: bytes=5000-' >/dev/null
pruefe "Fortsetzung (Range ab 5000) zählt nicht" 2 "$(anzahl download)"
dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.2' -H 'Range: bytes=0-' >/dev/null
pruefe "Range ab 0 zählt" 3 "$(anzahl download)"
dl dokumente $PUB -A "facebookexternalhit/1.1 Facebot Twitterbot/1.0" -H 'CF-Connecting-IP: 198.51.100.4' >/dev/null
pruefe "Link-Vorschau (iMessage) zählt nicht" 3 "$(anzahl download)"
dl dokumente $PUB -A "$IPHONE" -H "Cookie: $COOKIE" >/dev/null
pruefe "Download aus dem Cockpit zählt nicht" 3 "$(anzahl download)"
dl dokumente $PUB -A "$IPHONE" -H 'CF-Connecting-IP: 198.51.100.5' -H "Referer: http://localhost:3100/lager/2026" >/dev/null
pruefe "Download von der eigenen Seite gezählt" 4 "$(anzahl download)"
pruefe "Geschützt ohne Lagerpasswort → 303" 303 "$(dl dokumente_intern $INTERN -A "$IPHONE" -H 'CF-Connecting-IP: 198.51.100.6')"
ziel=$(curl -s -o /dev/null -w '%{redirect_url}' "$W/api/download/dokumente_intern/$INTERN/datei.pdf?alt=1&privat=weg")
pruefe "Passwortabfrage behält nur Ziel und Hinweis auf die alte Adresse" "weiter=%2Fapi%2Fdownload%2Fdokumente_intern%2F$INTERN%2Fdatei.pdf&alt=1#dokumente" "${ziel#*\?}"
pruefe "Passwortabfrage zählt nicht" 4 "$(anzahl download)"
pruefe "Unbekanntes Dokument → 404" 404 "$(dl dokumente aaaaaaaaaaaaaaa -A "$IPHONE")"
pruefe "404 zählt nicht" 4 "$(anzahl download)"

# Geschützte Dateien (#38): PocketBase prüft beim Datei-Abruf die View-Regel des Datensatzes. Veröffentlichte
# Dokumente bleiben ohne Token abrufbar, Dateien von Lagern im Entwurf nur noch für die Lagerleitung.
json() { python3 -c "import sys,json;print(json.load(sys.stdin)$1)"; }
pbdatei() { curl -s -o /dev/null -w "%{http_code}" "$P/api/files/dokumente/$1/$2${3:+?token=$3}"; }
ftoken() { curl -s -X POST $P/api/files/token -H "Authorization: $1" | json '["token"]'; }
FAM=$(curl -s -X POST $P/api/collections/users/auth-with-password -H 'content-type: application/json' \
  -d "{\"identity\":\"familie@fitundfun.local\",\"password\":\"$(cat $S/fam-secret)\"}" | json '["token"]')
PUBDATEI=$(sqlite3 $S/pb_data/data.db "select datei from dokumente where id='$PUB'")
pruefe "Veröffentlichtes Dokument: direkte PocketBase-URL → 200" 200 "$(pbdatei $PUB $PUBDATEI)"
ENTWURF=$(sqlite3 $S/pb_data/data.db "select id from lager where status='entwurf' limit 1")
printf '%%PDF-1.4\n%%E2E Entwurf\n' > $S/entwurf.pdf
NEU=$(curl -s -X POST $P/api/collections/dokumente/records -H "Authorization: $ET" -F name="E2E Entwurf" -F lager=$ENTWURF -F "datei=@$S/entwurf.pdf;type=application/pdf" | json '["id"]')
NEUDATEI=$(sqlite3 $S/pb_data/data.db "select datei from dokumente where id='$NEU'")
pruefe "Entwurf: Dokument angelegt" 1 "$(sqlite3 $S/pb_data/data.db "select count(*) from dokumente where id='$NEU' and lager='$ENTWURF'")"
pruefe "Entwurf: direkte URL ohne Token → 404" 404 "$(pbdatei $NEU $NEUDATEI)"
pruefe "Entwurf: direkte URL mit Token des Familienkontos → 404" 404 "$(pbdatei $NEU $NEUDATEI $(ftoken $FAM))"
pruefe "Entwurf: Website-Route als Gast → 404" 404 "$(dl dokumente $NEU -A "$IPHONE")"
pruefe "Entwurf: Website-Route aus dem Cockpit → 200" 200 "$(dl dokumente $NEU -A "$IPHONE" -H "Cookie: $COOKIE")"
pruefe "Entwurf: direkte URL mit Datei-Token der Lagerleitung → 200" 200 "$(pbdatei $NEU $NEUDATEI $(ftoken $ET))"
pruefe "Entwurf: Abrufe zählen nicht" 4 "$(anzahl download)"
pruefe "Entwurf: Testdokument gelöscht" 204 "$(curl -s -o /dev/null -w "%{http_code}" -X DELETE $P/api/collections/dokumente/records/$NEU -H "Authorization: $ET")"

# Gespeicherte Felder
echo "Gespeichert (typ|herkunft|geraet|system|land|besucher-länge):"
sqlite3 $S/pb_data/data.db "select typ, herkunft, geraet, system, land, region, length(besucher) from statistik order by created"
pruefe "Keine IP-Adresse in Pfad, Herkunft, Besucher-Hash oder System" 0 "$(sqlite3 $S/pb_data/data.db "select count(*) from statistik where pfad||herkunft||besucher||system like '%198.51%'")"

# Auswertung
A=$(curl -s "$P/api/statistik?von=$(date +%Y-%m-%d)" -H "Authorization: $ET")
echo "summen: $(echo "$A" | python3 -c 'import sys,json;print(json.load(sys.stdin)["summen"])')"
pruefe "Besucher (A, B, C)" 3 "$(echo "$A" | python3 -c 'import sys,json;print(json.load(sys.stdin)["summen"]["besucher"])')"
pruefe "Downloads pro Person und Tag (B, C)" 2 "$(echo "$A" | python3 -c 'import sys,json;print(json.load(sys.stdin)["summen"]["downloads"])')"
pruefe "Dokument mit Name und Jahr" "$(sqlite3 "$S/pb_data/data.db" "select d.name,l.jahr,2 from dokumente d join lager l on d.lager=l.id where d.id='$PUB'")" "$(echo "$A" | python3 -c 'import sys,json;d=json.load(sys.stdin)["dokumente"][0];print(f"{d["name"]}|{d["jahr"]}|{d["downloads"]}")')"
pruefe "Region CH-GR" "CH-GR" "$(echo "$A" | python3 -c 'import sys,json;print(",".join(x["name"] for x in json.load(sys.stdin)["regionen"]))')"
pruefe "Länder CH und DE" "CH,DE" "$(echo "$A" | python3 -c 'import sys,json;print(",".join(sorted(x["name"] for x in json.load(sys.stdin)["laender"])))')"
# Derselbe Download war früher geschützt. In der Übersicht bleibt es ein Dokument.
sqlite3 "$S/pb_data/data.db" "update statistik set sammlung='dokumente_intern' where id=(select id from statistik where dokument='$PUB' limit 1)"
wechsel=$(curl -sf "$P/api/statistik?von=$(date +%Y-%m-%d)" -H "Authorization: $ET" |
  python3 -c 'import sys,json;print([(d["sammlung"], d["personen"]) for d in json.load(sys.stdin)["dokumente"]])')
pruefe "Schutzwechsel zählt Personen pro Dokument über beide Linkformen" "[('dokumente', 2)]" "$wechsel"

# Salz je Saison (Migration 40, statistik.pb.js)
K=$(cat $S/rev-secret)
salz() { curl -s -o $S/salz.json -w "%{http_code}" "$P/api/statistik/salz?saison=$1" "${@:2}"; }
pruefe "Salz ohne Schlüssel → 403" 403 "$(salz 2026)"
pruefe "Salz mit falschem Schlüssel → 403" 403 "$(salz 2026 -H 'X-Statistik-Schluessel: falsch-falsch-falsch-123')"
pruefe "Salz mit ungültiger Saison → 400" 400 "$(salz abc -H "X-Statistik-Schluessel: $K")"
pruefe "Salz der laufenden Saison → 200" 200 "$(salz 2026 -H "X-Statistik-Schluessel: $K")"
S1=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["wert"])' $S/salz.json); salz 2026 -H "X-Statistik-Schluessel: $K" >/dev/null
pruefe "Salz bleibt gleich (zweite Abfrage)" "$S1" "$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["wert"])' $S/salz.json)"
pruefe "Genau ein Salz für 2026 gespeichert" 1 "$(sqlite3 $S/pb_data/data.db "select count(*) from statistik_salz where saison = 2026")"
pruefe "Salz geht nicht über die normale API (ohne Regeln)" 403 "$(curl -s -o /dev/null -w "%{http_code}" "$P/api/collections/statistik_salz/records" -H "Authorization: $ET")"
# Gleiche Person nach einem Neustart der Website: gleicher Hash (Salz liegt in PocketBase, nicht im Speicher)
dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.70' >/dev/null; sleep 1
H1=$(sqlite3 $S/pb_data/data.db "select besucher from statistik order by created desc limit 1")
source "$R/tests/prozesse.sh"
stoppe_server next 3100; sleep 1
pruefe "Website gestoppt" 000 "$(curl -s -o /dev/null -w "%{http_code}" $W/login)"
starte_next || exit 1
jahr=$(sqlite3 "$S/pb_data/data.db" "select jahr from lager where status='veroeffentlicht'")
pruefe "Nach Neustart gilt das Lager der aktuellen Datenbank" "/lager/$jahr#dokumente" "$(curl -s -o /dev/null -w '%{redirect_url}' "$W/dokumente" | sed "s|^$W||")"
pruefe "Website nach dem Neustart wieder da" 200 "$(curl -s -o /dev/null -w "%{http_code}" $W/login)"
N1=$(sqlite3 $S/pb_data/data.db "select count(*) from statistik where besucher = '$H1'")
dl dokumente $PUB -A "$WIN" -H 'CF-Connecting-IP: 198.51.100.70' >/dev/null; sleep 1
pruefe "Gleiche Person nach Neustart der Website: neuer Eintrag mit gleichem Besucher-Hash" "$((N1 + 1))" "$(sqlite3 $S/pb_data/data.db "select count(*) from statistik where besucher = '$H1'")"
# Besucher vs. Besuche: dieselbe Person an zwei Tagen
sqlite3 $S/pb_data/data.db "insert into statistik (id,tag,typ,pfad,besucher,created,quelle) values ('zweitag00000001','2026-11-02','seite','/','abcdefabcdef0001','2026-11-02 10:00:00.000Z',''),('zweitag00000002','2026-11-03','seite','/','abcdefabcdef0001','2026-11-03 10:00:00.000Z','')"
A2=$(curl -s "$P/api/statistik?von=2026-11-02&bis=2026-11-03" -H "Authorization: $ET")
pruefe "Eine Person an zwei Tagen: 1 Besucher, 2 Besuche" "1|2" "$(echo "$A2" | python3 -c 'import sys,json;s=json.load(sys.stdin)["summen"];print(f"{s["besucher"]}|{s["besuche"]}")')"
pruefe "Umstellungsdatum in der Auswertung" "$(date -u +%Y-%m-%d)" "$(echo "$A2" | python3 -c 'import sys,json;print(json.load(sys.stdin)["eindeutigAb"])')"
# Aufräumen: Salz vergangener Saisons weg, laufende bleibt
sqlite3 $S/pb_data/data.db "insert into statistik_salz (id, saison, wert, created) values ('altsalz00000001', 2024, '$(openssl rand -hex 24)', '2024-10-01 00:00:00.000Z')"
pruefe "Aufräumen läuft" 204 "$(curl -s -o /dev/null -w "%{http_code}" -X POST "$P/api/crons/statistik_aufraeumen" -H "Authorization: $T")"
pruefe "Salz der Saison 2024 gelöscht, 2026 bleibt" "0|1" "$(sqlite3 $S/pb_data/data.db "select sum(saison = 2024) || '|' || sum(saison = 2026) from statistik_salz")"
exit $fehler
