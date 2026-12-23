"""Baut app/daten/laendervergleich.js: Staatshaushalt, Abgaben und Sozialausgaben von 30 Ländern, EU-27 und OECD zum Vergleichen.

Aufruf:  python daten/laendervergleich.py            baut aus <Quellordner>/Original/Staat/EU27 und /Original/Vergleich
         python daten/laendervergleich.py --laden    holt die Dateien in /Original/Vergleich vorher neu

Vier Quellen, die nie vermischt werden: Eurostat (ESVG 2010 bzw. ESSOSS, Beträge in Mio. €, 30 Länder und das amtliche
EU-27-Aggregat), OECD Revenue Statistics (Abgaben in % des BIP, ab 1965) und OECD SOCX (öffentliche Sozialausgaben in % des
BIP, ab 1980). Der OECD-Durchschnitt zu den Eurostat-Größen stammt aus „Government at a Glance“ und steht nur dort, wo die
Abgrenzung dieselbe ist (Gesamteinnahmen, Gesamtausgaben, Saldo, Aufgabenbereiche nach COFOG). Wachstum, Inflation,
Arbeitslosigkeit und Schulden ab 1960 kommen aus AMECO; Schulden vor 1995 verkettet die Kommission mit früheren Definitionen.
Nichts wird geschätzt oder ergänzt: Fehlt ein Wert, fehlt er. % des BIP und Beträge je Kopf rechnet die App aus den Beträgen.
"""
import csv
import io
import json
import sys
import time
import urllib.error
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
SDMX = "https://sdmx.oecd.org/public/rest/data/"
LAENDER = "AT BE BG HR CY CZ DK EE FI FR DE EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE NO IS CH".split()
MITGLIEDER = [x for x in LAENDER if x not in ("NO", "IS", "CH")]
ISO3 = dict(AUT="AT", BEL="BE", BGR="BG", HRV="HR", CYP="CY", CZE="CZ", DNK="DK", EST="EE", FIN="FI", FRA="FR", DEU="DE", GRC="EL", HUN="HU", IRL="IE", ITA="IT",
            LVA="LV", LTU="LT", LUX="LU", MLT="MT", NLD="NL", POL="PL", PRT="PT", ROU="RO", SVK="SK", SVN="SI", ESP="ES", SWE="SE", NOR="NO", ISL="IS", CHE="CH",
            AUS="AU", CAN="CA", CHL="CL", COL="CO", CRI="CR", GBR="GB", ISR="IL", JPN="JP", KOR="KR", MEX="MX", NZL="NZ", TUR="TR", USA="US")
AB, BIS, AB_OECD = 1990, 2025, 1965

