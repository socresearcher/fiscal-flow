"""Baut app/daten/indikatoren.js: Kennzahlen für die Planungsansicht, alle 30 Länder und EU-27, ab 1995.

Aufruf:  python daten/indikatoren.py            baut nur aus <Quellordner>/Original/Indikatoren/
         python daten/indikatoren.py --laden    holt die Quelldateien vorher neu

Quellen: AMECO (Europäische Kommission, GD ECFIN) für Staatsfinanzen und Wirtschaft samt amtlicher Prognose,
Eurostat für Verteilung, Bevölkerung, Arbeit, Klima. Nichts wird geschätzt oder fortgeschrieben: Fehlt ein Wert, fehlt er;
Prognosen sind nur die der Kommission bzw. Vorausschätzungen von Eurostat und in der App als solche gekennzeichnet.
Neue Kennzahl: eine Zeile in REIHEN (Eurostat) oder AMECO.
"""
import csv
import io
import itertools
import json
import sys
import time
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
STAND = "2026-12-23"  # Abrufdatum, solange keine stand.txt neben den Quelldateien liegt
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
AMECO_URL = "https://ec.europa.eu/economy_finance/db_indicators/ameco/documents/ameco0.zip"
AMECO_STAND = {"de": "Herbstprognose 2026", "en": "autumn 2026 forecast"}  # zip vom 27.11.2026
PROGNOSE_AB = 2026  # erstes Jahr, das AMECO als Prognose führt
JAHRE = list(range(1995, 2029))
LAENDER = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "DE", "EE", "FI", "FR", "EL", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO",
           "SK", "SI", "ES", "SE", "NO", "IS", "CH"]
GEO = {**{x: x for x in LAENDER}, "EU27_2020": "EU"}
ISO3 = dict(zip(LAENDER, "AUT BEL BGR HRV CYP CZE DNK DEU EST FIN FRA GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROM SVK SVN ESP SWE NOR ISL CHE".split()), EU="EU27")

