"""Baut die Daten der Weltkarte: app/daten/welt.js (Kennzahlen) und app/daten/karte.js (Ländergrenzen).

Aufruf:  python daten/welt.py            Quelldateien: <Quellordner>/Original/Welt/ (liest nur lokal)
         python daten/welt.py --laden    holt die Quelldateien vorher neu (Eurostat, Weltbank, Natural Earth)
Nichts wird geschätzt, fortgeschrieben oder in eine andere Währung umgerechnet. Fehlt ein Wert, fehlt er.
Neue Kennzahl: eine Zeile in KENNZAHLEN (und der Abruf in ABRUFE); neue Länder kommen mit den Quellen.
"""
import csv
import itertools
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
STAND = "2026-12-22"  # Abrufdatum, solange keine stand.txt neben den Quelldateien liegt
JAHRE = [str(j) for j in range(2019, 2026)]

ES = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
WB = "https://api.worldbank.org/v2/"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
WB_CODES = ["NY.GDP.MKTP.CD", "NY.GDP.PCAP.CD", "NY.GDP.PCAP.PP.CD", "SP.POP.TOTL", "SL.UEM.TOTL.ZS", "SI.POV.GINI",
            "SH.XPD.CHEX.GD.ZS", "SE.XPD.TOTL.GD.ZS",
            "EN.GHG.ALL.MT.CE.AR5", "EN.GHG.CO2.PC.CE.AR5", "EG.FEC.RNEW.ZS", "NE.EXP.GNFS.ZS", "NE.IMP.GNFS.ZS",
            "TM.TAX.MRCH.WM.AR.ZS", "TM.TAX.MRCH.SM.AR.ZS", "TM.TAX.MRCH.WM.FN.ZS", "GC.TAX.IMPT.ZS",
            "GC.TAX.TOTL.GD.ZS", "GC.XPN.TOTL.GD.ZS", "GC.DOD.TOTL.GD.ZS", "SP.DYN.LE00.IN"]
# Handel: Zahlungsbilanz je Partnerland (Waren und Dienstleistungen) und Einfuhrabgaben; nur Meldeländer von Eurostat
HANDEL_JAHRE = ["2022", "2023", "2024", "2025"]
S = "sinceTimePeriod=2019&format=JSON&lang=en"
ABRUFE = {
    "ne_110m_admin_0_countries.geojson": NE,
    "wb_country.json": WB + "country?format=json&per_page=400",
    **{f"wb_{c}.json": WB + f"country/all/indicator/{c}?format=json&date=2019:2025&per_page=4000" for c in WB_CODES},
    "es_gov_main.json": ES + f"gov_10a_main?{S}&sector=S13&na_item=TE&na_item=TR&unit=PC_GDP",
    "es_gov_mio.json": ES + f"gov_10a_main?{S}&sector=S13&na_item=TE&na_item=TR&unit=MIO_EUR",
    "es_gov_cofog.json": ES + f"gov_10a_exp?{S}&sector=S13&na_item=TE&unit=PC_GDP&cofog99=GF02&cofog99=GF07&cofog99=GF09&cofog99=GF10",
    "es_pps.json": ES + f"nama_10_pc?{S}&na_item=B1GQ&unit=CP_PPS_EU27_2020_HAB",
    "es_social.json": ES + f"tps00098?{S}",
    "es_social_mio.json": ES + f"spr_exp_type?{S}&unit=MIO_EUR&spdeps=TOTAL",
    "es_handel.json": ES + "bop_c6_a?format=JSON&lang=en&sinceTimePeriod=2022&currency=MIO_EUR&bop_item=GS&sector10=S1&sectpart=S1&stk_flow=CRE&stk_flow=DEB",
    "es_schulden.json": ES + f"gov_10dd_edpt1?{S}&sector=S13&na_item=GD&unit=PC_GDP",
    "es_zoelle.json": ES + "gov_10a_taxag?format=JSON&lang=en&sinceTimePeriod=2022&unit=MIO_EUR&sector=S13_S212&na_item=D212",
}

# id, Gruppe, Name de/en, Einheit, Nachkommastellen, Quelle, Herkunft (Datei + Auswahl), Faktor, Hinweis de/en
H_USD = ("Jeweilige Preise, zum Jahreskurs in US-Dollar. Wechselkurse bewegen den Wert; Preisniveaus sind nicht berücksichtigt.",
         "Current prices, converted to US dollars at the annual rate. Exchange rates move the value; price levels are not taken into account.")
