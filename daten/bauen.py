"""Baut den Datenbestand von Fiscal Flow (30 Länder; Kernzeitraum 2023–2025, Zeitreihen ab 1990 bzw. 1995).

Liest ausschließlich vorhandene, bereits beschaffte Quelldateien und schreibt:

  app/daten/fiskaldaten.js     window.FISKAL = {...}          Metadaten, Quellen, Begriffe, Überleitungen
  app/daten/land/XX.js         window.FISKAL_LAND.XX = {...}  Datensätze eines Landes, erst bei Bedarf geladen
  app/daten/fiskaldaten.json   alles zusammen als JSON
  daten/abdeckung.csv          übernommene Jahre und Lücken mit Grund
  app/daten/texte-en.js        window.FISKAL_EN = {...}  (englische Fassung aller Datentexte)
  daten/pruefprotokoll.csv     alle Gegenproben
  daten/quelldateien.csv       welche Quelldatei gelesen wurde (für die Weitergabe der Rohdaten)

Ordner der Quelldateien (in dieser Reihenfolge):
  1. --quellen <Ordner>
  2. der Pfad in daten/quellen.pfad (relativ zu daten/; nur lokal, wird nicht weitergegeben)
  3. daten/quellen/

Grundsätze:
  * Keine Schätzung. Jeder Wert ist ein Originalwert, eine Summe oder eine Differenz von Originalwerten.
    Differenzen erscheinen als eigener Knoten „übrige …“ mit Rechenweg im Hinweis.
  * Konsolidiert: Zahlungen zwischen Systemen/Institutionen sind als „intern“ markiert und standardmäßig ausgeblendet.
  * Feinste verfügbare Ebene: Die App fasst zusammen; sie teilt nie auf.
  * Fehlt ein Jahr in einer Quelle, steht null – die App zeigt die Lücke an.
  * Das Skript bricht ab, wenn eine Gegenprobe abweicht oder ein Datentext keine englische Fassung hat.

Aufruf (im Projektordner):  python daten/bauen.py
"""
import argparse
import csv
import functools
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import openpyxl

import bau_eu
import bau_lang

DATENSTAND = "2026-12-23"   # letzter Abruf einer Quelldatei; bei neuen Quelldateien anpassen (kein Baudatum, damit das Ergebnis gleich bleiben)

HIER = Path(__file__).resolve().parent
PROJEKT = HIER.parent
JAHRE = ["2023", "2024", "2025"]
PRUEF = []


QWURZEL = [None]   # Ordner der Quelldateien (wird in main gesetzt)
GELESEN = set()     # relative Pfade aller gelesenen Quelldateien


def lies(pfad):
    """Merkt sich jede gelesene Quelldatei (relativ zum Quellordner) und gibt den Pfad unverändert zurück."""
    GELESEN.add(Path(pfad).resolve().relative_to(QWURZEL[0].resolve()).as_posix())
    return pfad


def pruefe(ds, was, soll, ist, tol):
    ok = soll is not None and ist is not None and abs(ist - soll) <= tol
    PRUEF.append([ds, was, "" if soll is None else f"{soll:.3f}", "" if ist is None else f"{ist:.3f}",
                  "" if (soll is None or ist is None) else f"{ist - soll:.3f}", "ok" if ok else "ABWEICHUNG"])
    return ok


def slug(s):
    s = s.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")[:48]


def r3(v):
    return None if v is None else round(v, 3)


def vek(d):
    """dict jahr->wert → Liste in Reihenfolge JAHRE (null bei fehlendem Jahr)."""
    return [r3(d.get(j)) if d.get(j) is not None else None for j in JAHRE]


# ════════════════════════════════════════ Quellen ════════════════════════════════════════
QUELLEN = {
    "EU_MAIN": dict(titel="Eurostat: Government revenue, expenditure and main aggregates (gov_10a_main), Sektor S.13, Mio. €",
                    url="https://ec.europa.eu/eurostat/databrowser/view/gov_10a_main/default/table?lang=de",
                    stand="Aktualisierung 21.10.2026, abgerufen 13.12.2026", datei="Original/Staat/EU/gov_10a_main_AT_DE.json",
                    hinweis="Gemeldet von Statistik Austria bzw. Statistisches Bundesamt nach ESVG 2010; gleiche Abgrenzung für beide Länder."),
    "EU_TAX": dict(titel="Eurostat: Main national accounts tax aggregates (gov_10a_taxag), Sektor S.13 + S.212, Mio. €",
                   url="https://ec.europa.eu/eurostat/databrowser/view/gov_10a_taxag/default/table?lang=de",
                   stand="Aktualisierung 05.11.2026, abgerufen 13.12.2026", datei="Original/Staat/EU/gov_10a_taxag_AT_DE.json",
                   hinweis="Einzelsteuern; Abgrenzung schließt an EU-Institutionen abgeführte Abgaben ein. Verwendet nur, wo die Summe mit S.13 übereinstimmt; sonst als Differenzknoten ausgewiesen."),
    "EU_EXP": dict(titel="Eurostat: General government expenditure by function (gov_10a_exp), Mio. €",
                   url="https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table?lang=de",
                   stand="abgerufen 13.12.2026", datei="Original/Staat/EU/gov_10a_exp_AT_DE.json",
                   hinweis="Nur Gegenprobe der nationalen COFOG-Tabellen."),
    "SA_COFOG": dict(titel="Statistik Austria: Staatsausgaben nach Aufgabenbereichen (COFOG), Gruppen und Abteilungen 2022–2025",
                     url="https://www.statistik.at/fileadmin/pages/233/Staatsausgaben_nach_Aufgabenbereichen_Gruppen_und_Abteilungen_2022-2025_Sept2026.ods",
                     stand="erstellt 30.09.2026", datei="Original/Staat/AT/Staatsausgaben_nach_Aufgabenbereichen_Gruppen_und_Abteilungen_2022-2025_Sept2026.ods"),
    "SA_STRUKTUR": dict(titel="Statistik Austria: Struktur der Einnahmen und Ausgaben des Staates, konsolidiert (Jahresdaten)",
                        url="https://www.statistik.at/fileadmin/pages/230/Struktur_der_Einnahmen_und_Ausgaben_des_Staates_konsolidiert_Jahresdaten_20260930.ods",
                        stand="Stand 30.09.2026", datei="Original/Staat/AT/Struktur_der_Einnahmen_und_Ausgaben_des_Staates_konsolidiert_Jahresdaten_20260930.ods",
                        hinweis="Gegenprobe der Eurostat-Werte für Österreich."),
    "SA_STEUERN": dict(titel="Statistik Austria: Steuern und Sozialbeiträge – Hauptkategorien 2021–2025 (inkl. BIP)",
                       url="https://www.statistik.at/fileadmin/pages/232/SteuereinnahmenHauptkategorien2021bis2025_SR2026.ods",
                       stand="Stand 30.09.2026", datei="Original/Staat/AT/SteuereinnahmenHauptkategorien2021bis2025_SR2026.ods",
                       hinweis="Gegenprobe der Steuerwerte; BIP Österreich für den Gesamtstaat."),
    "DESTATIS_COFOG": dict(titel="Statistisches Bundesamt: GENESIS 81000-0413, Ausgaben des Staates nach Aufgabenbereichen (COFOG)",
                           url="https://www-genesis.destatis.de/datenbank/online/statistic/81000/table/81000-0413",
                           stand="abgerufen 13.12.2026 (Seitenstand 20.11.2026); 2023–2025 vorläufig",
                           datei="Original/Staat/DE/81000-0413_Ausgaben_des_Staates_COFOG_2021-2025.csv",
                           hinweis="Übertragung der Tabellenansicht (Mrd. €, drei Nachkommastellen)."),
    "SA_ESSOSS_AUS": dict(titel="Statistik Austria: ESSOSS – Ausgaben je Sozialschutzsystem und Leistung (22_ESSOS_Tabellen, 30 Systemblätter)",
                          url="https://www.statistik.at/statistiken/bevoelkerung-und-soziales/sozialleistungen/sozialquote-sozialausgaben-und-finanzierung",
                          stand="Ausgaben Stand 30.06.2026; 2025 vorläufig",
                          datei="Ergebnisse/AT_ausgaben_systeme_detail_2023-2025v.csv",
                          hinweis="Auszug aus den Systemblättern der ESSOSS-Tabellen (bei der Aufbereitung 290 Gegenproben)."),
    "SA_ESSOSS_EIN": dict(titel="Statistik Austria: ESSOSS – Einnahmen je Sozialschutzsystem und Finanzierungsquelle",
                          url="https://www.statistik.at/statistiken/bevoelkerung-und-soziales/sozialleistungen/sozialquote-sozialausgaben-und-finanzierung",
                          stand="Einnahmen Stand 21.11.2025; Finanzierung 2025 noch nicht veröffentlicht",
                          datei="Ergebnisse/AT_einnahmen_systeme_detail_2022-2024.csv",
                          hinweis="Auszug aus den Systemblättern der ESSOSS-Tabellen. Original System 09: Spalte 2024 als „2023“ beschriftet (korrigiert)."),
    "SA_TAB1": dict(titel="Statistik Austria: Sozialquote und Sozialausgaben 1990–2025v (Tabelle 1)",
                    url="https://www.statistik.at/statistiken/bevoelkerung-und-soziales/sozialleistungen/sozialquote-sozialausgaben-und-finanzierung",
                    stand="erstellt 10.07.2026", datei="Original/AT/1_Sozialquote_Sozialausgaben_1990-2025v.ods",
                    hinweis="Amtliche Ausgabensumme und BIP (Sozialschutz Österreich)."),
    "SA_TAB2": dict(titel="Statistik Austria: Ausgaben für Sozialleistungen nach Funktionen 1990–2025v (Tabelle 2)",
                    url="https://www.statistik.at/statistiken/bevoelkerung-und-soziales/sozialleistungen/sozialquote-sozialausgaben-und-finanzierung",
                    stand="erstellt 10.07.2026", datei="Original/AT/2_Ausgaben_Funktionen_1990-2025v.ods",
                    hinweis="Lange Reihe vor 2023; Wohnen und soziale Ausgrenzung gemeinsam."),
    "SA_TAB6": dict(titel="Statistik Austria: Finanzierung der Sozialausgaben 1990–2024 (Tabelle 6)",
                    url="https://www.statistik.at/statistiken/bevoelkerung-und-soziales/sozialleistungen/sozialquote-sozialausgaben-und-finanzierung",
                    stand="erstellt 10.12.2025", datei="Original/AT/6_Finanzierung_1990-2024.ods",
                    hinweis="Amtliche Einnahmensummen. Im Original ist die Zeile 2024 als „2023“ beschriftet; maßgeblich ist die Reihenfolge."),
    "BMAS_III": dict(titel="BMAS: Sozialbudget 2025, Tabellen III-1, III-2, III-3, III-5 (je 2024 und 2025)",
                     url="https://www.bmas.de/DE/Service/Publikationen/Broschueren/a230-26-sozialbudget-2025.html",
                     stand="Datenstand Mai 2026; 2024 vorläufig, 2025 geschätzt", datei="Original/DE/*-im-jahr-2024.csv, *-im-jahr-2025.csv",
                     hinweis="Datengrundlage u. a. des Statistischen Bundesamts; Kreuztabellen nur für 2024 und 2025."),
    "BMAS_III_2023": dict(titel="BMAS: Sozialbudget 2024, Tabellen III-1 bis III-5 (2023)",
                          url="https://www.govdata.de/suche/daten/sozialbudget-2024",
                          stand="Datenstand Mai 2025; 2023 vorläufig, abgerufen 19.12.2026", datei="Original/DE/*-2023-stand-5-2025.csv, *-2023-stand-5-25.csv",
                          hinweis="Ältere Fassung als die Summen für 2023 im Sozialbudget 2025 (Tabelle I-2)."),
    "BMAS_III4": dict(titel="BMAS: Sozialbudget 2025, Tabelle III-4 Leistungen nach Arten und Funktionen (2024 und 2025)",
                      url="https://www.bmas.de/DE/Service/Publikationen/Broschueren/a230-26-sozialbudget-2025.html",
                      stand="Datenstand Mai 2026; 2024 vorläufig, 2025 geschätzt", datei="Original/DE/leistungen-nach-arten-und-funktionen-im-jahr-2024.csv, …-2025.csv"),
    "BMAS_I2": dict(titel="BMAS: Sozialbudget 2025, Tabelle I-2 Leistungen und Finanzierung 1992–2025",
                    url="https://www.bmas.de/DE/Service/Publikationen/Broschueren/a230-26-sozialbudget-2025.html",
                    stand="Datenstand Mai 2026; 2024 vorläufig, 2025 geschätzt",
                    datei="Original/DE/sozialbudget-insgesamt-leistungen-finanzierung-1992-2025.csv",
                    hinweis="Randsummen nach Arten, Quellen und Funktionen; maßgeblich für die Summen aller Jahre."),
    "EU_NAMA": dict(titel="Eurostat: GDP and main components (nama_10_gdp), laufende Preise, Mio. €",
                    url="https://ec.europa.eu/eurostat/databrowser/view/nama_10_gdp/default/table?lang=de",
                    stand="Aktualisierung 18.12.2026, abgerufen 18.12.2026", datei="Original/Staat/EU/nama_10_gdp_komponenten_AT_DE.json",
                    hinweis="BIP (B.1*g), Bruttowertschöpfung (B.1g), Gütersteuern abzüglich Gütersubventionen (D.21−D.31), Arbeitnehmerentgelt (D.1), "
                            "Betriebsüberschuss und Selbständigeneinkommen (B.2a3g), Produktions- und Importabgaben abzüglich Subventionen (D.2−D.3). "
                            "Deutschland mit Kennzeichen „vorläufig“."),
    "EU_NAMA_A10": dict(titel="Eurostat: Gross value added and income by main industry (nama_10_a10), NACE Rev. 2, A*10, Mio. €",
                        url="https://ec.europa.eu/eurostat/databrowser/view/nama_10_a10/default/table?lang=de",
                        stand="Aktualisierung 18.12.2026, abgerufen 18.12.2026", datei="Original/Staat/EU/nama_10_a10_AT_DE.json",
                        hinweis="Bruttowertschöpfung (B.1g) nach Wirtschaftsbereichen; Deutschland mit Kennzeichen „vorläufig“."),
    "EU_NASA": dict(titel="Eurostat: Non-financial transactions (nasa_10_nf_tr), Sektorkonten, Mio. €",
                    url="https://ec.europa.eu/eurostat/databrowser/view/nasa_10_nf_tr/default/table?lang=de",
                    stand="Aktualisierung 16.11.2026, abgerufen 18.12.2026", datei="Original/Staat/EU/nasa_10_nf_tr_AT_DE.json",
                    hinweis="Gezahlte und empfangene Produktions- und Importabgaben (D.2), Einkommen- und Vermögensteuern (D.5) und Sozialbeiträge (D.61) "
                            "nach institutionellen Sektoren. Österreich ganzzahlig gerundet; Deutschland mit Kennzeichen „vorläufig“."),
    "BMAS_I1": dict(titel="BMAS: Sozialbudget 2025, Tabelle I-1 Sozialleistungen und Bruttoinlandsprodukt",
                    url="https://www.bmas.de/DE/Service/Publikationen/Broschueren/a230-26-sozialbudget-2025.html",
                    stand="Datenstand Mai 2026", datei="Original/DE/sozialleistungen-insgesamt-1960-2025.csv",
                    hinweis="BIP Deutschland (Statistisches Bundesamt, wie im Sozialbudget verwendet)."),
}


# ════════════════════════════════════════ Hilfen ════════════════════════════════════════
_STAND27 = "abgerufen 23.12.2026"
for _k, _t, _ds, _datei in [
        ("EU27_MAIN", "Government revenue, expenditure and main aggregates", "gov_10a_main", "gov_10a_main"),
        ("EU27_TAX", "Main national accounts tax aggregates", "gov_10a_taxag", "gov_10a_taxag"),
        ("EU27_EXP", "General government expenditure by function", "gov_10a_exp", "gov_10a_exp"),
        ("EU27_NAMA", "GDP and main components", "nama_10_gdp", "nama_10_gdp_komponenten"),
        ("EU27_NAMA_A10", "Gross value added by industry", "nama_10_a10", "nama_10_a10"),
        ("EU27_NASA", "Non-financial transactions by sector", "nasa_10_nf_tr", "nasa_10_nf_tr"),
        ("EU27_ESSPROS_AUS", "ESSPROS expenditure", "spr_exp_func", "spr_exp_func"),
        ("EU27_ESSPROS_EIN", "ESSPROS receipts", "spr_rec_sumt", "spr_rec_sumt")]:
    QUELLEN[_k] = dict(titel=f"Eurostat: {_t} ({_ds})", url=f"https://ec.europa.eu/eurostat/databrowser/view/{_ds}/default/table",
                       stand=_STAND27, datei=f"Original/Staat/EU27/{_datei}_EU27.json")


def auf_eu27(ds):
    """Eurostat-Staaten: Quellenkennungen auf die EU27-Auszüge umschreiben."""
    def lauf(o):
        if isinstance(o, dict):
            return {k: lauf(v) for k, v in o.items()}
        if isinstance(o, list):
            return [lauf(v) for v in o]
        return "EU27_" + o[3:] if isinstance(o, str) and o.startswith("EU_") else o
    return lauf(ds)