# Kennung: (Gruppe, AMECO-Code, Einheit, Wirkung (+1 hoch ist gut, −1 hoch ist ungünstig, 0 ohne Wertung), deutsch, englisch)
AMECO = {
    "schuld": ("haushalt", "1.0.319.0.UDGG", "bip", -1, "Staatsschulden", "Government debt"),
    "saldo": ("haushalt", "1.0.319.0.UBLGE", "bip", 1, "Finanzierungssaldo", "Budget balance"),
    "primaer": ("haushalt", "1.0.319.0.UBLGIE", "bip", 1, "Primärsaldo (ohne Zinsen)", "Primary balance (excluding interest)"),
    "strukturell": ("haushalt", "1.0.319.0.UBLGAPS", "potbip", 1, "Struktureller Saldo", "Structural balance"),
    "einnahmen": ("haushalt", "1.0.319.0.URTG", "bip", 0, "Staatseinnahmen", "Government revenue"),
    "ausgaben": ("haushalt", "1.0.319.0.UUTGE", "bip", 0, "Staatsausgaben", "Government expenditure"),
    "zinsen": ("haushalt", "1.0.319.0.UYIGE", "bip", -1, "Zinsausgaben", "Interest expenditure"),
    "zinssatz": ("haushalt", "1.0.0.0.AYIGD", "prozent", -1, "Durchschnittszins der Staatsschuld", "Implicit interest rate on government debt"),
    "bip_mrd": ("wirtschaft", "1.0.99.0.UVGD", "mrd", 0, "BIP, nominal", "GDP, nominal"),
    "bip_real": ("wirtschaft", "1.1.0.0.OVGD", "roh", 1, "BIP, real", "GDP, real"),
    # Indexreihen: Für die Anzeige werden Jahresänderungen daraus (AENDERUNG); daten/preise.py nutzt sie als Preisbereinigung
    "hvpi_ix": ("intern", "1.0.0.0.ZCPIH", "roh", 0, "", ""),
    "vpi_ix": ("intern", "3.0.0.0.ZCPIN", "roh", 0, "", ""),
    "deflator_ix": ("intern", "3.1.0.0.PVGD", "roh", 0, "", ""),
    "deflator_eur_ix": ("intern", "3.1.99.0.PVGD", "roh", 0, "", ""),
    "lohn_ix": ("intern", "1.0.0.0.HWCDW", "roh", 0, "", ""),
    "lohn_eur": ("intern", "1.0.99.0.HWCDW", "roh", 0, "", ""),
    "sozial_mrd": ("intern", "1.0.99.0.UYTGH", "roh", 0, "", ""),
    "lohn_real_ix": ("intern", "3.1.0.0.RWCDC", "roh", 0, "", ""),
}
# Jahresänderungen in Prozent aus den Indexreihen: Kennung → (Indexreihe, Wirkung, deutsch, englisch)
AENDERUNG = {
    "vpi": ("vpi_ix", 0, "Inflation (nationaler VPI)", "Inflation (national CPI)"),
    "deflator": ("deflator_ix", 0, "Preisanstieg der Wirtschaftsleistung (BIP-Deflator)", "Price change of economic output (GDP deflator)"),
    "lohn": ("lohn_ix", 0, "Arbeitnehmerentgelt je Beschäftigten, nominal", "Compensation per employee, nominal"),
    "lohn_real": ("lohn_real_ix", 1, "Arbeitnehmerentgelt je Beschäftigten, real (Preise des privaten Konsums)", "Compensation per employee, real (private consumption prices)"),
}
# Kennung: (Gruppe, Datensatz, Auswahl, Einheit, Wirkung, deutsch, englisch)
REIHEN = {
    "abgaben": ("haushalt", "gov_10a_taxag", "unit=PC_GDP&sector=S13_S212&na_item=D2_D5_D91_D61_M_D995", "bip", 0, "Abgabenquote (Steuern und Sozialbeiträge)", "Tax-to-GDP ratio (taxes and social contributions)"),
    "schuld_es": ("pruefung", "gov_10dd_edpt1", "unit=PC_GDP&sector=S13&na_item=GD", "bip", -1, "Schulden laut Eurostat", "Debt according to Eurostat"),
    "saldo_es": ("pruefung", "gov_10dd_edpt1", "unit=PC_GDP&sector=S13&na_item=B9", "bip", 1, "Saldo laut Eurostat", "Balance according to Eurostat"),
    "wachstum": ("wirtschaft", "nama_10_gdp", "unit=CLV_PCH_PRE&na_item=B1GQ", "prozent", 1, "Wirtschaftswachstum, real", "Economic growth, real"),
    "bip_kopf": ("wirtschaft", "nama_10_pc", "unit=PC_EU27_2020_HAB_MPPS_CP&na_item=B1GQ", "index_eu", 1, "BIP pro Kopf in Kaufkraft (EU = 100)", "GDP per capita in purchasing power (EU = 100)"),
    "produktivitaet": ("wirtschaft", "nama_10_lp_ulc", "unit=I20&na_item=RLPR_HW", "index20", 1, "Arbeitsproduktivität je Stunde, real (2020 = 100)", "Labour productivity per hour, real (2020 = 100)"),
    "lohnstueck": ("wirtschaft", "nama_10_lp_ulc", "unit=I20&na_item=NULC_HW", "index20", 0, "Lohnstückkosten je Stunde (2020 = 100)", "Unit labour costs per hour (2020 = 100)"),
    "investitionen": ("wirtschaft", "nama_10_gdp", "unit=PC_GDP&na_item=P51G", "bip", 1, "Bruttoanlageinvestitionen", "Gross fixed capital formation"),
    "forschung": ("wirtschaft", "rd_e_gerdtot", "unit=PC_GDP&sectperf=TOTAL", "bip", 1, "Ausgaben für Forschung und Entwicklung", "Research and development expenditure"),
    "leistungsbilanz": ("wirtschaft", "tipsbp20", "unit=PC_GDP&partner=WRL_REST", "bip", 0, "Leistungsbilanzsaldo", "Current account balance"),
    "inflation": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=TOTAL", "prozent", 0, "Inflation (HVPI)", "Inflation (HICP)"),
    "p_energie": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=NRG", "prozent", 0, "Energie (HVPI)", "Energy (HICP)"),
    "p_strom": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=CP0451", "prozent", 0, "Strom (HVPI)", "Electricity (HICP)"),
    "p_gas": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=CP0452", "prozent", 0, "Gas (HVPI)", "Gas (HICP)"),
    "p_sprit": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=CP0722", "prozent", 0, "Treibstoffe (HVPI)", "Motor fuels (HICP)"),
    "p_nahrung": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=FOOD", "prozent", 0, "Nahrung, Alkohol und Tabak (HVPI)", "Food, alcohol and tobacco (HICP)"),
    "p_miete": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=CP041", "prozent", 0, "Mieten (HVPI)", "Rents (HICP)"),
    "p_dienste": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=SERV", "prozent", 0, "Dienstleistungen (HVPI)", "Services (HICP)"),
    "p_kern": ("preise", "prc_hicp_ainr", "unit=RCH_A_AVG&coicop18=TOT_X_NRG_FOOD", "prozent", 0, "Kerninflation, ohne Energie und Nahrung", "Core inflation, excluding energy and food"),
    "zins_lang": ("preise", "irt_lt_mcby_a", "", "prozent", 0, "Rendite zehnjähriger Staatsanleihen", "Ten-year government bond yield"),
    "beschaeftigung": ("arbeit", "lfsi_emp_a", "indic_em=EMP_LFS&sex=T&age=Y20-64&unit=PC_POP", "prozent", 1, "Beschäftigungsquote, 20 bis 64 Jahre", "Employment rate, ages 20 to 64"),
    "beschaeftigung_f": ("arbeit", "lfsi_emp_a", "indic_em=EMP_LFS&sex=F&age=Y20-64&unit=PC_POP", "prozent", 1, "Beschäftigungsquote der Frauen", "Employment rate of women"),
    "beschaeftigung_55": ("arbeit", "lfsi_emp_a", "indic_em=EMP_LFS&sex=T&age=Y55-64&unit=PC_POP", "prozent", 1, "Beschäftigungsquote, 55 bis 64 Jahre", "Employment rate, ages 55 to 64"),
    "arbeitslos": ("arbeit", "une_rt_a", "age=Y15-74&unit=PC_ACT&sex=T", "prozent", -1, "Arbeitslosenquote", "Unemployment rate"),
    "arbeitslos_j": ("arbeit", "une_rt_a", "age=Y15-24&unit=PC_ACT&sex=T", "prozent", -1, "Arbeitslosenquote, 15 bis 24 Jahre", "Unemployment rate, ages 15 to 24"),
    "abgabenkeil": ("arbeit", "earn_nt_taxwedge", "", "prozent", 0, "Abgabenkeil bei niedrigem Lohn (67 % des Durchschnitts)", "Tax wedge on low wages (67% of average)"),
    "gini": ("verteilung", "ilc_di12", "age=TOTAL", "gini", -1, "Gini-Koeffizient der verfügbaren Einkommen", "Gini coefficient of disposable income"),
    "gini_vor": ("verteilung", "ilc_di12b", "", "gini", 0, "Gini vor Sozialleistungen und Pensionen", "Gini before social transfers and pensions"),
    "gini_vor_ohne": ("verteilung", "ilc_di12c", "", "gini", 0, "Gini vor Sozialleistungen (Pensionen zählen als Einkommen)", "Gini before social transfers (pensions counted as income)"),
    "s80s20": ("verteilung", "ilc_di11", "age=TOTAL&sex=T", "faktor", -1, "Oberstes zu unterstem Einkommensfünftel (S80/S20)", "Top to bottom income quintile (S80/S20)"),
    "armut": ("verteilung", "ilc_li02", "statinfo=MED_EI&rskpovth=B_60&unit=PC&sex=T&age=TOTAL", "prozent", -1, "Armutsgefährdungsquote", "At-risk-of-poverty rate"),
    "armut_vor": ("verteilung", "ilc_li10", "statinfo=MED_EI&rskpovth=B_60&sex=T&age=TOTAL&unit=PC", "prozent", 0, "Armutsgefährdung vor Sozialleistungen (ohne Pensionen)", "At-risk-of-poverty rate before social transfers (excluding pensions)"),
    "armut_kinder": ("verteilung", "ilc_li02", "statinfo=MED_EI&rskpovth=B_60&unit=PC&sex=T&age=Y_LT18", "prozent", -1, "Armutsgefährdung von Kindern", "At-risk-of-poverty rate of children"),
    "armut_65": ("verteilung", "ilc_li02", "statinfo=MED_EI&rskpovth=B_60&unit=PC&sex=T&age=Y_GE65", "prozent", -1, "Armutsgefährdung ab 65 Jahren", "At-risk-of-poverty rate, 65 and over"),
    "ausgrenzung": ("verteilung", "ilc_peps01n", "unit=PC&age=TOTAL&sex=T", "prozent", -1, "Armut oder soziale Ausgrenzung", "Poverty or social exclusion"),
    "pensionen": ("demografie", "spr_exp_pens", "unit=PC_GDP&spdepb=TOTAL&spdepm=TOTAL", "bip", 0, "Pensionsausgaben", "Pension expenditure"),
    "altenquotient": ("demografie", "demo_pjanind", "indic_de=OLDDEP1", "prozent", -1, "Altenquotient (65+ je 100 Personen von 15 bis 64)", "Old-age dependency ratio (65+ per 100 aged 15 to 64)"),
    "geburten": ("demografie", "demo_find", "indic_de=TOTFERRT", "zahl", 0, "Geburten je Frau", "Births per woman"),
    "lebenserwartung": ("demografie", "demo_mlexpec", "sex=T&age=Y_LT1&unit=YR", "jahre", 1, "Lebenserwartung bei der Geburt", "Life expectancy at birth"),
    "thg_kopf": ("klima", "sdg_13_10", "src_crf=TOTXMEMO&unit=T_HAB", "tonnen", -1, "Treibhausgase pro Kopf (Inland, ohne Landnutzung)", "Greenhouse gases per capita (domestic, excluding land use)"),
    "thg_index": ("klima", "sdg_13_10", "src_crf=TOTXMEMO&unit=I90", "index90", -1, "Treibhausgase (1990 = 100)", "Greenhouse gases (1990 = 100)"),
    "erneuerbare": ("klima", "nrg_ind_ren", "nrg_bal=REN&unit=PC", "prozent", 1, "Anteil erneuerbarer Energie", "Share of renewable energy"),
    "energieintensitaet": ("klima", "nrg_ind_ei", "nrg_bal=EI_GDP_CLV15&unit=KGOE_TEUR", "kgoe", -1, "Energieintensität (kg Öläquivalent je 1.000 € BIP)", "Energy intensity (kg oil equivalent per €1,000 of GDP)"),
    "energieimport": ("klima", "nrg_ind_id", "siec=TOTAL&unit=PC", "prozent", -1, "Abhängigkeit von Energieimporten", "Energy import dependency"),
    "umweltsteuern": ("klima", "env_ac_tax", "tax=ENV&unit=PC_GDP", "bip", 0, "Umweltsteuern", "Environmental taxes"),
}
# Aufgliederungen: (Datensatz, Auswahl, Dimension mit den Klassen)
KLASSEN = {
    "anteile": ("ilc_di01", "unit=EUR&statinfo=SHARE&quant_inc=QU1&quant_inc=QU2&quant_inc=QU3&quant_inc=QU4&quant_inc=QU5&sinceTimePeriod=2015", "quant_inc"),
    "haushalte": ("ilc_li03", "statinfo=MED_EI&rskpovth=B_60&unit=PC&sinceTimePeriod=2015", "hhcomp"),
    "mwst": ("icw_tax_03", "quantile=MED&unit=PC", "quant_inc"),
    "direkt": ("icw_tax_06", "quantile=MED&unit=PC&sinceTimePeriod=2015", "quant_inc"),
    "einkommen": ("icw_res_02", "statinfo=AVG&unit=EUR&indic_ewb=DI&quant_expn=TOTAL&quant_wlth=TOTAL", "quant_inc"),
    "konsum": ("icw_res_02", "statinfo=AVG&unit=EUR&indic_ewb=EXPN_CONS&quant_expn=TOTAL&quant_wlth=TOTAL", "quant_inc"),
    "vermoegen": ("icw_res_02", "statinfo=AVG&unit=EUR&indic_ewb=WLTH_NET&quant_expn=TOTAL&quant_wlth=TOTAL", "quant_inc"),
}
QUINTILE = ["QU1", "QU2", "QU3", "QU4", "QU5"]
HAUSHALTE = {"A1": ("Alleinlebende", "Single persons"), "A1_DCH": ("Alleinerziehende", "Single parents"), "A2": ("Zwei Erwachsene ohne Kinder", "Two adults without children"),
             "A2_1DCH": ("Zwei Erwachsene, ein Kind", "Two adults, one child"), "A2_2DCH": ("Zwei Erwachsene, zwei Kinder", "Two adults, two children"),
             "A2_GE3DCH": ("Zwei Erwachsene, drei oder mehr Kinder", "Two adults, three or more children")}
