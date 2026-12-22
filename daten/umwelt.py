"""Baut app/daten/umwelt.js: Treibhausgase, Bevölkerung, reales BIP und Energie für AT und DE (Quelle: Eurostat).

Aufruf:  python daten/umwelt.py            baut nur aus den abgelegten Dateien in <Quellordner>/Original/Umwelt/
         python daten/umwelt.py --laden    holt die Daten vorher neu von der Eurostat-API
Jeder Wert ist ein Originalwert oder eine ausgewiesene Summe bzw. Quote daraus. Nichts wird geschätzt; Kennzeichen
von Eurostat (vorläufig, geschätzt) werden mitgeführt. Die Datei wird nur geschrieben, wenn alle Gegenproben passen.
"""
import itertools
import json
import sys
import urllib.request
from datetime import date
from pathlib import Path

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
LAENDER = ["AT", "DE"]
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
GEO = "format=JSON&lang=EN&geo=AT&geo=DE"
ABRUF = {
    "emissionen_bereiche": f"env_ac_ainah_r2?{GEO}&unit=THS_T&airpol=GHG&airpol=CO2&airpol=CH4_CO2E&airpol=N2O_CO2E&sinceTimePeriod=2010",
    "bereiche_namen_de": "env_ac_ainah_r2?format=JSON&lang=DE&geo=AT&unit=THS_T&airpol=GHG&lastTimePeriod=1",
    "inventar": f"env_air_gge?{GEO}&unit=MIO_T&airpol=GHG&src_crf=TOTXMEMO&src_crf=CRF1A1&src_crf=CRF1A2&src_crf=CRF1A3"
                "&src_crf=CRF1A4&src_crf=CRF1A5&src_crf=CRF1B&src_crf=CRF2&src_crf=CRF3&src_crf=CRF4&src_crf=CRF5&sinceTimePeriod=1990",
    "fussabdruck": "env_ac_ghgfp?format=JSON&lang=EN&c_dest=AT&c_dest=DE&na_item=TOTAL&nace_r2=TOTAL&nace_r2=HH&sinceTimePeriod=2010",
    "bip": f"nama_10_gdp?{GEO}&na_item=B1GQ&na_item=P31_S14_S15&unit=CLV20_MEUR&unit=CP_MEUR&sinceTimePeriod=2010",
    "bevoelkerung": f"demo_gind?{GEO}&indic_de=AVG&sinceTimePeriod=2010",
    "projektion": f"proj_23np?{GEO}&sex=T&age=TOTAL&projection=BSL&sinceTimePeriod=2025&untilTimePeriod=2050",
    "energieintensitaet": f"nrg_ind_ei?{GEO}&sinceTimePeriod=2010",
    "erneuerbare": f"nrg_ind_ren?{GEO}&nrg_bal=REN&sinceTimePeriod=2010",
}
TITEL = {
    "emissionen_bereiche": ("env_ac_ainah_r2", "Luftemissionsrechnung nach Wirtschaftsbereichen (Inländerkonzept)"),
    "inventar": ("env_air_gge", "Treibhausgasinventar nach Quellsektoren (Inlandskonzept)"),
    "fussabdruck": ("env_ac_ghgfp", "Treibhausgas-Fußabdruck (FIGARO, Verbrauchskonzept)"),
    "bip": ("nama_10_gdp", "Bruttoinlandsprodukt und Konsum, real (Kettenvolumen 2020) und nominell"),
    "bevoelkerung": ("demo_gind", "Bevölkerung im Jahresdurchschnitt"),
    "projektion": ("proj_23np", "Bevölkerungsvorausschätzung EUROPOP2023, Basisszenario, Stand 1. Jänner"),
    "energieintensitaet": ("nrg_ind_ei", "Energieintensität (Bruttoinlandsverbrauch je BIP)"),
    "erneuerbare": ("nrg_ind_ren", "Anteil erneuerbarer Energie"),
}
BEREICHE = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U"]
HAUSHALTE = ["HH_HEAT", "HH_TRA", "HH_OTH"]
SEKTOREN = ["CRF1A1", "CRF1A2", "CRF1A3", "CRF1A4", "CRF1A5", "CRF1B", "CRF2", "CRF3", "CRF4", "CRF5"]
GASE = ["GHG", "CO2", "CH4_CO2E", "N2O_CO2E"]


