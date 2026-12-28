# Wer hat in den letzten 15 Minuten Inhalte gespeichert? Für scripts/live.sh, nur lesend auf einer Kopie des Requestlogs.
# Anmelden, Dateitoken und Statistik zählen nicht: Sie laufen immer und ändern keine Inhalte.
import json, os, shutil, sqlite3, sys, tempfile, time

tmp = tempfile.mkdtemp(prefix="fitundfun-check-")
try:
    quelle = sqlite3.connect(f"file:{os.environ.get('PB_DATA_DIR', './pb_data')}/auxiliary.db?mode=ro", uri=True)
    kopie = sqlite3.connect(os.path.join(tmp, "log.db"))
    quelle.backup(kopie)
    grenze = time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(time.time() - 900))
    for created, data in kopie.execute("select created, data from _logs where created > ? order by created", (grenze,)):
        d = json.loads(data or "{}")
        url = d.get("url", "").split("?")[0]
        if d.get("method") in ("POST", "PATCH", "PUT", "DELETE") and not any(x in url for x in ("/auth-", "/files/token", "/api/statistik", "/api/post/")):
            print(created, d["method"], url[:80])
finally:
    shutil.rmtree(tmp, ignore_errors=True)