BEV = {"JAN": "bev", "OLDDEP1": "alt", "PC_Y0_19": "jung", "PC_Y20_64": "mitte", "PC_Y65_MAX": "ab65"}


def hole(adresse):
    for versuch in range(4):
        try:
            anfrage = urllib.request.Request(adresse, headers={"User-Agent": "statistics-client/1.0"})
            with urllib.request.urlopen(anfrage, timeout=180) as antwort:
                return antwort.read()
        except Exception as e:  # noqa: BLE001 – die Schnittstelle antwortet gelegentlich mit 503
            if versuch == 3:
                raise SystemExit(f"nicht geladen: {adresse}\n  {e}")
            time.sleep(3 * (versuch + 1))


def laden(ordner):
    ordner.mkdir(parents=True, exist_ok=True)
    geo = "".join(f"&geo={g}" for g in GEO)
    abrufe = {k: f"{v[1]}?format=JSON&lang=EN{geo}{"&" * bool(v[2])}{v[2]}&sinceTimePeriod=1995" for k, v in REIHEN.items()}
    abrufe |= {"k_" + k: f"{v[0]}?format=JSON&lang=EN{geo}&{v[1]}" for k, v in KLASSEN.items()}
    abrufe["k_bevoelkerung"] = f"proj_25ndbi?format=JSON&lang=EN{geo}&projection=BSL" + "".join(f"&indic_de={x}" for x in BEV)
    fehler = []
    for name, abfrage in abrufe.items():
        inhalt = hole(API + abfrage)
        d = json.loads(inhalt)
        if not d.get("value"):
            fehler.append(f"{name}: Antwort ohne Werte – die bisherige Datei bleibt bestehen. {str(d)[:200]}")
            continue
        (ordner / f"{name}.json").write_bytes(inhalt)
        print(f"geladen: {name} ({len(d['value'])} Werte)")
    # AMECO: nur die gebrauchten Zeilen ablegen, wörtlich
    gebraucht = {f"{iso}.{v[1]}" for iso in ISO3.values() for v in AMECO.values()}
    with zipfile.ZipFile(io.BytesIO(hole(AMECO_URL))) as z:
        kopf, zeilen = None, []
        for n in z.namelist():
            for i, zeile in enumerate(z.read(n).decode("utf-8", "replace").splitlines()):
                if i == 0:
                    kopf = kopf or zeile
                elif zeile.split(";", 1)[0] in gebraucht:
                    zeilen.append(zeile)
    if len(zeilen) < 200:
        fehler.append(f"AMECO: nur {len(zeilen)} Zeilen gefunden")
    else:
        (ordner / "ameco_auszug.csv").write_text("\n".join([kopf] + sorted(set(zeilen))) + "\n", encoding="utf-8")
        print("geladen: AMECO,", len(zeilen), "Reihen")
    if fehler:
        raise SystemExit("\n".join(fehler))
    (ordner / "stand.txt").write_text(date.today().isoformat(), encoding="utf-8")
    print("Bei einer neuen AMECO-Ausgabe AMECO_STAND, PROGNOSE_AB und JAHRE oben im Skript prüfen.")