H_KKP = ("Kaufkraftparitäten, jeweilige internationale Dollar: Preisniveaus sind bereinigt, die Inflation nicht. Keine Zeitreihe in konstanten Preisen.",
         "Purchasing power parities, current international dollars: price levels are adjusted, inflation is not. Not a constant-price series.")
H_KKS = ("Kaufkraftstandards (KKS) in jeweiligen Preisen, Eurostat-Maß für Ländervergleiche. Nicht mit den Dollar-Werten der Weltbank vergleichbar.",
         "Purchasing power standards (PPS) at current prices, Eurostat's measure for comparing countries. Not comparable with the World Bank's dollar values.")
H_S13 = ("Gesamtstaat (S.13) nach ESVG 2010, in Prozent des BIP. Nur Länder, die an Eurostat melden.",
         "General government (S.13), ESA 2010, as a percentage of GDP. Only countries reporting to Eurostat.")
H_EUR = ("Gesamtstaat (S.13) nach ESVG 2010, jeweilige Preise in Euro; Nicht-Euro-Länder von Eurostat umgerechnet.",
         "General government (S.13), ESA 2010, current prices in euros; non-euro countries converted by Eurostat.")
H_SOZ = ("ESSOSS-Abgrenzung: umfasst auch Leistungen außerhalb des Staates und ist deshalb nicht Teil der Staatsausgaben.",
         "ESSPROS scope: also covers benefits outside government and is therefore not a part of government expenditure.")
H_ALO = ("Modellschätzung der ILO, weltweit einheitlich; weicht von den nationalen Quoten ab.",
         "ILO modelled estimate, harmonised worldwide; differs from national rates.")
H_GINI = ("0 = gleich verteilt, 100 = größte Ungleichheit. Erhebungen nach Einkommen oder Konsum je nach Land: nur eingeschränkt vergleichbar.",
          "0 = equal, 100 = maximum inequality. Surveys use income or consumption depending on the country: comparability is limited.")
H_WHO = ("Laufende Gesundheitsausgaben aller Träger (auch privat), Abgrenzung der WHO.", "Current health expenditure of all payers (private too), WHO definition.")
H_UIS = ("Öffentliche Bildungsausgaben, Abgrenzung der UNESCO.", "Public expenditure on education, UNESCO definition.")

K = []


def k(i, gruppe, de, en, einheit, stellen, quelle, herkunft, faktor=1, hinweis=None):
    K.append(dict(id=i, gruppe=gruppe, de=de, en=en, einheit=einheit, stellen=stellen, quelle=quelle, herkunft=herkunft,
                  faktor=faktor, hinweis=hinweis))


