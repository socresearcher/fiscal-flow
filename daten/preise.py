"""Baut app/daten/preise.js: Preisbereinigung, Energiepreise und die Grundlagen des Szenarios „Preisschock“, 30 Länder und EU-27.

Aufruf:  python daten/preise.py            baut aus <Quellordner>/Original/Preise/ und dem AMECO-Auszug in Original/Indikatoren/
         python daten/preise.py --laden    holt die Dateien in Original/Preise/ vorher neu

Quellen: AMECO (Deflatoren samt Prognose, Löhne), Eurostat (HVPI, Energiepreise, Haushaltsbudgets, Aufkommen und Verwendung,
Steuern, Laufzeit der Staatsschuld), Weekly Oil Bulletin der EU-Kommission (Treibstoffe). Nichts wird geschätzt; fehlt ein Wert, fehlt er.

Preisbereinigung (Faktor = Index des Basisjahrs / Index des Jahres):
  bip   BIP-Deflator in Euro (AMECO PVGD, „.99“): enthält für Länder mit eigener Währung auch die Wechselkursänderung, weil die
        Beträge der App in Euro stehen
  hvpi  Verbraucherpreise (AMECO ZCPIH, gleich Eurostat) in Landeswährung × Wechselkursänderung aus den beiden Fassungen des Deflators
"""
import io
import json
import sys
from datetime import date

from indikatoren import AMECO_STAND, API, APP, GEO, HIER, LAENDER, PROGNOSE_AB, ameco, hole, wuerfel
from indikatoren import JAHRE as JAHRE_IND

OIL = "https://energy.ec.europa.eu/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx"
JAHRE = list(range(1990, JAHRE_IND[-1] + 1))  # die Flussdaten beginnen 1990
BASIS = PROGNOSE_AB - 1  # letztes ausgewiesenes Jahr: Preise dieses Jahres
MONATE = 25
TEILE = {"TOTAL": "gesamt", "NRG": "energie", "CP0451": "strom", "CP0452": "gas", "CP0722": "sprit", "FOOD": "nahrung", "SERV": "dienste", "TOT_X_NRG_FOOD": "kern"}
# Verbrauchsklassen, für die Eurostat für alle Meldeländer durchgehend Preise führt
ENERGIE = {
    "strom_haushalt": ("nrg_pc_204", "nrg_cons=KWH2500-4999&tax=I_TAX"),
    "gas_haushalt": ("nrg_pc_202", "nrg_cons=GJ20-199&tax=I_TAX"),
    "strom_betrieb": ("nrg_pc_205", "nrg_cons=MWH500-1999&tax=X_VAT"),
    "gas_betrieb": ("nrg_pc_203", "nrg_cons=GJ10000-99999&tax=X_VAT"),
}
# Wirtschaftsbereiche wie im Flussdiagramm „Wirtschaft“; die Energiewirtschaft selbst (D, C19) kauft Energie zum Weiterverkauf und bleibt außen vor
BEREICHE = {
    "LAND": ["A01", "A02", "A03"], "C": None, "BE": ["B", "E36", "E37-39"], "F": ["F"], "GI": ["G45", "G46", "G47", "H49", "H50", "H51", "H52", "H53", "I"],
    "J": ["J58", "J59_60", "J61", "J62_63"], "K": ["K64", "K65", "K66"], "L": ["L68A", "L68B"], "MN": ["M69_70", "M71", "M72", "M73", "M74_75", "N77", "N78", "N79", "N80-82"],
    "RU": ["R90-92", "R93", "S94", "S95", "S96"],
}
BEREICHE["C"] = ["C10-12", "C13-15", "C16", "C17", "C18", "C20", "C21", "C22", "C23", "C24", "C25", "C26", "C27", "C28", "C29", "C30", "C31_32", "C33"]
UEBRIGE = ["O", "P", "Q86", "Q87_88", "T", "U", "D", "C19"]
NUTZER = [x for l in BEREICHE.values() for x in l] + UEBRIGE + ["TOTAL", "TFU", "P3_S14"]
QUINTILE = ["QU1", "QU2", "QU3", "QU4", "QU5"]
NAMEN = {"EL": "GR", "EU": "EU"}  # Länderkürzel des Weekly Oil Bulletin