# Kennung: (Gruppe, Datei, Code, deutsch, englisch)
G = {
    "TR": ("haushalt", "gov_10a_main", "TR", "Staatseinnahmen", "Government revenue"),
    "TE": ("haushalt", "gov_10a_main", "TE", "Staatsausgaben", "Government expenditure"),
    "B9": ("haushalt", "gov_10a_main", "B9", "Finanzierungssaldo", "Budget balance"),
    "GD": ("haushalt", "gov_10dd_edpt1", "GD", "Staatsschulden (Maastricht)", "Government debt (Maastricht)"),
    "ABG": ("abgaben", "gov_10a_taxag", "D2_D5_D91_D61_M_D995", "Steuern und Sozialbeiträge insgesamt", "Taxes and social contributions, total"),
    "D2": ("abgaben", "gov_10a_taxag", "D2", "Produktions- und Importabgaben", "Taxes on production and imports"),
    "D211": ("abgaben", "gov_10a_taxag", "D211", "Mehrwertsteuer", "Value added tax"),
    "D214A": ("abgaben", "gov_10a_taxag", "D214A", "Verbrauchsteuern (Energie, Tabak, Alkohol …)", "Excise duties (energy, tobacco, alcohol …)"),
    "D214D": ("abgaben", "gov_10a_taxag", "D214D", "Kfz-Zulassungssteuern", "Car registration taxes"),
    "D214F": ("abgaben", "gov_10a_taxag", "D214F", "Lotterie-, Glücksspiel- und Wettsteuern", "Taxes on lotteries, gambling and betting"),
    "D214G": ("abgaben", "gov_10a_taxag", "D214G", "Versicherungsteuern", "Taxes on insurance premiums"),
    "D29": ("abgaben", "gov_10a_taxag", "D29", "Sonstige Produktionsabgaben", "Other taxes on production"),
    "D29A": ("abgaben", "gov_10a_taxag", "D29A", "Grundsteuern (von Unternehmen und Eigentümern)", "Taxes on land and buildings"),
    "D29C": ("abgaben", "gov_10a_taxag", "D29C", "Lohnsummensteuern", "Taxes on the wage bill"),
    "D5": ("abgaben", "gov_10a_taxag", "D5", "Einkommen- und Vermögensteuern", "Taxes on income and wealth"),
    "D51A": ("abgaben", "gov_10a_taxag", "D51A_C1", "Einkommensteuer der Haushalte", "Personal income tax"),
    "D51B": ("abgaben", "gov_10a_taxag", "D51B_C2", "Gewinnsteuern der Unternehmen", "Corporate income tax"),
    "D59A": ("abgaben", "gov_10a_taxag", "D59A", "Laufende Steuern auf das Vermögen", "Current taxes on capital"),
    "D91": ("abgaben", "gov_10a_taxag", "D91", "Vermögenswirksame Steuern (Erbschaft, Schenkung …)", "Capital taxes (inheritance, gifts …)"),
    "D91A": ("abgaben", "gov_10a_taxag", "D91A", "Erbschaft- und Schenkungsteuern", "Taxes on capital transfers"),
    "D61": ("abgaben", "gov_10a_taxag", "D61", "Sozialbeiträge", "Social contributions"),
    "D611": ("abgaben", "gov_10a_taxag", "D611", "Sozialbeiträge der Arbeitgeber", "Employers' social contributions"),
    "D613": ("abgaben", "gov_10a_taxag", "D613", "Sozialbeiträge der Haushalte", "Households' social contributions"),
    "D1": ("arten", "gov_10a_main", "D1PAY", "Arbeitnehmerentgelt (Personal)", "Compensation of employees"),
    "P2": ("arten", "gov_10a_main", "P2", "Vorleistungen (laufender Betrieb)", "Intermediate consumption"),
    "D62": ("arten", "gov_10a_main", "D62PAY", "Geldleistungen (Pensionen, Arbeitslosengeld …)", "Cash benefits (pensions, unemployment …)"),
    "D632": ("arten", "gov_10a_main", "D632PAY", "Zugekaufte Sachleistungen (Ärzte, Medikamente …)", "Purchased benefits in kind (doctors, medicines …)"),
    "D3": ("arten", "gov_10a_main", "D3PAY", "Subventionen", "Subsidies"),
    "D41": ("arten", "gov_10a_main", "D41PAY", "Zinsausgaben", "Interest payable"),
    "P51G": ("arten", "gov_10a_main", "P51G", "Investitionen", "Gross fixed capital formation"),
}
FUNKTIONEN = [("TOTAL", "Sozialleistungen insgesamt", "Social protection benefits, total"), ("SICK", "Krankheit, Gesundheit", "Sickness, health care"), ("DIS", "Invalidität", "Disability"),
              ("OLD", "Alter", "Old age"), ("SRV", "Hinterbliebene", "Survivors"), ("FAM", "Familie, Kinder", "Family, children"), ("UNE", "Arbeitslosigkeit", "Unemployment"),
              ("HOU", "Wohnen", "Housing"), ("EXCL", "Soziale Ausgrenzung", "Social exclusion")]
REV = [("_T", "Steuern und Sozialbeiträge insgesamt", "Taxes and social contributions, total"), ("T_1000", "Einkommen und Gewinne", "Income and profits"), ("T_2000", "Sozialbeiträge", "Social security contributions"), ("T_3000", "Lohnsummensteuern", "Payroll taxes"),
       ("T_4000", "Vermögen und Grundbesitz", "Property"), ("T_5000", "Waren und Dienstleistungen", "Goods and services"), ("T_6000", "Sonstige Steuern", "Other taxes")]