k("bip", "wirtschaft", "BIP", "GDP", "mrd_usd", 1, "WB", ("NY.GDP.MKTP.CD",), 1e-9, H_USD)
k("bip_kopf", "wirtschaft", "BIP pro Kopf", "GDP per capita", "usd", 0, "WB", ("NY.GDP.PCAP.CD",), 1, H_USD)
k("bip_kopf_kkp", "wirtschaft", "BIP pro Kopf, kaufkraftbereinigt (KKP)", "GDP per capita, purchasing power parity", "int_usd", 0, "WB", ("NY.GDP.PCAP.PP.CD",), 1, H_KKP)
k("bip_kopf_kks", "wirtschaft", "BIP pro Kopf in Kaufkraftstandards", "GDP per capita in purchasing power standards", "kks", 0, "EU", ("es_pps", {}), 1, H_KKS)
k("bev", "wirtschaft", "Bevölkerung", "Population", "mio", 2, "WB", ("SP.POP.TOTL",), 1e-6)
k("sozq", "sozial", "Sozialausgabenquote", "Social protection expenditure ratio", "bip", 1, "EU", ("es_social", {}), 1, H_SOZ)
k("soz", "sozial", "Sozialausgaben", "Social protection expenditure", "mrd_eur", 1, "EU", ("es_social_mio", {"spdeps": "TOTAL"}), 1e-3, H_SOZ)
k("aus_q", "staat", "Staatsausgaben (% des BIP)", "Government expenditure (% of GDP)", "bip", 1, "EU", ("es_gov_main", {"na_item": "TE"}), 1, H_S13)
k("ein_q", "staat", "Staatseinnahmen (% des BIP)", "Government revenue (% of GDP)", "bip", 1, "EU", ("es_gov_main", {"na_item": "TR"}), 1, H_S13)
k("aus", "staat", "Staatsausgaben", "Government expenditure", "mrd_eur", 1, "EU", ("es_gov_mio", {"na_item": "TE"}), 1e-3, H_EUR)
k("ein", "staat", "Staatseinnahmen", "Government revenue", "mrd_eur", 1, "EU", ("es_gov_mio", {"na_item": "TR"}), 1e-3, H_EUR)
k("gf10", "staat", "Staatsausgaben für soziale Sicherung", "Government expenditure on social protection", "bip", 1, "EU", ("es_gov_cofog", {"cofog99": "GF10"}), 1, H_S13)
k("gf07", "staat", "Staatsausgaben für Gesundheit", "Government expenditure on health", "bip", 1, "EU", ("es_gov_cofog", {"cofog99": "GF07"}), 1, H_S13)
k("gf09", "staat", "Staatsausgaben für Bildung", "Government expenditure on education", "bip", 1, "EU", ("es_gov_cofog", {"cofog99": "GF09"}), 1, H_S13)
k("gf02", "staat", "Staatsausgaben für Verteidigung", "Government expenditure on defence", "bip", 1, "EU", ("es_gov_cofog", {"cofog99": "GF02"}), 1, H_S13)
H_THG = ("Alle Treibhausgase in CO₂-Äquivalenten ohne Landnutzung; weltweit einheitliche Schätzung (EDGAR), weicht von den nationalen Inventaren ab.",
         "All greenhouse gases in CO₂ equivalents excluding land use; harmonised worldwide estimate (EDGAR), differs from national inventories.")
H_HAN = ("Waren und Dienstleistungen in Prozent des BIP; Werte über 100 sind bei Umschlagplätzen möglich.",
         "Goods and services as a percentage of GDP; values above 100 are possible for trading hubs.")
k("exp_q", "wirtschaft", "Exportquote", "Exports of goods and services", "bip", 1, "WB", ("NE.EXP.GNFS.ZS",), 1, H_HAN)
k("imp_q", "wirtschaft", "Importquote", "Imports of goods and services", "bip", 1, "WB", ("NE.IMP.GNFS.ZS",), 1, H_HAN)
k("thg", "umwelt", "Treibhausgasemissionen", "Greenhouse gas emissions", "mt", 1, "WB", ("EN.GHG.ALL.MT.CE.AR5",), 1, H_THG)
k("co2_kopf", "umwelt", "CO₂-Emissionen je Kopf", "CO₂ emissions per capita", "t_kopf", 1, "WB", ("EN.GHG.CO2.PC.CE.AR5",), 1, H_THG)
k("erneuerbar", "umwelt", "Erneuerbare Energie (Anteil)", "Renewable energy share", "prozent", 1, "WB", ("EG.FEC.RNEW.ZS",))
k("gesundheit", "lage", "Gesundheitsausgaben insgesamt", "Total health expenditure", "bip", 1, "WB", ("SH.XPD.CHEX.GD.ZS",), 1, H_WHO)
k("bildung", "lage", "Öffentliche Bildungsausgaben", "Public education expenditure", "bip", 1, "WB", ("SE.XPD.TOTL.GD.ZS",), 1, H_UIS)
k("alo", "lage", "Arbeitslosenquote", "Unemployment rate", "prozent", 1, "WB", ("SL.UEM.TOTL.ZS",), 1, H_ALO)
k("gini", "lage", "Gini-Index", "Gini index", "index", 1, "WB", ("SI.POV.GINI",), 1, H_GINI)
H_ZOLL = ("Angewandter Zollsatz auf alle Waren (einschließlich Präferenzen), Berechnung der Weltbank aus UNCTAD-TRAINS. Kein Satz je Partnerland. EU-Staaten haben einen gemeinsamen Außenzoll.",
          "Applied tariff on all products (including preferences), computed by the World Bank from UNCTAD TRAINS. Not a rate per partner country. EU members share one external tariff.")
H_MFN = ("Meistbegünstigungssatz: gilt ohne Freihandels- und Vorzugsabkommen.", "Most-favoured-nation rate: applies without free trade or preference agreements.")
H_ZANT = ("Zölle und Einfuhrabgaben im Verhältnis zu den Steuereinnahmen des Zentralstaats. Bei EU-Staaten fließen Zölle an die EU.",
          "Customs and import duties relative to central government tax revenue. For EU members, duties go to the EU.")