class Baum:
    """Knotenliste in Baumreihenfolge (Eltern vor Kindern)."""

    def __init__(self):
        self.knoten, self.ix = [], {}

    def add(self, id_, name, eltern=None, **kw):
        if id_ in self.ix:
            return id_
        k = dict(id=id_, name=name)
        if eltern:
            k["eltern"] = eltern
        k.update({a: b for a, b in kw.items() if b not in (None, "", False)})
        self.knoten.append(k)
        self.ix[id_] = k
        return id_

    def ordne(self):
        """Stellt sicher, dass Kinder unmittelbar nach ihren Eltern (Tiefensuche) stehen."""
        kinder = defaultdict(list)
        wurzeln = []
        for k in self.knoten:
            (kinder[k["eltern"]] if k.get("eltern") else wurzeln).append(k)
        out = []

        def lauf(k):
            out.append(k)
            for c in kinder[k["id"]]:
                lauf(c)
        for w in wurzeln:
            lauf(w)
        self.knoten = out
        return out


def fakt(id_, dims, quellen, zeilen, hinweis=None, jahr_hinweis=None):
    z = [list(k) + [vek(w)] for k, w in zeilen.items() if any(w.get(j) for j in JAHRE)]
    jahre = [j for j in JAHRE if any(w.get(j) is not None for w in zeilen.values())]
    f = dict(id=id_, dims=dims, quellen=quellen, jahre=jahre, zeilen=z)
    if hinweis:
        f["hinweis"] = hinweis
    if jahr_hinweis:
        f["jahrHinweis"] = jahr_hinweis
    return f


def zahl(x):
    x = (x or "").strip().rstrip("ps").strip()
    if x in ("-", "", ".", "x"):
        return 0.0
    return float(x.replace(".", "").replace(",", "."))


# ════════════════════════════════════════ Gesamtstaat ════════════════════════════════════════
def eurostat(pfad, mit_status=False):
    d = json.loads(Path(lies(pfad)).read_text(encoding="utf-8"))
    ids, sz = d["id"], d["size"]
    inv = {k: {i: v for v, i in d["dimension"][k]["category"]["index"].items()} for k in ids}

    def schluessel(idx):
        idx = int(idx)
        c = {}
        for k, s in zip(reversed(ids), reversed(sz)):
            c[k] = inv[k][idx % s]
            idx //= s
        return tuple(c[k] for k in ids)
    out = {schluessel(i): val for i, val in d["value"].items()}
    if mit_status:
        return ids, out, {schluessel(i): st for i, st in d.get("status", {}).items()}
    return ids, out


class EU:
    def __init__(self, deg, ordner="EU", zusatz="AT_DE"):
        e = deg / "Original" / "Staat" / ordner
        self.m = self._index(*eurostat(e / f"gov_10a_main_{zusatz}.json"), "na_item")
        self.t = self._index(*eurostat(e / f"gov_10a_taxag_{zusatz}.json"), "na_item")
        self.x = self._index(*eurostat(e / f"gov_10a_exp_{zusatz}.json"), "cofog99")

    @staticmethod
    def _index(ids, daten, schluessel):
        out = {}
        for k, v in daten.items():
            c = dict(zip(ids, k))
            if c.get("unit", "MIO_EUR") != "MIO_EUR":
                continue
            out[(c["geo"], c[schluessel], c["time"])] = v
        return out

    def wert(self, q, land, code, jahr):
        return {"M": self.m, "T": self.t, "X": self.x}[q].get((land, code, jahr))


# Einnahmen (ESVG): (id, Name, Quelle, Code, Kinder, Name des Differenzknotens)
def T(code, name):
    return (code, name, "T", code, [], None)


EIN_SPEC = [
    ("STEUERN", "Steuern", None, None, [
        ("D2", "Produktions- und Importabgaben (D.2)", "M", "D2REC", [
            ("D21", "Gütersteuern (D.21)", "M", "D21REC", [
                ("D211", "Mehrwertsteuer (D.211)", "M", "D211REC", [], None),
                ("D214", "Sonstige Gütersteuern (D.214)", "T", "D214", [
                    T("D214A", "Verbrauchsteuern (D.214A)"), T("D214B", "Stempelsteuern (D.214B)"),
                    T("D214C", "Steuern auf Finanz- und Kapitaltransaktionen (D.214C)"), T("D214D", "Kfz-Zulassungssteuern (D.214D)"),
                    T("D214E", "Vergnügungsteuern (D.214E)"), T("D214F", "Lotterie-, Glücksspiel- und Wettsteuern (D.214F)"),
                    T("D214G", "Versicherungsteuern (D.214G)"), T("D214H", "Sonstige Steuern auf Dienstleistungen (D.214H)"),
                    T("D214I", "Allgemeine Umsatzsteuern (D.214I)"), T("D214J", "Gewinne von Fiskalmonopolen (D.214J)"),
                    T("D214K", "Ausfuhrabgaben (D.214K)"), T("D214L", "Sonstige Gütersteuern a.n.g. (D.214L)")], "übrige sonstige Gütersteuern"),
            ], "Importabgaben ohne an die EU abgeführte Zölle (D.21 − D.211 − D.214)"),
            ("D29", "Sonstige Produktionsabgaben (D.29)", "M", "D29REC", [
                T("D29A", "Grundsteuern (D.29A)"), T("D29B", "Steuern auf die Nutzung von Anlagegütern (D.29B)"),
                T("D29C", "Lohnsummensteuern (D.29C)"), T("D29D", "Steuern auf internationale Transaktionen (D.29D)"),
                T("D29E", "Gewerbe- und Berufszulassungen (D.29E)"), T("D29F", "Umweltabgaben (D.29F)"),
                T("D29G", "MwSt-Unterkompensation, Pauschalierung (D.29G)"), T("D29H", "Sonstige Produktionsabgaben a.n.g. (D.29H)")],
             "übrige Produktionsabgaben"),
        ], "übrige Produktions- und Importabgaben"),
        ("D5", "Einkommen- und Vermögensteuern (D.5)", "M", "D5REC", [
            ("D51", "Einkommensteuern (D.51)", "T", "D51", [
                T("D51A_C1", "Einkommensteuern der privaten Haushalte, einschl. Veräußerungsgewinne (D.51A, D.51C1)"),
                T("D51B_C2", "Ertragsteuern der Kapitalgesellschaften, einschl. Veräußerungsgewinne (D.51B, D.51C2)"),
                T("D51C3", "Sonstige Steuern auf Veräußerungsgewinne (D.51C3)"), T("D51D", "Steuern auf Lotterie- und Spielgewinne (D.51D)"),
                T("D51E", "Sonstige Einkommensteuern (D.51E)")], "übrige Einkommensteuern"),
            ("D59", "Sonstige laufende Steuern (D.59)", "T", "D59", [
                T("D59A", "Laufende Steuern auf das Vermögen (D.59A)"), T("D59B", "Kopfsteuern (D.59B)"), T("D59C", "Ausgabensteuern (D.59C)"),
                T("D59D", "Zahlungen privater Haushalte für Genehmigungen (D.59D)"), T("D59E", "Steuern auf internationale Transaktionen (D.59E)"),
                T("D59F", "Sonstige laufende Steuern a.n.g. (D.59F)")], "übrige laufende Steuern"),
        ], "übrige Einkommen- und Vermögensteuern"),
        ("D91", "Vermögenswirksame Steuern (D.91)", "M", "D91REC", [
            T("D91A", "Steuern auf Vermögensübertragungen (D.91A)"), T("D91B", "Kapitalabgaben (D.91B)"),
            T("D91C", "Sonstige vermögenswirksame Steuern (D.91C)")], "übrige vermögenswirksame Steuern"),
    ], None),
    ("D61", "Sozialbeiträge (D.61)", "M", "D61REC", [
        ("D611", "Tatsächliche Sozialbeiträge der Arbeitgeber (D.611)", "M", "D611REC", [
            T("D6111", "Pensionsbeiträge (D.6111)"), T("D6112", "Sonstige Beiträge (D.6112)")], "übrige Arbeitgeberbeiträge"),
        ("D612", "Unterstellte Sozialbeiträge der Arbeitgeber (D.612)", "T", "D612", [], None),
        ("D613", "Tatsächliche Sozialbeiträge der privaten Haushalte (D.613)", "M", "D613REC", [
            T("D613CE", "Pflichtbeiträge der Arbeitnehmer (D.613CE)"), T("D613CS", "Pflichtbeiträge der Selbständigen (D.613CS)"),
            T("D613CN", "Pflichtbeiträge der Nichterwerbstätigen (D.613CN)"), T("D613V", "Freiwillige Beiträge (D.613V)")], "übrige Beiträge der Haushalte"),
    ], "Zuschläge abzüglich Dienstleistungsentgelte (D.614 − D.61SC)"),
    ("P1X", "Produktionserlöse (P.11, P.12, P.131)", "M", "P11_P12_P131", [
        ("P11", "Marktproduktion (P.11)", "M", "P11", [], None), ("P12", "Produktion für die Eigenverwendung (P.12)", "M", "P12", [], None),
        ("P131", "Zahlungen für Nichtmarktproduktion (P.131)", "M", "P131", [], None)], "übrige Produktionserlöse"),
    ("D4", "Vermögenseinkommen (D.4)", "M", "D4REC", [
        ("D41", "Zinsen (D.41)", "M", "D41REC", [], None), ("D42", "Ausschüttungen und Entnahmen (D.42)", "M", "D42REC", [], None),
        ("D43", "Reinvestierte Gewinne aus Direktinvestitionen (D.43)", "M", "D43REC", [], None),
        ("D44", "Sonstige Kapitalerträge (D.44)", "M", "D44REC", [], None), ("D45", "Pachteinkommen (D.45)", "M", "D45REC", [], None)],
     "übrige Vermögenseinkommen"),
    ("TRANSF", "Empfangene Subventionen und Transfers", None, None, [
        ("D39", "Empfangene sonstige Subventionen (D.39)", "M", "D39REC", [], None),
        ("D7", "Sonstige laufende Transfers (D.7)", "M", "D7REC", [
            ("D71", "Nettoprämien für Schadenversicherungen (D.71)", "M", "D71REC", [], None),
            ("D72", "Schadenversicherungsleistungen (D.72)", "M", "D72REC", [], None),
            ("D73", "Laufende Transfers innerhalb des Staates (D.73)", "M", "D73REC", [], None),
            ("D74", "Laufende Transfers im Rahmen internationaler Zusammenarbeit (D.74)", "M", "D74REC", [], None),
            ("D75", "Übrige laufende Transfers (D.75)", "M", "D75REC", [], None)], "übrige laufende Transfers"),
        ("D92_99", "Empfangene Vermögenstransfers (D.92, D.99)", "M", "D92_D99REC", [
            ("D92", "Investitionszuschüsse (D.92)", "M", "D92REC", [], None),
            ("D99", "Sonstige Vermögenstransfers (D.99)", "M", "D99REC", [], None)], "übrige Vermögenstransfers"),
    ], None),
]

AUS_SPEC = [
    ("D1", "Arbeitnehmerentgelt (D.1)", "M", "D1PAY", [
        ("D11", "Bruttolöhne und -gehälter (D.11)", "M", "D11PAY", [], None),
        ("D12", "Sozialbeiträge der Arbeitgeber (D.12)", "M", "D12PAY", [], None)], "übriges Arbeitnehmerentgelt"),
    ("P2", "Vorleistungen (P.2)", "M", "P2", [], None),
    ("SOZ", "Sozialleistungen (D.62, D.632)", None, None, [
        ("D62", "Monetäre Sozialleistungen (D.62)", "M", "D62PAY", [
            ("D621", "Geldleistungen der Sozialversicherung (D.621)", "M", "D621PAY", [], None),
            ("D622", "Sonstige Sozialversicherungsleistungen (D.622)", "M", "D622PAY", [], None),
            ("D623", "Geldleistungen der Sozialhilfe (D.623)", "M", "D623PAY", [], None)], "übrige monetäre Sozialleistungen"),
        ("D632", "Soziale Sachleistungen über Marktproduzenten (D.632)", "M", "D632PAY", [], None),
    ], None),
    ("D3", "Subventionen (D.3)", "M", "D3PAY", [
        ("D31", "Gütersubventionen (D.31)", "M", "D31PAY", [], None),
        ("D39P", "Sonstige Subventionen (D.39)", "M", "D39PAY", [], None)], "übrige Subventionen"),
    ("D4P", "Vermögenseinkommen (D.4)", "M", "D4PAY", [
        ("D41P", "Zinsen (D.41)", "M", "D41PAY", [], None),
        ("D42_45P", "Sonstige Vermögenseinkommen (D.42–D.45)", "M", "D42_TO_D45PAY", [], None)], "übrige Vermögenseinkommen"),
    ("D7P", "Sonstige laufende Transfers (D.7)", "M", "D7PAY", [
        ("D71P", "Nettoprämien für Schadenversicherungen (D.71)", "M", "D71PAY", [], None),
        ("D72P", "Schadenversicherungsleistungen (D.72)", "M", "D72PAY", [], None),
        ("D73P", "Laufende Transfers innerhalb des Staates (D.73)", "M", "D73PAY", [], None),
        ("D74P", "Internationale Zusammenarbeit (D.74)", "M", "D74PAY", [], None),
        ("D75P", "Übrige laufende Transfers (D.75)", "M", "D75PAY", [], None),
        ("D76P", "MwSt- und BNE-Eigenmittel der EU (D.76)", "M", "D76PAY", [], None)], "übrige laufende Transfers"),
    ("D9P", "Vermögenstransfers (D.9)", "M", "D9PAY", [
        ("D92P", "Investitionszuschüsse (D.92)", "M", "D92PAY", [], None),
        ("D99P", "Sonstige Vermögenstransfers (D.99)", "M", "D99PAY", [], None)], "übrige Vermögenstransfers"),
    ("INV", "Investitionen (P.5, NP)", None, None, [
        ("P5", "Bruttoinvestitionen (P.5)", "M", "P5", [
            ("P51G", "Bruttoanlageinvestitionen (P.51g)", "M", "P51G", [], None),
            ("P52_P53", "Vorratsveränderungen und Wertsachen (P.52, P.53)", "M", "P52_P53", [], None)], "übrige Bruttoinvestitionen"),
        ("NP", "Nettozugang an nichtproduzierten Vermögensgütern (NP)", "M", "NP", [], None),
    ], None),
    ("STP", "Gezahlte Steuern (D.29, D.5)", None, None, [
        ("D29P", "Sonstige Produktionsabgaben (D.29)", "M", "D29PAY", [], None),
        ("D5P", "Einkommen- und Vermögensteuern (D.5)", "M", "D5PAY", [], None)], None),
    ("D8", "Zunahme betrieblicher Versorgungsansprüche (D.8)", "M", "D8", [], None),
]


def esvg_baum(spec, land, eu, ds, tol, baum, werte, eltern=None, quellen_genutzt=None):
    """Baut rekursiv den ESVG-Baum; liefert Werte je Jahr des Teilbaums. Blätter landen in `werte`."""
    sum_alle = {j: 0.0 for j in JAHRE}
    for (id_, name, q, code, kinder, restname) in spec:
        eigen = {j: (eu.wert(q, land, code, j) if q else None) for j in JAHRE}
        hinweis = None
        # Kinder probeweise berechnen
        unter_baum, unter_werte = Baum(), {}
        if kinder:
            kw = esvg_baum(kinder, land, eu, ds, tol, unter_baum, unter_werte, id_, quellen_genutzt)
            if q is None:
                eigen = kw
            rest = {j: (eigen[j] - kw[j]) if (eigen[j] is not None and kw[j] is not None) else None for j in JAHRE}
            fehlend = any(eigen[j] is None for j in JAHRE)
            if not unter_werte:  # keine Unterposition mit Werten → Knoten bleibt Blatt
                kinder = []
                fehlend = True
            neg = [j for j in JAHRE if rest[j] is not None and rest[j] < -tol]
            neg_blatt = [k["id"] for k in unter_baum.knoten if k["id"] in unter_werte and any((unter_werte[k["id"]].get(j) or 0) < -tol for j in JAHRE)]
            if not kinder:
                pass
            elif fehlend or neg or neg_blatt:
                grund = ("Wert fehlt in der Quelle" if fehlend else
                         f"Einzelwerte übersteigen die Summe in S.13 ({', '.join(f'{j}: {rest[j]:.1f}' for j in neg)} Mio. €)" if neg else
                         "negative Einzelwerte (im Flussdiagramm nicht darstellbar)")
                hinweis = f"Keine Aufgliederung: {grund}."
                PRUEF.append([ds, f"{id_}: Aufgliederung entfällt – {grund}", "", "", "", "ok"])
                kinder = []
            else:
                baum.add(id_, name, eltern, code=code if q else None, quelle=("EU_MAIN" if q == "M" else "EU_TAX") if q else None)
                for k in unter_baum.knoten:
                    baum.knoten.append(k)
                    baum.ix[k["id"]] = k
                werte.update(unter_werte)
                if any(abs(rest[j]) > tol for j in JAHRE if rest[j] is not None):
                    rid = id_ + "_REST"
                    baum.add(rid, restname or f"übrige ({id_})", id_, rest=True,
                             hinweis=f"Differenz aus Originalwerten: {name} abzüglich der ausgewiesenen Unterpositionen.")
                    werte[rid] = {j: max(rest[j], 0.0) for j in JAHRE if rest[j] is not None}
                for j in JAHRE:
                    sum_alle[j] += eigen[j] or 0.0
                continue
        if all(eigen[j] is None for j in JAHRE):
            PRUEF.append([ds, f"{id_}: in der Quelle ohne Wert – Position entfällt (Betrag in „übrige“ der übergeordneten Position)", "", "", "", "ok"])
            continue
        if all(abs(eigen[j] or 0.0) < 1e-6 for j in JAHRE):
            continue  # in allen Jahren null
        if any(eigen[j] is None for j in JAHRE):
            hinweis = (hinweis or "") + f" Für {', '.join(j for j in JAHRE if eigen[j] is None)} kein Wert in der Quelle."
        baum.add(id_, name, eltern, code=code if q else None, quelle=("EU_MAIN" if q == "M" else "EU_TAX") if q else None,
                 hinweis=hinweis.strip() if hinweis else None)
        werte[id_] = {j: eigen[j] for j in JAHRE if eigen[j] is not None}
        for j in JAHRE:
            sum_alle[j] += eigen[j] or 0.0
    return sum_alle