def abrufe():
    teile = "".join(f"&coicop18={x}" for x in TEILE)
    aus = {
        "hvpi_monat": f"prc_hicp_minr?unit=RCH_A{teile}&lastTimePeriod={MONATE}",
        "hvpi_gewicht": "prc_hicp_iw?coicop18=CP045&coicop18=CP0453&coicop18=CP0722&coicop18=NRG&lastTimePeriod=2",
        "hvpi_wohnenergie": "prc_hicp_ainr?unit=RCH_A_AVG&coicop18=CP045&sinceTimePeriod=1996",
        "budget": "hbs_str_t223?coicop=CP045&sinceTimePeriod=2015",
        "steuern": "gov_10a_taxag?unit=MIO_EUR&sector=S13&na_item=D51A_C1&na_item=D51B_C2&na_item=D611&na_item=D613&sinceTimePeriod=2020",
        "laufzeit": "gov_10dd_rmd?sector=S13&na_item=GD&unit=MIO_EUR&maturity=TOTAL&maturity=Y_LE1&sinceTimePeriod=2018",
        "schuld": "gov_10dd_edpt1?sector=S13&na_item=GD&unit=MIO_EUR&sinceTimePeriod=2018",
        "verwendung": "naio_10_cp16?unit=MIO_EUR&stk_flow=TOTAL&prd_ava=CPA_D&prd_ava=CPA_C19&prd_ava=P2_ADJ&prd_ava=B1G&sinceTimePeriod=2018" + "".join(f"&ind_use={x}" for x in NUTZER),
        "bip": "nama_10_gdp?unit=CP_MEUR&na_item=B1GQ&na_item=D1&sinceTimePeriod=2015",
    }
    return aus | {k: f"{d}?currency=EUR&unit=KWH&{a}&sinceTimePeriod=2007" for k, (d, a) in ENERGIE.items()}


def laden(ordner):
    ordner.mkdir(parents=True, exist_ok=True)
    geo = "".join(f"&geo={g}" for g in GEO)
    for name, abfrage in abrufe().items():
        inhalt = hole(API + abfrage + "&format=JSON&lang=EN" + geo)
        d = json.loads(inhalt)
        if not d.get("value"):
            raise SystemExit(f"{name}: Antwort ohne Werte. {str(d)[:200]}")
        (ordner / f"{name}.json").write_bytes(inhalt)
        print(f"geladen: {name} ({len(d['value'])} Werte)")
    # Weekly Oil Bulletin: nur Eurosuper 95 und Diesel, Woche für Woche wörtlich (Euro je 1.000 Liter)
    import openpyxl
    mappe = openpyxl.load_workbook(io.BytesIO(hole(OIL)), read_only=True, data_only=True)
    spalten, zeilen = {}, {}
    for blatt, art in (("Prices with taxes", "with"), ("Prices wo taxes", "wo")):
        for i, z in enumerate(mappe[blatt].iter_rows(values_only=True)):
            if i == 0:
                spalten = {n: f"{l}_price_{art}_tax_{s}" for l in [NAMEN.get(x, x) for x in GEO.values()] for s in ("euro95", "diesel") for n, k in enumerate(z) if k == f"{l}_price_{art}_tax_{s}"}
            elif i > 2 and hasattr(z[0], "date"):
                zeilen.setdefault(z[0].date().isoformat(), {}).update({k: z[n] for n, k in spalten.items() if isinstance(z[n], (int, float))})
    kopf = sorted({k for z in zeilen.values() for k in z})
    if len(kopf) < 100 or len(zeilen) < 900:
        raise SystemExit(f"Weekly Oil Bulletin: nur {len(kopf)} Spalten, {len(zeilen)} Wochen")
    text = ["Date;" + ";".join(kopf)] + [d + ";" + ";".join("" if k not in z else f"{z[k]:.2f}" for k in kopf) for d, z in sorted(zeilen.items())]
    (ordner / "weekly_oil_bulletin.csv").write_text("\n".join(text) + "\n", encoding="utf-8")
    print(f"geladen: Weekly Oil Bulletin ({len(zeilen)} Wochen, {len(kopf)} Reihen)")
    (ordner / "stand.txt").write_text(date.today().isoformat(), encoding="utf-8")


def zeiten(ordner, name, dim, geo="geo"):
    """{(Klasse, Land, Zeitraum als Text): Wert} für Reihen mit Halbjahren oder Monaten"""
    import itertools
    d = json.loads((ordner / f"{name}.json").read_text(encoding="utf-8"))
    achsen = [sorted(d["dimension"][x]["category"]["index"], key=d["dimension"][x]["category"]["index"].get) for x in d["id"]]
    for x, a in zip(d["id"], achsen):
        if x not in (dim, geo, "time") and len(a) != 1:
            raise SystemExit(f"{name}: Dimension {x} ist nicht eindeutig: {a}")
    aus = {}
    for p, k in enumerate(itertools.product(*achsen)):
        v = d["value"].get(str(p))
        if v is not None:
            c = dict(zip(d["id"], k))
            aus[c.get(dim), GEO[c[geo]], c["time"]] = v
    return aus


