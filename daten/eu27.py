"""Holt die Eurostat-Auszüge für die EU-Staaten (nur mit --laden; bauen.py liest nur die gespeicherten Dateien)."""
import json, sys, urllib.request
from pathlib import Path

HIER = Path(__file__).resolve().parent
LAENDER = "AT BE BG HR CY CZ DK EE FI FR DE EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE NO IS CH".split()
AB = "1990"   # frühestes Jahr; was Eurostat davon führt, ist je Land und Tabelle verschieden (daten/abdeckung.csv)
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
SEKTOREN = "&".join(f"sector={s}" for s in ["S1", "S11", "S12", "S13", "S14_S15", "S2"]) + "&direct=PAID&direct=RECV"
AUSZUEGE = {
    "gov_10a_main": ("gov_10a_main", "unit=MIO_EUR&sector=S13"),
    "gov_10a_taxag": ("gov_10a_taxag", "unit=MIO_EUR&sector=S13_S212"),
    "gov_10a_exp": ("gov_10a_exp", "unit=MIO_EUR&sector=S13&na_item=TE"),
    "nama_10_gdp_komponenten": ("nama_10_gdp", "unit=CP_MEUR&" + "&".join(f"na_item={c}" for c in ["B1G", "B1GQ", "B2A3G", "D1", "D2X3", "D21", "D21X31", "D31"])),
    "nama_10_a10": ("nama_10_a10", "unit=CP_MEUR&na_item=B1G"),
    "nasa_10_nf_tr": ("nasa_10_nf_tr", "unit=CP_MEUR&na_item=D2&na_item=D5&na_item=D61&" + SEKTOREN),
    "spr_exp_func": ("spr_exp_func", "unit=MIO_EUR"),
    "spr_exp_type": ("spr_exp_type", "unit=MIO_EUR"),
    "spr_rec_sumt": ("spr_rec_sumt", "unit=MIO_EUR"),
}


def laden(ziel):
    ziel.mkdir(parents=True, exist_ok=True)
    for name, (ds, filt) in AUSZUEGE.items():
        url = API + ds + "?format=JSON&lang=en&" + filt + "".join(f"&geo={g}" for g in LAENDER) + f"&sinceTimePeriod={AB}"
        with urllib.request.urlopen(url, timeout=300) as r:
            roh = r.read()
        d = json.loads(roh)
        if not d.get("value"):
            raise SystemExit(f"{name}: keine Werte")
        (ziel / f"{name}_EU27.json").write_bytes(roh)
        print(f"{name:26s} {len(roh) / 1024:7.0f} KB  {len(d['value']):6d} Werte  Stand {d.get('updated', '')[:10]}")


if __name__ == "__main__":
    if "--laden" not in sys.argv:
        raise SystemExit("Nur mit --laden")
    laden((HIER / (HIER / "quellen.pfad").read_text(encoding="utf-8").strip()).resolve() / "Original" / "Staat" / "EU27")
