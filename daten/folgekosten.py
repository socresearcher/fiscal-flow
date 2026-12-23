"""Baut app/daten/folgekosten.js: Alterung, Umweltschäden und Arbeitslosigkeit für die Planungsansicht.

Aufruf:  python daten/folgekosten.py            baut nur aus <Quellordner>/Original/Folgekosten/
         python daten/folgekosten.py --laden    holt Eurostat, den Ageing Report und die IAO-Werte vorher neu

Quellen (alle Werte wörtlich übernommen, nichts geschätzt):
- Ageing Report 2024, Europäische Kommission/AWG: Pensionen, Gesundheit, Pflege, Bildung bis 2070 (ageing_report.csv = Auszug der Excel-Tabellen)
- EEA/ETC HE, Technical note „Estimating the external costs of industrial air pollution 2012–2021“ v2, Tabelle A1.1: Schaden je Tonne und Land
  (eea_schadenskosten.csv, aus dem PDF übertragen; Euro von 2021, Emissionen 2019)
- Umweltbundesamt, Methodenkonvention 4.0 (2026), Tabelle 1: Klimaschäden je Tonne CO₂ (uba_klimakosten.csv, Euro von 2025)
- Mourre, Poissonnier, Lausegger (2019), Europäische Kommission, Discussion Paper 98, Tabelle IV.3: Semielastizitäten (ec_semielastizitaeten.csv)
- IAO (2025), Working Paper 140: KI-Exposition je Beruf (ilo_berufe.csv = je ISCO-08-Berufsgruppe zusammengezählt)
- Eurostat: Arbeitsmarkt, Nettoverdienste, Arbeitslosigkeitsfalle, Emissionen, Wetterschäden
"""
import csv
import io
import json
import sys
from collections import defaultdict
from datetime import date

from indikatoren import API, APP, GEO, HIER, LAENDER, hole, wuerfel

AR_URL = "https://economy-finance.ec.europa.eu/document/download/403cc04f-9487-406b-a48a-22538e0d461c_en?filename=2024_Ageing_Report-Statistical_annex_all_horizontal_tables.xlsx"
ILO_URL = "https://raw.githubusercontent.com/pgmyrek/2025_GenAI_scores_ISCO08/main/Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx"
SCHADSTOFFE = {"PM2_5": "PM2_5", "NOX": "NOX", "SOX": "SOX", "NH3": "NH3", "NMVOC": "NMVOC"}  # ohne PM10: Es enthält PM2,5
# Tabellen des Ageing Report: Nummer → Kennung
AR = {"64": "pension", "107": "gesund", "114": "pflege", "131": "bildung", "135": "gesamt"}
AR_VARIANTEN = {"136": "risiko", "137": "leben", "138": "zuwanderung_mehr", "139": "zuwanderung_weniger", "140": "geburten", "141": "aeltere", "142": "tfp_mehr", "143": "tfp_weniger"}
AR_ARBEIT = {"53": "beschaeftigte", "63": "last"}  # Millionen (20–74); Nichterwerbspersonen ab 65 je 100 Beschäftigte
VJ = [2030, 2040, 2050, 2060, 2070]
ABRUF = {
    "falle": "earn_nt_unemtrp?sinceTimePeriod=2015",
    "netto": "earn_nt_net?currency=EUR&ecase=P1_NCH_AW67&sinceTimePeriod=2015",
    "keil": "earn_nt_taxwedge?sinceTimePeriod=2015",
    "slack": "lfsi_sla_a?sex=T&age=Y15-74&unit=THS_PER&sinceTimePeriod=2015",
    "leistung": "gov_10a_exp?cofog99=GF1005&sector=S13&na_item=TE&unit=MIO_EUR&sinceTimePeriod=2015",
    "erwerb": "nama_10_a10_e?nace_r2=TOTAL&unit=THS_PER&na_item=EMP_DC&sinceTimePeriod=2015",
    "mwst": "gov_10a_taxag?unit=MIO_EUR&sector=S13_S212&na_item=D211&sinceTimePeriod=2015",
    "konsum": "nama_10_gdp?unit=CP_MEUR&na_item=P31_S14&sinceTimePeriod=2015",
    "bip": "nama_10_gdp?unit=CP_MEUR&na_item=B1GQ&sinceTimePeriod=2015",
    "bip_real": "nama_10_gdp?unit=CLV20_MEUR&na_item=B1GQ&sinceTimePeriod=2015",
    "steuer_u": "nasa_10_nf_tr?unit=CP_MEUR&direct=PAID&na_item=D5&sector=S11&sector=S12&sinceTimePeriod=2015",
    "ueberschuss_u": "nasa_10_nf_tr?unit=CP_MEUR&direct=PAID&na_item=B2A3G&sector=S11&sector=S12&sinceTimePeriod=2015",
    "ueberschuss_r": "nasa_10_nf_tr?unit=CP_MEUR&direct=RECV&na_item=B2A3G&sector=S11&sector=S12&sinceTimePeriod=2015",
    "berufe": "lfsa_egai2d?sex=T&age=Y15-64&unit=THS_PER&sinceTimePeriod=2023",
    "quote": "une_rt_a_h?sex=T&age=Y15-74&unit=PC_ACT",  # 1992 bis 2020, für die Rezession nach 2008
    "thg": "env_air_gge?airpol=GHG&unit=MIO_T&src_crf=TOTX4_MEMO&sinceTimePeriod=2015",
    "luft": "env_air_emis?unit=T&src_nfr=NFR_TOT_NAT" + "".join(f"&airpol={s}" for s in SCHADSTOFFE) + "&sinceTimePeriod=2015",
    "wetter": "cli_iad_loss?unit=MEUR_KP&stk_flow=LOSS&sinceTimePeriod=1995",
}