COFOG_ABT = {"01": "Allgemeine öffentliche Verwaltung", "02": "Verteidigung", "03": "Öffentliche Ordnung und Sicherheit",
             "04": "Wirtschaftliche Angelegenheiten", "05": "Umweltschutz", "06": "Wohnungswesen und kommunale Einrichtungen",
             "07": "Gesundheitswesen", "08": "Freizeitgestaltung, Sport, Kultur und Religion", "09": "Bildungswesen", "10": "Soziale Sicherung"}


def cofog_at(deg):
    ws = openpyxl.load_workbook(lies(deg / "Zwischen" / "Staat" / "Staatsausgaben_nach_Aufgabenbereichen_Gruppen_und_Abteilungen_2022-2025_Sept2026.xlsx"), data_only=True).active
    z = [list(r) for r in ws.iter_rows(values_only=True)]
    kopf = next(r for r in z if r[0] and str(r[0]).startswith("COFOG"))
    sp = {str(int(float(v))): i for i, v in enumerate(kopf) if isinstance(v, (int, float)) or (isinstance(v, str) and v.strip().isdigit())}
    w, namen = {}, {}
    for r in z:
        if not r[0]:
            continue
        code = str(r[0]).strip().rstrip(".")
        if re.fullmatch(r"\d\d(\.\d)?", code) or code == "Staatsausgaben insgesamt":
            c = "TOTAL" if code == "Staatsausgaben insgesamt" else code
            namen[c] = str(r[1] or "").strip()
            for j in JAHRE:
                v = r[sp[j]]
                w[(c, j)] = 0.0 if v in ("-", None) else float(v)
    return w, namen


@functools.lru_cache(None)
def cofog_namen(deg):
    """deutsche Namen der COFOG-Gruppen aus der Tabelle von Statistik Austria"""
    global JAHRE
    merk, JAHRE = JAHRE, ["2025"]
    try:
        return cofog_at(deg)[1]
    finally:
        JAHRE = merk


def cofog_de(deg):
    w, namen = {}, {}
    with open(lies(deg / "Original" / "Staat" / "DE" / "81000-0413_Ausgaben_des_Staates_COFOG_2021-2025.csv"), encoding="utf-8") as fh:
        zeilen = [z for z in fh if not z.startswith("#")]
    r = csv.reader(zeilen, delimiter=";")
    kopf = next(r)
    for z in r:
        code = z[0].replace("COFOG-", "")
        code = "TOTAL" if code == "Insgesamt" else (code[:2] + ("." + code[2:] if len(code) > 2 else ""))
        namen[code] = z[1]
        for j in JAHRE:
            v = z[kopf.index(j)].rstrip("p").replace(".", "").replace(",", ".")
            w[(code, j)] = round(float(v or 0) * 1000, 3)
    return w, namen


def staat(land, eu, deg, bip, vgr_eu=None, national=None, mit_cofog=True):
    ds = f"{land}-staat"
    tol = 0.2 if land == "AT" else 1.0
    national = land in bau_eu.NATIONAL if national is None else national
    dims = {}
    # Einnahmen
    be, we = Baum(), {}
    esvg_baum(EIN_SPEC, land, eu, ds, tol, be, we)
    be.ordne()
    tr = {j: eu.wert("M", land, "TR", j) for j in JAHRE}
    if not national:  # ohne Gesamteinnahmen wäre die Einnahmenseite unvollständig (Dänemark): Jahr bleibt leer
        we = {k: {j: x for j, x in v.items() if tr[j] is not None} for k, v in we.items()}
    te = {j: eu.wert("M", land, "TE", j) for j in JAHRE}
    b9 = {j: eu.wert("M", land, "B9", j) for j in JAHRE}
    for j in JAHRE:
        if tr[j] is None and not national:
            continue
        pruefe(ds, f"{j}: Summe der Einnahmenblätter = Gesamteinnahmen TR (Eurostat)", tr[j], sum(v.get(j, 0) for v in we.values()), tol * 2)
        pruefe(ds, f"{j}: Finanzierungssaldo B.9 = TR − TE", b9[j], tr[j] - te[j], tol)
    # Ausgaben nach Art
    ba, wa = Baum(), {}
    esvg_baum(AUS_SPEC, land, eu, ds, tol, ba, wa)
    ba.ordne()
    for j in JAHRE:
        pruefe(ds, f"{j}: Summe der Ausgabenarten (ESVG) = Gesamtausgaben TE", te[j], sum(v.get(j, 0) for v in wa.values()), tol * 3)
    # COFOG (national)
    if national:
        cof, namen = cofog_at(deg) if land == "AT" else cofog_de(deg)
        cjahre = JAHRE
        cquelle = "SA_COFOG" if land == "AT" else "DESTATIS_COFOG"
    else:
        cof, namen = bau_eu.cofog(eu, land, JAHRE), {}
        cjahre = [j for j in JAHRE if mit_cofog and all((f"{i:02d}", j) in cof for i in range(1, 11))]
        cquelle = "EU_EXP"
    at_namen = namen if land == "AT" and national else cofog_namen(deg)
    bc, wc = Baum(), {}
    for a in sorted(COFOG_ABT):
        bc.add("C" + a, f"{COFOG_ABT[a]} ({a})", code=f"COFOG {a}", quelle=cquelle)
        gruppen = sorted({c for (c, _) in cof if c.startswith(a + ".") and len(c) == 4})
        # Eurostat: Gruppen nur, wenn sie für alle Jahre vorliegen und keine negativ ist
        if not national and any(cof.get((g, j), -1) < 0 for g in gruppen for j in cjahre):
            gruppen = []
            bc.ix["C" + a]["hinweis"] = en("Keine Aufgliederung in Gruppen: bei Eurostat unvollständig oder mit negativen Einzelwerten.",
                                           "No breakdown into groups: incomplete at Eurostat or with negative individual values.")
        if not national and not gruppen:
            wc["C" + a] = {j: max(cof[(a, j)], 0.0) for j in cjahre}
        summe_g = {j: sum(cof[(g, j)] for g in gruppen) if gruppen else cof[(a, j)] for j in cjahre}
        for j in cjahre:
            pruefe(ds, f"{j}: COFOG {a} = Summe der Gruppen", cof[(a, j)], summe_g[j], 0.5 if land == "AT" else 3.5)
        for g in gruppen:
            if all(abs(cof[(g, j)]) < 1e-9 for j in cjahre):
                continue
            if any(cof[(g, j)] < 0 for j in cjahre):
                raise SystemExit(f"negativer COFOG-Wert {land} {g}")
            nm = at_namen.get(g) or namen.get(g) or g
            bc.add("C" + g, f"{nm} ({g})", "C" + a, code=f"COFOG {g}")
            wc["C" + g] = {j: cof[(g, j)] for j in cjahre}
        rest = {j: cof[(a, j)] - summe_g[j] for j in cjahre}
        if any(abs(rest[j]) > 0.5 for j in cjahre):  # Rundung der Gruppen (Destatis: drei Nachkommastellen in Mrd. €)
            bc.add("C" + a + "_REST", f"Rundungsdifferenz ({a})", "C" + a, rest=True, hinweis="Abteilung minus Summe der Gruppen (Rundung der Originaltabelle).")
            wc["C" + a + "_REST"] = {j: max(rest[j], 0.0) for j in cjahre}
    if not national:
        for j in cjahre:
            pruefe(ds, f"{j}: COFOG insgesamt (Eurostat) = TE", te[j], cof[("TOTAL", j)], 1.0)
            pruefe(ds, f"{j}: COFOG-Blätter = TE", te[j], sum(v.get(j, 0) for v in wc.values()), 4.0)
            pruefe(ds, f"{j}: COFOG-Blätter = COFOG insgesamt", cof[("TOTAL", j)], sum(v.get(j, 0) for v in wc.values()), 4.0)
    for j in JAHRE if national else []:
        pruefe(ds, f"{j}: COFOG insgesamt (national) = Summe der Abteilungen", cof[("TOTAL", j)], sum(cof[(f"{i:02d}", j)] for i in range(1, 11)), 0.5 if land == "AT" else 2.0)
        pruefe(ds, f"{j}: COFOG insgesamt (national) = TE (Eurostat)", te[j], cof[("TOTAL", j)], 0.5 if land == "AT" else 1.0)
        pruefe(ds, f"{j}: COFOG-Blätter = TE", te[j], sum(v.get(j, 0) for v in wc.values()), 0.6 if land == "AT" else 4.0)
        ex = eu.wert("X", land, "TOTAL", j)
        if ex is not None:  # anderer Datenstand als gov_10a_main → nur Hinweis
            PRUEF.append([ds, f"{j}: Hinweis – Eurostat gov_10a_exp TOTAL (älterer Datenstand) gegenüber TE", f"{te[j]:.3f}", f"{ex:.3f}", f"{ex - te[j]:.3f}", "Hinweis"])
    # Gegenproben Statistik Austria (nur AT)
    if land == "AT":
        ws = openpyxl.load_workbook(lies(deg / "Zwischen" / "Staat" / "Struktur_der_Einnahmen_und_Ausgaben_des_Staates_konsolidiert_Jahresdaten_20260930.xlsx"), data_only=True).active
        z = [list(r) for r in ws.iter_rows(values_only=True)]
        kopf = next(r for r in z if r[0] == "Code")
        sp = {str(int(float(v))): i for i, v in enumerate(kopf) if isinstance(v, (int, float)) or (isinstance(v, str) and v.strip().isdigit())}
        se = next(r for r in z if r[1] == "Summe Einnahmen")
        sa = next(r for r in z if r[1] == "Summe Ausgaben")
        for j in JAHRE:
            if j in sp:
                pruefe(ds, f"{j}: Statistik Austria Summe Einnahmen = Eurostat TR", tr[j], float(se[sp[j]]), 1.0)
                pruefe(ds, f"{j}: Statistik Austria Summe Ausgaben = Eurostat TE", te[j], float(sa[sp[j]]), 1.0)
    staat_baum = Baum()
    staat_baum.add("S13", "Staat (S.13)", code="S.13", hinweis="Gesamtstaat: Bund, Länder, Gemeinden und Sozialversicherung, konsolidiert.")
    dims = {
        "ein": dict(name="Einnahmen", kurz="Einnahmen", seite="links", knoten=be.knoten, offen=["STEUERN"]),
        "staat": dict(name="Staat", kurz="Staat", seite="mitte", knoten=staat_baum.knoten),
        "cofog": dict(name="Aufgabenbereiche (COFOG)", kurz="Aufgaben", seite="rechts", knoten=bc.knoten),
        "ausart": dict(name="Ausgabenarten (ESVG)", kurz="Ausgabenart", seite="rechts", knoten=ba.knoten, offen=["SOZ"]),
    }
    fakten = [
        fakt("ein_staat", ["ein", "staat"], ["EU_MAIN", "EU_TAX"], {(k, "S13"): v for k, v in we.items()}),
        fakt("staat_cofog", ["staat", "cofog"], [cquelle], {("S13", k): v for k, v in wc.items()}),
        fakt("staat_ausart", ["staat", "ausart"], ["EU_MAIN"], {("S13", k): v for k, v in wa.items()}),
    ]
    status = vgr_eu.jahr_status(land) if vgr_eu else {"AT": {"2023": "endgültig", "2024": "endgültig", "2025": "vorläufig"},
              "DE": {"2023": "vorläufig", "2024": "vorläufig", "2025": "vorläufig"}}[land]
    return dict(
        id=ds, land=land, bereich="staat", titel="Gesamtstaat (S.13, ESVG 2010)", einheit="Mio. €",
        jahrStatus=status, dims=dims, fakten=fakten,
        ketten=[
            dict(id="cofog", name="Einnahmen → Staat → Aufgabenbereiche", dims=["ein", "staat", "cofog"], bilanz="staat", legende=dict(ein=en("Einnahmen nach Art", "Revenue by type"))),
            dict(id="esvg", name="Einnahmen → Staat → Ausgabenarten", dims=["ein", "staat", "ausart"], bilanz="staat", legende=dict(ein=en("Einnahmen nach Art", "Revenue by type"))),
        ],
        bilanzNamen=dict(zu="Finanzierungsdefizit (B.9)", ab="Finanzierungsüberschuss (B.9)",
                         hinweis="Differenz von Gesamtausgaben (TE) und Gesamteinnahmen (TR) = amtlicher Finanzierungssaldo B.9."),
        summen={j: dict(einnahmen=r3(tr[j]), ausgaben=r3(te[j]), saldo=r3(b9[j])) for j in JAHRE},
        summenNamen=dict(einnahmen="Gesamteinnahmen (TR)", ausgaben="Gesamtausgaben (TE)", saldo="Finanzierungssaldo (B.9)"),
        bip=bip, summenBasis="ausgaben", quellenListe=["EU_MAIN", "EU_TAX", "EU_EXP"] + ([cquelle] if national else []) + (["SA_STRUKTUR", "SA_STEUERN"] if land == "AT" else []),
        hinweise=[
            "Konsolidiert: Zahlungen zwischen Bund, Ländern, Gemeinden und Sozialversicherung sind herausgerechnet.",
            "Einzelsteuern stammen aus gov_10a_taxag; wo deren Abgrenzung (einschließlich EU-Abgaben) von S.13 abweicht, steht die Differenz als eigener Knoten oder die Aufgliederung entfällt.",
            ("Aufgabenbereiche: nationale COFOG-Tabellen; Ausgabenarten: Eurostat. Beide gliedern dieselbe Gesamtsumme TE, sind aber nicht miteinander gekreuzt." if national else
             en("Aufgabenbereiche und Ausgabenarten: Eurostat. Beide gliedern dieselbe Gesamtsumme TE, sind aber nicht miteinander gekreuzt. Aufgabenbereiche erscheinen erst, wenn Eurostat das Jahr veröffentlicht hat.",
                "Functions and types of expenditure: Eurostat. Both break down the same total TE but are not cross-tabulated. Functions appear only once Eurostat has published the year.")),
        ] + (["Deutschland: 2023–2025 laut Statistischem Bundesamt vorläufig."] if land == "DE" else ["Österreich: 2025 vorläufig (Stand 30.09.2026)."] if land == "AT" else []),
    )


# ════════════════════════════════════════ Sozialschutz: gemeinsame Bäume ════════════════════════════════════════
def sektor_baum(land):
    b = Baum()
    b.add("oeffentlich", "Öffentliche Haushalte", hinweis="Zusammenfassung der staatlichen Sektoren (Gliederungsebene der App).")
    b.add("bund", "Bund", "oeffentlich")
    b.add("laender_gemeinden", "Länder und Gemeinden", "oeffentlich")
    if land == "DE":
        b.add("laender", "Länder", "laender_gemeinden")
        b.add("gemeinden", "Gemeinden", "laender_gemeinden")
    b.add("sv", "Sozialversicherung", "oeffentlich")
    b.add("privat", "Private", hinweis="Zusammenfassung der privaten Sektoren (Gliederungsebene der App).")
    b.add("haushalte", "Private Haushalte", "privat")
    b.add("unternehmen", "Unternehmen", "privat")
    b.add("npo", "Private Organisationen ohne Erwerbszweck", "privat")
    if land == "DE":
        b.add("welt", "Übrige Welt")
    else:
        b.add("intern_sek", "Andere Sozialschutzsysteme (intern)", intern=True,
              hinweis="Einnahmen aus Zahlungen anderer Systeme; nicht additiv, standardmäßig ausgeblendet.")
    return b


FUNK_TOP = [("krankheit", "Krankheit, Gesundheit"), ("invaliditaet", "Invalidität"), ("alter", "Alter"), ("hinterbliebene", "Hinterbliebene"),
            ("familie", "Familie, Kinder"), ("arbeitslosigkeit", "Arbeitslosigkeit"), ("wohnen", "Wohnen"),
            ("ausgrenzung", "Soziale Ausgrenzung, allgemeine Lebenshilfen"), ("verwaltung", "Verwaltung"), ("sonstige", "Sonstige Ausgaben")]