# Teile einer Gruppe. Im OECD-Durchschnitt ergeben sie nicht die Gruppe: Jeder zählt nur Länder, die ihn einzeln melden
REV_DAVON = [("T_1100", "Einkommensteuer der Haushalte", "Personal income tax"), ("T_1200", "Gewinnsteuern der Unternehmen", "Corporate income tax"),
             ("T_1300", "Einkommen und Gewinne, nicht aufteilbar", "Income and profits, not allocable"), ("T_5111", "Mehrwertsteuer", "Value added tax"), ("T_5121", "Verbrauchsteuern", "Excises"), ("T_4100", "Laufende Steuern auf Grundbesitz", "Recurrent taxes on immovable property"),
             ("T_4300", "Erbschaft- und Schenkungsteuer", "Estate, inheritance and gift taxes")]
SOCX = [("_T", "Öffentliche Sozialausgaben insgesamt", "Public social expenditure, total"), ("TP11", "Alter", "Old age"), ("TP21", "Hinterbliebene", "Survivors"), ("TP31", "Invalidität, Pflege, Krankengeld", "Incapacity-related"),
        ("TP41", "Gesundheit", "Health"), ("TP51", "Familie", "Family"), ("TP60", "Aktive Arbeitsmarktpolitik", "Active labour market programmes"), ("TP71", "Arbeitslosigkeit", "Unemployment"),
        ("TP82", "Wohnen", "Housing"), ("TP91", "Sonstige Sozialpolitik", "Other social policy areas")]
EUROSTAT = {  # Dateiname: (Tabelle, Filter, Länder)
    "gov_10a_main_EU": ("gov_10a_main", "unit=MIO_EUR&sector=S13", ["EU27_2020"]),
    "gov_10a_taxag_EU": ("gov_10a_taxag", "unit=MIO_EUR&sector=S13_S212", ["EU27_2020"]),
    "gov_10a_exp_EU": ("gov_10a_exp", "unit=MIO_EUR&sector=S13&na_item=TE", ["EU27_2020"]),
    "spr_exp_func_EU": ("spr_exp_func", "unit=MIO_EUR&spdeps=SPR", ["EU27_2020"]),
    "gov_10dd_edpt1": ("gov_10dd_edpt1", "unit=MIO_EUR&sector=S13&na_item=GD", LAENDER + ["EU27_2020"]),
    # Schulden sind ein Stand zum Jahresende und werden mit dessen Kurs umgerechnet, das BIP mit dem Jahreskurs: Quote amtlich nehmen
    "gov_10dd_edpt1_pc": ("gov_10dd_edpt1", "unit=PC_GDP&sector=S13&na_item=GD", LAENDER + ["EU27_2020"]),
    "nama_10_gdp": ("nama_10_gdp", "unit=CP_MEUR&na_item=B1GQ", LAENDER + ["EU27_2020"]),
    "nama_10_pe": ("nama_10_pe", "unit=THS_PER&na_item=POP_NC", LAENDER + ["EU27_2020"]),
    "prc_ppp_ind_1": ("prc_ppp_ind_1", "indic_ppp=PLI_EU27_2020&ppp_cat18=GDP", LAENDER + ["EU27_2020"]),
}
OECD = {
    "oecd_revenue": "OECD.CTP.TPS,DSD_REV_COMP_OECD@DF_RSOECD,2.0/.TAX_REV.S13." + "+".join(c for c, *_ in REV + REV_DAVON) + "._T.PT_B1GQ.A",
    "oecd_socx": "OECD.ELS.SPD,DSD_SOCX_AGG@DF_SOCX_AGG,1.0/..SOCX.PT_B1GQ.ES10._T." + "+".join(c for c, *_ in SOCX) + ".",
    "oecd_gaag_cofog": "OECD.GOV.GIP,DSD_GOV_COFOG@DF_GOV_COFOG_YU,1.0/A.OECD+OECD_REP.......",
    "oecd_gaag_finanzen": "OECD.GOV.GIP,DSD_GOV@DF_GOV_PF_YU,1.0/A.OECD+OECD_REP.......",
}
QUELLE_UNGLEICH = {("IE", 1996)}  # in der OECD-Tabelle selbst ergeben die Gruppen hier nicht die Gesamtsumme
AMECO_URL = "https://ec.europa.eu/economy_finance/db_indicators/ameco/documents/ameco0.zip"
AMECO = {  # Kennung: (AMECO-Code, Jahresänderung?, deutsch, englisch)
    "W_BIP": ("1.1.0.0.OVGD", True, "Wirtschaftswachstum, real", "Economic growth, real"),
    "W_VPI": ("3.0.0.0.ZCPIN", True, "Inflation (nationaler Verbraucherpreisindex)", "Inflation (national consumer price index)"),
    "W_ALQ": ("1.0.0.0.ZUTN", False, "Arbeitslosenquote", "Unemployment rate"),
    "W_SCHULD": ("1.0.319.0.UDGGL", False, "Staatsschulden, verkettet mit früheren Definitionen (% des BIP)", "Government debt, linked with former definitions (% of GDP)"),
}
FEHLER, HINWEISE = [], []