def wuerfel(ordner, name, frei=()):
    """{(geo, *frei, jahr): (Wert, Kennzeichen)}; jede andere Dimension muss durch die Abfrage eindeutig sein."""
    d = json.loads((ordner / f"{name}.json").read_text(encoding="utf-8"))
    achsen = []
    for dim in d["id"]:
        index = d["dimension"][dim]["category"]["index"]
        codes = sorted(index, key=index.get)
        if dim not in ("geo", "time", *frei) and len(codes) != 1:
            raise SystemExit(f"{name}: Dimension {dim} ist nicht eindeutig: {codes}")
        achsen.append(codes)
    aus = {}
    for p, kombi in enumerate(itertools.product(*achsen)):
        v = d["value"].get(str(p))
        if v is not None:
            c = dict(zip(d["id"], kombi))
            if c["geo"] in GEO:
                aus[(GEO[c["geo"]], *(c[x] for x in frei), int(c["time"]))] = (v, d.get("status", {}).get(str(p), ""))
    return aus


def ameco(ordner, jahre=JAHRE):
    aus = {}
    with open(ordner / "ameco_auszug.csv", encoding="utf-8") as f:
        for z in csv.DictReader(f, delimiter=";"):
            code = z["CODE"]
            for k, v in AMECO.items():
                for land, iso in ISO3.items():
                    if code == f"{iso}.{v[1]}":
                        for j in jahre:
                            w = (z.get(str(j)) or "").strip()
                            if w and w != "NA":
                                aus[k, land, j] = float(w)
    return aus