def laden(ordner):
    import openpyxl
    ordner.mkdir(parents=True, exist_ok=True)
    geo = "".join(f"&geo={g}" for g in GEO)
    for name, abfrage in ABRUF.items():
        inhalt = hole(API + abfrage + "&format=JSON&lang=EN" + geo)
        d = json.loads(inhalt)
        if not d.get("value"):
            raise SystemExit(f"{name}: Antwort ohne Werte – {str(d)[:200]}")
        (ordner / f"{name}.json").write_bytes(inhalt)
        print(f"geladen: {name} ({len(d['value'])} Werte)")
    # Ageing Report: nur die gebrauchten Tabellen, unverändert
    buch = openpyxl.load_workbook(io.BytesIO(hole(AR_URL)), read_only=True, data_only=True)
    gebraucht, nr, titel, kopf, zeilen = {**AR, **AR_VARIANTEN, **AR_ARBEIT}, None, "", None, []
    for z in buch["cross-country_tables"].iter_rows(values_only=True):
        z = list(z)[1:]
        if isinstance(z[0], str) and z[0].startswith("Table II.1."):
            nr, titel = z[0].split(":")[0].rsplit(".", 1)[1], z[0]
        elif nr in gebraucht and z[1] == "Ch 22-70":
            kopf = z[1:]
        elif nr in gebraucht and isinstance(z[0], str) and len(z[0].strip()) == 2:
            zeilen += [[titel, z[0].strip(), k, w] for k, w in zip(kopf, z[1:]) if k is not None and w is not None]
    with open(ordner / "ageing_report.csv", "w", encoding="utf-8", newline="") as f:
        s = csv.writer(f, delimiter=";")
        s.writerow(["tabelle", "land", "jahr", "wert"])
        s.writerows(zeilen)
    print("geladen: Ageing Report,", len(zeilen), "Werte")
    # IAO: je vierstelligem Beruf Mittelwert und Stufe
    blatt = openpyxl.load_workbook(io.BytesIO(hole(ILO_URL)), read_only=True).worksheets[0].iter_rows(values_only=True)
    k, beruf = next(blatt), {}
    for z in blatt:
        d = dict(zip(k, z))
        beruf[str(d["ISCO_08"]).zfill(4)] = [d["Title"], d["mean_score_2025"], d["potential25"]]
    with open(ordner / "ilo_berufe.csv", "w", encoding="utf-8", newline="") as f:
        s = csv.writer(f, delimiter=";")
        s.writerow(["isco08", "title", "mean_score_2025", "potential25"])
        s.writerows([c] + v for c, v in sorted(beruf.items()))
    print("geladen: IAO,", len(beruf), "Berufe")
    (ordner / "stand.txt").write_text(date.today().isoformat(), encoding="utf-8")


def tabelle(pfad):
    with open(pfad, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, delimiter=";"))