def ordner():
    return (HIER / (HIER / "quellen.pfad").read_text(encoding="utf-8").strip()).resolve() / "Original"


def hole(url, kopf):
    # Der OECD-Dienst begrenzt die Zahl der Anfragen je Zeit: bei „429“ warten
    for versuch in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "statistics-client/1.0", **kopf}), timeout=300) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or versuch == 4:
                raise SystemExit(f"{url[:160]}: {e}")
            time.sleep(60)


def laden(ziel):
    ziel.mkdir(parents=True, exist_ok=True)
    for name, (tab, filt, geo) in EUROSTAT.items():
        roh = hole(API + tab + "?format=JSON&lang=en&" + filt + "".join(f"&geo={g}" for g in geo) + f"&sinceTimePeriod={AB}", {})
        d = json.loads(roh)
        if not d.get("value"):
            raise SystemExit(f"{name}: keine Werte")
        (ziel / f"{name}.json").write_bytes(roh)
        print(f"{name:20s} {len(d['value']):6d} Werte  Stand {d.get('updated', '')[:10]}")
    for name, pfad in OECD.items():
        roh = hole(SDMX + pfad + "?dimensionAtObservation=AllDimensions", {"Accept": "application/vnd.sdmx.data+csv; charset=utf-8"})
        if not roh.startswith(b"DATAFLOW"):
            raise SystemExit(f"{name}: unerwartete Antwort")
        (ziel / f"{name}.csv").write_bytes(roh)
        print(f"{name:20s} {roh.count(b'\n') - 1:6d} Werte")
        time.sleep(8)
    with zipfile.ZipFile(io.BytesIO(hole(AMECO_URL, {}))) as z, open(ziel / "ameco_lang.csv", "w", encoding="utf-8", newline="") as f:
        n = 0
        for name in z.namelist():
            for zeile in z.read(name).decode("utf-8", "replace").splitlines():
                code = zeile.split(";")[0]
                if code == "CODE" and not n:
                    f.write(zeile + "\n")
                    n = 1
                elif "." in code and code.split(".", 1)[1] in {c for c, *_ in AMECO.values()}:
                    f.write(zeile + "\n")
                    n += 1
    print(f"ameco_lang           {n - 1:6d} Reihen")
    (ziel / "stand.txt").write_text(date.today().isoformat(), encoding="utf-8")


def eurostat(pfad, dim):
    """{(Code, Land, Jahr): Wert}, {…: Kennzeichen}, Datenstand"""
    d = json.loads(pfad.read_text(encoding="utf-8"))
    ids, sz = d["id"], d["size"]
    inv = {k: {i: v for v, i in d["dimension"][k]["category"]["index"].items()} for k in ids}

    def schluessel(i):
        i, c = int(i), {}
        for k, s in zip(reversed(ids), reversed(sz)):
            c[k] = inv[k][i % s]
            i //= s
        return c[dim], "EU" if c["geo"] == "EU27_2020" else c["geo"], int(c["time"])
    return ({schluessel(i): v for i, v in d["value"].items() if v is not None}, {schluessel(i): z for i, z in d.get("status", {}).items()}, d.get("updated", "")[:10])


def oecd(pfad, codefeld, laender=ISO3, extra=None):
    out = {}
    with open(pfad, encoding="utf-8") as f:
        for z in csv.DictReader(f):
            if extra and not extra(z):
                continue
            land = laender.get(z["REF_AREA"])
            if land and z["OBS_VALUE"] not in ("", "NaN"):
                out[(z[codefeld], land, int(z["TIME_PERIOD"]))] = float(z["OBS_VALUE"])
    return out