def art_baum(land):
    b = Baum()
    b.add("versicherte", "Beiträge der Versicherten" if land == "DE" else "Beiträge der geschützten Personen")
    if land == "AT":
        b.add("versicherte|arbeitnehmer", "Arbeitnehmer:innen", "versicherte")
        b.add("versicherte|selbstaendige", "Selbständige", "versicherte")
        b.add("versicherte|rentner", "Pensionist:innen und andere", "versicherte")
    else:
        b.add("versicherte|arbeitnehmer", "Arbeitnehmer:innen", "versicherte")
        b.add("versicherte|selbstaendige", "Selbständige", "versicherte")
        b.add("versicherte|eigen", "Eigenbeiträge von Empfänger:innen sozialer Leistungen", "versicherte")
        b.add("versicherte|uebrige", "Übrige", "versicherte")
    b.add("arbeitgeber", "Sozialbeiträge der Arbeitgeber")
    b.add("ag_tats", "Tatsächliche Beiträge", "arbeitgeber")
    b.add("ag_unterst", "Unterstellte Beiträge", "arbeitgeber",
          hinweis="Leistungen, die Arbeitgeber direkt erbringen (z. B. Beamtenversorgung, Entgeltfortzahlung).")
    b.add("steuer", "Steuermittel (Staatszuschüsse)" if land == "AT" else "Zuschüsse des Staates",
          hinweis="Mittel aus den Haushalten der Gebietskörperschaften.")
    b.add("sonstige", "Sonstige Einnahmen")
    if land == "AT":
        b.add("sonstige|besitz", "Besitzeinkommen", "sonstige")
        b.add("sonstige|sonst", "Sonstige", "sonstige")
    b.add("intern", "Zahlungen anderer Systeme (intern)", intern=True, hinweis="Nicht additiv; standardmäßig ausgeblendet.")
    return b


# ════════════════════════════════════════ Sozialschutz Österreich ════════════════════════════════════════
def csv_dict(pfad):
    with open(lies(pfad), encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh, delimiter=";"))


def at_tabellen(deg):
    t1 = openpyxl.load_workbook(lies(deg / "Zwischen" / "AT" / "1_Sozialquote_Sozialausgaben_1990-2025v.xlsx"), data_only=True).active
    aus, bip = {}, {}
    for r in t1.iter_rows(values_only=True):
        if str(r[0]).strip() in JAHRE:
            aus[str(r[0]).strip()] = float(r[2])
            bip[str(r[0]).strip()] = float(r[4])
    t6 = openpyxl.load_workbook(lies(deg / "Zwischen" / "AT" / "6_Finanzierung_1990-2024.xlsx"), data_only=True).active
    jz = [r for r in t6.iter_rows(values_only=True) if isinstance(r[0], (int, float)) or (isinstance(r[0], str) and r[0].strip().isdigit())]
    # Original: letzte Zeile (2024) ist als „2023“ beschriftet → maßgeblich die Reihenfolge
    ein = {}
    for j, r in zip(("2023", "2024"), jz[-2:]):
        ein[j] = dict(insgesamt=float(r[1]), arbeitgeber=float(r[2]), versicherte=float(r[3]), arbeitnehmer=float(r[4]),
                      selbstaendige=float(r[5]), rentner=float(r[6]), steuer=float(r[7]), sonstige=float(r[8]), transfers=float(r[9]))
    return aus, ein, bip


AT_FUNK = {"Krankheit / Gesundheitsversorgung": "krankheit", "Invalidität / Gebrechen": "invaliditaet", "Alter": "alter",
           "Hinterbliebene": "hinterbliebene", "Familie / Kinder": "familie", "Arbeitslosigkeit": "arbeitslosigkeit", "Wohnen": "wohnen",
           "Soziale Ausgrenzung": "ausgrenzung", "Verwaltung": "verwaltung", "Sonstige Ausgaben": "sonstige", "intern (Transfer)": "intern"}
AT_SEKTOR = {"Private Haushalte": "haushalte", "Unternehmen (Kapitalgesellschaften)": "unternehmen", "Bund": "bund",
             "Länder und Gemeinden": "laender_gemeinden", "Sozialversicherung": "sv", "Private Organisationen ohne Erwerbszweck": "npo", "": "intern_sek"}


def leistungskategorie(verb):
    m = re.search(r'"([^"]+)"', verb)
    if m:
        return m.group(1).strip()
    v = verb.strip().strip('"')
    v = re.sub(r"^Funktion [^:]+:\s*", "", v)
    return v.split(",")[0].strip() or "ohne Angabe"


def sozial_at(deg):
    ds = "AT-sozial"
    tol = 1.0  # Summe aus rund 100 bzw. 220 Einzelwerten mit je 0,1 Mio. € Rundung
    aus_amtl, ein_amtl, bip = at_tabellen(deg)
    erg = deg / "Ergebnisse"
    E = csv_dict(erg / "AT_einnahmen_systeme_detail_2022-2024.csv")
    A = csv_dict(erg / "AT_ausgaben_systeme_detail_2023-2025v.csv")
    # Systeme
    bs = Baum()
    gruppen = {}
    for r in sorted(A + E, key=lambda r: int(r["System_Nr"])):
        g = r["Gruppe"].strip()
        if g not in gruppen:
            gruppen[g] = "G_" + slug(g)
            bs.add(gruppen[g], g)
        bs.add(f"S{int(r['System_Nr']):02d}", f"{r['System'].strip()} ({int(r['System_Nr']):02d})", gruppen[g])
    bs.ordne()
    # Einnahmenarten mit Finanzierungsquelle als dritte Ebene
    ba = art_baum("AT")
    zeilen_e = defaultdict(lambda: defaultdict(float))
    for r in E:
        art, unter = r["Einnahmenart"].strip(), r["Unterart"].strip()
        quelle = re.sub(r"\s+", " ", r["Finanzierungsquelle"].replace("-\n", "").strip())
        if art == "Beiträge der Versicherten":
            p = "versicherte|" + {"Arbeitnehmer": "arbeitnehmer", "Selbständige": "selbstaendige", "Rentner und andere": "rentner"}[unter]
        elif art == "Arbeitgeberbeiträge, tatsächlich":
            p = "ag_tats"
        elif art == "Arbeitgeberbeiträge, unterstellt":
            p = "ag_unterst"
        elif art == "Steuermittel (Staatszuschüsse)":
            p = "steuer"
        elif art == "Sonstige Einnahmen":
            p = "sonstige|" + ("besitz" if unter == "Besitzeinkommen" else "sonst")
        elif art == "intern (Transfer)":
            p = "intern|" + slug(unter)
            ba.add(p, unter, "intern", intern=True)
        else:
            raise SystemExit(f"unbekannte Einnahmenart {art}")
        blatt = f"{p}|{slug(quelle)}"
        ba.add(blatt, quelle, p, intern=p.startswith("intern") or None, hinweis="Finanzierungsquelle laut ESSOSS-Systemblatt.")
        sek = AT_SEKTOR[r["Sektor"].strip()]
        sysid = f"S{int(r['System_Nr']):02d}"
        for j in ("2023", "2024"):
            zeilen_e[(sek, blatt, sysid, "SOS")][j] += zahl(r[j]) if "," in r[j] else float(r[j] or 0)
    ba.ordne()
    # Funktionen → Leistungskategorie → Leistung
    bf = Baum()
    for fid, nm in FUNK_TOP:
        bf.add(fid, nm)
    bf.add("intern", "Zahlungen an andere Systeme (intern)", intern=True, hinweis="Nicht additiv; standardmäßig ausgeblendet.")
    namen_zahl = defaultdict(int)
    for r in A:
        namen_zahl[r["Leistung"].strip()] += 1
    zeilen_a = defaultdict(lambda: defaultdict(float))
    zaehler = defaultdict(int)
    for r in A:
        werte = {j: zahl(r[jj]) for j, jj in (("2023", "2023"), ("2024", "2024"), ("2025", "2025v"))}
        if all(abs(v) < 1e-9 for v in werte.values()):
            continue
        fid = AT_FUNK[r["Funktion"].strip()]
        kat = leistungskategorie(r["ESSOSS_Verbuchung"])
        if fid == "intern":
            kat = kat.replace("Übertragungen an andere Systeme - ", "")
        kid = f"{fid}|{slug(kat)}"
        bf.add(kid, kat, fid, intern=fid == "intern" or None, hinweis="Leistungsart laut ESSOSS-Verbuchung.")
        sysnr = int(r["System_Nr"])
        sysid = f"S{sysnr:02d}"
        zaehler[sysid] += 1
        lid = f"L{sysnr:02d}_{zaehler[sysid]:02d}"
        leist = r["Leistung"].strip()
        name = leist if namen_zahl[leist] == 1 else f"{leist} – {r['System'].strip()}"
        bp = "mit Bedürftigkeitsprüfung" if "mit Bedürftigkeitsprüfung" in r["ESSOSS_Verbuchung"] else (
            "ohne Bedürftigkeitsprüfung" if "ohne Bedürftigkeitsprüfung" in r["ESSOSS_Verbuchung"] else None)
        bf.add(lid, name, kid, intern=fid == "intern" or None, system=r["System"].strip(), pruefung=bp)
        for j, v in werte.items():
            zeilen_a[("SOS", sysid, lid)][j] += v
    bf.ordne()
    # Gegenproben
    intern_e = {k for k in ba.ix if k.startswith("intern")} | {"intern_sek"}
    intern_f = {k["id"] for k in bf.knoten if k.get("intern")}
    for j in ("2023", "2024"):
        e = sum(v[j] for (s, a, *_), v in zeilen_e.items() if a.split("|")[0] != "intern")
        pruefe(ds, f"{j}: Einnahmen ohne interne Transfers = Statistik Austria Tab. 6 „Einnahmen insgesamt“", ein_amtl[j]["insgesamt"], e, tol)
        for art, schl in (("arbeitgeber", ("ag_tats", "ag_unterst")), ("versicherte", ("versicherte",)), ("steuer", ("steuer",)), ("sonstige", ("sonstige",))):
            ist = sum(v[j] for (s, a, *_), v in zeilen_e.items() if a.split("|")[0] in schl)
            pruefe(ds, f"{j}: Einnahmenart {art} = Tab. 6", ein_amtl[j][art], ist, tol)
        for u in ("arbeitnehmer", "selbstaendige", "rentner"):
            ist = sum(v[j] for (s, a, *_), v in zeilen_e.items() if a.startswith(f"versicherte|{u}|"))
            pruefe(ds, f"{j}: Beiträge {u} = Tab. 6", ein_amtl[j][u], ist, tol)
        ist_t = sum(v[j] for (s, a, *_), v in zeilen_e.items() if a.split("|")[0] == "intern")
        pruefe(ds, f"{j}: interne Transfers (Einnahmenseite) = Tab. 6 „Transfers“", ein_amtl[j]["transfers"], ist_t, tol)
    for j in JAHRE:
        a = sum(v[j] for (_, s, l), v in zeilen_a.items() if l not in intern_f)
        pruefe(ds, f"{j}: Ausgaben ohne interne Transfers = Statistik Austria Tab. 1 „Sozialausgaben“", aus_amtl[j], a, tol)
    g = Baum()
    g.add("SOS", "Sozialschutz insgesamt", hinweis="Alle 30 Sozialschutzsysteme nach ESSOSS, konsolidiert.")
    summen = {}
    for j in JAHRE:
        e = ein_amtl.get(j, {}).get("insgesamt")
        summen[j] = dict(einnahmen=r3(e), ausgaben=r3(aus_amtl[j]), saldo=r3(e - aus_amtl[j]) if e is not None else None)
    return dict(
        id=ds, land="AT", bereich="sozial", titel="Sozialschutz (ESSOSS)", einheit="Mio. €",
        jahrStatus={"2023": "endgültig", "2024": "endgültig", "2025": "vorläufig, nur Ausgaben"},
        dims={
            "sektor": dict(name="Sektoren (wer zahlt)", kurz="Sektor", seite="links", knoten=sektor_baum("AT").knoten, offen=["oeffentlich", "privat"]),
            "art": dict(name="Einnahmenarten", kurz="Einnahmenart", seite="links", knoten=ba.knoten),
            "gesamt": dict(name="Sozialschutz", kurz="Gesamt", seite="mitte", knoten=g.knoten),
            "traeger": dict(name="Sozialschutzsysteme", kurz="System", seite="mitte", knoten=bs.knoten),
            "funktion": dict(name="Funktionen und Leistungen", kurz="Funktion", seite="rechts", knoten=bf.knoten),
        },
        fakten=[
            fakt("einnahmen", ["sektor", "art", "traeger", "gesamt"], ["SA_ESSOSS_EIN"], zeilen_e,
                 "Je Zeile: Sektor × Finanzierungsquelle × System. Finanzierung 2025 noch nicht veröffentlicht."),
            fakt("ausgaben", ["gesamt", "traeger", "funktion"], ["SA_ESSOSS_AUS"], zeilen_a, "Je Zeile: System × Leistung (mit Funktion)."),
        ],
        ketten=[
            dict(id="ueberblick", name="Sektoren → Sozialschutz → Funktionen", dims=["sektor", "gesamt", "funktion"], bilanz="gesamt"),
            dict(id="arten", name="Einnahmenarten → Sozialschutz → Funktionen", dims=["art", "gesamt", "funktion"], bilanz="gesamt"),
            dict(id="gesamtfluss", name="Sektoren → Einnahmenarten → Systeme → Funktionen", dims=["sektor", "art", "traeger", "funktion"], bilanz="traeger"),
            dict(id="traeger", name="Sozialschutz → Systeme → Funktionen", dims=["gesamt", "traeger", "funktion"]),
        ],
        bilanzNamen=dict(zu="Fehlbetrag bzw. Transfers von anderen Systemen", ab="Überschuss bzw. Transfers an andere Systeme",
                         hinweis="Differenz zwischen Einnahmen und Ausgaben des gezeigten Knotens. Bei einzelnen Systemen enthält sie die Zahlungen zwischen den Systemen (netto); insgesamt ist sie der Saldo der amtlichen Summen."),
        summen=summen,
        summenNamen=dict(einnahmen="Einnahmen insgesamt (Tab. 6)", ausgaben="Sozialausgaben (Tab. 1)", saldo="Saldo"),
        bip=dict(werte={j: r3(bip[j]) for j in JAHRE}, quelle="SA_TAB1"),
        quellenListe=["SA_ESSOSS_EIN", "SA_ESSOSS_AUS", "SA_TAB1", "SA_TAB6"],
        hinweise=[
            "Finanzierung 2025 ist noch nicht veröffentlicht; 2025 zeigt nur die Ausgabenseite.",
            "Konsolidiert: Zahlungen zwischen den Systemen sind als „intern“ markiert und standardmäßig ausgeblendet. In den Originaltabellen sind sie auf Zahler- und Empfängerseite nicht deckungsgleich.",
            "Sektoren: „Öffentliche Haushalte“ und „Private“ sind eine Gliederungsebene der App, keine amtliche Kategorie.",
        ],
    )


def sozial_at_lang(deg, ess):
    """Österreich vor 2023: Statistik Austria, Tabellen 1, 2 und 6 (nach Einnahmenarten und Funktionen, ohne Systeme)."""
    ds, j = "AT-sozial", JAHRE[0]
    tol = 1.0
    zw = deg / "Zwischen" / "AT"

    def zeile(datei, jahr):
        ws = openpyxl.load_workbook(lies(zw / datei), data_only=True, read_only=True).active
        return next([x for x in r if x is not None] for r in ws.iter_rows(values_only=True) if r and str(r[0]).strip() == jahr)
    t1, t2, t6 = zeile("1_Sozialquote_Sozialausgaben_1990-2025v.xlsx", j), zeile("2_Ausgaben_Funktionen_1990-2025v.xlsx", j), zeile("6_Finanzierung_1990-2024.xlsx", j)
    gesamt, bip = float(t1[2]), float(t1[4])
    z6 = [float(x) for x in t6[1:]]   # insgesamt, Arbeitgeber, Versicherte, Arbeitnehmer, Selbständige, Pensionisten, Steuermittel, Sonstige, Transfers
    fk = [float(x) for x in t2[1:]]   # insgesamt, 8 Funktionen; Wohnen und Ausgrenzung gemeinsam
    ba = art_baum("AT")
    ein = {("versicherte|arbeitnehmer", "SOS"): {j: z6[3]}, ("versicherte|selbstaendige", "SOS"): {j: z6[4]}, ("versicherte|rentner", "SOS"): {j: z6[5]},
           ("arbeitgeber", "SOS"): {j: z6[1]}, ("steuer", "SOS"): {j: z6[6]}, ("sonstige", "SOS"): {j: z6[7]}}
    bf, aus = Baum(), {}
    namen = dict(FUNK_TOP)
    for fid, v in zip(("krankheit", "invaliditaet", "alter", "hinterbliebene", "familie", "arbeitslosigkeit"), fk[1:7]):
        bf.add(fid, namen[fid])
        aus[("SOS", fid)] = {j: v}
    bf.add("wohnen_ausgrenzung", en("Wohnen und soziale Ausgrenzung", "Housing and social exclusion"),
           hinweis=en("Die lange Reihe von Statistik Austria weist beide Funktionen nur gemeinsam aus.", "Statistics Austria's long series publishes the two functions only combined."))
    aus[("SOS", "wohnen_ausgrenzung")] = {j: fk[7]}
    rest = gesamt - fk[0]
    if rest < 0:
        raise SystemExit(f"AT-sozial {j}: Leistungen über den Sozialausgaben")
    bf.add("verwaltung_sonstige", en("Verwaltung und sonstige Ausgaben", "Administration and other expenditure"), rest=True,
           hinweis=en("Differenz aus Originalwerten: Sozialausgaben (Tabelle 1) abzüglich Sozialleistungen (Tabelle 2).",
                      "Difference between original values: social expenditure (table 1) less social benefits (table 2)."))
    aus[("SOS", "verwaltung_sonstige")] = {j: rest}
    pruefe(ds, f"{j}: Statistik Austria Tab. 6: Summe der Einnahmenarten = Einnahmen insgesamt", z6[0], sum(v[j] for v in ein.values()), tol)
    pruefe(ds, f"{j}: Statistik Austria Tab. 2: Summe der Funktionen = Sozialleistungen", fk[0], sum(fk[1:8]), tol)
    ex = ess.wert("spr_exp_type", "AT", "TOTAL", j)
    if ex is not None:
        # Vergleich zweier Veröffentlichungen: Die nationale Tabelle gilt, der Abstand steht als Hinweis im Protokoll
        PRUEF.append([ds, f"{j}: Hinweis – Statistik Austria Tab. 1 „Sozialausgaben“ gegenüber ESSPROS (Eurostat)", f"{gesamt:.3f}", f"{ex:.3f}", f"{ex - gesamt:.3f}",
                      "ok" if abs(ex - gesamt) <= tol else "Hinweis"])
    g = Baum()
    g.add("SOS", "Sozialschutz insgesamt")
    return dict(
        id=ds, land="AT", bereich="sozial", jahrStatus={j: "endgültig"},
        dims={"art": dict(knoten=ba.knoten), "gesamt": dict(knoten=g.knoten), "funktion": dict(knoten=bf.knoten)},
        fakten=[fakt("einnahmen_lang", ["art", "gesamt"], ["SA_TAB6"], ein, "Ohne Aufteilung auf Sektoren und Systeme."),
                fakt("ausgaben_lang", ["gesamt", "funktion"], ["SA_TAB2", "SA_TAB1"], aus)],
        ketten=[], summen={j: dict(einnahmen=r3(z6[0]), ausgaben=r3(gesamt), saldo=r3(z6[0] - gesamt))},
        bip=dict(werte={j: r3(bip)}), quellenListe=["SA_TAB1", "SA_TAB2", "SA_TAB6"])