def main():
    pfad = HIER / "quellen.pfad"
    ordner = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original" / "Folgekosten"
    if "--laden" in sys.argv:
        laden(ordner)
    fehler, hinweise, n = [], [], 0
    laender = LAENDER + ["EU"]

    def pruefe(was, ok, streng=True):
        nonlocal n
        n += 1
        if not ok:
            (fehler if streng else hinweise).append(was)

    # ── Alterung
    roh = defaultdict(dict)
    for z in tabelle(ordner / "ageing_report.csv"):
        roh[z["tabelle"].split(":")[0].rsplit(".", 1)[1], z["land"]][z["jahr"]] = float(z["wert"])
    aj = list(range(2022, 2071))
    alter, varianten, arbeitskraft = {}, {}, {}
    for l in laender:
        if ("135", l) not in roh:
            continue
        r = {k: [roh[t, l][str(j)] for j in aj] for t, k in AR.items()}
        for i, j in enumerate(aj):
            summe = sum(r[k][i] for k in ("pension", "gesund", "pflege", "bildung"))
            pruefe(f"Ageing Report {l} {j}: Teile {summe:.2f} = Gesamt {r['gesamt'][i]:.2f}", abs(summe - r["gesamt"][i]) < 0.02)
        for t in (*AR, *AR_VARIANTEN):
            q = roh[t, l]
            if q:
                pruefe(f"Ageing Report {l} Tabelle {t}: Veränderung 2022–2070", abs(q["Ch 22-70"] - (q["2070"] - q["2022"])) < 0.011)
        alter[l] = {k: [round(x, 2) for x in v] for k, v in r.items()}
        for t, k in AR_VARIANTEN.items():
            if roh[t, l]:
                varianten.setdefault(k, {})[l] = [round(roh[t, l][str(j)], 2) for j in VJ]
        arbeitskraft[l] = {k: [round(roh[t, l][str(j)], 3) for j in aj] for t, k in AR_ARBEIT.items() if roh[t, l]}

    # ── Umwelt
    satz = {z["land"]: {k: float(w) for k, w in z.items() if k != "land"} for z in tabelle(ordner / "eea_schadenskosten.csv")}
    for l, z in satz.items():
        for s in SCHADSTOFFE:
            if l in laender:
                pruefe(f"EEA {l} {s}: Bewertung nach Todesfällen liegt unter der nach Lebensjahren ({z[s + '_VSL']:.0f} < {z[s + '_VOLY']:.0f} €/t), so veröffentlicht", z[s + "_VSL"] >= z[s + "_VOLY"], streng=False)
    luft = wuerfel(ordner, "luft", ("airpol",))
    schaden = {}
    for l in LAENDER:
        js = [j for j in range(2015, 2030) if all((l, s, j) in luft for s in SCHADSTOFFE)]
        if l in satz and js:
            j = js[-1]
            schaden[l] = {"jahr": j, "stoffe": {s: [round(luft[l, s, j][0]), satz[l][s + "_VOLY"], satz[l][s + "_VSL"]] for s in SCHADSTOFFE}}
        else:
            hinweise.append(f"{l}: keine vollständigen Luftschadstoffwerte")
    klima = [[int(z["jahr"]), float(z["co2_1prozent"]), float(z["co2_0prozent"])] for z in tabelle(ordner / "uba_klimakosten.csv")]
    thg = {}
    for (l, j), (w, _) in wuerfel(ordner, "thg").items():
        if l not in thg or j > thg[l][0]:
            thg[l] = [j, round(w, 3)]
    wetter = defaultdict(dict)
    for (l, s, j), (w, _) in wuerfel(ordner, "wetter", ("statinfo",)).items():
        wetter[l].setdefault("mittel" if s == "AVG_30Y" else "jahr", {})[j] = w
    wetter = {l: {"jahr": sorted([j, w] for j, w in v.get("jahr", {}).items()), "mittel": (lambda m: [max(m), m[max(m)]] if m else None)(v.get("mittel", {}))} for l, v in wetter.items()}
    for l, v in wetter.items():
        pruefe(f"Wetterschäden {l}: keine negativen Werte", all(w >= 0 for _, w in v["jahr"]))

    # ── Arbeit
    q = {k: wuerfel(ordner, k) for k in ("falle", "keil", "leistung", "erwerb", "mwst", "konsum", "bip", "bip_real")}
    netto, slack = wuerfel(ordner, "netto", ("estruct",)), wuerfel(ordner, "slack", ("wstatus",))
    d5 = wuerfel(ordner, "steuer_u", ("sector",))
    ueb = {**wuerfel(ordner, "ueberschuss_u", ("sector",)), **wuerfel(ordner, "ueberschuss_r", ("sector",))}
    semi = {z["land"]: float(z["saldo_2018"]) for z in tabelle(ordner / "ec_semielastizitaeten.csv")}
    for z in tabelle(ordner / "ec_semielastizitaeten.csv"):
        pruefe(f"Semielastizität {z['land']}: Einnahmen − Ausgaben = Saldo", abs(float(z["einnahmen_2018"]) - float(z["ausgaben_2018"]) - float(z["saldo_2018"])) < 0.0025)
    arbeit = {}
    for l in laender:
        a = arbeit[l] = {}
        js = [j for j in range(2015, 2030) if (l, j) in q["falle"] and (l, j) in q["keil"] and all((l, e, j) in netto for e in ("GRS", "NET", "TAX", "SOC", "TOTAL"))]
        if js:
            j = js[-1]
            brutto, net, steuer, sv, kosten = (netto[l, e, j][0] for e in ("GRS", "NET", "TAX", "SOC", "TOTAL"))
            # Gutschriften für niedrige Löhne stehen nur im Netto; es gilt der veröffentlichte Nettobetrag
            pruefe(f"Nettoverdienst {l} {j}: Netto liegt um {net - (brutto - steuer - sv):.0f} € über Brutto − Steuer − Beiträge (Gutschriften)", abs(brutto - steuer - sv - net) < 2, streng=False)
            pruefe(f"{l} {j}: Netto unter Brutto − Steuer − Beiträge", net >= brutto - steuer - sv - 2)
            pruefe(f"{l} {j}: Abgabenkeil aus Arbeitskosten {100 * (1 - net / kosten):.1f} %, veröffentlicht {q['keil'][l, j][0]} %", abs(100 * (1 - net / kosten) - q["keil"][l, j][0]) < 0.3, streng=False)
            # Arbeitslosigkeitsfalle = 1 − (Netto in Arbeit − Netto ohne Arbeit) / Brutto
            leistung = net - brutto * (1 - q["falle"][l, j][0] / 100)
            pruefe(f"{l} {j}: Leistung bei Arbeitslosigkeit {leistung:.0f} zwischen 0 und Nettolohn {net:.0f}", 0 <= leistung <= net)
            a["person"] = {"jahr": j, "brutto": round(brutto), "netto": round(net), "kosten": round(kosten), "leistung": round(leistung), "falle": q["falle"][l, j][0], "keil": q["keil"][l, j][0]}
        js = [j for j in range(2015, 2030) if (l, "UNE", j) in slack]
        if js:
            j = js[-1]
            a["lose"] = {"jahr": j, "zahl": slack[l, "UNE", j][0], "reserve": {s: slack[l, s, j][0] for s in ("SLACK", "UEMP_PT", "SEEK_NAVL", "NSEEK_AVL") if (l, s, j) in slack}}
            teile = [slack.get((l, s, j)) for s in ("UNE", "UEMP_PT", "SEEK_NAVL", "NSEEK_AVL")]
            if all(teile) and (l, "SLACK", j) in slack:
                pruefe(f"Arbeitskräftereserve {l} {j}: Teile = Summe", abs(sum(t[0] for t in teile) - slack[l, "SLACK", j][0]) <= 4)
        for k in ("leistung", "erwerb"):
            js = [j for j in range(2015, 2030) if (l, j) in q[k]]
            if js:
                a[k] = [js[-1], q[k][l, js[-1]][0]]
        js = [j for j in range(2015, 2030) if (l, j) in q["mwst"] and (l, j) in q["konsum"]]
        if js:
            a["mwst"] = [js[-1], round(q["mwst"][l, js[-1]][0] / q["konsum"][l, js[-1]][0] * 100, 2)]
        js = [j for j in range(2015, 2030) if all((l, s, j) in x for s in ("S11", "S12") for x in (d5, ueb))]
        if js:
            j = js[-1]
            a["unternehmen"] = [j, round(sum(d5[l, s, j][0] for s in ("S11", "S12")) / sum(ueb[l, s, j][0] for s in ("S11", "S12")) * 100, 2)]
            pruefe(f"Unternehmen {l} {j}: Steuerquote {a['unternehmen'][1]} plausibel", 0 < a["unternehmen"][1] < 45, streng=False)
        for k in ("bip", "bip_real"):  # laufende Preise; verkettete Volumen (Bezugsjahr 2020) zum Umrechnen auf ein Preisjahr
            a[k] = {str(j): q[k][l, j][0] for j in range(2021, 2030) if (l, j) in q[k]}
            pruefe(f"{l}: {k} für 2021, 2024 und 2025 vorhanden", all(j in a[k] for j in ("2021", "2024", "2025")))
        if l in semi:
            a["semi"] = semi[l]
        for k in ("person", "lose", "erwerb", "mwst", "unternehmen"):
            if k not in a:
                hinweise.append(f"{l}: ohne Werte für {k}")

    # ── Berufe: Exposition gegenüber generativer KI
    gruppe = defaultdict(list)
    for z in tabelle(ordner / "ilo_berufe.csv"):
        gruppe[z["isco08"].zfill(4)[:2]].append(z)
    pruefe("IAO: 427 Berufe", sum(map(len, gruppe.values())) == 427)
    ilo = {}
    for c, v in sorted(gruppe.items()):
        ilo[c] = {"n": len(v), "exponiert": sum("Gradient" in z["potential25"] for z in v), "hoch": sum("Gradient 4" in z["potential25"] or "Gradient 3" in z["potential25"] for z in v),
                  "mittel": round(sum(float(z["mean_score_2025"]) for z in v) / len(v), 2)}
    alle = [c for c, v in ilo.items() if v["exponiert"] == v["n"]]  # Gruppen, in denen jeder einzelne Beruf exponiert ist
    besch = wuerfel(ordner, "berufe", ("isco08",))
    titel = json.loads((ordner / "berufe.json").read_text(encoding="utf-8"))["dimension"]["isco08"]["category"]["label"]
    berufe = {}
    for l in laender:
        js = [j for j in range(2023, 2030) if (l, "TOTAL", j) in besch and all((l, "OC" + c, j) in besch for c in alle)]
        if not js:
            hinweise.append(f"{l}: Beschäftigte nach Berufen unvollständig")
            continue
        j = js[-1]
        werte = {c: besch[l, "OC" + c, j][0] for c in ilo if (l, "OC" + c, j) in besch}
        gesamt = besch[l, "TOTAL", j][0]
        rest = gesamt - sum(werte.values())
        pruefe(f"Berufe {l} {j}: Gruppen ergeben {sum(werte.values()):.0f} von {gesamt:.0f} Tsd. (Rest: Streitkräfte, ohne Angabe, unterdrückte Werte)", -0.5 <= rest <= 0.05 * gesamt, streng=False)
        berufe[l] = {"jahr": j, "gesamt": gesamt, "werte": werte}

    quote = {}
    for (l, j), (w, _) in sorted(wuerfel(ordner, "quote").items()):
        quote.setdefault(l, []).append([j, w])
        pruefe(f"Arbeitslosenquote {l} {j}: {w}", 0 < w < 35)

    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:40]))
    paket = {
        "stand": (ordner / "stand.txt").read_text(encoding="utf-8").strip(),
        "alter": {"jahre": aj, "werte": alter, "variantenJahre": VJ, "varianten": varianten, "arbeit": arbeitskraft},
        "umwelt": {"luft": schaden, "klima": klima, "thg": thg, "wetter": wetter},
        "arbeit": arbeit, "quote": quote, "ilo": ilo, "iloAlle": alle, "iloTitel": {c: titel["OC" + c] for c in ilo if "OC" + c in titel}, "berufe": berufe,
        "pruefungen": {"anzahl": n, "hinweise": len(hinweise)},
    }
    js = json.dumps(paket, ensure_ascii=False, separators=(",", ":"))
    (APP / "folgekosten.js").write_text("/* erzeugt von daten/folgekosten.py – nicht von Hand bearbeiten */\nwindow.FF_FK=" + js + ";\n", encoding="utf-8")
    with open(HIER / "folgekosten_pruefung.csv", "w", encoding="utf-8-sig", newline="") as f:
        s = csv.writer(f, delimiter=";")
        s.writerow(["Hinweis: Lücken und Auffälligkeiten der Quellen, unverändert übernommen"])
        s.writerows([[h] for h in hinweise])
    print(f"{n} Prüfungen, 0 Abweichungen, {len(hinweise)} Hinweise; {len(js) // 1024} KB")


if __name__ == "__main__":
    main()