def main():
    pfad = HIER / "quellen.pfad"
    wurzel = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original"
    ordner = wurzel / "Preise"
    if "--laden" in sys.argv:
        laden(ordner)
    laender = LAENDER + ["EU"]
    am = ameco(wurzel / "Indikatoren", JAHRE)
    fehler, hinweise, n = [], [], 0

    def pruefe(was, a, b, tol, streng=True):
        nonlocal n
        n += 1
        if abs(a - b) > tol:
            (fehler if streng else hinweise).append(f"{was}: {a:.3f} / {b:.3f}")

    # Preisbereinigung: Index mit Basisjahr = 1
    index, lohn, sozial = {"bip": {}, "hvpi": {}}, {}, {}
    for l in laender:
        w = {k: {j: am.get((k, l, j)) for j in JAHRE} for k in ("hvpi_ix", "deflator_ix", "deflator_eur_ix", "bip_mrd", "bip_real", "lohn_eur", "sozial_mrd")}
        e = w["deflator_eur_ix"]
        if e[BASIS]:
            index["bip"][l] = [round(e[j] / e[BASIS], 5) if e[j] else None for j in JAHRE]
        kurs = {j: e[j] / w["deflator_ix"][j] if e[j] and w["deflator_ix"][j] else None for j in JAHRE}
        if l == "EU":
            kurs = {j: 1 for j in JAHRE}  # die EU-Reihe führt AMECO nur in Euro
        if w["hvpi_ix"][BASIS] and kurs[BASIS]:
            index["hvpi"][l] = [round(w["hvpi_ix"][j] * kurs[j] / (w["hvpi_ix"][BASIS] * kurs[BASIS]), 5) if w["hvpi_ix"][j] and kurs[j] else None for j in JAHRE]
        lohn[l] = [round(w["lohn_eur"][j], 3) if w["lohn_eur"][j] else None for j in JAHRE]
        sozial[l] = [round(w["sozial_mrd"][j], 4) if w["sozial_mrd"][j] else None for j in JAHRE]
        # nominales BIP / Deflator muss sich wie das reale BIP derselben Quelle entwickeln (EU: anderes Gewichtungsverfahren)
        for a, b in zip(JAHRE, JAHRE[1:]):
            if l != "EU" and all(w[k][j] for k in ("bip_mrd", "bip_real", "deflator_eur_ix") for j in (a, b)):
                # Rundung der Quelle; Irland und Länder mit starken Kursschwankungen weichen minimal ab
                pruefe(f"{l} {b} reales Wachstum aus nominalem BIP und Deflator", (w["bip_mrd"][b] / e[b]) / (w["bip_mrd"][a] / e[a]) * 100 - 100, w["bip_real"][b] / w["bip_real"][a] * 100 - 100, 0.15, streng=False)

    # Monatliche Inflation
    m = zeiten(ordner, "hvpi_monat", "coicop18")
    monate = sorted({k[2] for k in m})
    monat = {l: {z: [m.get((c, l, x)) for x in monate] for c, z in TEILE.items()} for l in laender}
    # Gewichte im Warenkorb (Promille → Prozent), jüngstes Jahr je Land
    g = wuerfel(ordner, "hvpi_gewicht", ("coicop18",))
    gewicht = {}
    for l in laender:
        js = [j for (x, c, j) in g if x == l and c == "CP045" and (l, "CP0722", j) in g]
        if js:
            j = max(js)
            # Heizöl (CP0453) folgt den Mineralölpreisen, nicht Strom und Gas
            oel = g.get((l, "CP0453", j), (0, ""))[0]
            gewicht[l] = {"jahr": j, "wohnen": round((g[l, "CP045", j][0] - oel) / 10, 4), "oel": round((g[l, "CP0722", j][0] + oel) / 10, 4)}
            if (l, "NRG", j) in g:
                pruefe(f"{l} {j} Gewicht Energie = Wohnenergie + Treibstoffe", (g[l, "CP045", j][0] + g[l, "CP0722", j][0]) / 10, g[l, "NRG", j][0] / 10, 0.05, streng=False)
    # stärkster Preisschub: Jahr mit dem höchsten Anstieg des Energieindex
    en, wo, sp = (wuerfel(wurzel / "Indikatoren", "p_energie"), wuerfel(ordner, "hvpi_wohnenergie"), wuerfel(wurzel / "Indikatoren", "p_sprit"))
    schub = {}
    for l in laender:
        r = {j: v[0] for (x, j), v in en.items() if x == l and (l, j) in wo and (l, j) in sp}
        if r:
            j = max(r, key=r.get)
            schub[l] = {"jahr": j, "energie": r[j], "wohnen": wo[l, j][0], "oel": sp[l, j][0]}

    # Energiepreise in Cent je kWh, Halbjahre
    energie, halbjahre = {}, sorted({k[2] for name in ENERGIE for k in zeiten(ordner, name, None) if k[2] >= "2007"})
    for name in ENERGIE:
        w = zeiten(ordner, name, None)
        energie[name] = {}
        for l in laender:
            reihe = [w.get((None, l, h)) for h in halbjahre]
            if any(x is not None for x in reihe):
                energie[name][l] = [None if x is None else round(x * 100, 2) for x in reihe]
    # Treibstoffe in Euro je Liter: Jahresmittel der Wochenwerte und letzte Woche
    zeilen = [z.split(";") for z in (ordner / "weekly_oil_bulletin.csv").read_text(encoding="utf-8").splitlines()]
    kopf, wochen = zeilen[0], zeilen[1:]
    sprit = {}
    sjahre = sorted({int(z[0][:4]) for z in wochen})
    for l in laender:
        eintrag = {}
        for sorte in ("euro95", "diesel"):
            for art, ziel in (("with", sorte), ("wo", sorte + "_netto")):
                k = f"{NAMEN.get(l, l)}_price_{art}_tax_{sorte}"
                if k in kopf:
                    i = kopf.index(k)
                    r = [(z[0], float(z[i]) / 1000) for z in wochen if z[i]]
                    mittel = [[x for d, x in r if int(d[:4]) == j] for j in sjahre]
                    # ein Jahresmittel erst ab 40 Wochen, sonst wäre es kein Jahr
                    eintrag[ziel] = [round(sum(x) / len(x), 3) if len(x) >= 40 else None for x in mittel]
                    eintrag[ziel + "_neu"] = [r[-1][0], round(r[-1][1], 3)]
        if eintrag:
            sprit[l] = eintrag
            for sorte in ("euro95", "diesel"):
                pruefe(f"{l} {sorte}: Preis mit Steuern über Preis ohne Steuern", float(eintrag[sorte + "_neu"][1] > eintrag[sorte + "_netto_neu"][1]), 1, 0)

    # Haushaltsbudgets: Anteil der Wohnenergie an den Konsumausgaben je Einkommensfünftel, Prozent
    b = wuerfel(ordner, "budget", ("quant_inc",))
    budget = {}
    for l in laender:
        js = [j for j in {k[2] for k in b if k[0] == l} if all((l, q, j) in b for q in QUINTILE)]
        if js:
            j = max(js)
            budget[l] = {"jahr": j, "werte": [round(b[l, q, j][0] / 10, 2) for q in QUINTILE]}

    # Energiekosten der Unternehmen und der öffentlichen Verwaltung aus der Verwendungstabelle, % des BIP desselben Jahres
    v = wuerfel(ordner, "verwendung", ("ind_use", "prd_ava"))
    vgr = wuerfel(ordner, "bip", ("na_item",))
    bip = {(l, j): x for (l, c, j), x in vgr.items() if c == "B1GQ"}
    # Einzelsteuern (% des BIP): einige Länder weisen sie in den Flussdaten nicht aus, weil dort die Abgrenzung abweicht
    st = wuerfel(ordner, "steuern", ("na_item",))
    steuern = {}
    for l in laender:
        for j in sorted({k[2] for k in st if k[0] == l and k[1] == "D611"}):
            if (l, j) in bip and all((l, c, j) in st for c in ("D51A_C1", "D51B_C2", "D611", "D613")):
                steuern.setdefault(l, {})[j] = {c: round(st[l, c, j][0] / bip[l, j][0] * 100, 4) for c in ("D51A_C1", "D51B_C2", "D611", "D613")}
    entgelt = {}   # Arbeitnehmerentgelt der gesamten Wirtschaft, % des BIP
    for l in laender:
        j = max(j for (x, c, j) in vgr if x == l and c == "D1" and (l, j) in bip)
        entgelt[l] = [j, round(vgr[l, "D1", j][0] / bip[l, j][0] * 100, 3)]
    nutzung = {}
    alle = sum(BEREICHE.values(), [])
    for l in laender:
        for j in sorted({k[3] for k in v if k[0] == l}, reverse=True):
            hat = lambda x, c: (l, x, c, j) in v  # noqa: E731, B023
            if (l, j) not in bip or not (hat("TOTAL", "CPA_D") and hat("TOTAL", "CPA_C19") and hat("O", "CPA_D") and hat("O", "CPA_C19") and hat("O", "P2_ADJ") and hat("TFU", "P2_ADJ")):
                continue
            w = lambda x, c: v.get((l, x, c, j), (0, ""))[0]  # noqa: E731, B023
            y = bip[l, j][0]
            fehlt = [x for x in alle if not hat(x, "CPA_D") or not hat(x, "CPA_C19")]
            # Fehlt mehr als ein Zwanzigstel des Energieeinkaufs (geheim gehaltene Branchen), ist die Tabelle für die Rechnung unbrauchbar
            if any(sum(w(x, c) for x in alle + UEBRIGE) < 0.95 * w("TOTAL", c) for c in ("CPA_D", "CPA_C19")):
                continue
            for c in ("CPA_D", "CPA_C19"):
                summe = sum(w(x, c) for x in alle + UEBRIGE)
                pruefe(f"{l} {j} {c}: Summe der Bereiche = Vorleistungen insgesamt" + (f" (ohne {' '.join(fehlt)})" if fehlt else ""), summe / y * 100, w("TOTAL", c) / y * 100, 0.005, streng=False)
            nutzung[l] = {"jahr": j, "bereiche": {k: [round(sum(w(x, c) for x in x_) / y * 100, 4) for c in ("CPA_D", "CPA_C19", "B1G")] for k, x_ in BEREICHE.items()},
                          "staat": [round(w("O", c) / w("O", "P2_ADJ") * 100, 3) for c in ("CPA_D", "CPA_C19")], "verwendung": round(w("TFU", "P2_ADJ") / y * 100, 2)}
            if fehlt:
                nutzung[l]["fehlt"] = fehlt
            break

    # Schuld, die binnen eines Jahres fällig wird: Anteil an der gesamten Schuld (Prozent)
    r, s = wuerfel(ordner, "laufzeit", ("maturity",)), wuerfel(ordner, "schuld")
    faellig = {}
    for l in laender:
        js = [j for (x, t, j) in r if x == l and t == "Y_LE1" and (l, j) in s]
        if js:
            j = max(js)
            faellig[l] = [j, round(r[l, "Y_LE1", j][0] / s[l, j][0] * 100, 2)]
            if (l, "TOTAL", j) in r:
                pruefe(f"{l} {j} Schuld nach Laufzeit = Schuld nach Maastricht (% )", r[l, "TOTAL", j][0] / s[l, j][0] * 100, 100, 0.5, streng=False)

    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:30]))
    stand = (ordner / "stand.txt").read_text(encoding="utf-8").strip()
    paket = {"stand": stand, "amecoStand": AMECO_STAND, "prognoseAb": PROGNOSE_AB, "basis": BASIS, "jahre": JAHRE, "index": index, "lohn": lohn, "sozial": sozial, "entgelt": entgelt, "steuern": steuern,
             "monate": monate, "monat": monat, "gewicht": gewicht, "schub": schub, "halbjahre": halbjahre, "energie": energie,
             "spritJahre": sjahre, "sprit": sprit, "budget": budget, "nutzung": nutzung, "faellig": faellig,
             "pruefungen": {"anzahl": n, "abweichungen": 0, "hinweise": len(hinweise)}}
    js = json.dumps(paket, ensure_ascii=False, separators=(",", ":"))
    (APP / "preise.js").write_text("/* erzeugt von daten/preise.py – nicht von Hand bearbeiten */\nwindow.FF_PREISE=" + js + ";\n", encoding="utf-8")
    (HIER / "preise_pruefung.csv").write_text("\ufeffHinweis: Quellen weichen voneinander ab (Datenstand, Rundung)\n" + "".join(h + "\n" for h in hinweise), encoding="utf-8")
    print(f"{n} Prüfungen, 0 Abweichungen, {len(hinweise)} Hinweise; {len(js) // 1024} KB")
    for name, w in (("Gewichte", gewicht), ("Budgets", budget), ("Verwendung", nutzung), ("Laufzeit", faellig), ("Treibstoffe", sprit), *[(k, x) for k, x in energie.items()]):
        o = [l for l in LAENDER if l not in w]
        if o:
            print("  ohne Werte:", name, " ".join(o))


if __name__ == "__main__":
    main()