# ════════════════════════════════════════ Sozialbudget Deutschland ════════════════════════════════════════
def de_csv(deg, name):
    with open(lies(deg / "Original" / "DE" / f"{name}.csv"), encoding="latin-1") as fh:
        return list(csv.reader(fh, delimiter=";"))


DE_SEKTOR = {"Unternehmen": "unternehmen", "Bund": "bund", "Länder": "laender", "Gemeinden": "gemeinden", "Sozialversicherung": "sv",
             "Private Organisationen": "npo", "Private Haushalte": "haushalte", "Übrige Welt": "welt"}
DE_FUNK = {"Krankheit": "krankheit", "Invalidität": "invaliditaet", "Alter": "alter", "Hinterbliebene": "hinterbliebene",
           "Kinder": "familie|kinder", "Ehegatten": "familie|ehegatten", "Mutterschaft": "familie|mutterschaft",
           "Arbeitslosigkeit": "arbeitslosigkeit", "Wohnen": "wohnen", "Allgemeine Lebenshilfen": "ausgrenzung",
           "Verwaltungsausgaben": "verwaltung", "Sonstige Ausgaben": "sonstige"}


# Kreuztabellen 2023: Dateinamen aus dem Sozialbudget 2024 (III-1 heißt dort irreführend „…arten-und-funktionen…“)
DE_KREUZ = {
    "III-1": ("leistungen-und-finanzierung-nach-arten-und-institutionen-im-jahr-{j}", "leistungen-und-finanzierung-nach-arten-und-funktionen-2023-stand-5-25"),
    "III-2": ("leistungen-nach-funktionen-und-institutionen-im-jahr-{j}", "leistungen-nach-funktionen-und-institutionen-im-jahr-2023-stand-5-2025"),
    "III-3": ("finanzierung-nach-quellen-und-institutionen-im-jahr-{j}", "finanzierung-nach-quellen-und-institutionen-im-jahr-2023-stand-5-2025"),
    "III-4": ("leistungen-nach-arten-und-funktionen-im-jahr-{j}", "leistungen-nach-arten-und-funktionen-im-jahr-2023-stand-5-2025"),
    "III-5": ("finanzierung-nach-arten-und-quellen-im-jahr-{j}", "finanzierung-nach-arten-und-quellen-im-jahr-2023-stand-5-2025"),
}


def de_kreuz(deg, tabelle, j):
    """Kreuztabelle eines Jahres; prüft Tabellennummer und Jahr im Dateikopf."""
    z = de_csv(deg, DE_KREUZ[tabelle][1] if j == "2023" else DE_KREUZ[tabelle][0].format(j=j))
    if z[2][0].strip() != f"Tabelle {tabelle}" or z[3][1].strip().rstrip("ps") != j:
        raise SystemExit(f"Falsche Datei für {tabelle} {j}: {z[2][0]} {z[3][1]}")
    return z


def sozial_de(deg, nur_rand=False):
    """nur_rand: nur Tabelle I-2 (ab 1992); Kreuztabellen gibt es erst ab 2023."""
    ds = "DE-sozial"
    tol = 3.5
    # Bäume
    bt = Baum()
    r3_ = de_csv(deg, "finanzierung-nach-quellen-und-institutionen-im-jahr-2024")
    for row in r3_:
        if row and row[0].strip().isdigit() and row[0].strip() != "0":
            n = row[0].strip()
            bt.add("T" + n, row[1].strip(), "T" + n[0] if len(n) == 2 else None)
    bt.ordne()
    bf = Baum()
    for fid, nm in FUNK_TOP:
        bf.add(fid, nm)
        if fid == "familie":
            bf.add("familie|kinder", "Kinder", "familie")
            bf.add("familie|ehegatten", "Ehegatten", "familie")
            bf.add("familie|mutterschaft", "Mutterschaft", "familie")
    bl = Baum()
    bl.add("sozschutz", "Sozialschutzleistungen")
    bl.add("einkommen", "Einkommensleistungen", "sozschutz")
    bl.add("einkommen|periodisch", "Periodische Einkommensleistungen", "einkommen")
    bl.add("einkommen|einmalig", "Einmalige Einkommensleistungen", "einkommen")
    bl.add("sach", "Sachleistungen", "sozschutz")
    bl.add("verwaltung", "Verwaltungsausgaben")
    bl.add("sonstige", "Sonstige Ausgaben")
    bl.add("intern", "Zahlungen an andere Institutionen (intern)", intern=True, hinweis="Nicht additiv; standardmäßig ausgeblendet.")
    bl.add("intern|beitr", "Beiträge des Staates an die Sozialversicherung", "intern", intern=True)
    bl.add("intern|verr", "Verrechnungen", "intern", intern=True)
    ba = art_baum("DE")
    ba.add("intern|beitr", "Sozialbeiträge des Staates", "intern", intern=True)
    ba.add("intern|verr", "Verrechnungen", "intern", intern=True)
    ba.ordne()
    g = Baum()
    g.add("SB", "Sozialbudget insgesamt")

    F = {k: defaultdict(lambda: defaultdict(float)) for k in ("qa", "ai", "qi", "if", "il", "lf", "lg", "qg", "ag", "gf", "gl")}
    summen = {}
    # I-2: Randsummen 2023–2025
    i2 = de_csv(deg, "sozialbudget-insgesamt-leistungen-finanzierung-1992-2025")
    kopf = next(r for r in i2 if any(c.strip() == "2024p" for c in r))
    sp = {j: [k for k, c in enumerate(kopf) if c.strip().rstrip("ps") == j][0] for j in JAHRE}
    abschnitt, gesehen = None, set()
    marg = defaultdict(dict)
    for r in i2:
        a0, a1 = (r[0] if r else "").strip(), (r[1] if len(r) > 1 else "").strip()
        if a0.startswith("Sozialbudget 2025 - Struktur"):
            break
        if a0.endswith("in Millionen Euro"):
            abschnitt = a0.replace(" in Millionen Euro", "").replace(" 1)", "")
            for j in JAHRE:
                marg[abschnitt]["__insg__" + j] = zahl(r[sp[j]])
            continue
        lab = (a1 or a0).replace("- ", "").strip()
        if abschnitt and lab and len(r) > max(sp.values()):
            for j in JAHRE:
                marg[abschnitt][(lab, j)] = zahl(r[sp[j]])
    LA, FA, LF, FQ = "Leistungen nach Arten", "Finanzierung nach Arten", "Leistungen nach Funktionen", "Finanzierung nach Quellen"
    for j in JAHRE:
        m = marg
        for lab, sid in DE_SEKTOR.items():
            F["qg"][(sid, "SB")][j] = m[FQ][(lab, j)]
        art_i2 = {"Arbeitnehmerinnen u. Arbeitnehmer": "versicherte|arbeitnehmer", "Selbständige": "versicherte|selbstaendige",
                  "Eigenbeiträge v. Empf. soz. Leist.": "versicherte|eigen", "Übrige": "versicherte|uebrige",
                  "Tatsächliche Beiträge": "ag_tats", "Unterstellte Beiträge": "ag_unterst", "Zuschüsse des Staates": "steuer", "Sonstige Einnahmen": "sonstige"}
        for lab, aid in art_i2.items():
            F["ag"][(aid, "SB")][j] = m[FA][(lab, j)]
        for lab, fid in DE_FUNK.items():
            if lab in ("Verwaltungsausgaben", "Sonstige Ausgaben"):
                F["gf"][("SB", fid)][j] = m[LA][(lab, j)]
            else:
                F["gf"][("SB", fid)][j] = m[LF][(lab, j)]
        for lab, lid in (("Period. Einkommensleistungen", "einkommen|periodisch"), ("Einmalige Einkommensleistungen", "einkommen|einmalig"),
                         ("Sachleistungen", "sach"), ("Verwaltungsausgaben", "verwaltung"), ("Sonstige Ausgaben", "sonstige")):
            F["gl"][("SB", lid)][j] = m[LA][(lab, j)]
        fin, lei = m[FA]["__insg__" + j], m[LA]["__insg__" + j]
        saldo = m["Finanzierungssaldo"]["__insg__" + j]
        summen[j] = dict(einnahmen=fin, ausgaben=lei, saldo=saldo)
        pruefe(ds, f"{j}: I-2 Finanzierung nach Quellen = Finanzierung insgesamt", fin, sum(F["qg"][k][j] for k in F["qg"]), tol)
        pruefe(ds, f"{j}: I-2 Finanzierungsarten (Unterarten) = Finanzierung insgesamt", fin, sum(F["ag"][k][j] for k in F["ag"]), tol)
        pruefe(ds, f"{j}: I-2 Funktionen + Verwaltung + Sonstige = Leistungen insgesamt", lei, sum(F["gf"][k][j] for k in F["gf"]), tol)
        pruefe(ds, f"{j}: I-2 Leistungsarten = Leistungen insgesamt", lei, sum(F["gl"][k][j] for k in F["gl"]), tol)
        pruefe(ds, f"{j}: I-2 Finanzierungssaldo = Finanzierung − Leistungen", saldo, fin - lei, tol)
    # Kreuztabellen. 2023 stammt aus dem Sozialbudget 2024 (Stand Mai 2025) und ist älter als Tabelle I-2: Geprüft wird es gegen
    # die Summen derselben Fassung (III-1, Zeile 0); der Abstand zu I-2 steht als Hinweis im Prüfprotokoll. Beide Fassungen
    # werden nie innerhalb einer Ansicht gemischt.
    for j in [] if nur_rand else JAHRE:
        r1 = de_kreuz(deg, "III-1", j)
        t1 = {row[0].strip(): [zahl(x) for x in row[2:17]] for row in r1 if row and row[0].strip().isdigit()}
        bez = "III-1" if j == "2023" else "I-2"
        ref = dict(einnahmen=t1["0"][7], ausgaben=t1["0"][0]) if j == "2023" else summen[j]
        if j == "2023":
            for k, nm in (("einnahmen", "Finanzierung"), ("ausgaben", "Leistungen")):
                alt, neu = ref[k], summen[j][k]
                if abs(alt / neu - 1) > 0.01:
                    raise SystemExit(f"{nm} 2023: Fassungen weichen um mehr als 1 % ab")
                PRUEF.append([ds, f"{j}: Hinweis – {nm} insgesamt: Kreuztabellen (Stand Mai 2025) gegenüber I-2 (Stand Mai 2026)", f"{neu:.3f}", f"{alt:.3f}", f"{alt - neu:.3f}", "Hinweis"])
        r5 = de_kreuz(deg, "III-5", j)
        arten5 = ["versicherte|arbeitnehmer", "versicherte|selbstaendige", "versicherte|eigen", "versicherte|uebrige", "ag_tats", "ag_unterst", "steuer", "sonstige"]
        for row in r5:
            if row and row[0].strip() in DE_SEKTOR:
                v = [zahl(x) for x in row[1:10]]
                pruefe(ds, f"{j}: III-5 {row[0].strip()}: Summe der Arten = Insgesamt", v[0], sum(v[1:]), tol)
                for aid, x in zip(arten5, v[1:]):
                    F["qa"][(DE_SEKTOR[row[0].strip()], aid)][j] = x
        pruefe(ds, f"{j}: III-5 Summe = {bez} Finanzierung", ref["einnahmen"], sum(F["qa"][k][j] for k in F["qa"]), tol)
        # III-1
        # Spalten: 0 L insg, 1 Eink, 2 Sach, 3 Beitr. d. Staates (L), 4 Verw, 5 Sonst, 6 Verr (L), 7 F insg, 8 Versicherte, 9 AG tats,
        #          10 AG unterst, 11 Beitr. d. Staates (F), 12 Zuschüsse, 13 Sonstige, 14 Verr (F)
        inst = [n for n in t1 if len(n) == 2]
        for n in inst:
            v = t1[n]
            for aid, k in (("versicherte", 8), ("ag_tats", 9), ("ag_unterst", 10), ("steuer", 12), ("sonstige", 13), ("intern|beitr", 11), ("intern|verr", 14)):
                F["ai"][(aid, "T" + n)][j] = v[k]
            for lid, k in (("einkommen", 1), ("sach", 2), ("verwaltung", 4), ("sonstige", 5), ("intern|beitr", 3), ("intern|verr", 6)):
                F["il"][("T" + n, lid)][j] = v[k]
            pruefe(ds, f"{j}: III-1 Institution {n}: Leistungsarten = Leistungen insgesamt", v[0], v[1] + v[2] + v[3] + v[4] + v[5] + v[6], tol)
            pruefe(ds, f"{j}: III-1 Institution {n}: Finanzierungsarten = Finanzierung insgesamt", v[7], sum(v[8:15]), tol)
        ext_f = sum(F["ai"][k][j] for k in F["ai"] if not k[0].startswith("intern"))
        ext_l = sum(F["il"][k][j] for k in F["il"] if not k[1].startswith("intern"))
        pruefe(ds, f"{j}: III-1 Finanzierung ohne interne Zahlungen = Insgesamt", t1["0"][7], ext_f, tol)
        pruefe(ds, f"{j}: III-1 Leistungen ohne interne Zahlungen = Insgesamt", t1["0"][0], ext_l, tol)
        if j != "2023":
            pruefe(ds, f"{j}: III-1 Leistungen insgesamt = I-2", summen[j]["ausgaben"], t1["0"][0], tol)
        for aid in ("ag_tats", "ag_unterst", "steuer", "sonstige"):
            pruefe(ds, f"{j}: Art {aid}: III-1 (Institutionen) = III-5 (Quellen)", sum(F["qa"][k][j] for k in F["qa"] if k[1] == aid),
                   sum(F["ai"][k][j] for k in F["ai"] if k[0] == aid), tol)
        pruefe(ds, f"{j}: Beiträge der Versicherten: III-1 = III-5", sum(F["qa"][k][j] for k in F["qa"] if k[1].startswith("versicherte")),
               sum(F["ai"][k][j] for k in F["ai"] if k[0] == "versicherte"), tol)
        # III-3 auf Gruppenebene (konsolidiert)
        r3t = de_kreuz(deg, "III-3", j)
        kopf3 = next(r for r in r3t if len(r) > 3 and r[2].strip() == "Insgesamt")
        for row in r3t:
            if row and row[0].strip() in "123456" and len(row[0].strip()) == 1:
                for k, lab in enumerate(kopf3[3:11], start=3):
                    F["qi"][(DE_SEKTOR[lab.strip()], "T" + row[0].strip())][j] = zahl(row[k])
                ist = sum(t1[n][k] for n in inst if n[0] == row[0].strip() for k in (8, 9, 10, 12, 13))
                pruefe(ds, f"{j}: III-3 Gruppe {row[0].strip()} = III-1 ohne interne Zahlungen", zahl(row[2]), ist, tol)
        pruefe(ds, f"{j}: III-3 Summe der Gruppen = Finanzierung insgesamt", ref["einnahmen"], sum(F["qi"][k][j] for k in F["qi"]), tol)
        # III-2: Funktionen; Gruppe 1 und 2 auf Gruppenebene (konsolidiert), übrige Institutionen einzeln
        r2 = de_kreuz(deg, "III-2", j)
        k2 = r2[6]
        fn = [c.strip() for c in k2[2:]]
        idx = {f: i for i, f in enumerate(fn)}
        t2 = {row[0].strip(): [zahl(x) for x in row[2:len(k2)]] for row in r2 if row and row[0].strip().isdigit()}
        diff = {f: sum(t2[gg][idx[f]] for gg in "123456") - t2["0"][idx[f]] for f in DE_FUNK}
        sh_beitr, rest_allg = t1["66"][3], diff["Allgemeine Lebenshilfen"]
        abzug = {
            "63": {"Arbeitslosigkeit": t1["63"][3]},
            "66": {"Allgemeine Lebenshilfen": rest_allg, "Invalidität": sh_beitr - rest_allg},
            "2": {"Alter": diff["Alter"], "Hinterbliebene": diff["Hinterbliebene"], "Invalidität": diff["Invalidität"] - (sh_beitr - rest_allg)},
        }
        pruefe(ds, f"{j}: Beiträge von Bürgergeld, Sozialhilfe und Sondersystemen an die SV (III-1) = Differenz der Gruppensummen (III-2)",
               t1["63"][3] + sh_beitr + sum(t1[n][3] for n in ("21", "22", "23", "24", "25")), sum(diff.values()), 6)
        zeilen = ["1", "2"] + [n for n in inst if n[0] in "3456"]
        for n in zeilen:
            for f, fid in DE_FUNK.items():
                v = t2[n][idx[f]] - abzug.get(n, {}).get(f, 0.0)
                if v < -0.5:
                    raise SystemExit(f"negativer Funktionsfluss {n} {f} {v}")
                F["if"][("T" + n, fid)][j] = max(v, 0.0)
        for f, fid in DE_FUNK.items():
            pruefe(ds, f"{j}: III-2 Funktion {f}: konsolidierte Flüsse = Insgesamt (Zeile 0)", t2["0"][idx[f]], sum(F["if"][k][j] for k in F["if"] if k[1] == fid), tol)
        pruefe(ds, f"{j}: III-2 Sozialversicherung (Gruppe 1) = Summe der Zweige ohne interne Zahlungen (III-1)", t2["1"][0],
               sum(F["il"][k][j] for k in F["il"] if k[0][1] == "1" and not k[1].startswith("intern")), tol)
        for gg in "3456":
            pruefe(ds, f"{j}: III-2 Gruppe {gg} = Summe ihrer Institutionen", t2[gg][0], sum(t2[n][0] for n in inst if n[0] == gg), tol)
        # III-4; „lg“ sind die Zeilensummen derselben Tabelle (für 2023, damit die Ansicht nur eine Fassung enthält)
        for row in de_kreuz(deg, "III-4", j):
            lab = row[0].strip() if row else ""
            if lab in DE_FUNK:
                for lid, k in (("einkommen", 2), ("sach", 3), ("verwaltung", 4), ("sonstige", 5)):
                    F["lf"][(lid, DE_FUNK[lab])][j] = zahl(row[k])
                    F["lg"][("SB", lid)][j] += zahl(row[k])
            if lab == "insgesamt":
                pruefe(ds, f"{j}: III-4 Summe = {bez} Leistungen", ref["ausgaben"], zahl(row[1]), tol)
        pruefe(ds, f"{j}: III-4 Zellen = Leistungen insgesamt", ref["ausgaben"], sum(F["lf"][k][j] for k in F["lf"]), tol)
    # BIP (I-1)
    bip = {}
    for row in de_csv(deg, "sozialleistungen-insgesamt-1960-2025"):
        j = row[0].strip().rstrip("ps").strip() if row else ""
        if j in JAHRE:
            bip[j] = zahl(row[4]) * 1000
    K = ["BMAS_III", "BMAS_III_2023"]
    alt = {"2023": "2023: ältere Fassung der Kreuztabellen (Sozialbudget 2024, Stand Mai 2025). Die Leistungen liegen dort 0,3 % und die Finanzierung 0,4 % unter den aktuellen Summen; Veränderungen gegenüber 2023 enthalten diese Revision."}
    return dict(
        id=ds, land="DE", bereich="sozial", titel="Sozialbudget (BMAS)", einheit="Mio. €",
        jahrStatus={j: "nicht als vorläufig gekennzeichnet" for j in JAHRE} if nur_rand else
                   {"2023": "Kreuztabellen vorläufig, Stand Mai 2025", "2024": "vorläufig", "2025": "geschätzt"},
        dims={
            "sektor": dict(name="Quellen (wer zahlt)", kurz="Quelle", seite="links", knoten=sektor_baum("DE").knoten, offen=["oeffentlich", "privat"]),
            "art": dict(name="Finanzierungsarten", kurz="Art", seite="links", knoten=ba.knoten),
            "gesamt": dict(name="Sozialbudget", kurz="Gesamt", seite="mitte", knoten=g.knoten),
            "traeger": dict(name="Institutionen", kurz="Institution", seite="mitte", knoten=bt.knoten),
            "funktion": dict(name="Funktionen", kurz="Funktion", seite="rechts", knoten=bf.knoten),
            "leistungsart": dict(name="Leistungsarten", kurz="Leistungsart", seite="rechts", knoten=bl.knoten),
        },
        fakten=[
            fakt("qa", ["sektor", "art"], K, F["qa"], "Tabelle III-5", alt),
            fakt("ai", ["art", "traeger"], K, F["ai"], "Tabelle III-1 (Finanzierungsseite); Beiträge der Versicherten dort nicht unterteilt.", alt),
            fakt("qi", ["sektor", "traeger"], K, F["qi"], "Tabelle III-3, nur Gruppenebene (auf Institutionsebene nicht konsolidiert).", alt),
            fakt("if", ["traeger", "funktion"], K, F["if"],
                 "Tabelle III-2. Sozialversicherung und Sondersysteme nur als Gruppe konsolidiert; Beiträge von Bürgergeld, Sozialhilfe und Sondersystemen an die Sozialversicherung herausgerechnet (Aufteilung von rund 0,1 Mrd. € zwischen Sondersystemen und Sozialhilfe ist eine von mehreren möglichen).", alt),
            fakt("il", ["traeger", "leistungsart"], K, F["il"], "Tabelle III-1 (Leistungsseite).", alt),
            fakt("lf", ["leistungsart", "funktion"], ["BMAS_III4", "BMAS_III_2023"], F["lf"], "Tabelle III-4", alt),
            # nur für die Kette „arten_funktionen“ im Jahr 2023 (siehe „vorrang“); sonst gilt Tabelle I-2
            dict(fakt("lg", ["gesamt", "leistungsart"], ["BMAS_III_2023"], F["lg"], "Tabelle III-4, Summen je Leistungsart", alt), jahre=["2023"], nurVorrang=True),
            fakt("qg", ["sektor", "gesamt"], ["BMAS_I2"], F["qg"], "Tabelle I-2"),
            fakt("ag", ["art", "gesamt"], ["BMAS_I2"], F["ag"], "Tabelle I-2"),
            fakt("gf", ["gesamt", "funktion"], ["BMAS_I2"], F["gf"], "Tabelle I-2"),
            fakt("gl", ["gesamt", "leistungsart"], ["BMAS_I2"], F["gl"], "Tabelle I-2"),
        ],
        ketten=[
            dict(id="ueberblick", name="Quellen → Sozialbudget → Funktionen", dims=["sektor", "gesamt", "funktion"], bilanz="gesamt"),
            dict(id="arten", name="Finanzierungsarten → Sozialbudget → Funktionen", dims=["art", "gesamt", "funktion"], bilanz="gesamt"),
            dict(id="gesamtfluss", name="Quellen → Arten → Institutionen → Funktionen", dims=["sektor", "art", "traeger", "funktion"], bilanz="traeger"),
            dict(id="leistungsarten", name="Finanzierungsarten → Sozialbudget → Leistungsarten", dims=["art", "gesamt", "leistungsart"], bilanz="gesamt"),
            dict(id="institutionen", name="Arten → Institutionen → Leistungsarten", dims=["art", "traeger", "leistungsart"], bilanz="traeger"),
            dict(id="quellen_institutionen", name="Quellen → Institutionen → Funktionen", dims=["sektor", "traeger", "funktion"], bilanz="traeger"),
            dict(id="arten_funktionen", name="Sozialbudget → Leistungsarten → Funktionen", dims=["gesamt", "leistungsart", "funktion"], vorrang=["lg"]),
        ],
        bilanzNamen=dict(zu="Fehlbetrag (Leistungen über der Finanzierung)", ab="Überschuss (Finanzierung über den Leistungen)",
                         hinweis="Rechnerischer Saldo des gezeigten Knotens. Insgesamt entspricht er dem amtlichen Finanzierungssaldo (Tabelle I-2); Überschüsse entstehen vor allem bei kapitalgedeckten Systemen."),
        summen={j: {k: r3(v) for k, v in s.items()} for j, s in summen.items()},
        summenNamen=dict(einnahmen="Finanzierung insgesamt (I-2)", ausgaben="Leistungen insgesamt (I-2)", saldo="Finanzierungssaldo (I-2)"),
        bip=dict(werte={j: r3(bip[j]) for j in JAHRE}, quelle="BMAS_I1"),
        quellenListe=["BMAS_III", "BMAS_III4", "BMAS_III_2023", "BMAS_I2", "BMAS_I1"],
        hinweise=[
            "Die Kreuztabellen für 2023 stammen aus dem Sozialbudget 2024 (Stand Mai 2025). Sie summieren sich auf 1.262,2 Mrd. € Leistungen und 1.317,4 Mrd. € Finanzierung; die aktuellen Summen (Sozialbudget 2025, Stand Mai 2026) sind 1.265,5 und 1.323,3 Mrd. €. Beide Fassungen werden innerhalb einer Ansicht nicht gemischt.",
            "2024 vorläufig, 2025 geschätzt (Datenstand Mai 2026).",
            "Die Funktionsaufteilung der Sozialversicherung und der Sondersysteme liegt nur je Gruppe konsolidiert vor; ihre Zweige lassen sich nur auf der Finanzierungs- und Leistungsartenseite aufklappen.",
            "Quellen: „Öffentliche Haushalte“ und „Private“ sind eine Gliederungsebene der App, keine amtliche Kategorie.",
        ],
    )


