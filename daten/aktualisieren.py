"""Ein Befehl für den ganzen Datenbestand: Quellen holen, bauen, prüfen.

Aufruf aus dem Projektordner:
  python daten/aktualisieren.py            baut und prüft alles aus den abgelegten Quelldateien
  python daten/aktualisieren.py --laden    holt vorher Eurostat, AMECO, Weltbank und Natural Earth neu

Beim ersten Fehler ist Schluss; die übrigen Dateien bleiben, wie sie waren. Danach zeigt die Übersicht, welche App-Daten
sich geändert haben. Nicht automatisch geholt werden die nationalen Tabellen (Statistik Austria, Destatis, BMAS) und der
Handel des IWF: Sie kommen als Dateien ohne stabile Schnittstelle und werden von Hand abgelegt.
"""
import hashlib
import shutil
import subprocess
import sys
import time
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
BAU = [("eu27.py", True), ("bauen.py", False), ("laendervergleich.py", True), ("kette.py", True), ("szenarien.py", False), ("umwelt.py", True), ("welt.py", True), ("indikatoren.py", True), ("folgekosten.py", True), ("preise.py", True)]
PRUEFUNG = ["check-names.js", "check-texts.js", "check-kette.js", "check-planung.js", "check-model.js"]


def pruefsummen():
    return {p.relative_to(WURZEL).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in (WURZEL / "app" / "daten").rglob("*") if p.is_file()}


def lauf(befehl):
    start = time.time()
    print("→", " ".join(befehl[1:]), flush=True)
    e = subprocess.run(befehl, cwd=WURZEL, capture_output=True, text=True, encoding="utf-8", errors="replace")
    letzte = [z for z in (e.stdout + e.stderr).splitlines() if z.strip()][-3 if e.returncode == 0 else -25:]
    print("\n".join("   " + z[:200] for z in letzte), f"\n   {time.time() - start:.0f} s", flush=True)
    if e.returncode:
        raise SystemExit(f"Abbruch: {befehl[1]} meldet einen Fehler.")


def main():
    holen, vorher = "--laden" in sys.argv, pruefsummen()
    for name, ladbar in BAU:
        if name == "eu27.py" and not holen:
            continue  # holt nur, baut nichts
        lauf([sys.executable, f"daten/{name}"] + (["--laden"] if holen and ladbar else []))
    node = shutil.which("node")
    if not node:
        raise SystemExit("Gebaut, aber nicht geprüft: node fehlt.")
    for name in PRUEFUNG:
        lauf([node, f"tools/{name}"])
    neu = pruefsummen()
    geaendert = sorted(k for k in neu if vorher.get(k) != neu[k])
    print(f"\n{len(geaendert)} Dateien geändert" + (":\n  " + "\n  ".join(geaendert) if geaendert else "."))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