H_D212 = ("Einfuhrabgaben ohne Einfuhrumsatzsteuer (ESVG D.212), die der Staat und die EU im Land erheben.",
          "Import duties excluding import VAT (ESA D.212) levied in the country by government and the EU.")
H_ZS = ("Nur Zentralstaat (Weltbank/IWF-Abgrenzung), ohne Länder, Gemeinden und meist ohne Sozialversicherung: nicht mit den Werten des Gesamtstaats vergleichbar.",
        "Central government only (World Bank/IMF definition), without states, municipalities and mostly without social security: not comparable with general government figures.")
H_MAA = ("Bruttoverschuldung des Gesamtstaats in Maastricht-Abgrenzung.", "General government gross debt, Maastricht definition.")

# Eurostat-Kürzel, die von ISO 3166 abweichen
GEO = {"EL": "GR", "UK": "GB"}


k("zoll_gew", "zoll", "Angewandter Zollsatz (gewogenes Mittel)", "Applied tariff rate (weighted mean)", "prozent", 2, "WB", ("TM.TAX.MRCH.WM.AR.ZS",), 1, H_ZOLL)
k("zoll_einf", "zoll", "Angewandter Zollsatz (einfaches Mittel)", "Applied tariff rate (simple mean)", "prozent", 2, "WB", ("TM.TAX.MRCH.SM.AR.ZS",), 1, H_ZOLL)
k("zoll_mfn", "zoll", "Meistbegünstigungszoll (gewogenes Mittel)", "Most-favoured-nation tariff (weighted mean)", "prozent", 2, "WB", ("TM.TAX.MRCH.WM.FN.ZS",), 1, H_MFN)
k("zoll_anteil", "zoll", "Einfuhrabgaben (% der Steuereinnahmen)", "Import duties (% of tax revenue)", "prozent", 1, "WB", ("GC.TAX.IMPT.ZS",), 1, H_ZANT)
k("zoll_eur", "zoll", "Einfuhrabgaben", "Import duties", "mrd_eur", 2, "EU", ("es_zoelle", {}), 1e-3, H_D212)
k("schuld_q", "staat", "Staatsschuldenquote", "Government debt ratio", "bip", 1, "EU", ("es_schulden", {}), 1, H_MAA)
k("zs_steuer", "zentral", "Zentralstaat: Steuereinnahmen", "Central government: tax revenue", "bip", 1, "WB", ("GC.TAX.TOTL.GD.ZS",), 1, H_ZS)
k("zs_aus", "zentral", "Zentralstaat: Ausgaben", "Central government: expense", "bip", 1, "WB", ("GC.XPN.TOTL.GD.ZS",), 1, H_ZS)
k("zs_schuld", "zentral", "Zentralstaat: Schulden", "Central government: debt", "bip", 1, "WB", ("GC.DOD.TOTL.GD.ZS",), 1, H_ZS)
k("leben", "lage", "Lebenserwartung bei Geburt", "Life expectancy at birth", "jahre", 1, "WB", ("SP.DYN.LE00.IN",))

def lies(ordner, name):
    return json.loads((ordner / name).read_text(encoding="utf-8"))


def eurostat(ordner, name, auswahl):
    """{(geo, jahr): (wert, flag)} einer JSON-stat-Datei; jede weitere Dimension muss durch die Auswahl eindeutig sein."""
    d = lies(ordner, name + ".json")
    achsen = []
    for dim in d["id"]:
        index = d["dimension"][dim]["category"]["index"]
        codes = sorted(index, key=index.get)
        if dim in auswahl:
            achsen.append([(dim, auswahl[dim], index[auswahl[dim]])])
        else:
            assert dim in ("geo", "time") or len(codes) == 1, (name, dim, codes)
            achsen.append([(dim, c, index[c]) for c in codes])
    aus = {}
    for kombi in itertools.product(*achsen):
        p = 0
        for (_, _, i), n in zip(kombi, d["size"]):
            p = p * n + i
        v = d["value"].get(str(p))
        if v is not None:
            c = {dim: code for dim, code, _ in kombi}
            aus[c["geo"], c["time"]] = (v, d.get("status", {}).get(str(p), ""))
    return aus