# ════════════════════════════════════════ BIP Gesamtstaat ════════════════════════════════════════
def bip_staat(deg, land, de_sozial, vgr):
    if land == "AT":
        ws = openpyxl.load_workbook(lies(deg / "Zwischen" / "Staat" / "SteuereinnahmenHauptkategorien2021bis2025_SR2026.xlsx"), data_only=True).active
        z = [list(r) for r in ws.iter_rows(values_only=True)]
        kopf = next(r for r in z if isinstance(r[0], str) and r[0].strip().startswith("Hauptaggregat"))
        sp = {}
        for i, v in enumerate(kopf):
            try:
                sp[str(int(float(v)))] = i
            except (TypeError, ValueError):
                pass
        b = next(r for r in z if r[1] and str(r[1]).strip() == "Bruttoinlandsprodukt")
        werte = {j: r3(float(b[sp[j]])) for j in JAHRE}
        for j in JAHRE:
            pruefe("AT-staat", f"{j}: BIP Statistik Austria = Eurostat nama_10_gdp (B.1*g)", vgr.g[("AT", "B1GQ", j)], werte[j], 0.1)
        return dict(werte=werte, quelle="SA_STEUERN")
    # Deutschland: Eurostat (gleiche Abgrenzung und gleicher Datenstand wie gov_10a_main). Bis V3 stand hier das BIP
    # des BMAS-Sozialbudgets (Tabelle I-1); die Abweichung bleibt als Hinweis im Prüfprotokoll.
    werte = {j: r3(vgr.g[("DE", "B1GQ", j)]) for j in JAHRE}
    for j in JAHRE:
        alt = de_sozial["bip"]["werte"].get(j)
        if alt is not None:
            PRUEF.append(["DE-staat", f"{j}: Hinweis – BIP laut BMAS-Sozialbudget (I-1) gegenüber Eurostat (verwendet)", f"{werte[j]:.3f}", f"{alt:.3f}", f"{alt - werte[j]:.3f}", "Hinweis"])
    return dict(werte=werte, quelle="EU_NAMA")


# ════════════════════════════════════════ Wirtschaftsleistung (BIP) ════════════════════════════════════════
class VGR:
    """Volkswirtschaftliche Gesamtrechnungen (Eurostat): BIP-Komponenten, Wertschöpfung nach NACE, Sektorkonten."""

    def __init__(self, deg, ordner="EU", zusatz="AT_DE"):
        e = deg / "Original" / "Staat" / ordner
        self.g, self.status = {}, {}
        ids, w, st = eurostat(e / f"nama_10_gdp_komponenten_{zusatz}.json", True)
        for k, v in w.items():
            c = dict(zip(ids, k))
            if c["unit"] == "CP_MEUR":
                self.g[(c["geo"], c["na_item"], c["time"])] = v
        for k, x in st.items():
            c = dict(zip(ids, k))
            self.status.setdefault((c["geo"], c["time"]), set()).add(x)
        ids, w = eurostat(e / f"nama_10_a10_{zusatz}.json")
        self.a = {}
        for k, v in w.items():
            c = dict(zip(ids, k))
            if c["unit"] == "CP_MEUR" and c["na_item"] == "B1G":
                self.a[(c["geo"], c["nace_r2"], c["time"])] = v
        ids, w = eurostat(e / f"nasa_10_nf_tr_{zusatz}.json")
        self.s = {}
        for k, v in w.items():
            c = dict(zip(ids, k))
            if c["unit"] == "CP_MEUR":
                self.s[(c["geo"], c["direct"], c["na_item"], c["sector"], c["time"])] = v

    def jahr_status(self, land):
        return {j: ("vorläufig laut Eurostat" if "p" in self.status.get((land, j), set()) else "von Eurostat nicht als vorläufig gekennzeichnet") for j in JAHRE}


# Entstehung: (id, Name, Eltern, NACE-Code oder None, Hinweis)
NACE_BAUM = [
    ("LAND", "Land- und Forstwirtschaft, Fischerei (A)", None, "A", None),
    ("PROD", "Produzierendes Gewerbe (B–F)", None, None, "Zusammenfassung der App: Summe der Abschnitte B–E und F."),
    ("BE", "Produzierendes Gewerbe ohne Baugewerbe (B–E)", "PROD", None, None),
    ("C", "Verarbeitendes Gewerbe (C)", "BE", "C", None),
    ("BDE", "Bergbau, Energie, Wasser, Entsorgung (B, D, E)", "BE", None, "Abschnitte B–E minus Abschnitt C (Eurostat weist B, D und E in A*10 nur gemeinsam mit C aus)."),
    ("F", "Baugewerbe (F)", "PROD", "F", None),
    ("DLGN", "Dienstleistungen (G–N)", None, None, "Zusammenfassung der App: Summe der Abschnitte G bis N."),
    ("GI", "Handel, Verkehr, Gastgewerbe (G–I)", "DLGN", "G-I", None),
    ("J", "Information und Kommunikation (J)", "DLGN", "J", None),
    ("K", "Finanz- und Versicherungsdienstleister (K)", "DLGN", "K", None),
    ("L", "Grundstücks- und Wohnungswesen (L)", "DLGN", "L", None),
    ("MN", "Unternehmensdienstleister (M, N)", "DLGN", "M_N", None),
    ("DLOU", "Dienstleistungen (O–U)", None, None, "Zusammenfassung der App: Summe der Abschnitte O bis U."),
    ("OQ", "Öffentliche Dienstleister, Erziehung, Gesundheit (O–Q)", "DLOU", "O-Q", "Umfasst öffentliche und private Anbieter dieser Bereiche."),
    ("RU", "Sonstige Dienstleister, private Haushalte (R–U)", "DLOU", "R-U", None),
    ("GST", "Gütersteuern abzüglich Gütersubventionen (D.21 − D.31)", None, None,
     "Mehrwertsteuer, Verbrauchsteuern, Importabgaben u. a. abzüglich Gütersubventionen. Sie stecken in den Marktpreisen, aber nicht in der "
     "Wertschöpfung der Wirtschaftsbereiche (Herstellungspreise) – deshalb BIP = Bruttowertschöpfung + Gütersteuern netto. "
     "Die Gütersteuern selbst sind zugleich Einnahmen des Staates (D.21)."),
]
SEKTOREN = [
    ("S11", "Nichtfinanzielle Kapitalgesellschaften (S.11)", None),
    ("S12", "Finanzielle Kapitalgesellschaften (S.12)", None),
    ("S13", "Staat (S.13)", None),
    ("S14_S15", "Private Haushalte und Organisationen ohne Erwerbszweck (S.14–S.15)", None),
]


