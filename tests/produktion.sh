#!/usr/bin/env bash
# Live-Prüfung der öffentlichen Website, nur lesend und ohne Statistik-Zählung.
# DNS und DNSSEC (über DNS-over-HTTPS, nicht über den lokalen Router), Weiterleitungen,
# Seiten, Sitemap, CSP, CORS der API, Dokument-Links, Bot-Regel. Nach Deploys, DNS- oder Cloudflare-Änderungen.
# Aufruf: bash tests/produktion.sh [https://fitund.fun]
set -u
SITE=${1:-https://fitund.fun}
HOST=${SITE#https://}
API=https://api.$HOST
ALT=https://fitundfun.marcstaeuble.ch
# Cloudflare kann HEAD bei PDFs als GET weiterreichen. Der Bot-Zusatz schliesst auch diesen GET von der Statistik aus.
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 fitundfun-Testbot/1.0"
# Namensauflösung über DNS-over-HTTPS: Ein lokaler Router-Cache verfälscht sonst das Ergebnis.
DOH=https://cloudflare-dns.com/dns-query
k() { curl -s --doh-url "$DOH" --max-time 20 "$@"; }
fehler=0
pruefe() { if [ "$2" = "$3" ]; then echo "✔ $1"; else echo "✘ $1: erwartet «${2}», ist «${3}»"; fehler=1; fi; }
enthaelt() { case "$3" in *"$2"*) echo "✔ $1" ;; *) echo "✘ $1: «${2}» fehlt"; fehler=1 ;; esac; }
holen() { k -A "$UA" "$@"; }
ziel() { k -o /dev/null -A "$UA" -w "%{http_code} %{redirect_url}" "$@"; }
doh() { curl -s -H "accept: application/dns-json" "https://cloudflare-dns.com/dns-query?name=$1&type=$2" |
  python3 -c 'import sys,json; d=json.load(sys.stdin); print(d.get("Status"), "AD" if d.get("AD") else "ohne-AD", "Antworten" if d.get("Answer") else "leer")'; }

echo "== DNS und DNSSEC"
for h in "$HOST" "www.$HOST" "api.$HOST"; do pruefe "$h löst signiert auf" "0 AD Antworten" "$(doh "$h" A)"; done
pruefe "DS-Eintrag bei der Registry" "0 AD Antworten" "$(doh "$HOST" DS)"

echo "== Weiterleitungen"
pruefe "http → https" "301 $SITE/" "$(ziel "http://$HOST/")"
pruefe "www → Hauptdomain, Pfad und Parameter bleiben" "301 $SITE/kontakt?x=1" "$(ziel "https://www.$HOST/kontakt?x=1")"
# Die Weiterleitung hängt ?alt=1 an: So erkennt die Statistik die alte Adresse (E-18).
pruefe "alte Domain → neue, Pfad und Parameter bleiben" "301 $SITE/kontakt?alt=1&x=1&y=2" "$(ziel "$ALT/kontakt?x=1&y=2")"
pruefe "alte Domain /admin → neue" "301 $SITE/admin?alt=1&" "$(ziel "$ALT/admin")"

echo "== Seiten"
for p in / /lager /lagerhaus /kontakt; do pruefe "$p" "200" "$(ziel "$SITE$p" | cut -d' ' -f1)"; done
# /login und /admin: Cloudflare stellt allen eine (im Browser unsichtbare) Prüfung, curl kann sie nicht lösen.
for p in /login /admin; do pruefe "$p mit Cloudflare-Prüfung" "challenge" "$(k -o /dev/null -D - -A "$UA" "$SITE$p" | grep -i '^cf-mitigated' | tr -d '\r' | cut -d' ' -f2)"; done
dok=$(ziel "$SITE/dokumente"); pruefe "/dokumente → aktuelles Lager" "307 $SITE/lager/" "$(echo "$dok" | grep -oE "^307 $SITE/lager/")"
enthaelt "/fotos fragt direkt nach dem Lagerpasswort" 'name="password"' "$(holen "$SITE/fotos")"
enthaelt "robots.txt nennt die Sitemap" "Sitemap: $SITE/sitemap.xml" "$(holen "$SITE/robots.txt")"
enthaelt "Sitemap mit neuer Domain" "<loc>$SITE/" "$(holen "$SITE/sitemap.xml")"
seite=$(holen "$SITE/")
enthaelt "Titel mit Brigels" "<title>fit&amp;fun Lager Brigels</title>" "$seite"
enthaelt "Open-Graph-Bild auf neuer Domain" "og:image\" content=\"$SITE/" "$seite"
enthaelt "CSP begrenzt Browser-API-Aufrufe auf die Website" "connect-src 'self';" "$(k -o /dev/null -D - -A "$UA" "$SITE/" | grep -i '^content-security-policy')"

echo "== Dokumente (HEAD mit Testbot-Kennung)"
lager=$(echo "$dok" | grep -oE "/lager/[0-9]{4}")
link=$(holen "$SITE$lager" | grep -oE '/api/download/dokumente/[a-z0-9]{15}/[^"?# ]+' | head -1)
if [ -n "$link" ]; then
  pruefe "Dokument-Link liefert die Datei" "200" "$(k -o /dev/null -I -A "$UA" -w "%{http_code}" "$SITE$link")"
  pruefe "alter Dokument-Link → neue Domain" "301 $SITE$link?alt=1&" "$(k -o /dev/null -I -A "$UA" -w "%{http_code} %{redirect_url}" "$ALT$link")"
else
  echo "✘ kein Dokument-Link auf $SITE$lager gefunden"; fehler=1
fi

echo "== API und CORS"
for p in /_/ /api/collections/lager/records /api/collections/_superusers/auth-methods; do pruefe "$p von aussen zu" "404" "$(ziel "$API$p" | cut -d' ' -f1)"; done
pruefe "API erreichbar" "200" "$(ziel "$API/api/health" | cut -d' ' -f1)"
cors() { k -o /dev/null -D - -A "$UA" -H "Origin: $1" "$API/api/health" | grep -i '^access-control-allow-origin' | tr -d '\r' | cut -d' ' -f2; }
pruefe "CORS erlaubt die Website" "$SITE" "$(cors "$SITE")"
pruefe "CORS sperrt die alte Domain" "" "$(cors "$ALT")"

echo "== Schutz"
pruefe "Skript ohne Browser-Kennung wird geprüft (Bot-Regel)" "403" "$(k -o /dev/null -w "%{http_code}" "$SITE/")"
alte_api=$(k -o /dev/null -w "%{http_code}" "https://fitundfun-api.marcstaeuble.ch/api/health")
[ "$alte_api" != "200" ] && echo "✔ alte API-Adresse abgeschaltet ($alte_api)" || { echo "✘ alte API-Adresse antwortet noch"; fehler=1; }

[ $fehler = 0 ] && echo "ALLES GRÜN" || echo "FEHLER"
exit $fehler