def pruefe(text, a, b, tol, liste=FEHLER):
    if a is None or b is None or abs(a - b) > tol:
        liste.append(f"{text}: {a} / {b}")


def reihe(werte, code, land, runde):
    """[erstes Jahr, Wert, Wert, …]; None ist eine Lücke in der Quelle"""
    js = sorted(j for (c, l, j) in werte if c == code and l == land)
    if not js:
        return None
    return [js[0]] + [runde(werte.get((code, land, j))) for j in range(js[0], js[-1] + 1)]


def betrag(v):
    if v is None:
        return None
    v = round(v, 1 if abs(v) < 1000 else 0)
    return int(v) if v == int(v) else v


def anteil(v):
    return None if v is None else round(v, 3)


def cofog_namen(d):
    """Deutsche Namen wie im Flussdiagramm (aus den gebauten Landesdateien), englische von Eurostat"""
    de = {}
    for land in ("AT", "DE", "BE"):
        text = (APP / "land" / f"{land}.js").read_text(encoding="utf-8")
        for ds in json.loads(text[text.index("={") + 1:].rstrip().rstrip(";"))["datensaetze"]:
            for k in ds["dims"].get("cofog", {}).get("knoten", []):
                if k.get("code", "").startswith("COFOG ") and not k["id"].endswith("_REST"):
                    de.setdefault("GF" + k["code"][6:].replace(".", "0"), k["name"].rsplit(" (", 1)[0])
    en = d["dimension"]["cofog99"]["category"]["label"]
    return {c: (de.get(c, en[c]), en[c]) for c in en}