def wirtschaft(land, vgr, eu, mit_sektoren=True):
    ds = f"{land}-wirtschaft"
    tol = 0.2 if land == "AT" else 1.0
    G = lambda code, j: vgr.g[(land, code, j)]
    A = lambda code, j: vgr.a[(land, code, j)]
    S = lambda richt, code, sek, j: vgr.s.get((land, richt, code, sek, j))
    # ── Entstehung → BIP → Verteilung
    be, we = Baum(), {}
    for id_, name, eltern, code, hinweis in NACE_BAUM:
        be.add(id_, name, eltern, code=f"NACE {code.replace('_', ', ')}" if code else None, quelle="EU_NAMA_A10" if code else None,
               rest=id_ == "BDE", hinweis=hinweis)
        if code:
            we[id_] = {j: A(code, j) for j in JAHRE}
    we["BDE"] = {j: A("B-E", j) - A("C", j) for j in JAHRE}
    we["GST"] = {j: G("D21X31", j) for j in JAHRE}
    be.ix["GST"].update(code="D.21 − D.31", quelle="EU_NAMA")
    be.ordne()
    for j in JAHRE:
        if we["BDE"][j] < 0:
            raise SystemExit(f"{ds}: negativer Rest B, D, E {j}")
        bws = sum(v[j] for k, v in we.items() if k != "GST")
        pruefe(ds, f"{j}: Summe der Wirtschaftsbereiche = Bruttowertschöpfung TOTAL (nama_10_a10)", A("TOTAL", j), bws, tol)
        pruefe(ds, f"{j}: Bruttowertschöpfung nama_10_a10 = nama_10_gdp (B.1g)", G("B1G", j), A("TOTAL", j), tol)
        pruefe(ds, f"{j}: Entstehung: B.1g + (D.21 − D.31) = BIP (B.1*g)", G("B1GQ", j), G("B1G", j) + G("D21X31", j), tol)
        pruefe(ds, f"{j}: Gütersteuern netto = D.21 − D.31", G("D21X31", j), G("D21", j) - G("D31", j), tol)
        pruefe(ds, f"{j}: Verteilung: D.1 + B.2a3g + (D.2 − D.3) = BIP (B.1*g)", G("B1GQ", j), G("D1", j) + G("B2A3G", j) + G("D2X3", j), tol)
    bb = Baum()
    bb.add("BIP", "Bruttoinlandsprodukt (B.1*g)", code="B.1*g", quelle="EU_NAMA",
           hinweis="Wert aller im Inland produzierten Waren und Dienstleistungen abzüglich Vorleistungen, zu Marktpreisen.")
    bv, wv = Baum(), {}
    bv.add("D1", "Arbeitnehmerentgelt (D.1)", code="D.1", quelle="EU_NAMA",
           hinweis="Bruttolöhne und -gehälter einschließlich der Sozialbeiträge der Arbeitgeber. Aus diesen Einkommen werden Lohnsteuer (Teil von D.5) "
                   "und Sozialbeiträge (D.61) gezahlt – sie sind kein weiterer Teil des BIP. Siehe Gliederung „Zahlender Sektor → Abgabe → Empfänger“.")
    bv.add("B2A3G", "Betriebsüberschuss und Selbständigeneinkommen, brutto (B.2g + B.3g)", code="B.2a3g", quelle="EU_NAMA",
           hinweis="Einschließlich Abschreibungen. Aus diesen Einkommen werden u. a. Gewinn- und Einkommensteuern (D.5) gezahlt.")
    bv.add("D2X3", "Produktions- und Importabgaben abzüglich Subventionen (D.2 − D.3)", code="D.2 − D.3", quelle="EU_NAMA",
           hinweis=en("Der Teil des BIP, der unmittelbar als Abgabe an den Staat und an EU-Institutionen geht, abzüglich der Subventionen von Staat und EU. "
                      "Die Bruttoabgaben D.2 nach zahlendem Sektor zeigt die zweite Gliederung; die Überleitung zur Staatseinnahme steht unter „Überleitungen“.",
                      "The part of GDP that goes directly to government and EU institutions as taxes, less subsidies paid by government and the EU. "
                      "The second breakdown shows gross taxes D.2 by paying sector; the reconciliation with government revenue is under 'Reconciliations'."))
    for k in ("D1", "B2A3G", "D2X3"):
        wv[k] = {j: G(k, j) for j in JAHRE}
    # ── Zahlender Sektor → Abgabe → Empfänger (Sektorkonten)
    bs, ba, bem = Baum(), Baum(), Baum()
    for id_, name, _ in SEKTOREN:
        bs.add(id_, name, code=id_.replace("_", "–").replace("S", "S."))
        bem.add(id_, name, code=id_.replace("_", "–").replace("S", "S."))
    bs.add("S1NZ", "Gütersteuern – keinem Sektor zugeordnet", rest=True, code="D.21",
           hinweis="Volkswirtschaft insgesamt (S.1) minus Summe der Sektoren. Die Sektorkonten ordnen Gütersteuern keinem zahlenden Sektor zu; "
                   "der Betrag entspricht den Gütersteuern D.21 (Gegenprobe mit nama_10_gdp).")
    bs.add("S2", "Übrige Welt (S.2)", code="S.2", hinweis="Gebietsfremde, die im Inland Steuern oder Beiträge zahlen.")
    bem.add("S2", "Übrige Welt einschließlich EU-Institutionen (S.2)", code="S.2",
            hinweis="Vor allem an die EU abgeführte Abgaben (z. B. Zölle) und Zahlungen an ausländische Systeme.")
    bem.ix["S13"]["hinweis"] = "Diese Beträge sind die Einnahmen D.2, D.5 und D.61 im Bereich Gesamtstaat (Gegenprobe mit gov_10a_main)."
    for k in ("S11", "S12"):
        bem.ix[k]["hinweis"] = "Sozialbeiträge an Sicherungssysteme der Arbeitgeber und an Versicherungen; keine Staatseinnahme."
    ABG = [("D2", "Produktions- und Importabgaben (D.2)", "Gütersteuern (z. B. Mehrwertsteuer) und sonstige Produktionsabgaben, brutto."),
           ("D5", "Einkommen- und Vermögensteuern (D.5)", "Lohn-, Einkommen-, Körperschaft- und laufende Vermögensteuern; werden aus Einkommen gezahlt, nicht Teil des BIP."),
           ("D61", "Sozialbeiträge (D.61)", "In der Volkswirtschaftlichen Gesamtrechnung zahlen die privaten Haushalte alle Sozialbeiträge, auch die der Arbeitgeber.")]
    for id_, name, hinweis in ABG:
        ba.add(id_, name, code=id_[0] + "." + id_[1:], quelle="EU_NASA", hinweis=hinweis)
    wp, wr = {}, {}
    sj = [j for j in JAHRE if mit_sektoren and all(S("PAID", a, "S1", j) is not None and S("RECV", a, "S13", j) is not None for a, _, _ in ABG)]
    for a, _, _ in ABG:
        for sek in [x[0] for x in SEKTOREN] + ["S2"]:
            w = {j: S("PAID", a, sek, j) for j in sj}
            if any(w[j] for j in sj):
                wp[(sek, a)] = {j: w[j] or 0.0 for j in sj}
            w = {j: S("RECV", a, sek, j) for j in sj}
            if any(w[j] for j in sj):
                wr[(a, sek)] = {j: w[j] or 0.0 for j in sj}
        nz = {j: (S("PAID", a, "S1", j) or 0.0) - sum(wp.get((sek, a), {}).get(j, 0.0) for sek, _, _ in SEKTOREN) for j in sj}
        if any(abs(nz[j]) > 1 for j in sj):
            if a != "D2" or any(nz[j] < 0 for j in sj):
                raise SystemExit(f"{ds}: {a} gezahlt – Sektoren ergeben nicht S.1 ({nz})")
            wp[("S1NZ", a)] = nz
        for j in sj:
            gez = sum(v[j] for (sek, x), v in wp.items() if x == a)
            erh = sum(v[j] for (x, sek), v in wr.items() if x == a)
            pruefe(ds, f"{j}: {a} gezahlt (alle Sektoren und übrige Welt) = erhalten", gez, erh, 1.5)
            if a == "D2":
                pruefe(ds, f"{j}: D.2 ohne Sektorzuordnung = Gütersteuern D.21 (nama_10_gdp)", G("D21", j), nz[j], 1.0)
            pruefe(ds, f"{j}: {a} erhalten vom Staat (Sektorkonten) = gov_10a_main {a}REC", eu.wert("M", land, a + "REC", j), S("RECV", a, "S13", j), 0.6 if land == "AT" else 1.0)
    bs.ordne()
    bem.ordne()
    staat = {j: sum(S("RECV", a, "S13", j) for a, _, _ in ABG) if j in sj else None for j in JAHRE}
    dims = {
        "entstehung": dict(name="Entstehung: Wirtschaftsbereiche (NACE)", kurz="Wirtschaftsbereich", seite="links", knoten=be.knoten, offen=["PROD", "DLGN", "DLOU"]),
        "bip": dict(name="Bruttoinlandsprodukt", kurz="BIP", seite="mitte", knoten=bb.knoten),
        "einkommen": dict(name="Verteilung: Einkommen", kurz="Einkommen", seite="rechts", knoten=bv.knoten),
        "sektor": dict(name="Zahlender Sektor (ESVG)", kurz="Zahlt", seite="links", knoten=bs.knoten),
        "abgabe": dict(name="Steuern und Sozialbeiträge", kurz="Abgabe", seite="mitte", knoten=ba.knoten),
        "empfaenger": dict(name="Empfangender Sektor", kurz="Erhält", seite="rechts", knoten=bem.knoten),
    }
    fakten = [
        fakt("entstehung_bip", ["entstehung", "bip"], ["EU_NAMA_A10", "EU_NAMA"], {(k, "BIP"): v for k, v in we.items()}),
        fakt("bip_einkommen", ["bip", "einkommen"], ["EU_NAMA"], {("BIP", k): v for k, v in wv.items()}),
        fakt("sektor_abgabe", ["sektor", "abgabe"], ["EU_NASA"], wp, hinweis="Gezahlt (Ausgabenseite der Sektorkonten)."),
        fakt("abgabe_empfaenger", ["abgabe", "empfaenger"], ["EU_NASA"], wr, hinweis="Erhalten (Einnahmenseite der Sektorkonten)."),
    ]
    d = dict(
        id=ds, land=land, bereich="wirtschaft", titel="Wirtschaftsleistung und Abgaben (ESVG 2010)", einheit="Mio. €",
        jahrStatus=vgr.jahr_status(land), dims=dims, fakten=fakten,
        ketten=[
            dict(id="entstehung", name="Wirtschaftsbereiche → BIP → Einkommen", dims=["entstehung", "bip", "einkommen"], bilanz="bip",
                 legende=dict(ein="Entstehung des BIP", aus="Verteilung auf Einkommen",
                              richtungEin="Entstehung (fließt zum BIP)", richtungAus="Verteilung (fließt vom BIP weg)")),
            dict(id="abgaben", name="Zahlender Sektor → Abgabe → Empfänger", dims=["sektor", "abgabe", "empfaenger"], bilanz="abgabe",
                 legende=dict(ein="Zahlende Sektoren", aus="Empfangende Sektoren",
                              richtungEin="gezahlt (fließt zur Abgabe)", richtungAus="empfangen (fließt von der Abgabe weg)")),
        ],
        bilanzNamen=dict(zu="Differenz der Rechenwege", ab="Differenz der Rechenwege",
                         hinweis="Beide Seiten sind amtlich gleich groß; eine Differenz über der Rundung würde hier erscheinen."),
        summen={j: dict(bip=r3(G("B1GQ", j)), bws=r3(G("B1G", j)), staat=r3(staat[j])) for j in JAHRE},
        summenNamen=dict(bip="Bruttoinlandsprodukt (B.1*g)", bws="Bruttowertschöpfung (B.1g)", staat="Steuern und Sozialbeiträge an den Staat (D.2 + D.5 + D.61)"),
        summenBasis="bip",
        bip=dict(werte={j: r3(G("B1GQ", j)) for j in JAHRE}, quelle="EU_NAMA"), quellenListe=["EU_NAMA", "EU_NAMA_A10", "EU_NASA", "EU_MAIN"],
        hinweise=[
            "Entstehung und Verteilung sind zwei amtliche Rechenwege desselben BIP. Sie sind nicht miteinander gekreuzt: Ein Fluss von einem "
            "Wirtschaftsbereich zu einer Einkommensart wird nicht gezeigt.",
            "Nur die Produktions- und Importabgaben (D.2) sind Teil des BIP. Einkommen- und Vermögensteuern (D.5) und Sozialbeiträge (D.61) "
            "werden aus den Einkommen gezahlt; die Gliederung „Zahlender Sektor → Abgabe → Empfänger“ zeigt sie nach institutionellen Sektoren, "
            "nicht nach Wirtschaftsbereichen.",
            "Was der Staat dort erhält, stimmt mit den Einnahmen D.2, D.5 und D.61 im Bereich Gesamtstaat überein. Die übrigen Staatseinnahmen "
            "(Verkäufe, Vermögenseinkommen, Transfers) fehlen in dieser Sicht.",
            "Gütersteuern ordnen die Sektorkonten keinem zahlenden Sektor zu; sie stehen als eigener Knoten.",
        ] + (["Deutschland: alle Jahre laut Eurostat vorläufig."] if land == "DE" else
             ["Österreich: Eurostat führt für 2023–2025 kein Kennzeichen; Statistik Austria bezeichnet die jüngsten Jahre als vorläufig."] if land == "AT" else []),
    )
    if not wp:  # Eurostat führt keine Sektorkonten für die Jahre (Bulgarien): Gliederung entfällt
        d["fakten"] = [f for f in d["fakten"] if f["id"] not in ("sektor_abgabe", "abgabe_empfaenger")]
        d["ketten"] = [k for k in d["ketten"] if k["id"] != "abgaben"]
        for k in ("sektor", "abgabe", "empfaenger"):
            del d["dims"][k]
        d["hinweise"].append(en("Die Gliederung nach zahlendem und empfangendem Sektor fehlt: Eurostat führt dafür keine Werte.",
                                "The breakdown by paying and receiving sector is missing: Eurostat publishes no values for it."))
    return d


# ════════════════════════════════════════ Begriffe, Übersetzung ════════════════════════════════════════
NEU_EN = {}   # englische Fassungen neuer Texte (Glossar, Überleitungen), registriert mit en()


def en(de, englisch):
    if NEU_EN.get(de, englisch) != englisch:
        raise SystemExit(f"Zwei englische Fassungen für „{de}“")
    NEU_EN[de] = englisch
    return de


# Felder mit Anzeigetext – dieselbe Liste steht in app/js/sprache.js (FF.sprache.felder)
TEXTFELDER = {"name", "kurz", "hinweis", "system", "pruefung", "titel", "stand", "einheit", "text", "kennung"}
LISTENFELDER = {"hinweise", "grundsaetze", "gruende"}
KARTENFELDER = {"jahrStatus", "jahrHinweis", "summenNamen", "bilanzNamen", "legende", "luecken"}


def anzeigetexte(o, out):
    """Sammelt alle Anzeigetexte (ohne Prüfprotokoll) nach denselben Regeln wie die App."""
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "pruefungen":
                continue
            if k in TEXTFELDER and isinstance(v, str):
                out.add(v)
            elif k in LISTENFELDER and isinstance(v, list):
                out.update(x for x in v if isinstance(x, str))
            elif k in KARTENFELDER and isinstance(v, dict):
                out.update(x for x in v.values() if isinstance(x, str))
            else:
                anzeigetexte(v, out)
    elif isinstance(o, list):
        for v in o:
            anzeigetexte(v, out)
    return out


KENNUNG = re.compile(r"\b(B\.1\*g|B\.2g|B\.2a3g|B\.\d+g?|[DP]\.\d+[A-Z0-9]*g?|S\.\d+(?:–S\.\d+)?|NP|TR|TE)\b")


def begriffe_verknuepfen(ds, ids):
    """Setzt an jedem Knoten mit ESVG-Kennung im Namen (bzw. COFOG/NACE-Code) den passenden Glossareintrag."""
    for dim in ds["dims"].values():
        for k in dim["knoten"]:
            code = str(k.get("code") or "")
            if code.startswith("COFOG"):
                k["begriff"] = "COFOG"
                continue
            if code.startswith("NACE"):
                k["begriff"] = "NACE"
                continue
            m = re.search(r"\(([^()]*)\)\s*$", k["name"])
            kandidaten = KENNUNG.findall(m.group(1)) if m else []
            if not kandidaten and re.fullmatch(KENNUNG.pattern.replace("\\b", ""), code.replace("_", "–")):
                kandidaten = [code]
            if not kandidaten:
                continue
            c = kandidaten[0]
            if c in ("B.2g", "B.2a3g"):
                c = "B.2g/B.3g"
            weg = c
            while weg and weg not in ids:
                kuerzer = re.sub(r"[A-Za-z*]+$", "", weg) if re.search(r"\d[A-Za-z*]+$", weg) else weg[:-1]
                weg = kuerzer if re.search(r"\.\d", kuerzer) else ""
            if weg:
                k["begriff"] = weg
                if weg != c:
                    k["begriffTeil"] = True