# Warenhandel je Partner vom IMF (Datensatz IMTS): Rohdatei nur lokal, weil der IMF sie mit „All Rights Reserved“
# kennzeichnet; veröffentlicht wird nur der Auszug (Summen und größte Partner je Land, mit Quellenangabe)
IMF_URL = "https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IMTS,1.0.0/.XG_FOB_USD+MG_CIF_USD..A?startPeriod=2024&endPeriod=2025"
IMF_STAND = "2026-12-22"
IMF_CODES = {"KOS": "XKX"}
IMF_PARTNER = 10


def imf_auszug(roh, ziel, bekannt):
    """Aus der IMF-Rohdatei je Meldeland und jüngstem Jahr: Weltsumme und die größten Partner, in Mio. US-$."""
    werte = {}
    for _, e in ET.iterparse(roh):
        if e.tag.split("}")[-1] != "Series":
            continue
        land, partner = (IMF_CODES.get(e.get(k), e.get(k)) for k in ("COUNTRY", "COUNTERPART_COUNTRY"))
        richtung = 0 if e.get("INDICATOR") == "XG_FOB_USD" else 1
        if land in bekannt and (partner in bekannt or partner == "G001") and partner != land:
            for o in e:
                if o.get("OBS_VALUE") not in (None, "", "NaN"):
                    zelle = werte.setdefault((land, o.get("TIME_PERIOD")), {}).setdefault(partner, [None, None, 0])
                    zelle[richtung] = float(o.get("OBS_VALUE")) / 1e6
                    if o.get("STATUS") == "e":
                        zelle[2] = 1
        e.clear()
    aus = {}
    rund = lambda v: None if v is None else round(v, 1)
    for land, jahr in sorted(werte, key=lambda k: (k[0], k[1]), reverse=True):
        if land in aus:
            continue
        w = werte[land, jahr]
        welt = w.pop("G001", [None, None, 0])
        partner = [[z, rund(x[0]), rund(x[1])] + ([1] if x[2] else []) for z, x in w.items() if (x[0] or 0) + (x[1] or 0) > 0]
        if not partner:
            continue
        partner.sort(key=lambda x: (-((x[1] or 0) + (x[2] or 0)), x[0]))
        aus[land] = dict(jahr=jahr, gesamt=[rund(welt[0]), rund(welt[1])], geschaetzt=welt[2], anzahl=len(partner), partner=partner[:IMF_PARTNER])
    ziel.write_text(json.dumps(dict(quelle=IMF_URL, stand=IMF_STAND, laender=dict(sorted(aus.items()))), ensure_ascii=False, separators=(",", ":")) + "\n",
                    encoding="utf-8", newline="\n")