def laden(ordner):
    ordner.mkdir(parents=True, exist_ok=True)
    for name, abfrage in ABRUF.items():
        anfrage = urllib.request.Request(API + abfrage, headers={"User-Agent": "statistics-client/1.0"})
        with urllib.request.urlopen(anfrage, timeout=120) as antwort:
            inhalt = antwort.read()
        if "value" not in json.loads(inhalt):
            raise SystemExit(f"{name}: Antwort ohne Werte – die bisherige Datei bleibt bestehen.")
        (ordner / f"{name}.json").write_bytes(inhalt)
        print(f"geladen: {name} {len(inhalt) // 1024} KB")


class Wuerfel:
    """Eurostat-JSON-stat: Werte und Kennzeichen über die Dimensionsnamen ansprechen."""

    def __init__(self, pfad):
        self.d = json.loads(pfad.read_text(encoding="utf-8"))
        self.codes = {k: sorted(self.d["dimension"][k]["category"]["index"], key=self.d["dimension"][k]["category"]["index"].get) for k in self.d["id"]}
        self.werte, self.kennzeichen = {}, {}
        for p, kombi in enumerate(itertools.product(*(self.codes[k] for k in self.d["id"]))):
            if str(p) in self.d["value"]:
                self.werte[kombi] = self.d["value"][str(p)]
            if str(p) in self.d.get("status", {}):
                self.kennzeichen[kombi] = self.d["status"][str(p)]

    def _schluessel(self, wahl):
        return tuple(wahl.get(k, self.codes[k][0]) for k in self.d["id"])

    def w(self, **wahl):
        return self.werte.get(self._schluessel(wahl))

    def k(self, **wahl):
        return self.kennzeichen.get(self._schluessel(wahl), "")

    def reihe(self, jahre, **wahl):
        return [self.w(time=j, **wahl) for j in jahre]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    pfad = HIER / "quellen.pfad"
    ordner = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original" / "Umwelt"
    if "--laden" in sys.argv:
        laden(ordner)
    q = {name: Wuerfel(ordner / f"{name}.json") for name in ABRUF}
    air, inv, fp = q["emissionen_bereiche"], q["inventar"], q["fussabdruck"]

    n, fehler = 0, []

    def pruefe(was, a, b, tol):
        nonlocal n
        n += 1
        if a is None or b is None or abs(a - b) > tol:
            fehler.append(f"{was}: {a} / {b}")

    # Jahre, für die Emissionen, Bevölkerung und reales BIP für beide Länder vorliegen
    jahre = [j for j in air.codes["time"] if all(
        air.w(airpol="GHG", nace_r2="TOTAL_HH", geo=l, time=j) is not None
        and q["bevoelkerung"].w(geo=l, time=j) is not None
        and q["bip"].w(unit="CLV20_MEUR", na_item="B1GQ", geo=l, time=j) is not None for l in LAENDER)]
    inv_jahre = [j for j in inv.codes["time"] if all(inv.w(src_crf="TOTXMEMO", geo=l, time=j) is not None for l in LAENDER)]
    fp_jahre = [j for j in fp.codes["time"] if all(fp.w(c_orig="WORLD", c_dest=l, nace_r2="TOTAL", time=j) is not None for l in LAENDER)]
    prj_jahre = q["projektion"].codes["time"]
    if not jahre or not inv_jahre or not fp_jahre:
        raise SystemExit("Keine gemeinsamen Jahre – Quelldateien prüfen.")

    namen_en = air.d["dimension"]["nace_r2"]["category"]["label"]
    namen_de = q["bereiche_namen_de"].d["dimension"]["nace_r2"]["category"]["label"]
    herkunft_en = fp.d["dimension"]["c_orig"]["category"]["label"]
    einzel = [c for c in fp.codes["c_orig"] if c not in ("WORLD", "EU27_2020", "EXT_EU27_2020")]

    laender = {}
    for l in LAENDER:
        gas = lambda g, b: air.reihe(jahre, airpol=g, nace_r2=b, geo=l)
        for i, j in enumerate(jahre):
            for g in GASE:
                v = lambda b: air.w(airpol=g, nace_r2=b, geo=l, time=j)
                pruefe(f"{l} {j} {g}: Wirtschaftsbereiche = Summe", sum(v(b) or 0 for b in BEREICHE), v("TOTAL"), 2)
                pruefe(f"{l} {j} {g}: Haushaltsteile = Summe", sum(v(b) or 0 for b in HAUSHALTE), v("HH"), 2)
                pruefe(f"{l} {j} {g}: Wirtschaft + Haushalte = gesamt", v("TOTAL") + v("HH"), v("TOTAL_HH"), 2)
        for j in inv_jahre:
            pruefe(f"{l} {j}: Inventarsektoren = gesamt", sum(inv.w(src_crf=s, geo=l, time=j) or 0 for s in SEKTOREN), inv.w(src_crf="TOTXMEMO", geo=l, time=j), 0.1)
        fuss = lambda o, j: (fp.w(c_orig=o, c_dest=l, nace_r2="TOTAL", time=j) or 0) + (fp.w(c_orig=o, c_dest=l, nace_r2="HH", time=j) or 0)
        for j in fp_jahre:
            pruefe(f"{l} {j}: Herkunftsländer = Welt", sum(fuss(o, j) for o in einzel), fuss("WORLD", j), 5)
        neu = fp_jahre[-1]
        fremd = sorted(((o, fuss(o, neu)) for o in einzel if o != l), key=lambda x: -x[1])
        bip = lambda na, einheit, js: q["bip"].reihe(js, unit=einheit, na_item=na, geo=l)
        laender[l] = {
            "bev": q["bevoelkerung"].reihe(jahre, geo=l),
            "bip_real": bip("B1GQ", "CLV20_MEUR", jahre), "bip_nom": bip("B1GQ", "CP_MEUR", jahre),
            "konsum_real": bip("P31_S14_S15", "CLV20_MEUR", jahre),
            "gase": {g: gas(g, "TOTAL_HH") for g in GASE},
            "bereiche": {b: {g: gas(g, b) for g in GASE} for b in [*BEREICHE, "TOTAL", "HH", *HAUSHALTE]},
            "inventar": {s: inv.reihe(inv_jahre, src_crf=s, geo=l) for s in ["TOTXMEMO", *SEKTOREN]},
            "fussabdruck": [round(fuss("WORLD", j), 1) for j in fp_jahre],
            "fussabdruck_inland": [round(fuss(l, j), 1) for j in fp_jahre],
            "herkunft": [[o, round(v, 1)] for o, v in fremd if o != "WRL_REST"][:8],
            "energie": q["energieintensitaet"].reihe(jahre, nrg_bal="EI_GDP_CLV15", unit="KGOE_TEUR", geo=l),
            "erneuerbare": q["erneuerbare"].reihe(jahre, geo=l),
            "projektion": q["projektion"].reihe(prj_jahre, geo=l),
            "kennzeichen": {
                "emissionen": [air.k(airpol="GHG", nace_r2="TOTAL_HH", geo=l, time=j) for j in jahre],
                "bev": [q["bevoelkerung"].k(geo=l, time=j) for j in jahre],
                "bip": [q["bip"].k(unit="CLV20_MEUR", na_item="B1GQ", geo=l, time=j) for j in jahre],
            },
        }

    print(f"Gegenproben: {n}, Fehler: {len(fehler)}")
    if fehler:
        print("\n".join(fehler[:30]))
        raise SystemExit(1)

    aus = {
        "stand": date.today().isoformat(),
        "jahre": jahre, "inventarJahre": inv_jahre, "fussabdruckJahre": fp_jahre, "projektionJahre": prj_jahre,
        "bereiche": {b: {"de": namen_de.get(b, namen_en[b]), "en": namen_en[b]} for b in [*BEREICHE, *HAUSHALTE]},
        "herkunftNamen": {o: herkunft_en[o] for l in LAENDER for o, _ in laender[l]["herkunft"]},
        "quellen": [{"code": code, "titel": titel, "aktualisiert": q[name].d.get("updated", "")[:10],
                     "url": f"https://ec.europa.eu/eurostat/databrowser/view/{code}/default/table"} for name, (code, titel) in TITEL.items()],
        "laender": laender,
    }
    APP.mkdir(parents=True, exist_ok=True)
    text = "/* erzeugt von daten/umwelt.py – nicht von Hand bearbeiten */\nwindow.FISKAL_UMWELT=" + json.dumps(aus, ensure_ascii=False, separators=(",", ":")) + ";\n"
    (APP / "umwelt.js").write_text(text, encoding="utf-8", newline="\n")
    print(f"geschrieben: app/daten/umwelt.js {len(text) // 1024} KB · Jahre {jahre[0]}–{jahre[-1]}, Inventar {inv_jahre[0]}–{inv_jahre[-1]}, Fußabdruck {fp_jahre[0]}–{fp_jahre[-1]}")


if __name__ == "__main__":
    main()