def main():
    pfad = HIER / "quellen.pfad"
    ordner = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original" / "Indikatoren"
    if "--laden" in sys.argv:
        laden(ordner)
    fehler, hinweise, n = [], [], 0

    def pruefe(was, a, b, tol, streng=True):
        nonlocal n
        n += 1
        if abs(a - b) > tol:
            (fehler if streng else hinweise).append(f"{was}: {a:.2f} / {b:.2f}")

    werte, zeichen = {}, {}
    am = ameco(ordner)
    laender = LAENDER + ["EU"]
    for k in AMECO:
        werte[k] = {l: [am.get((k, l, j)) for j in JAHRE] for l in laender if any((k, l, j) in am for j in JAHRE)}
    # reales Wachstum der Prognosejahre aus dem realen BIP derselben Quelle
    werte["wachstum_am"] = {l: [None] + [round((b / a - 1) * 100, 2) if a and b else None for a, b in zip(r, r[1:])] for l, r in werte.pop("bip_real").items()}
    for k, v in REIHEN.items():
        for (land, j), (w, f) in wuerfel(ordner, k).items():
            if j in JAHRE:
                werte.setdefault(k, {}).setdefault(land, [None] * len(JAHRE))[j - JAHRE[0]] = w
                if f:
                    zeichen.setdefault(k, {}).setdefault(land, {})[str(j)] = f

    # Jahresänderungen aus den Indexreihen von AMECO; die Indexreihen selbst liest daten/preise.py
    def aenderung(r):
        return [None] + [round((b / a - 1) * 100, 3) if a and b else None for a, b in zip(r, r[1:])]
    hvpi_am = {l: aenderung(r) for l, r in werte["hvpi_ix"].items()}
    for k, (quelle, *_) in AENDERUNG.items():
        werte[k] = {l: aenderung(r) for l, r in werte[quelle].items() if any(aenderung(r))}
    for k in [k for k, v in AMECO.items() if v[0] == "intern"]:
        werte.pop(k)
    # Inflation: ausgewiesene Werte von Eurostat, Prognosejahre aus dem HVPI der Kommission; dieselbe Größe, daher Gegenprobe
    for land, r in hvpi_am.items():
        ziel = werte["inflation"].setdefault(land, [None] * len(JAHRE))
        for i, j in enumerate(JAHRE):
            if j >= PROGNOSE_AB:
                ziel[i] = r[i]
            elif None not in (r[i], ziel[i]):
                pruefe(f"{land} {j} Inflation AMECO = Eurostat", r[i], ziel[i], 0.15, streng=False)

    # Gegenproben: Definitionen innerhalb von AMECO, dann AMECO gegen Eurostat (gleiche Meldung, anderer Datenstand möglich)
    for land in laender:
        r = {k: werte[k].get(land, [None] * len(JAHRE)) for k in ("saldo", "primaer", "einnahmen", "ausgaben", "zinsen", "schuld", "schuld_es", "saldo_es", "wachstum", "wachstum_am")}
        for i, j in enumerate(JAHRE):
            if None not in (r["saldo"][i], r["einnahmen"][i], r["ausgaben"][i]):
                # Saldo nach dem Defizitverfahren, Einnahmen nach ESVG: Abgrenzungen können minimal abweichen (Dänemark)
                pruefe(f"{land} {j} Saldo = Einnahmen − Ausgaben", r["saldo"][i], r["einnahmen"][i] - r["ausgaben"][i], 0.02, streng=False)
            if None not in (r["saldo"][i], r["primaer"][i], r["zinsen"][i]):
                pruefe(f"{land} {j} Primärsaldo = Saldo + Zinsen", r["primaer"][i], r["saldo"][i] + r["zinsen"][i], 0.02)
            for a, b, tol in (("schuld", "schuld_es", 0.3), ("saldo", "saldo_es", 0.2), ("wachstum_am", "wachstum", 0.3)):
                if j < PROGNOSE_AB and None not in (r[a][i], r[b][i]):
                    pruefe(f"{land} {j} {a} AMECO = Eurostat", r[a][i], r[b][i], tol, streng=False)
    # gleiche Größe wie im Flussdiagramm
    app = json.loads((APP / "fiskaldaten.json").read_text(encoding="utf-8"))
    for ds in app["datensaetze"]:
        if ds["bereich"] == "staat":
            for j, s in ds["summen"].items():
                bip, i = ds["bip"]["werte"].get(j), int(j) - JAHRE[0]
                w = werte["saldo"].get(ds["land"])
                if bip and s.get("saldo") is not None and w and i >= 0 and w[i] is not None:
                    pruefe(f"{ds['land']} {j} Saldo wie im Diagramm", w[i], s["saldo"] / bip * 100, 0.15, streng=False)
    for k in ("schuld_es", "saldo_es"):
        werte.pop(k)
        zeichen.pop(k, None)
    # Prognosejahre des Wachstums ergänzen; ausgewiesene Werte kommen von Eurostat
    for land, r in werte.pop("wachstum_am").items():
        ziel = werte["wachstum"].setdefault(land, [None] * len(JAHRE))
        for i, j in enumerate(JAHRE):
            if j >= PROGNOSE_AB and ziel[i] is None:
                ziel[i] = r[i]

    # Aufgliederungen: je Land das jüngste Jahr, in dem alle Klassen vorliegen
    klassen = {}
    for k, (_, _, dim) in KLASSEN.items():
        w = wuerfel(ordner, "k_" + k, (dim,))
        gewollt = list(HAUSHALTE) if k == "haushalte" else QUINTILE
        for land in laender:
            jahre = sorted({j for (l, _, j) in w if l == land and all((l, c, j) in w for c in gewollt)})
            if k == "anteile":  # Jahre, die Eurostat nur auf ganze Prozent gerundet führt (Finnland 2025), ergeben nicht 100
                grob = [j for j in jahre if abs(sum(w[land, c, j][0] for c in gewollt) - 100) > 0.6]
                hinweise += [f"{land} {j} Einkommensanteile nur ganzzahlig veröffentlicht, Jahr davor verwendet" for j in grob]
                jahre = [j for j in jahre if j not in grob]
            if not jahre:
                continue
            j = jahre[-1]
            klassen.setdefault(k, {})[land] = {"jahr": j, "werte": [w[land, c, j][0] for c in gewollt]}
            if k == "anteile":
                pruefe(f"{land} {j} Einkommensanteile der Fünftel", sum(klassen[k][land]["werte"]), 100, 0.6)
            if (land, "TOTAL", j) in w:
                klassen[k][land]["gesamt"] = w[land, "TOTAL", j][0]
    bev = {}
    w = wuerfel(ordner, "k_bevoelkerung", ("indic_de",))
    pj = [j for j in sorted({j for (_, _, j) in w}) if j == min(x for (_, _, x) in w) or j <= 2070 or j % 5 == 0]
    for land in laender:
        if (land, "OLDDEP1", pj[0]) not in w:
            continue
        bev[land] = {ziel: [w[land, c, j][0] if (land, c, j) in w else None for j in pj] for c, ziel in BEV.items()}
        for i, j in enumerate(pj):
            pruefe(f"{land} {j} Altersgruppen", sum(bev[land][x][i] for x in ("jung", "mitte", "ab65")), 100, 0.25)

    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:30]))

    meta = {}
    for k, v in AMECO.items():
        if k in werte:
            meta[k] = {"gruppe": v[0], "einheit": v[2], "wirkung": v[3], "de": v[4], "en": v[5], "quelle": "AMECO", "code": v[1].split(".")[-1]}
    for k, v in AENDERUNG.items():
        meta[k] = {"gruppe": "preise", "einheit": "prozent", "wirkung": v[1], "de": v[2], "en": v[3], "quelle": "AMECO", "code": AMECO[v[0]][1].split(".")[-1]}
    for k, v in REIHEN.items():
        if k in werte:
            meta[k] = {"gruppe": v[0], "einheit": v[3], "wirkung": v[4], "de": v[5], "en": v[6], "quelle": "Eurostat", "code": v[1]}
    # Abdeckung offen ausweisen: Länder ohne einen einzigen Wert
    for k, m in meta.items():
        m["ohne"] = [l for l in LAENDER if l not in werte[k]]
        werte[k] = {l: [None if x is None else round(x, 3) for x in r] for l, r in werte[k].items()}
    # „Inflation“ zuerst, dann die übrigen Preisreihen in der Reihenfolge der Tabellen oben
    meta = dict(sorted(meta.items(), key=lambda x: (x[1]["gruppe"] == "preise", x[1]["quelle"] == "AMECO")))
    paket = {
        "erstellt": date.today().isoformat(), "stand": (ordner / "stand.txt").read_text(encoding="utf-8").strip() if (ordner / "stand.txt").exists() else STAND, "amecoStand": AMECO_STAND, "prognoseAb": PROGNOSE_AB, "jahre": JAHRE,
        "reihen": meta, "werte": werte, "zeichen": zeichen,
        "klassen": klassen, "klassenQuellen": {k: v[0] for k, v in KLASSEN.items()},
        "haushalte": [{"id": k, "de": v[0], "en": v[1]} for k, v in HAUSHALTE.items()],
        "bevoelkerung": {"jahre": pj, "quelle": "proj_25ndbi", "werte": bev},
        "pruefungen": {"anzahl": n, "abweichungen": 0, "hinweise": len(hinweise)},
    }
    js = json.dumps(paket, ensure_ascii=False, separators=(",", ":"))
    (APP / "indikatoren.js").write_text("/* erzeugt von daten/indikatoren.py – nicht von Hand bearbeiten */\nwindow.FF_IND=" + js + ";\n", encoding="utf-8")
    with open(HIER / "indikatoren_pruefung.csv", "w", encoding="utf-8-sig", newline="") as f:
        s = csv.writer(f, delimiter=";")
        s.writerow(["Hinweis: Quellen weichen voneinander ab (Datenstand)"])
        s.writerows([[h] for h in hinweise])
    print(f"{n} Prüfungen, 0 Abweichungen, {len(hinweise)} Hinweise; {len(js) // 1024} KB")
    for k, m in meta.items():
        if m["ohne"]:
            print("  ohne Werte:", k, " ".join(m["ohne"]))


if __name__ == "__main__":
    main()
