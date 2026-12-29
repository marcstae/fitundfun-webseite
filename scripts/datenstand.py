# Datenstand von pb_data lesen, ohne die Live-Dateien zu verändern: arbeitet auf einer Kopie.
# Zeilen je Sammlung, Prüfsummen der Inhalte, Dateien in storage; dazu schreibende Anfragen der letzten Stunde.
# scripts/deploy.sh vergleicht damit die Kopie vor dem Deploy mit dem Stand danach. Von Hand:
# ssh <server> "python3 - <pb_data> /tmp/vorher.txt" < scripts/datenstand.py, dann diff.
# Auch für tests/backup.mjs (Backup = Stand vorher).
import hashlib, json, os, shutil, signal, sqlite3, sys, tempfile, time
from pathlib import Path

# Abbruch (SSH-Verbindung weg, kill) wie ein normales Ende behandeln: finally löscht die Kopie der Datenbank.
for sig in (signal.SIGHUP, signal.SIGTERM):
    signal.signal(sig, lambda *_: sys.exit(1))
# Ganze Zeile statt je Spalte: vor Migration 46 lag lagerpasswort.passwort als Klartext in einer einzigen Zeile, allein gehasht wäre es
# per Wörterbuch umkehrbar. Zusammen mit dem gesalzenen password_hash ist die Prüfsumme es nicht.
GANZE_ZEILE = {"lagerpasswort"}

# Anmeldungen kommen auch während eines Deploys herein, und wartende Mails gehen hinaus. Darum hier eine Prüfsumme je
# Eintrag und Feld: Neues ergibt nur neue Zeilen, jede Änderung an Bisherigem fällt auf. Ausgenommen sind die Felder, die
# sich beim Versand ändern. Dafür steht jede verschickte Mail einzeln da: Aus «gesendet» darf nicht wieder «wartend» werden.
LAUFEND = {"anmeldungen": (), "post": ("status", "versuche", "naechster", "fehler", "gesendet", "updated")}

quelle, ausgabe = sys.argv[1], sys.argv[2]
tmp = tempfile.mkdtemp(prefix="fitundfun-check-")
os.chmod(tmp, 0o700)
try:
    # SQLite liest auch WAL-Seiten konsistent, während die Website weiterläuft.
    for name in ("data.db", "auxiliary.db"):
        pfad = Path(quelle, name)
        if name == "auxiliary.db" and not pfad.exists():
            continue
        quelle_db = sqlite3.connect(pfad.resolve().as_uri() + "?mode=ro", uri=True)
        kopie = sqlite3.connect(os.path.join(tmp, name))
        try:
            quelle_db.backup(kopie)
        finally:
            kopie.close()
            quelle_db.close()
    zeilen = []
    db = sqlite3.connect(os.path.join(tmp, "data.db"))
    # Statistik und «gesehen» (Migration 41) ändern sich laufend durch Besuche und Cockpit: nicht vergleichen.
    namen = [r[0] for r in db.execute("select name from _collections where type != 'view' and name not in ('statistik', 'statistik_gesehen') order by name")]
    for n in namen:
        if n not in LAUFEND:
            zeilen.append(f"zeilen {n} {db.execute(f'select count(*) from [{n}]').fetchone()[0]}")
    # Dokumente: Anzahl je Lager (Fremdschlüssel lager), soweit vorhanden.
    for n in ("dokumente", "dokumente_intern"):
        if n in namen:
            for lager, anzahl in db.execute(f"select lager, count(*) from [{n}] group by lager order by lager"):
                zeilen.append(f"dokumente {n} {lager} {anzahl}")
    # Prüfsumme je Spalte jeder Sammlung (Systemsammlungen «_…» ausgenommen). Eine Migration, die eine Spalte
    # hinzufügt, zeigt sich als neue Zeile im diff, eine veränderte Spalte als geänderte; nichts ist ausgeblendet.
    for n in namen:
        if n.startswith("_"):
            continue
        spalten = [r[1] for r in db.execute(f"pragma table_info([{n}])")]
        if n in GANZE_ZEILE:
            h = hashlib.sha256()
            for row in db.execute(f"select {', '.join('[' + c + ']' for c in sorted(spalten))} from [{n}] order by id"):
                h.update(repr(row).encode())
            zeilen.append(f"inhalt {n} {h.hexdigest()[:16]}")
            continue
        if n in LAUFEND:
            for c in spalten:
                if c not in LAUFEND[n]:
                    zeilen += [f"inhalt {n}.{c} {i} {hashlib.sha256(repr(wert).encode()).hexdigest()[:16]}" for i, wert in db.execute(f"select id, [{c}] from [{n}]")]
            if n == "post":
                zeilen += [f"verschickt {i}" for (i,) in db.execute("select id from post where status = 'gesendet'")]
            continue
        for c in spalten:
            h = hashlib.sha256()
            for (wert,) in db.execute(f"select [{c}] from [{n}] order by id"):
                h.update(repr(wert).encode())
            zeilen.append(f"inhalt {n}.{c} {h.hexdigest()[:16]}")
    db.close()
    # Storage: relative Pfade, Grösse und Prüfsumme.
    st = os.path.join(quelle, "storage")
    dateien = 0
    def lesefehler(fehler):
        raise fehler

    for wurzel, _, files in os.walk(st, onerror=lesefehler):
        for f in sorted(files):
            p = os.path.join(wurzel, f)
            with open(p, "rb") as fh:
                zeilen.append(f"datei {os.path.relpath(p, st)} {os.path.getsize(p)} {hashlib.sha256(fh.read()).hexdigest()[:16]}")
            dateien += 1
    open(ausgabe, "w").write("\n".join(sorted(zeilen)) + "\n")
    print(f"{len(namen)} Sammlungen, {dateien} Dateien in storage")
    # Schreibende Anfragen der letzten 60 Minuten (Requestlog); fehlt in ausgepackten Backups.
    if not os.path.exists(os.path.join(tmp, "auxiliary.db")):
        sys.exit(0)
    aux = sqlite3.connect(os.path.join(tmp, "auxiliary.db"))
    grenze = time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(time.time() - 3600))
    schreib = []
    for created, data in aux.execute("select created, data from _logs where created > ? order by created", (grenze,)):
        d = json.loads(data or "{}")
        if d.get("method") in ("POST", "PATCH", "PUT", "DELETE"):
            schreib.append(f"{created} {d.get('method')} {d.get('url', '').split('?')[0][:80]} {d.get('status')}")
    letzte = aux.execute("select max(created) from _logs").fetchone()[0]
    aux.close()
    print(f"letzter Logeintrag: {letzte} UTC; schreibende Anfragen seit {grenze} UTC: {len(schreib)}")
    for s in schreib[-10:]:
        print("  ", s)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