def geometrie(ordner):
    """Ländergrenzen auf 0,1 Grad gerundet; Kennung ISO 3166-1 alpha-3, ohne Antarktis."""
    aus = []
    for f in lies(ordner, "ne_110m_admin_0_countries.geojson")["features"]:
        p, g = f["properties"], f["geometry"]
        if p["ADM0_A3"] == "ATA":
            continue
        iso = p["ISO_A3_EH"] if p["ISO_A3_EH"] != "-99" else {"KOS": "XKX"}.get(p["ADM0_A3"], p["ADM0_A3"])
        teile = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        ringe = []
        for teil in teile:
            for ring in teil:
                flach = []
                for x, y in ring:
                    pkt = [round(x, 1), round(y, 1)]
                    if flach[-2:] != pkt:
                        flach += pkt
                if len(flach) >= 8:
                    ringe.append(flach)
        aus.append(dict(i=iso, de=p["NAME_DE"], en=p["NAME_EN"], r=ringe))
    assert len({x["i"] for x in aus}) == len(aus), "doppelte Länderkennung"
    return aus


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    pfad = HIER / "quellen.pfad"
    quellen = (HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen"
    ordner = quellen / "Original" / "Welt"
    if "--fehlende" in sys.argv:  # nur neu hinzugekommene Quellen holen, vorhandene Stände bleiben
        for name, url in ABRUFE.items():
            if not (ordner / name).exists():
                with urllib.request.urlopen(url, timeout=300) as r:
                    (ordner / name).write_bytes(r.read())
                print("geladen:", name, (ordner / name).stat().st_size // 1024, "KB")
    if "--laden" in sys.argv:
        ordner.mkdir(parents=True, exist_ok=True)
        for name, url in ABRUFE.items():
            with urllib.request.urlopen(url, timeout=120) as r:
                (ordner / name).write_bytes(r.read())
        (ordner / "stand.txt").write_text(date.today().isoformat(), encoding="utf-8")
        print("geladen:", len(ABRUFE), "Dateien")

    laender, nach2 = {}, {}
    for c in lies(ordner, "wb_country.json")[1]:
        if c["region"]["id"] != "NA":  # „NA“ = Ländergruppen
            laender[c["id"]] = dict(a2=c["iso2Code"], en=c["name"])
            nach2[c["iso2Code"]] = c["id"]
    laender["EU27"] = dict(a2="EU", en="European Union (27)")
    laender["TWN"] = dict(a2="TW", en="Taiwan")
    nach2["TW"] = "TWN"
    # Hauptstadtkoordinaten: Verbindungen und Punkte für Staaten, die in der Kartengeometrie zu klein sind
    orte = {c["id"]: [round(float(c["longitude"]), 1), round(float(c["latitude"]), 1)]
            for c in lies(ordner, "wb_country.json")[1] if c["region"]["id"] != "NA" and c.get("longitude")}
    nach2["EU27_2020"] = "EU27"

    wb = {}
    for c in WB_CODES:
        kopf, zeilen = lies(ordner, f"wb_{c}.json")
        assert kopf["pages"] == 1, c
        wb[c] = {(z["countryiso3code"], z["date"]): z["value"] for z in zeilen if z["value"] is not None}

    werte, flags = {}, {}
    for x in K:
        w, fl = {}, {}
        if x["quelle"] == "WB":
            quelle = {(iso, j): (v, "") for (iso, j), v in wb[x["herkunft"][0]].items() if iso in laender}
        else:
            name, auswahl = x["herkunft"]
            quelle = {}
            for (geo, j), v in eurostat(ordner, name, auswahl).items():
                iso = nach2.get(GEO.get(geo, geo))
                if iso:  # sonst Ländergruppe ohne Anzeige (z. B. Euroraum)
                    quelle[iso, j] = v
        for (iso, j), (v, flag) in sorted(quelle.items()):
            if j in JAHRE:
                w.setdefault(iso, [None] * len(JAHRE))[JAHRE.index(j)] = round(v * x["faktor"], x["stellen"] + 1)
                if flag:
                    fl.setdefault(iso, {})[j] = flag
        assert w, x["id"]
        werte[x["id"]], flags[x["id"]] = w, fl

    # Gegenprüfungen
    n, fehler = 0, []

    def pruefe(was, a, b, tol):
        nonlocal n
        n += 1
        if abs(a - b) > tol:
            fehler.append(f"{was}: {a} / {b}")

    # Unstimmigkeit innerhalb der Quelle (abweichende Gebiets- oder Bevölkerungsabgrenzung): nicht angleichen, sondern kennzeichnen
    uneinig = set()
    for iso, je in werte["bip"].items():  # Weltbank: BIP = BIP pro Kopf × Bevölkerung
        for i, v in enumerate(je):
            kopf, bev = werte["bip_kopf"].get(iso, [None] * 7)[i], werte["bev"].get(iso, [None] * 7)[i]
            if v and kopf and bev and abs(v - kopf * bev / 1000) > max(0.1, v * 0.01):
                uneinig.add(iso)
    app = json.loads((APP / "fiskaldaten.json").read_text(encoding="utf-8"))
    for ds in app["datensaetze"]:  # gleiche Werte wie im Staatsdiagramm
        if ds["bereich"] != "staat" or ds["land"] not in ("AT", "DE"):  # die übrigen prüft bau_eu.py gegen Eurostat
            continue
        iso = {"AT": "AUT", "DE": "DEU"}[ds["land"]]
        # je Tabelle nur ihre eigenen Jahre
        for j, summe in ((j, sum(z[-1][ji] or 0 for z in f["zeilen"]) / 1000)
                         for f in ds["fakten"] if f["id"].split("~")[0] == "staat_cofog" for ji, j in enumerate(f["jahre"])):
            wert = werte["aus"][iso][JAHRE.index(j)] if j in JAHRE else None
            if wert is not None:
                pruefe(f"{iso} {j} Staatsausgaben wie im Diagramm", wert, summe, max(0.5, summe * 0.003))
    for x in K:
        for iso, je in werte[x["id"]].items():
            for i, v in enumerate(je):
                if v is not None and x["einheit"] in ("prozent", "index"):
                    oben = 500 if x["gruppe"] == "zoll" and x["id"] != "zoll_anteil" else 100  # Zollsätze über 100 % kommen vor (BMU, PLW 2019)
                    pruefe(f"{iso} {JAHRE[i]} {x['id']} im Bereich", min(max(v, 0), oben), v, 0)
    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:20]))

    # Handelspartner je Meldeland: jüngstes Jahr mit Exporten und Importen
    hd = lies(ordner, "es_handel.json")
    codes = {d: sorted(hd["dimension"][d]["category"]["index"], key=hd["dimension"][d]["category"]["index"].get) for d in hd["id"]}
    roh = {}
    for p, kombi in enumerate(itertools.product(*(codes[d] for d in hd["id"]))):
        v = hd["value"].get(str(p))
        if v is not None:
            c = dict(zip(hd["id"], kombi))
            roh[c["geo"], c["time"], c["partner"], c["stk_flow"]] = v
    zoll = eurostat(ordner, "es_zoelle", {})
    nach2_rueck = {iso: {"GR": "EL", "GB": "UK"}.get(a2, a2) for a2, iso in nach2.items()}
    SONDER = {"CN_X_HK": "CN", "EL": "GR", "UK": "GB"}
    handel = {}
    for geo in codes["geo"]:
        iso = nach2.get(GEO.get(geo, geo))
        if not iso or iso == "EU27":
            continue
        for j in reversed(HANDEL_JAHRE):
            partner = []
            for c in codes["partner"]:
                ziel = nach2.get(SONDER.get(c, c))
                e, i = roh.get((geo, j, c, "CRE")), roh.get((geo, j, c, "DEB"))
                if ziel and ziel != iso and ziel != "EU27" and e is not None and i is not None:
                    partner.append([ziel, round(e), round(i)])
            welt_e, welt_i = roh.get((geo, j, "WRL_REST", "CRE")), roh.get((geo, j, "WRL_REST", "DEB"))
            if len(partner) >= 10:
                partner.sort(key=lambda x: -(x[1] + x[2]))
                z = zoll.get((geo, j))
                handel[iso] = dict(q="EU", jahr=j, gesamt=[None if welt_e is None else round(welt_e), None if welt_i is None else round(welt_i)], partner=partner, zoelle=z[0] if z else None)
                for ziel, e, i in partner:
                    pruefe(f"{iso} {j} {ziel} Handel nicht negativ", min(e, i, 0), 0, 0.5)
                break
    assert "AUT" in handel and "DEU" in handel, sorted(handel)

    # IMF: alle übrigen Länder – und jene, bei denen Eurostat wichtige Partner nicht ausweist
    imf_roh = quellen / "Original" / "IMF" / "imf_imts.xml"
    auszug = ordner / "imf_handel_auszug.json"
    bekannt = set(laender) - {"EU27"}
    if imf_roh.exists():
        imf_auszug(imf_roh, auszug, bekannt)
    imf = lies(ordner, "imf_handel_auszug.json")["laender"]
    ersetzt = {}
    for iso, x in imf.items():
        alt = handel.get(iso)
        if alt:
            vorhanden = {z[0] for z in alt["partner"]}
            fehlt = [z[0] for z in x["partner"][:10] if z[0] not in vorhanden]
            if len(fehlt) <= 1:
                continue
            ersetzt[iso] = fehlt
        handel[iso] = dict(q="IMF", jahr=x["jahr"], gesamt=x["gesamt"], partner=x["partner"],
                           zoelle=alt["zoelle"] if alt else (zoll.get((nach2_rueck.get(iso, ""), x["jahr"])) or [None])[0])
        for k, gesamt in enumerate(x["gesamt"]):
            if gesamt is not None:
                groesster = max((z[k + 1] or 0 for z in x["partner"]), default=0)
                pruefe(f"{iso} IMF größter Partner höchstens Weltsumme", max(groesster - gesamt * 1.005 - 1, 0), 0, 0.5)
    if fehler:
        raise SystemExit("Handel IMF: " + "; ".join(fehler[:10]))
    print("Eurostat unvollständig, durch IMF ersetzt:", ", ".join(f"{i} (fehlt {' '.join(f)})" for i, f in sorted(ersetzt.items())))

    # Abdeckung je Land nachvollziehbar festhalten
    with open(HIER / "handel_abdeckung.csv", "w", encoding="utf-8", newline="") as f:
        aus = csv.writer(f, lineterminator="\n")
        aus.writerow(["iso3", "land", "quelle", "umfang", "jahr", "export_gesamt_mio", "import_gesamt_mio", "waehrung", "partner", "anmerkung"])
        for iso in sorted(bekannt):
            h = handel.get(iso)
            if h:
                aus.writerow([iso, laender[iso]["en"], "Eurostat bop_c6_a" if h["q"] == "EU" else "IMF IMTS",
                              "Waren und Dienste" if h["q"] == "EU" else "Waren", h["jahr"], *h["gesamt"], "EUR" if h["q"] == "EU" else "USD", len(h["partner"]),
                              "Eurostat lückenhaft" if iso in ersetzt else ""])
            else:
                aus.writerow([iso, laender[iso]["en"], "", "", "", "", "", "", 0, "keine Partnerdaten in Eurostat oder IMF IMTS"])

    if fehler:
        raise SystemExit("Handel: " + "; ".join(fehler[:10]))

    karte = geometrie(ordner)
    benutzt = {iso for w in werte.values() for iso in w} | set(handel) | {x[0] for h in handel.values() for x in h["partner"]}
    daten = dict(
        stand=(ordner / "stand.txt").read_text(encoding="utf-8").strip() if (ordner / "stand.txt").exists() else STAND, jahre=JAHRE,
        quellen=dict(
            IMF=dict(name="International Monetary Fund, International Trade in Goods (by partner country)", url="https://data.imf.org/en/datasets/IMF.STA:IMTS", stand=IMF_STAND),
            WB=dict(name="World Bank, World Development Indicators (CC BY 4.0)", url="https://data.worldbank.org/indicator/"),
            EU=dict(name="Eurostat", url="https://ec.europa.eu/eurostat/databrowser/")),
        kennzahlen=[dict(id=x["id"], gruppe=x["gruppe"], de=x["de"], en=x["en"], einheit=x["einheit"], stellen=x["stellen"], quelle=x["quelle"],
                         code=x["herkunft"][0], hinweis=list(x["hinweis"]) if x["hinweis"] else None) for x in K],
        laender={iso: v for iso, v in sorted(laender.items()) if iso in benutzt},
        werte=werte, flags=flags, uneinig=sorted(uneinig), handel=handel,
        orte={i: o for i, o in sorted(orte.items()) if i in benutzt and i not in {x["i"] for x in karte}})
    # Eurostat-Dateinamen durch die Tabellencodes ersetzen (für die Quellenangabe)
    codes = {"es_pps": "nama_10_pc", "es_social": "tps00098", "es_social_mio": "spr_exp_type", "es_gov_main": "gov_10a_main",
             "es_gov_mio": "gov_10a_main", "es_gov_cofog": "gov_10a_exp",
             "es_zoelle": "gov_10a_taxag", "es_schulden": "gov_10dd_edpt1"}
    for x in daten["kennzahlen"]:
        x["code"] = codes.get(x["code"], x["code"])
    for name, variable, wert in (("welt.js", "FF_WELT", daten), ("karte.js", "FF_KARTE", karte)):
        text = f"/* erzeugt von daten/welt.py, nicht von Hand ändern */\nwindow.{variable} = " + json.dumps(wert, ensure_ascii=False, separators=(",", ":")) + ";\n"
        (APP / name).write_text(text, encoding="utf-8", newline="\n")
        print(name, len(text) // 1024, "KB")
    print("BIP und BIP pro Kopf × Bevölkerung widersprechen sich (in der App gekennzeichnet):", ", ".join(sorted(uneinig)))
    ohne = sorted(daten["laender"][i]["en"] for i in benutzt - {x["i"] for x in karte} if i != "EU27")
    print("Handelsdaten:", len(handel), "von", len(bekannt), "Ländern; AT", handel["AUT"]["jahr"], handel["AUT"]["partner"][:4], "Zölle", handel["AUT"]["zoelle"])
    print(f"{n} Prüfungen, 0 Abweichungen; {len(daten['laender'])} Länder, {len(K)} Kennzahlen, {len(ohne)} ohne Fläche auf der Karte")
    for x in K:
        anz = [sum(1 for i, w in werte[x["id"]].items() if w[j] is not None and i != "EU27") for j in range(len(JAHRE))]
        print(f"  {x['id']:14}", dict(zip(JAHRE, anz)))


if __name__ == "__main__":
    main()
