"""Prüft Migration 45 zwischen zwei pb_data-Verzeichnissen, ohne Inhalte auszugeben."""
import hashlib
import sqlite3
import sys
from pathlib import Path


def dokumente(ordner):
    basis = Path(ordner).resolve()
    db = sqlite3.connect((basis / "data.db").as_uri() + "?mode=ro", uri=True)
    stand = {}
    for tabelle, sammlung in db.execute(
        "select name, id from _collections where name in ('dokumente', 'dokumente_intern')"
    ):
        for id_, lager, name, datei, sort, sensibel, created, updated in db.execute(
            f"select id, lager, name, datei, sort, sensibel, created, updated from {tabelle}"
        ):
            if id_ in stand:
                sys.exit("Doppelte Dokument-ID")
            pfad = (basis / "storage" / sammlung / id_ / datei).resolve()
            if not pfad.is_relative_to(basis / "storage"):
                sys.exit("Ungültiger Speicherpfad")
            with pfad.open("rb") as quelle:
                digest = hashlib.file_digest(quelle, "sha256").digest()
            stand[id_] = (tabelle == "dokumente_intern" or bool(sensibel), lager, name, datei, sort, created, updated, digest)
    db.close()
    return stand


if __name__ == "__main__":
    vorher, nachher = map(dokumente, sys.argv[1:])
    if not vorher or vorher != nachher:
        sys.exit("Dokumente fehlen oder weichen ab. Kopien behalten und Migration prüfen.")
    print(f"{len(vorher)} Dokumente identisch, davon {sum(d[0] for d in vorher.values())} geschützt")
