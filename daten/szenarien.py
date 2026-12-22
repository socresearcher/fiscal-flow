"""Erzeugt app/daten/szenarien.js: Annahmen der Ansicht „Szenarien“ (Stellschrauben, Umweltsteuern, Kosten des Nicht-Handelns).

Grundsatz wie in bauen.py: keine eigenen Schätzungen. Jeder Wert steht so in der genannten Quelle
(Umrechnungen: Summen und die aus Einnahmen und Festpreis abgeleitete CO2-Menge Österreichs).
Die Eurostat-Reihen werden aus den abgelegten API-Antworten gelesen, nicht abgeschrieben.

Aufruf aus dem Projektordner:  python daten/szenarien.py
"""
import itertools
import json
from pathlib import Path

HIER = Path(__file__).resolve().parent
PFAD = HIER / "quellen.pfad"   # nur lokal; im Repository liegen die Quelldateien in daten/quellen/
QUELLDATEN = (HIER / PFAD.read_text(encoding="utf-8").strip()).resolve() if PFAD.exists() else HIER / "quellen"
ROH = QUELLDATEN / "Original" / "Szenarien"
ZIEL = HIER.parent / "app" / "daten" / "szenarien.js"
BASISJAHR = "2024"


def t(de, en):
    return {"de": de, "en": en}


def eurostat(datei):
    """JSON-stat 2.0 → {(dimension=code, …): wert} als Liste von (Schlüssel-Dict, Wert)."""
    d = json.loads((ROH / datei).read_text(encoding="utf-8"))
    achsen = [sorted(d["dimension"][n]["category"]["index"], key=d["dimension"][n]["category"]["index"].get) for n in d["id"]]
    werte = {}
    for i, codes in enumerate(itertools.product(*achsen)):
        if str(i) in d["value"]:
            werte[tuple(zip(d["id"], codes))] = d["value"][str(i)]
    return [(dict(k), v) for k, v in werte.items()], d["updated"][:10]


def reihe(daten, **filter):
    treffer = {k["time"]: v for k, v in daten if all(k.get(n) == w for n, w in filter.items())}
    assert treffer, f"keine Werte für {filter}"
    return treffer