def baue():
    o = ordner()
    eu27, v = o / "Staat" / "EU27", o / "Vergleich"
    werte, zeichen, staende = {}, {}, {}

    def tabelle(tab, dim):
        w, z, s1 = eurostat(eu27 / f"{tab}_EU27.json", dim)
        w2, z2, s2 = eurostat(v / f"{tab}_EU.json", dim)
        staende[tab] = max(s1, s2)
        return {**w, **w2}, {**z, **z2}
    T = {"gov_10a_main": tabelle("gov_10a_main", "na_item"), "gov_10a_taxag": tabelle("gov_10a_taxag", "na_item")}
    w, z, staende["gov_10dd_edpt1"] = eurostat(v / "gov_10dd_edpt1.json", "na_item")
    T["gov_10dd_edpt1"] = (w, z)
    quote = eurostat(v / "gov_10dd_edpt1_pc.json", "na_item")[0]
    cofog, sozial = tabelle("gov_10a_exp", "cofog99"), tabelle("spr_exp_func", "spfunc")
    bip, _, staende["nama_10_gdp"] = eurostat(v / "nama_10_gdp.json", "na_item")
    bev, _, staende["nama_10_pe"] = eurostat(v / "nama_10_pe.json", "na_item")
    pli, _, staende["prc_ppp_ind_1"] = eurostat(v / "prc_ppp_ind_1.json", "indic_ppp")
    alle = LAENDER + ["EU"]
    groessen = {}

    def nimm(kid, gruppe, tab, code, de, en, quelle, eltern=None):
        w, z = quelle
        w = {k: x for k, x in w.items() if k[2] <= BIS}
        r = {l: reihe(w, code, l, betrag) for l in alle}
        r = {l: x for l, x in r.items() if x}
        if not r:
            raise SystemExit(f"{kid}: keine Werte")
        groessen[kid] = dict(g=gruppe, q=tab, c=code, de=de, en=en, **({"e": eltern} if eltern else {}))
        werte[kid] = r
        # Nur Kennzeichen, die den Vergleich betreffen: vorläufig, geschätzt, Reihenbruch, abweichende Definition
        k = {l: "".join(f"{j}{''.join(x for x in z.get((code, l, j), '') if x in 'pebd')} " for j in range(AB, BIS + 1) if set(z.get((code, l, j), "")) & set("pebd")).strip() for l in r}
        k = {l: x for l, x in k.items() if x}
        if k:
            zeichen[kid] = k

    for kid, (gruppe, tab, code, de, en) in G.items():
        nimm(kid, gruppe, tab, code, de, en, T[tab])
    namen = cofog_namen(json.loads((eu27 / "gov_10a_exp_EU27.json").read_text(encoding="utf-8")))
    codes = sorted({c for (c, _, _) in cofog[0] if c.startswith("GF") and c[2:4].isdigit()})
    for c in codes:
        nimm(c, "zwecke", "gov_10a_exp", c, namen[c][0], namen[c][1], cofog, c[:4] if len(c) > 4 else None)
    for c, de, en in FUNKTIONEN:
        nimm("S_" + c, "sozial", "spr_exp_func", c, de, en, sozial, None if c == "TOTAL" else "S_TOTAL")

    # ── OECD
    rev = oecd(v / "oecd_revenue.csv", "STANDARD_REVENUE", {**ISO3, "OECD_REP": "OECD"})
    soc = oecd(v / "oecd_socx.csv", "PROGRAMME_TYPE", {**ISO3, "OECD": "OECD"})
    oecdwerte = {}
    for liste, quelle, vor, gruppe, tab in ((REV, rev, "R", "oecd_abgaben", "oecd_revenue"), (REV_DAVON, rev, "R", "oecd_abgaben", "oecd_revenue"), (SOCX, soc, "X", "oecd_sozial", "oecd_socx")):
        for c, de, en in liste:
            kid = vor + c.replace("_", "")
            eltern = None if c == "_T" else f"R{c[0]}{c[2]}000" if (c, de, en) in REV_DAVON else vor + "T"
            groessen[kid] = dict(g=gruppe, q=tab, c=c, de=de, en=en, **({"e": eltern} if eltern else {}))
            werte[kid] = {l: r for l in sorted({l for (_, l, _) in quelle}) if (r := reihe(quelle, c, l, anteil))}
    # ── AMECO: nur beobachtete Jahre, keine Prognose
    iso = {**ISO3, "ROM": "RO", "EU27": "EU"}
    with open(v / "ameco_lang.csv", encoding="utf-8") as f:
        am = {}
        for z in csv.DictReader(f, delimiter=";"):
            land, code = z["CODE"].split(".", 1)
            if land in iso:
                am[(code, iso[land])] = {int(j): float(x) for j, x in z.items() if j and j.isdigit() and int(j) <= BIS and x not in ("NA", "", None)}
    for kid, (code, aenderung, de, en) in AMECO.items():
        groessen[kid] = dict(g="lage", q="ameco", c=code.rsplit(".", 1)[1], de=de, en=en)
        w = {}
        for (c, l), r in am.items():
            # Die Kommission zählt in der EU-Schuldenquote Kredite der Staaten untereinander mit, Eurostat nicht: nur Eurostat zeigen
            if c == code and (kid, l) != ("W_SCHULD", "EU"):
                w.update({(kid, l, j): (x / r[j - 1] - 1) * 100 if aenderung else x for j, x in r.items() if not aenderung or j - 1 in r})
        werte[kid] = {l: x for l in sorted({k[1] for k in w}) if (x := reihe(w, kid, l, lambda y: None if y is None else round(y, 2)))}
    for l in LAENDER:  # verkettete Reihe und Eurostat müssen ab 1995 dasselbe sagen
        for j in range(1995, BIS + 1):
            a, b = am.get(("1.0.319.0.UDGGL", l), {}).get(j), quote.get(("GD", l, j))
            if None not in (a, b):
                pruefe(f"Schulden {l} {j}: AMECO = Eurostat", a, b, 0.5, HINWEISE)
    # Durchschnitt zu den Eurostat-Größen: nur Jahre, für die die OECD auch ihren gewichteten Wert führt (sonst fehlen große Länder)
    def schnitt(datei, feld, codes, extra):
        w = oecd(v / datei, feld, {"OECD_REP": "REP", "OECD": "GEW"}, extra)
        for code, kid in codes.items():
            voll = {k: x for k, x in w.items() if (k[0], "GEW", k[2]) in w}
            r = reihe(voll, code, "REP", anteil)
            if r:
                oecdwerte[kid] = r
    schnitt("oecd_gaag_cofog.csv", "EXPENDITURE", {c: c for c in codes}, lambda z: z["UNIT_MEASURE"] == "PT_B1GQ")
    schnitt("oecd_gaag_finanzen.csv", "MEASURE", {"GR": "TR", "GE": "TE", "GNLB": "B9"}, lambda z: z["UNIT_MEASURE"] == "PT_B1GQ")

    # ── Gegenproben
    main = T["gov_10a_main"][0]
    n = 0
    for j in range(1995, BIS + 1):
        for kid, w, code in (("TR", main, "TR"), ("TE", main, "TE"), ("BIP", bip, "B1GQ"), ("Bevölkerung", bev, "POP_NC")):
            eu, teile = w.get((code, "EU", j)), [w.get((code, l, j)) for l in MITGLIEDER]
            if eu is not None and None not in teile:
                pruefe(f"EU-27 {kid} {j} = Summe der 27", eu, sum(teile), abs(eu) * 0.003)
                n += 1
        for l in alle:
            te, gf = main.get(("TE", l, j)), [cofog[0].get((f"GF{i:02d}", l, j)) for i in range(1, 11)]
            if te is not None and None not in gf:
                pruefe(f"{l} {j}: Aufgabenbereiche = Gesamtausgaben", te, sum(gf), max(5, te * 0.012), HINWEISE)  # zwei Tabellen mit verschiedenem Datenstand
                n += 1
            tr = main.get(("TR", l, j))
            if tr is not None and te is not None and main.get(("B9", l, j)) is not None:
                pruefe(f"{l} {j}: Saldo = Einnahmen − Ausgaben", main[("B9", l, j)], tr - te, max(2, te * 0.0005))
                n += 1
    for (c, l, j), ges in rev.items():
        if c == "_T" and (teile := [rev.get((x, l, j)) for x, *_ in REV[1:]]) and any(t is not None for t in teile):
            pruefe(f"Revenue Statistics {l} {j}: Summe der Gruppen", ges, sum(t or 0 for t in teile), 0.06, HINWEISE if (l, j) in QUELLE_UNGLEICH else FEHLER)
            n += 1
    # Der OECD-Durchschnitt ist das einfache Mittel der Mitgliedstaaten; die übrigen fünf Länder der App gehören nicht dazu
    for j in range(2000, 2025):
        m = [x for (c, l, k), x in rev.items() if c == "_T" and k == j and l not in ("OECD", "BG", "HR", "CY", "MT", "RO")]
        pruefe(f"OECD-Durchschnitt {j} = Mittel aus {len(m)} Ländern", rev.get(("_T", "OECD", j)), sum(m) / len(m), 0.01)
        n += 1
    ohne = 0
    for (c, l, j), ges in soc.items():
        teile = [soc.get((x, l, j)) for x, *_ in SOCX[1:]]
        if c == "_T" and any(t is not None for t in teile):
            if abs(ges - sum(t or 0 for t in teile)) > 0.06:
                ohne += 1
            n += 1

    if FEHLER:
        raise SystemExit("Abweichungen:\n  " + "\n  ".join(FEHLER[:40]))
    aus = dict(stand=(v / "stand.txt").read_text(encoding="utf-8").strip(), staende=staende, ab=AB, bis=BIS, laender=LAENDER, groessen=groessen, werte=werte, zeichen=zeichen, oecd=oecdwerte, quoten={"GD": {l: r for l in alle if (r := reihe(quote, "GD", l, anteil))}},
               bip={l: reihe(bip, "B1GQ", l, betrag) for l in alle}, bev={l: reihe(bev, "POP_NC", l, betrag) for l in alle}, pli={l: r for l in alle if (r := reihe(pli, "PLI_EU27_2020", l, anteil))})
    (APP / "laendervergleich.js").write_text("/* Erzeugt von daten/laendervergleich.py – nicht von Hand ändern */\nwindow.FF_LV = " + json.dumps(aus, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8", newline="")
    print(f"{len(groessen)} Größen, {sum(len(x) - 1 for r in werte.values() for x in r.values())} Werte, {n} Gegenproben, {len(HINWEISE)} Hinweise; SOCX: {ohne} Ländersummen mit Rest")
    for f in HINWEISE[:20]:
        print("  ", f)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--laden" in sys.argv:
        laden(ordner() / "Vergleich")
    baue()
