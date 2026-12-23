"""Baut app/daten/umwelt.js (Namen, Quellen) und app/daten/umwelt/XX.js (je Land): Treibhausgase, Bevölkerung,
reales BIP und Energie für 30 Länder (Quelle: Eurostat).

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
LAENDER = "AT BE BG HR CY CZ DK DE EE FI FR EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE NO IS CH".split()
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
GEO = "format=JSON&lang=EN" + "".join("&geo=" + l for l in LAENDER)
ABRUF = {
    "emissionen_bereiche": f"env_ac_ainah_r2?{GEO}&unit=THS_T&airpol=GHG&airpol=CO2&airpol=CH4_CO2E&airpol=N2O_CO2E&sinceTimePeriod=2010",
    "bereiche_namen_de": "env_ac_ainah_r2?format=JSON&lang=DE&geo=AT&unit=THS_T&airpol=GHG&lastTimePeriod=1",
    "inventar": f"env_air_gge?{GEO}&unit=MIO_T&airpol=GHG&src_crf=TOTXMEMO&src_crf=CRF1A1&src_crf=CRF1A2&src_crf=CRF1A3"
                "&src_crf=CRF1A4&src_crf=CRF1A5&src_crf=CRF1B&src_crf=CRF2&src_crf=CRF3&src_crf=CRF4&src_crf=CRF5&src_crf=CRF1&src_crf=CRF1C&src_crf=CRF6&src_crf=CRF_INDCO2&sinceTimePeriod=1990",
    "fussabdruck": "env_ac_ghgfp?format=JSON&lang=EN" + "".join("&c_dest=" + l for l in LAENDER) + "&na_item=TOTAL&nace_r2=TOTAL&nace_r2=HH&sinceTimePeriod=2010",
    "bip": f"nama_10_gdp?{GEO}&na_item=B1GQ&na_item=P31_S14_S15&unit=CLV20_MEUR&unit=CP_MEUR&sinceTimePeriod=2010",
    "bevoelkerung": f"demo_gind?{GEO}&indic_de=AVG&sinceTimePeriod=2010",
    "projektion": f"proj_25np?{GEO}&sex=T&age=TOTAL&projection=BSL&sinceTimePeriod=2025&untilTimePeriod=2050",
    "energieintensitaet": f"nrg_ind_ei?{GEO}&sinceTimePeriod=2010",
    "erneuerbare": f"nrg_ind_ren?{GEO}&nrg_bal=REN&sinceTimePeriod=2010",
}
TITEL = {
    "emissionen_bereiche": ("env_ac_ainah_r2", "Luftemissionsrechnung nach Wirtschaftsbereichen (Inländerkonzept)"),
    "inventar": ("env_air_gge", "Treibhausgasinventar nach Quellsektoren (Inlandskonzept)"),
    "fussabdruck": ("env_ac_ghgfp", "Treibhausgas-Fußabdruck (FIGARO, Verbrauchskonzept)"),
    "bip": ("nama_10_gdp", "Bruttoinlandsprodukt und Konsum, real (Kettenvolumen 2020) und nominell"),
    "bevoelkerung": ("demo_gind", "Bevölkerung im Jahresdurchschnitt"),
    "projektion": ("proj_25np", "Bevölkerungsvorausschätzung EUROPOP2025, Basisszenario, Stand 1. Jänner"),
    "energieintensitaet": ("nrg_ind_ei", "Energieintensität (Bruttoinlandsverbrauch je BIP)"),
    "erneuerbare": ("nrg_ind_ren", "Anteil erneuerbarer Energie"),
}
BEREICHE = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U"]
HAUSHALTE = ["HH_HEAT", "HH_TRA", "HH_OTH"]
SEKTOREN = ["CRF1A1", "CRF1A2", "CRF1A3", "CRF1A4", "CRF1A5", "CRF1B", "CRF2", "CRF3", "CRF4", "CRF5"]
OBEN = ["CRF1", "CRF2", "CRF3", "CRF4", "CRF5", "CRF6", "CRF_INDCO2"]   # vollständige oberste Ebene des Inventars
ENERGIE = ["CRF1A1", "CRF1A2", "CRF1A3", "CRF1A4", "CRF1A5", "CRF1B", "CRF1C"]   # 1C: Transport und Speicherung von CO₂ (Norwegen)
LUECKEN = {("SE", "2022")}   # Eurostat weist die Energiewirtschaft unvollständig aus (Summe 1A1–1B rund 6 Mio. t unter CRF1)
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

    prj_jahre = q["projektion"].codes["time"]
    hinweise = []

    namen_en = air.d["dimension"]["nace_r2"]["category"]["label"]
    namen_de = q["bereiche_namen_de"].d["dimension"]["nace_r2"]["category"]["label"]
    herkunft_en = fp.d["dimension"]["c_orig"]["category"]["label"]
    einzel = [c for c in fp.codes["c_orig"] if c not in ("WORLD", "EU27_2020", "EXT_EU27_2020")]

    laender = {}
    for l in LAENDER:
        # Jahre, für die Emissionen, Bevölkerung und reales BIP des Landes vorliegen
        jahre = [j for j in air.codes["time"] if air.w(airpol="GHG", nace_r2="TOTAL_HH", geo=l, time=j) is not None
                 and q["bevoelkerung"].w(geo=l, time=j) is not None and q["bip"].w(unit="CLV20_MEUR", na_item="B1GQ", geo=l, time=j) is not None]
        inv_jahre = [j for j in inv.codes["time"] if inv.w(src_crf="TOTXMEMO", geo=l, time=j) is not None]
        fp_jahre = [j for j in fp.codes["time"] if fp.w(c_orig="WORLD", c_dest=l, nace_r2="TOTAL", time=j) is not None]
        if not jahre or not inv_jahre:
            raise SystemExit(f"{l}: keine gemeinsamen Jahre – Quelldateien prüfen.")
        pruefe(f"{l}: Jahre lückenlos", len(jahre), int(jahre[-1]) - int(jahre[0]) + 1, 0)
        if not fp_jahre:
            hinweise.append(f"{l}: kein Fußabdruck veröffentlicht")
        if jahre[-1] != air.codes["time"][-1]:
            hinweise.append(f"{l}: Emissionsrechnung nur bis {jahre[-1]}")
        gas = lambda g, b: air.reihe(jahre, airpol=g, nace_r2=b, geo=l)
        for i, j in enumerate(jahre):
            for g in GASE:
                v = lambda b: air.w(airpol=g, nace_r2=b, geo=l, time=j)
                pruefe(f"{l} {j} {g}: Wirtschaftsbereiche = Summe", sum(v(b) or 0 for b in BEREICHE), v("TOTAL"), 2)
                pruefe(f"{l} {j} {g}: Haushaltsteile = Summe", sum(v(b) or 0 for b in HAUSHALTE), v("HH"), 2)
                pruefe(f"{l} {j} {g}: Wirtschaft + Haushalte = gesamt", v("TOTAL") + v("HH"), v("TOTAL_HH"), 2)
        # Rest = Gesamtwert minus einzeln ausgewiesene Quellen (indirektes CO₂, Sonstiges, Lücken der Quelle); nichts wird verteilt
        rest, luecken = [], {}
        for j in inv_jahre:
            v = lambda c: inv.w(src_crf=c, geo=l, time=j) or 0
            pruefe(f"{l} {j}: Inventar, oberste Ebene = gesamt", sum(v(c) for c in OBEN), v("TOTXMEMO"), 0.1)
            energie = sum(v(c) for c in ENERGIE)
            if (l, j) in LUECKEN:
                luecken[j] = round(v("CRF1") - energie, 3)
                hinweise.append(f"{l} {j}: Energiequellen einzeln {energie:.2f}, zusammen {v('CRF1'):.2f} Mio. t")
            else:
                pruefe(f"{l} {j}: Energiequellen = Energie", energie, v("CRF1"), 0.1)
            rest.append(round(v("TOTXMEMO") - sum(v(c) for c in SEKTOREN), 3))
        fuss = lambda o, j: (fp.w(c_orig=o, c_dest=l, nace_r2="TOTAL", time=j) or 0) + (fp.w(c_orig=o, c_dest=l, nace_r2="HH", time=j) or 0)
        for j in fp_jahre:
            pruefe(f"{l} {j}: Herkunftsländer = Welt", sum(fuss(o, j) for o in einzel), fuss("WORLD", j), 5)
        fremd = sorted(((o, fuss(o, fp_jahre[-1])) for o in einzel if o != l), key=lambda x: -x[1]) if fp_jahre else []
        bip = lambda na, einheit, js: q["bip"].reihe(js, unit=einheit, na_item=na, geo=l)
        # Endet die Emissionsrechnung vor der Vorausschätzung, trägt die beobachtete Bevölkerung den Pfad bis zu deren Beginn
        danach = {j: q["bevoelkerung"].w(geo=l, time=j) for j in map(str, range(int(jahre[-1]) + 1, int(prj_jahre[0]) + 1))}
        for j, w in danach.items():
            pruefe(f"{l} {j}: Bevölkerung für den Pfad vorhanden", 1 if w else None, 1, 0)
        laender[l] = {
            "jahre": jahre, "inventarJahre": inv_jahre, "fussabdruckJahre": fp_jahre, "bev_danach": danach, "energieLuecke": luecken,
            "bev": q["bevoelkerung"].reihe(jahre, geo=l),
            "bip_real": bip("B1GQ", "CLV20_MEUR", jahre), "bip_nom": bip("B1GQ", "CP_MEUR", jahre),
            "konsum_real": bip("P31_S14_S15", "CLV20_MEUR", jahre),
            "gase": {g: gas(g, "TOTAL_HH") for g in GASE},
            "bereiche": {b: {g: gas(g, b) for g in GASE} for b in [*BEREICHE, "TOTAL", "HH", *HAUSHALTE]},
            "inventar": {s: inv.reihe(inv_jahre, src_crf=s, geo=l) for s in ["TOTXMEMO", *SEKTOREN]} | {"REST": rest},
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

    print(f"Gegenproben: {n}, Fehler: {len(fehler)}", *hinweise, sep="\n  Hinweis: ")
    if fehler:
        print("\n".join(fehler[:30]))
        raise SystemExit(1)

    # Amtliche Klimaziele: am Gesetzestext geprüft, von Hand gepflegt (klimaziele.json)
    z = json.loads((Path(__file__).parent / "klimaziele.json").read_text(encoding="utf-8"))
    lt = z["lastenteilung"]
    for l, d in laender.items():
        eigen = z["laender"].get(l, {})
        texte = list(eigen.get("texte", []))
        if l in lt["werte"]:
            wert = str(lt["werte"][l])
            texte.append({"de": lt["de"].replace("{wert}", wert.replace(".", ",")), "en": lt["en"].replace("{wert}", wert), "quellen": lt["quellen"]})
            texte += z["eu"]
        d["ziele"] = {"netto": eigen.get("netto", False), "marken": eigen.get("marken", []), "texte": texte}

    aus = {
        "stand": date.today().isoformat(),
        "projektionJahre": prj_jahre,
        "zieleGeprueft": z["geprueft"],
        "bereiche": {b: {"de": namen_de.get(b, namen_en[b]), "en": namen_en[b]} for b in [*BEREICHE, *HAUSHALTE]},
        "herkunftNamen": {o: herkunft_en[o] for l in LAENDER for o, _ in laender[l]["herkunft"]},
        "quellen": [{"code": code, "titel": titel, "aktualisiert": q[name].d.get("updated", "")[:10],
                     "url": f"https://ec.europa.eu/eurostat/databrowser/view/{code}/default/table"} for name, (code, titel) in TITEL.items()],
        "laender": {},   # je Land erst bei Bedarf geladen
    }
    kopf, knapp = "/* erzeugt von daten/umwelt.py – nicht von Hand bearbeiten */\n", lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    (APP / "umwelt").mkdir(parents=True, exist_ok=True)
    (APP / "umwelt.js").write_text(kopf + "window.FISKAL_UMWELT=" + knapp(aus) + ";\n", encoding="utf-8", newline="\n")
    gross = 0
    for l, d in laender.items():
        text = kopf + f"window.FISKAL_UMWELT.laender.{l}=" + knapp(d) + ";\n"
        gross = max(gross, len(text))
        (APP / "umwelt" / f"{l}.js").write_text(text, encoding="utf-8", newline="\n")
    print(f"geschrieben: app/daten/umwelt.js und {len(laender)} Länder, je höchstens {gross // 1024} KB")


if __name__ == "__main__":
    main()