QUELLEN = {
    "env": ("Eurostat: Umweltsteuern nach Wirtschaftstätigkeit (env_ac_tax)", "Eurostat: environmental taxes by economic activity (env_ac_tax)",
            "https://ec.europa.eu/eurostat/databrowser/view/env_ac_tax/default/table"),
    "gge": ("Eurostat/EEA: Treibhausgasemissionen nach Quellsektor (env_air_gge)", "Eurostat/EEA: greenhouse gas emissions by source sector (env_air_gge)",
            "https://ec.europa.eu/eurostat/databrowser/view/env_air_gge/default/table"),
    "dehst": ("Deutsche Emissionshandelsstelle: Pressemitteilung vom 7. 1. 2026", "German Emissions Trading Authority: press release of 7 January 2026",
              "https://dehst.de/SharedDocs/Pressemitteilungen/DE/2026-001-Emissionshandel-21-Milliarden-Euro.html"),
    "bmfat": ("BMF Österreich: Monatsbericht Dezember 2025 (vorläufiger Erfolg 2025)", "Austrian Finance Ministry: monthly report December 2025",
              "https://www.bmf.gv.at/dam/jcr:947de4d2-a8f9-4d15-bb84-460454cec55d/Monatsbericht_Dezember_2025.pdf"),
    "fisk": ("Büro des Fiskalrates: Budgetäre Wirkung möglicher Konsolidierungsmaßnahmen (10. 3. 2026)", "Austrian Fiscal Council office: budget effect of possible consolidation measures (10 March 2026)",
             "https://www.fiskalrat.at/dam/jcr:b06a2728-f84f-4c68-8401-2e3eb6529083/2026_Budget%C3%A4re%20Wirkung%20m%C3%B6glicher%20Konsolidierungsma%C3%9Fnahmen.pdf"),
    "eco": ("EcoAustria: Ökonomische Bewertung und Effekte von vermögensbezogenen Steuern (2023)", "EcoAustria: economic assessment of wealth-related taxes (2023)",
            "https://ecoaustria.ac.at/wp-content/uploads/2024/03/20231031_Endbericht_Vermoegensbezogene_Steuer.pdf"),
    "diw12": ("DIW Berlin: Wochenbericht 42/2012 (Bach, Beznoska)", "DIW Berlin: Wochenbericht 42/2012 (Bach, Beznoska)",
              "https://www.diw.de/de/diw_01.c.763018.de/s_7498.html"),
    "diw26": ("DIW Berlin: Politikberatung kompakt 211 (2026), im Auftrag der Linken", "DIW Berlin: Politikberatung kompakt 211 (2026), commissioned by the Left Party",
              "https://www.diw.de/documents/publikationen/73/diw_01.c.998454.de/diwkompakt_2026-211.pdf"),
    "werding": ("Werding: Demografische Alterung und öffentliche Finanzen (Bertelsmann Stiftung, 2021), Tabelle A.4", "Werding: demographic ageing and public finances (Bertelsmann Stiftung, 2021), table A.4",
                "https://www.bertelsmann-stiftung.de/fileadmin/files/user_upload/Studie_MT_Werding_Demografische_Alterung_und_oeffentliche_Finanzen_2021.pdf"),
    "ubatab": ("Umweltbundesamt: Umweltschädliche Subventionen im Jahr 2018, Tabelle 2", "German Environment Agency: environmentally harmful subsidies in 2018, table 2",
               "https://www.umweltbundesamt.de/system/files/medien/384/bilder/dateien/2_tab_umweltschaedl-subventionen_2021-12-03.pdf"),
    "diw17": ("DIW Berlin: Wochenbericht 13/2017 zur Ehegattenbesteuerung", "DIW Berlin: Wochenbericht 13/2017 on the taxation of married couples",
              "https://www.diw.de/documents/publikationen/73/diw_01.c.555128.de/17-13-1.pdf"),
    "solz": ("BMF Deutschland: Monatsbericht Juni 2025 zum Solidaritätszuschlag", "German Finance Ministry: monthly report June 2025 on the solidarity surcharge",
             "https://www.bundesfinanzministerium.de/Monatsberichte/Ausgabe/2025/06/Inhalte/Kapitel-3-Analysen/3-2-solidaritaetszuschlag-vor-bverfge.html"),
    "imk": ("IMK Policy Brief 227 (2026), mit dem Wert des 30. Subventionsberichts", "IMK Policy Brief 227 (2026), quoting the 30th federal subsidy report",
            "https://www.imk-boeckler.de/fpdf/HBS-009520/p_imk_pb_227_2026.pdf"),
    "grundst": ("Statistisches Bundesamt: Realsteuern 2024 (Pressemitteilung 309/2025)", "Federal Statistical Office: property and trade taxes 2024 (press release 309/2025)",
                "https://www.destatis.de/DE/Presse/Pressemitteilungen/2025/08/PD25_309_713.html"),
    "drv": ("Deutsche Rentenversicherung: Meldung zum Rentenpaket 2025", "German Pension Insurance: statement on the 2025 pension package",
            "https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2025/250806-statement-rentenpaket-muetterrente-III.html"),
    "uba": ("Umweltbundesamt: Umweltschädliche Subventionen in Deutschland (2021, Daten 2018)", "German Environment Agency: environmentally harmful subsidies in Germany (2021, data for 2018)",
            "https://www.umweltbundesamt.de/publikationen/umweltschaedliche-subventionen-in-deutschland-0"),
    "wegener": ("Steininger u. a.: Klimapolitik in Österreich – Kosten des Nicht-Handelns (Wegener Center, 2020; Preise 2019)", "Steininger et al.: climate policy in Austria – costs of inaction (Wegener Center, 2020; 2019 prices)",
                "https://wegcwww.uni-graz.at/publ/wegcrb/2020/WEGC-RB1-2020_Steininger-etal_Klimapolitik-InnochanceCorona-KostenNichthandeln.pdf"),
    "lbp": ("BMF Österreich: Langfristige Budgetprognose 2025", "Austrian Finance Ministry: long-term budget forecast 2025",
            "https://www.bmf.gv.at/dam/jcr:6293b7fa-4b2c-45dc-8a4c-64a643551356/Langfristige_Budgetprognose_2025.pdf"),
    "bmwk": ("Bundeswirtschaftsministerium: Kosten durch Klimawandelfolgen (IÖW, Prognos, GWS; 2023)", "German Economics Ministry: costs of climate change impacts (IÖW, Prognos, GWS; 2023)",
             "https://www.bundeswirtschaftsministerium.de/Redaktion/DE/Downloads/M-O/Merkblaetter/merkblatt-klimawandelfolgen-in-deutschland-zusammenfassung.pdf"),
}