# ════════════════════════════════════════ Lange Reihen ════════════════════════════════════════
def stufen_vor_kern(land, bereich, deg, eu27, vgr27, ess):
    """Bausteine für ein älteres Jahr, in der Reihenfolge ihrer Tiefe: Die erste Fassung ohne Widerspruch gilt."""
    def nach(d, pruef):
        bau_eu.querhinweise(None, pruef, en)
        bau_eu.bip_differenz(None, pruef, en)
        return auf_eu27(d)

    def stufen(j):
        if bereich == "staat":
            bip = lambda: dict(werte={j: r3(vgr27.g.get((land, "B1GQ", j)))}, quelle="EU_NAMA")
            out = []
            if (land == "AT" and j == "2022") or (land == "DE" and j in ("2021", "2022")):
                out.append((lambda: staat(land, eu27, deg, bip(), vgr27, national=True), nach))
            out.append((lambda: staat(land, eu27, deg, bip(), vgr27, national=False), nach))
            out.append((lambda: staat(land, eu27, deg, bip(), vgr27, national=False, mit_cofog=False), nach))
            return out
        if bereich == "wirtschaft":
            return [(lambda: wirtschaft(land, vgr27, eu27), nach), (lambda: wirtschaft(land, vgr27, eu27, mit_sektoren=False), nach)]
        if land == "AT":
            return [(lambda: sozial_at_lang(deg, ess), None)]
        if land == "DE":
            return [(lambda: sozial_de(deg, nur_rand=True), None)] if int(j) >= 1992 else []
        B = sys.modules[__name__]
        return [(lambda: bau_eu.sozial(land, ess, vgr27, B), None), (lambda: bau_eu.sozial(land, ess, vgr27, B, nur_ausgaben=True), None)]
    return stufen


def spannen(jahre):
    """["1995", "1996", "1998"] → „1995–1996, 1998“"""
    out, js = [], sorted(int(j) for j in jahre)
    for j in js:
        if out and out[-1][1] == j - 1:
            out[-1][1] = j
        else:
            out.append([j, j])
    return ", ".join(str(a) if a == b else f"{a}–{b}" for a, b in out)


def lange_hinweise(d, L):
    """Beschreibt Umfang, Lücken und Brüche der langen Reihe im Datensatz."""
    p = d.pop("langPruef")
    alt = [a[1] for a in L.abdeckung if a[0] == d["id"] and a[2] == "übernommen"]
    if not alt:
        return
    lueck = [a[1] for a in L.abdeckung if a[0] == d["id"] and a[2] == "Lücke" and int(a[1]) > min(map(int, alt))]
    z = f"{p['n']:,}".replace(",", ".")
    d["hinweise"].append(en(f"Zeitreihe {spannen(alt)} mit denselben Bausteinen, je Jahr einzeln gegliedert: {z} Gegenproben bestanden.",
                            f"Time series {spannen(alt)} built with the same components, each year broken down separately: {p['n']:,} cross-checks passed."))
    if p["groesste"] >= 1:
        d["hinweise"].append(en(f"Ältere Jahre: größte Abweichung zwischen den Eurostat-Datensätzen {p['groesste']:.0f} Mio. € ({p['jahr']}).",
                                f"Earlier years: largest discrepancy between the Eurostat datasets €{p['groesste']:.0f} million ({p['jahr']})."))
    if lueck:
        d["hinweise"].append(en(f"Nicht enthalten: {spannen(lueck)}. Eurostat führt die Werte nicht vollständig, oder sie widersprechen sich (daten/abdeckung.csv nennt den Grund).",
                                f"Not included: {spannen(lueck)}. Eurostat does not publish complete values, or they contradict each other (daten/abdeckung.csv gives the reason)."))
    stufig = {}
    for f in d["fakten"]:
        stufig.setdefault(f["id"].split("~")[0], []).append(f)
    if any(len(x) > 1 for x in stufig.values()):
        d["hinweise"].append(en("Die Gliederungstiefe wechselt innerhalb der Zeitreihe: Wo eine Unterposition in einem Jahr fehlt oder negativ ist, steht nur die übergeordnete Position.",
                                "The level of detail changes within the time series: where a sub-item is missing or negative in a year, only the parent item is shown."))
    if d["id"] == "DE-sozial":
        d["hinweise"].append(en("1992–2022 nur nach Quellen, Arten, Funktionen und Leistungsarten (Tabelle I-2); Kreuztabellen mit Institutionen gibt es ab 2023.",
                                "1992–2022 only by source, type, function and benefit type (table I-2); cross-tables with institutions are available from 2023."))
    if d["id"] == "AT-sozial":
        d["hinweise"].append(en("1990–2022 nur nach Einnahmenarten und Funktionen (Tabellen 1, 2 und 6); Systeme und einzelne Leistungen gibt es ab 2023.",
                                "1990–2022 only by type of receipt and function (tables 1, 2 and 6); schemes and individual benefits are available from 2023."))


def farb_plaetze(ds):
    """Feste Farbplätze je Bereich und Dimension: die acht größten Oberkategorien aller Länder im Kernzeitraum, in Baumreihenfolge.
    Steht im Kern, weil die App immer nur das gewählte Land lädt."""
    out = {}
    for bereich in dict.fromkeys(d["bereich"] for d in ds):
        teil = [d for d in ds if d["bereich"] == bereich]
        for dim in dict.fromkeys(x for d in teil for x in d["dims"]):
            summen, ordnung = defaultdict(float), {}
            for d in teil:
                if dim not in d["dims"]:
                    continue
                eltern = {k["id"]: k.get("eltern") for k in d["dims"][dim]["knoten"]}
                ordnung = ordnung or {k: i for i, k in enumerate(eltern)}
                for f in d["fakten"]:
                    if dim not in f["dims"]:
                        continue
                    i = f["dims"].index(dim)
                    for z in f["zeilen"]:
                        k = z[i]
                        while eltern.get(k):
                            k = eltern[k]
                        summen[k] += sum(v or 0 for v in z[-1])
            rang = sorted(summen, key=lambda k: -summen[k])[:8]
            out.setdefault(bereich, {})[dim] = sorted(rang, key=lambda k: ordnung.get(k, 0))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--quellen", help="Ordner der Quelldateien (sonst daten/quellen.pfad bzw. daten/quellen/)")
    arg = ap.parse_args()
    if arg.quellen:
        deg = Path(arg.quellen)
    elif (HIER / "quellen.pfad").exists():
        deg = (HIER / (HIER / "quellen.pfad").read_text(encoding="utf-8").strip()).resolve()
    else:
        deg = HIER / "quellen"
    if not deg.exists():
        raise SystemExit(f"Ordner der Quelldateien nicht gefunden: {deg}")
    QWURZEL[0] = deg
    sys.stdout.reconfigure(encoding="utf-8")
    # Vollständigkeit der Quelldateien vorab prüfen
    liste = HIER / "quelldateien.csv"
    if liste.exists():
        fehlt = [x for x in liste.read_text(encoding="utf-8").splitlines() if x and not x.startswith("#") and not (deg / x).exists()]
        if fehlt:
            raise SystemExit("Diese Quelldateien fehlen im Ordner " + str(deg) + " (Bezug: DATA.md):\n  " + "\n  ".join(fehlt))
    from glossar import GLOSSAR, COFOG_TEXTE
    from englisch import TEXTE, pruef_en, ergebnis_en
    from ueberleitungen import alle_jahre
    eu = EU(deg)
    vgr = VGR(deg)
    de_s = sozial_de(deg)
    at_s = sozial_at(deg)
    ds = [staat("AT", eu, deg, bip_staat(deg, "AT", de_s, vgr)), staat("DE", eu, deg, bip_staat(deg, "DE", de_s, vgr)), at_s, de_s,
          wirtschaft("AT", vgr, eu), wirtschaft("DE", vgr, eu)]
    # Übrige EU-Staaten vollständig aus Eurostat
    eu27, vgr27 = EU(deg, "EU27", "EU27"), VGR(deg, "EU27", "EU27")
    ess = bau_eu.Esspros(deg / "Original" / "Staat" / "EU27", eurostat)
    ohne = []
    for land, name, name_en in bau_eu.LAENDER:
        en(name, name_en)
        if land in bau_eu.NATIONAL:
            continue
        bip27 = dict(werte={j: r3(vgr27.g.get((land, "B1GQ", j))) for j in JAHRE}, quelle="EU_NAMA")
        for bereich, bau in (("staat", lambda: staat(land, eu27, deg, bip27, vgr27)), ("wirtschaft", lambda: wirtschaft(land, vgr27, eu27)),
                             ("sozial", lambda: bau_eu.sozial(land, ess, vgr27, sys.modules[__name__]))):
            vorher = len(PRUEF)
            try:
                d = bau()
            except (SystemExit, KeyError, TypeError) as e:
                d = None
                ohne.append(f"{land}-{bereich}: {type(e).__name__} {e}")
                del PRUEF[vorher:]
            bau_eu.querhinweise(d, PRUEF[vorher:], en)
            bau_eu.bip_differenz(d, PRUEF[vorher:], en)
            if d:
                ds.append(auf_eu27(d))
    print("nicht gebaut:", ohne)
    # Jahre davor: dieselben Bausteine, je Jahr einzeln
    farben = farb_plaetze(ds)
    L = bau_lang.Lang(sys.modules[__name__])
    for d in ds:
        L.verlaengere(d, stufen_vor_kern(d["land"], d["bereich"], deg, eu27, vgr27, ess), en)
        lange_hinweise(d, L)
    # Überleitungen zwischen den Bereichen: je Land und Jahr einzeln gerechnet
    dsx, ueb = {d["id"]: d for d in ds}, []
    for land, _, _ in bau_eu.LAENDER:
        neu = []
        national = land in bau_eu.NATIONAL

        def vergleich(id_, was, soll, ist, tol):
            ok = soll is not None and ist is not None and abs(ist - soll) <= tol
            # Bei den Eurostat-Staaten steht ein Unterschied als eigene Zeile in der Rechnung
            neu.append([id_, was, f"{soll:.3f}", f"{ist:.3f}", f"{ist - soll:.3f}", "ok" if ok else "ABWEICHUNG" if national else "Hinweis"])
        liste = alle_jahre(land, lambda j: (eu, vgr) if national and j in JAHRE else (eu27, vgr27), dsx, L.jahre, r3, vergleich, en, land not in ("NO", "IS", "CH"))
        ueb += liste if national else auf_eu27(liste)
        PRUEF.extend(x for x in neu if x[1][:4] in JAHRE)
        L.pruef += [x for x in neu if x[1][:4] not in JAHRE]
    # Konsistenz der Datensätze: jede Faktenzeile verweist auf vorhandene Knoten
    for d in ds:
        for f in d["fakten"]:
            for z in f["zeilen"]:
                for dim, k in zip(f["dims"], z[:-1]):
                    ids = {x["id"] for x in d["dims"][dim]["knoten"]}
                    if k not in ids:
                        raise SystemExit(f"{d['id']}/{f['id']}: Knoten {k} fehlt in Dimension {dim}")
        for dim in d["dims"].values():
            ids = [x["id"] for x in dim["knoten"]]
            if len(ids) != len(set(ids)):
                raise SystemExit(f"{d['id']}: doppelte Knoten-ID in {dim['name']}")
    # Begriffe (Glossar) und COFOG-Erläuterungen
    begriffe = [dict(id=g[0], kennung=en(g[1], {"ESVG 2010": "ESA 2010", "Sozialbudget": "Social budget", "ESSOSS": "ESSPROS"}.get(g[1], g[1])),
                     name=en(g[2], g[4]), text=en(g[3], g[5])) for g in GLOSSAR]
    gids = {g["id"] for g in begriffe}
    for d in ds:
        begriffe_verknuepfen(d, gids)
        if "cofog" in d["dims"]:
            for k in d["dims"]["cofog"]["knoten"]:
                nr = str(k.get("code", ""))[6:]
                if nr in COFOG_TEXTE and not k.get("hinweis"):
                    k["hinweis"] = en(*COFOG_TEXTE[nr])
    fehler = [p for p in PRUEF if p[5] not in ("ok", "Hinweis")]
    with open(HIER / "pruefprotokoll.csv", "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, delimiter=";")
        w.writerow(["Datensatz", "Prüfung", "Soll", "Ist", "Abweichung", "Ergebnis"])
        w.writerows(PRUEF + L.pruef)
    with open(HIER / "abdeckung.csv", "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, delimiter=";")
        w.writerow(["Datensatz", "Jahr", "Stand", "Tabellen bzw. Grund der Lücke"])
        w.writerows(sorted(L.abdeckung))
    print(f"ältere Jahre: {sum(1 for a in L.abdeckung if a[2] == 'übernommen')} Datensatzjahre übernommen, {sum(1 for a in L.abdeckung if a[2] == 'Lücke')} Lücken, {len(L.pruef)} Prüfungen")
    print(f"{len(PRUEF)} Prüfungen, {len(fehler)} Abweichungen")
    for p in fehler:
        print("   ", p)
    if fehler:
        raise SystemExit(1)
    quellen = {k: {a: b for a, b in q.items() if a != "datei"} for k, q in QUELLEN.items()}
    paket = dict(
        version=re.search(r"\?v=(\d+\.\d+\.\d+)", (HIER.parent / "app" / "index.html").read_text(encoding="utf-8")).group(1), erstellt=DATENSTAND, jahre=L.jahre, kern=JAHRE,
        laender=[dict(id=l, name=n) for l, n, _ in bau_eu.LAENDER], quellen=quellen, datensaetze=ds,
        ueberleitungen=ueb, begriffe=begriffe,
        pruefungen=dict(anzahl=len(PRUEF) + sum(1 for p in L.pruef if p[5] == "ok" or p[5] == "Hinweis"), abweichungen=0, liste=PRUEF),
        grundsaetze=[
            "Keine Schätzung: Jeder Wert ist ein Originalwert oder eine Summe bzw. Differenz von Originalwerten.",
            "Die App fasst Knoten zusammen, teilt aber nie auf. Wo eine Quelle nur gröber gliedert, bleibt der übergeordnete Knoten als Zwischenebene stehen.",
            "Fehlende Jahre werden angezeigt, nicht ergänzt.",
            "Interne Zahlungen zwischen Systemen sind markiert und nicht additiv.",
        ],
    )
    # Englische Fassung: jeder Anzeigetext braucht eine Übersetzung, sonst Abbruch
    texte_en, fehlt = {}, []
    for s in sorted(anzeigetexte(paket, set()) - {""}):
        e = NEU_EN.get(s) or TEXTE.get(s) or pruef_en(s)
        if e is None:
            fehlt.append(s)
        else:
            texte_en[s] = e
    for p in PRUEF:
        e = pruef_en(p[1])
        if e is None:
            fehlt.append(p[1])
        else:
            texte_en[p[1]] = e
        texte_en[p[5]] = ergebnis_en(p[5])
    if fehlt:
        print(f"{len(fehlt)} Texte ohne englische Fassung:")
        for s in fehlt:
            print("   ", repr(s))
        raise SystemExit(1)
    js = json.dumps(paket, ensure_ascii=False, separators=(",", ":"))
    ziel = PROJEKT / "app" / "daten"
    ziel.mkdir(parents=True, exist_ok=True)
    (ziel / "fiskaldaten.json").write_text(js, encoding="utf-8")
    # Kern (Metadaten) und je Land eine Datei, die die App erst bei Bedarf lädt (js/laden.js)
    kopf = "/* erzeugt von daten/bauen.py – nicht von Hand bearbeiten */\n"
    knapp = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    kern = dict(paket, datensaetze=[], ueberleitungen=[], pruefungen=dict(paket["pruefungen"], liste=[]), farbPlaetze=farben)
    (ziel / "fiskaldaten.js").write_text(kopf + "window.FISKAL=" + knapp(kern) + ";\n", encoding="utf-8")
    (ziel / "land").mkdir(exist_ok=True)
    groesse = {}
    for land, _, _ in bau_eu.LAENDER:
        teil = dict(datensaetze=[d for d in ds if d["land"] == land], ueberleitungen=[u for u in ueb if u["land"] == land], pruefungen=[p for p in PRUEF if p[0].startswith(land + "-")])
        text = kopf + "(window.FISKAL_LAND=window.FISKAL_LAND||{})." + land + "=" + knapp(teil) + ";\n"
        (ziel / "land" / f"{land}.js").write_text(text, encoding="utf-8")
        groesse[land] = round(len(text.encode()) / 1024)
    print("je Land (KB):", groesse)
    # typografische Anführungszeichen und Apostrophe
    texte_en = {k: re.sub(r"'", "‘", re.sub(r"(?<=[\w.,)%])'", "’", v)) for k, v in texte_en.items()}
    (ziel / "texte-en.js").write_text("/* erzeugt von daten/bauen.py aus daten/englisch*.py, glossar.py und ueberleitungen.py – nicht von Hand bearbeiten */\n"
                                      "window.FISKAL_EN=" + json.dumps(texte_en, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + ";\n", encoding="utf-8")
    with open(HIER / "quelldateien.csv", "w", encoding="utf-8", newline="") as fh:
        fh.write("# erzeugt von daten/bauen.py: alle gelesenen Quelldateien, relativ zum Ordner der Quelldateien\n")
        fh.writelines(f"{x}\n" for x in sorted(GELESEN))
    for d in ds:
        print(d["id"], {k: len(v["knoten"]) for k, v in d["dims"].items()}, {f["id"]: (len(f["zeilen"]), f["jahre"]) for f in d["fakten"]})
    print("geschrieben:", (ziel / "fiskaldaten.js").relative_to(PROJEKT).as_posix(), f"{len(js) / 1024:.0f} KB;", f"{len(texte_en)} englische Texte;", f"{len(GELESEN)} Quelldateien")


if __name__ == "__main__":
    main()