def bau():
    env, env_stand = eurostat("Eurostat_env_ac_tax_AT_DE.json")
    gge, gge_stand = eurostat("Eurostat_env_air_gge_AT_DE.json")
    jahre = ["2022", "2023", "2024"]
    laender = {}
    for geo in ("AT", "DE"):
        steuern = {}
        schluessel = next(n for n in env[0][0] if n not in ("freq", "geo", "time", "unit", "nace_r2", "stk_flow", "sto"))
        for code in ("ENV", "NRG", "TRA", "POL_RES"):
            steuern[code] = reihe(env, geo=geo, **{schluessel: code})
        for j in jahre:
            teile = sum(steuern[c].get(j, 0) for c in ("NRG", "TRA", "POL_RES"))
            assert abs(teile - steuern["ENV"][j]) < 1, f"{geo} {j}: Umweltsteuern {steuern['ENV'][j]} ≠ Teile {teile}"
        thg = {c: reihe(gge, geo=geo, src_crf=c) for c in ("TOTX4_MEMO", "CRF1A3", "CRF1A4")}
        laender[geo] = {
            "umwelt": {c: [steuern[c].get(j) for j in jahre] for c in steuern},
            "thg": {c: [round(thg[c][j], 1) for j in jahre] for c in thg},
        }

    # ── CO2-Bepreisung außerhalb des EU-Emissionshandels (Verkehr, Gebäude) ──
    at_einnahmen = {"2024": 1176.6, "2025": 1416.6}   # Mio. €, BMF Monatsbericht Dezember 2025
    laender["AT"]["co2"] = {"preis": 45, "menge": round(at_einnahmen["2024"] / 45, 1), "einnahmen": at_einnahmen,
                            "preise": {"2024": 45, "2025": 55}, "quelle": ["bmfat"],
                            "hinweis": t("Menge aus den Einnahmen 2024 und dem Festpreis von 45 € je Tonne abgeleitet.",
                                         "Volume derived from 2024 revenue and the fixed price of €45 per tonne.")}
    laender["DE"]["co2"] = {"preis": 45, "menge": 295.0, "einnahmen": {"2024": 13000, "2025": 16000},
                            "preise": {"2024": 45, "2025": 55}, "ets1": {"2024": 5500, "2025": 5400}, "quelle": ["dehst"],
                            "hinweis": t("2024 verkaufte Zertifikate des nationalen Emissionshandels; Einnahmen auf Milliarden gerundet.",
                                         "Certificates sold in 2024 in the national trading system; revenue rounded to billions.")}

    # ── Stellschrauben mit Beträgen aus Studien: Werte in Mrd. € je Jahr, [unten, oben] ──
    def m(mid, gruppe, de, en, lo, hi, quelle, hinweis=None, art="einnahmen"):
        e = {"id": mid, "gruppe": gruppe, "name": t(de, en), "wert": [lo, hi], "quelle": quelle, "art": art}
        if hinweis:
            e["hinweis"] = t(*hinweis)
        return e

    p27 = ("Zu Preisen 2027, Erstrundeneffekt.", "At 2027 prices, first-round effect.")
    laender["AT"]["massnahmen"] = [
        m("erbsch", "vermoegen", "Erbschaftsteuer einführen (OECD-Durchschnitt)", "Introduce an inheritance tax (OECD average)", 0.8, 0.8, ["fisk"], p27),
        m("grund", "vermoegen", "Grundsteuer verdoppeln (mit Neubewertung)", "Double property tax (with revaluation)", 0.8, 0.8, ["fisk"], p27),
        m("diesel", "klima", "Mineralölsteuervorteil für Diesel streichen", "Remove the fuel tax advantage for diesel", 0.6, 0.6, ["fisk"], p27),
        m("pendler", "klima", "Pendlerpauschale und Pendlereuro streichen", "Abolish commuter allowances", 0.7, 0.7, ["fisk"], p27),
        m("dienstw", "klima", "Dienstwagen und Abstellplätze nicht mehr pauschal besteuern", "End flat-rate taxation of company cars and parking", 0.5, 0.5, ["fisk"], p27),
        m("energie", "klima", "Energieabgabenvergütung streichen", "Abolish the energy tax rebate", 0.4, 0.4, ["fisk"], p27),
        m("kfz", "klima", "Befreiungen bei Kfz-Steuer und NoVA streichen", "Remove vehicle tax exemptions", 0.1, 0.1, ["fisk"], p27),
        m("klimaticket", "klima", "Klimaticket abschaffen", "Abolish the national climate ticket", 0.5, 0.5, ["fisk"], p27, "ausgaben"),
        m("famb", "steuern", "Familienbonus und Kindermehrbetrag streichen", "Abolish the family tax credit", 1.8, 1.8, ["fisk"], p27),
        m("sonst", "steuern", "Begünstigung sonstiger Bezüge streichen (§ 67 EStG)", "End preferential taxation of special payments", 1.1, 1.1, ["fisk"], p27),
        m("alter1", "pension", "Regelpensionsalter um 1 Jahr anheben (65 → 66)", "Raise the statutory retirement age by one year (65 → 66)", 2.0, 2.5, ["fisk"],
          ("Wirkt wegen Übergangsfristen erst ab Mitte der 2030er-Jahre. Mehrausgaben für Arbeitslosigkeit und Invalidität können einen Teil aufzehren.",
           "Takes effect only from the mid-2030s because of transition periods. Higher unemployment and disability spending can offset part of it."), "ausgaben"),
        m("pens1", "pension", "Pensionsanpassung einmal 1 Punkt unter dem Anpassungsfaktor", "One pension adjustment 1 point below the statutory factor", 0.6, 0.6, ["fisk"], p27, "ausgaben"),
    ]
    laender["AT"]["vermoegen"] = {"max": 10, "vorlagen": [
        {"wert": 1.0, "name": t("OECD-Durchschnitt (Fiskalrat)", "OECD average (Fiscal Council)"), "quelle": "fisk"},
        {"wert": 3.5, "name": t("Studienspanne unten", "Lower end of studies"), "quelle": "eco"},
        {"wert": 8.3, "name": t("Studienspanne oben, ohne Ausweichen", "Upper end, without avoidance"), "quelle": "eco"},
    ], "hinweis": t("EcoAustria rechnet damit, dass von 5 Mrd. € nach Ausweich- und Wirtschaftseffekten langfristig rund 2 Mrd. € Saldowirkung bleiben.",
                    "EcoAustria expects that of €5 bn only about €2 bn remains in the long-run balance after avoidance and economic effects.")}
    laender["DE"]["vermoegen"] = {"max": 150, "vorlagen": [
        {"wert": 11.6, "name": t("1 %, Freibetrag 2 Mio. € (nach Ausweichen)", "1%, €2 m allowance (after avoidance)"), "quelle": "diw12"},
        {"wert": 100, "name": t("1–12 %, nach Ausweichen", "1–12%, after avoidance"), "quelle": "diw26"},
        {"wert": 147, "name": t("1–12 %, ohne Ausweichen", "1–12%, without avoidance"), "quelle": "diw26"},
    ], "hinweis": t("Die Werte von 2026 stammen aus einem Parteiauftrag; das DIW empfiehlt selbst eine schrittweise, international abgestimmte Einführung.",
                    "The 2026 figures come from a study commissioned by a party; DIW itself recommends gradual, internationally coordinated introduction.")}
    u18 = ("Stand 2018, ohne Ausweichverhalten.", "As of 2018, without behavioural responses.")
    min18 = ("Mindestwert, Stand 2018, ohne Ausweichverhalten.", "Lower bound, as of 2018, without behavioural responses.")

    def uba(mid, de, en, mio, hinweis=u18):
        return m(mid, "klima", de, en, mio / 1000, mio / 1000, ["ubatab"], hinweis)

    laender["DE"]["massnahmen"] = [
        m("erbsch", "vermoegen", "Verschonung von Betriebsvermögen bei der Erbschaftsteuer streichen", "End the inheritance tax exemption for business assets", 8.8, 8.8, ["imk"],
          ("Steuervergünstigung laut Subventionsbericht für 2026, ohne Ausweichverhalten.", "Tax expenditure for 2026 as reported by the government, without behavioural responses.")),
        m("grund", "vermoegen", "Grundsteuer B verdoppeln", "Double property tax B", 15.6, 15.6, ["grundst"],
          ("Rechnerisch: das Aufkommen von 2024 noch einmal.", "Arithmetic only: the 2024 revenue once more.")),
        uba("diesel", "Steuervorteil für Diesel streichen", "Remove the tax advantage for diesel", 8202),
        uba("pendler", "Entfernungspauschale streichen", "Abolish the commuting allowance", 6000,
            ("Stand 2018; die Pauschale wurde seither angehoben.", "As of 2018; the allowance has been raised since.")),
        uba("dienstw", "Privat genutzte Dienstwagen nicht mehr pauschal begünstigen", "End the flat-rate advantage for private use of company cars", 3100, min18),
        uba("kerosin", "Kerosin besteuern", "Tax kerosene", 8357,
            ("Stand 2018. International ist die Besteuerung an EU-Recht und Abkommen gebunden.", "As of 2018. International flights depend on EU law and agreements.")),
        uba("flugmwst", "Mehrwertsteuer auf internationale Flüge erheben", "Charge VAT on international flights", 3997,
            ("Stand 2018. National nur eingeschränkt umsetzbar.", "As of 2018. Only partly possible at national level.")),
        uba("tierisch", "Ermäßigte Mehrwertsteuer für tierische Produkte streichen", "End the reduced VAT rate on animal products", 5242, min18),
        uba("agrar", "Steuervergütung für Agrardiesel streichen", "Abolish the agricultural diesel rebate", 467),
        uba("kfz", "Kfz-Steuerbefreiung für landwirtschaftliche Fahrzeuge streichen", "End the vehicle tax exemption for farm vehicles", 470),
        m("splitting", "steuern", "Ehegattensplitting durch Individualbesteuerung mit übertragbarem Grundfreibetrag ersetzen",
          "Replace joint income splitting with individual taxation and a transferable allowance", 15.4, 15.4, ["diw17"],
          ("Daten von 2017, ohne Übergangsregeln. Mit Schutz bestehender Ehen kurzfristig etwa 1 bis gut 9 Mrd. €.",
           "2017 data, without transition rules. Protecting existing marriages, about €1 bn to just over €9 bn in the short run.")),
        m("soli", "steuern", "Solidaritätszuschlag abschaffen", "Abolish the solidarity surcharge", -12.6, -12.6, ["solz"],
          ("Aufkommen 2024.", "2024 revenue.")),
        m("muetter", "pension", "Mütterrente III zurücknehmen", "Reverse the third stage of the mothers' pension", 5.0, 5.0, ["drv"],
          ("Rund 5 Mrd. € je Jahr ab 2027, aus Steuermitteln.", "About €5 bn a year from 2027, tax-financed."), "ausgaben"),
    ]
    # Werding, Tabelle A.4, Variante 15: Verbesserung des gesamtstaatlichen Primärsaldos in Prozentpunkten des BIP
    laender["DE"]["alter"] = {"jahre": {"2040": 0.5, "2050": 1.2, "2060": 1.9, "2070": 2.4, "2080": 3.0}, "quelle": "werding",
        "name": t("Rentenalter ab 2031 an die Lebenserwartung koppeln (knapp 68 Jahre 2040, rund 70 Jahre 2060)",
                  "Link retirement age to life expectancy from 2031 (just under 68 in 2040, about 70 in 2060)"),
        "hinweis": t("Langfristige Modellrechnung; mit dem BIP des Basisjahrs in Euro umgerechnet. Die Studie beendet im selben Szenario auch die „Rente ab 63“.",
                     "Long-run simulation; converted into euros with base-year GDP. The same scenario also ends early retirement without deductions.")}

    # ── Kosten des Nicht-Handelns ──
    def k(wert, de, en, quelle):
        return {"wert": t(*wert), "name": t(de, en), "quelle": quelle}

    laender["AT"]["nichtstun"] = [
        k(("mind. 2 Mrd. € je Jahr", "at least €2 bn a year"), "Wetter- und Klimaschäden heute", "Weather and climate damage today", "wegener"),
        k(("3–6 Mrd. € je Jahr", "€3–6 bn a year"), "Schäden um 2030", "Damage around 2030", "wegener"),
        k(("6–12 Mrd. € je Jahr", "€6–12 bn a year"), "Schäden um 2050", "Damage around 2050", "wegener"),
        k(("rund 8 Mrd. € je Jahr", "about €8 bn a year"), "Verlorene Wertschöpfung durch den Import fossiler Energie", "Value added lost through fossil energy imports", "wegener"),
        k(("3,9–4,4 Mrd. € je Jahr", "€3.9–4.4 bn a year"), "Umweltschädliche Förderungen im Budget", "Environmentally harmful support in the budget", "wegener"),
        k(("rund 1 Mrd. € je Jahr", "about €1 bn a year"), "Öffentliche Ausgaben für Anpassung", "Public spending on adaptation", "wegener"),
        k(("2,86 Mrd. € (2021–2030)", "€2.86 bn (2021–2030)"), "Zertifikatszukäufe bei verfehlten EU-Zielen, ohne zusätzliche Maßnahmen", "Buying allowances if EU targets are missed, no further measures", "lbp"),
        k(("1,58 Mrd. € (2021–2030)", "€1.58 bn (2021–2030)"), "Dieselben Zukäufe mit den Vorhaben des Regierungsprogramms", "The same purchases with the government programme", "lbp"),
    ]
    laender["DE"]["nichtstun"] = [
        k(("mind. 145 Mrd. € (2000–2021)", "at least €145 bn (2000–2021)"), "Bereits eingetretene Schäden", "Damage already incurred", "bmwk"),
        k(("280–900 Mrd. € (2022–2050, summiert)", "€280–900 bn (2022–2050, cumulative)"), "Volkswirtschaftliche Folgekosten je nach Klimaverlauf", "Economic cost depending on warming", "bmwk"),
        k(("−0,6 bis −1,8 %", "−0.6 to −1.8%"), "Reales BIP 2050", "Real GDP in 2050", "bmwk"),
        k(("60–100 % weniger Schaden", "60–100% less damage"), "Möglich durch Anpassung (hohe Unsicherheit)", "Possible through adaptation (highly uncertain)", "bmwk"),
        k(("65,4 Mrd. € (2018)", "€65.4 bn (2018)"), "Umweltschädliche Subventionen", "Environmentally harmful subsidies", "uba"),
    ]

    daten = {
        "basisjahr": BASISJAHR, "jahre": jahre, "stand": {"env": env_stand, "gge": gge_stand},
        "laender": laender,
        "quellen": {i: {"name": t(de, en), "url": url} for i, (de, en, url) in QUELLEN.items()},
    }
    ZIEL.write_text("/* erzeugt von daten/szenarien.py – nicht von Hand bearbeiten */\nwindow.FISKAL_SZ="
                    + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"{ZIEL.name}: {ZIEL.stat().st_size:,} Bytes")
    for geo, l in laender.items():
        print(geo, "Umweltsteuern", l["umwelt"]["ENV"], "CO2-Menge", l["co2"]["menge"], "Maßnahmen", len(l["massnahmen"]))


if __name__ == "__main__":
    bau()
