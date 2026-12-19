"""Überleitungen zwischen den Bereichen Wirtschaft, Gesamtstaat und Sozialschutz.

Jede Zeile ist ein amtlicher Wert oder eine Summe bzw. Differenz amtlicher Werte; Differenzen sind als solche benannt.
Wo keine exakte Überleitung möglich ist (Sozialschutz ↔ Gesamtstaat), stehen die Werte nur nebeneinander, ohne Rechnung.

Zeilenarten:  start   Ausgangsgröße            plus / minus   Rechenschritt          summe   Zwischenergebnis
              teil    Bestandteil (eingerückt)  ergebnis       Endgröße               rest    Differenz, nicht aufteilbar
              info    Vergleichswert, nicht Teil der Rechnung
"""


def knoten_summe(ds, dim, id_, jahre):
    """Summe aller Faktenzeilen eines Knotens samt Nachfahren (je Jahr) – aus dem ersten Fakt, der die Dimension enthält."""
    kn = ds["dims"][dim]["knoten"]
    kinder = {}
    for k in kn:
        kinder.setdefault(k.get("eltern"), []).append(k["id"])
    menge, offen = set(), [id_]
    while offen:
        x = offen.pop()
        menge.add(x)
        offen.extend(kinder.get(x, []))
    for f in ds["fakten"]:
        if dim in f["dims"]:
            i = f["dims"].index(dim)
            out = [0.0] * len(jahre)
            for z in f["zeilen"]:
                if z[i] in menge:
                    for n, v in enumerate(z[-1]):
                        out[n] += v or 0.0
            return out
    raise SystemExit(f"{ds['id']}: kein Fakt mit Dimension {dim}")


def ueberleitungen(land, eu, vgr, dsx, JAHRE, r3, pruefe, en):
    """dsx: dict id → Datensatz. en(de, englisch) registriert die englische Fassung und gibt den deutschen Text zurück."""
    tol = 0.6 if land == "AT" else 1.5
    G = lambda code: [vgr.g[(land, code, j)] for j in JAHRE]
    M = lambda code: [eu.wert("M", land, code, j) for j in JAHRE]
    T = lambda code: [eu.wert("T", land, code, j) for j in JAHRE]
    S = lambda richt, code, sek: [vgr.s.get((land, richt, code, sek, j)) or 0.0 for j in JAHRE]
    plus = lambda *xs: [sum(v) for v in zip(*xs)]
    minus = lambda a, *bs: [x - sum(v) for x, *v in zip(a, *bs)]
    W = lambda xs: [r3(x) for x in xs]
    Z = lambda name, art, werte, quelle=None, hinweis=None: {k: v for k, v in dict(name=name, art=art, werte=W(werte), quelle=quelle, hinweis=hinweis).items() if v is not None}
    pid = f"{land}-ueberleitung"
    staat, wirt, sozial = dsx[f"{land}-staat"], dsx[f"{land}-wirtschaft"], dsx[f"{land}-sozial"]
    SEKT = [("S14_S15", "private Haushalte und Organisationen ohne Erwerbszweck (S.14–S.15)", "households and non-profit institutions (S.14–S.15)"),
            ("S11", "nichtfinanzielle Kapitalgesellschaften (S.11)", "non-financial corporations (S.11)"),
            ("S12", "finanzielle Kapitalgesellschaften (S.12)", "financial corporations (S.12)"),
            ("S13", "Staat (S.13)", "general government (S.13)"),
            ("S2", "übrige Welt (S.2)", "rest of the world (S.2)")]
    out = []

    # ── 1. Produktions- und Importabgaben: netto (BIP) → brutto (Staat)
    d2x3, d21x31, d3s = G("D2X3"), G("D21X31"), M("D3PAY")
    d2_s13, d2_s2 = S("RECV", "D2", "S13"), S("RECV", "D2", "S2")
    d2_ges = plus(d2_s13, d2_s2)
    eu_sub = minus(d2_ges, d2x3, d3s)
    for n, j in enumerate(JAHRE):
        if eu_sub[n] < -tol:
            raise SystemExit(f"{pid}: Subventionen der EU-Institutionen negativ ({j}: {eu_sub[n]:.1f})")
        pruefe(pid, f"{j}: Überleitung D.2: Abgaben brutto − an die übrige Welt = gov_10a_main D2REC", M("D2REC")[n], d2_ges[n] - d2_s2[n], tol)
    out.append(dict(
        id="d2", land=land,
        titel=en("Produktions- und Importabgaben: von der BIP-Rechnung zur Staatseinnahme", "Taxes on production and imports: from GDP to government revenue"),
        text=en("In der Verteilungsrechnung des BIP stehen die Produktions- und Importabgaben netto – abzüglich aller Subventionen – und für die "
                "ganze Volkswirtschaft, einschließlich der Abgaben an die EU. Der Gesamtstaat weist brutto aus, was er selbst erhält. Die Rechnung "
                "verwendet nur amtliche Werte; die Subventionen der EU-Institutionen ergeben sich als Differenz.",
                "In the income approach to GDP, taxes on production and imports are shown net of all subsidies and for the whole economy, including "
                "taxes paid to the EU. General government reports gross what it receives itself. The calculation uses official values only; the "
                "subsidies paid by EU institutions are derived as a difference."),
        schritte=[
            Z(en("Abgaben abzüglich Subventionen (D.2 − D.3), Verteilungsrechnung des BIP", "Taxes less subsidies (D.2 − D.3), income approach to GDP"), "start", d2x3, "EU_NAMA"),
            Z(en("darin Gütersteuern netto (D.21 − D.31), Entstehungsrechnung", "of which net taxes on products (D.21 − D.31), production approach"), "teil", d21x31, "EU_NAMA"),
            Z(en("darin sonstige Produktionsabgaben netto (D.29 − D.39), in der Wertschöpfung enthalten",
                 "of which net other taxes on production (D.29 − D.39), included in value added"), "teil", minus(d2x3, d21x31), "EU_NAMA",
              en("Differenz der beiden Originalwerte darüber.", "Difference of the two original values above.")),
            Z(en("+ Subventionen des Staates (D.3)", "+ subsidies paid by government (D.3)"), "plus", d3s, "EU_MAIN"),
            Z(en("+ Subventionen der EU-Institutionen", "+ subsidies paid by EU institutions"), "plus", eu_sub, "EU_NASA",
              en("Differenz: Abgaben brutto minus Abgaben netto minus Subventionen des Staates. Subventionen zahlen laut ESVG nur der Staat und EU-Institutionen.",
                 "Difference: gross taxes less net taxes less subsidies paid by government. Under ESA only government and EU institutions pay subsidies.")),
            Z(en("= Produktions- und Importabgaben insgesamt, brutto (D.2)", "= taxes on production and imports, total, gross (D.2)"), "summe", d2_ges, "EU_NASA"),
            Z(en("− an EU-Institutionen abgeführt (v. a. Zölle)", "− paid to EU institutions (mainly customs duties)"), "minus", d2_s2, "EU_NASA"),
            Z(en("= Einnahme des Staates (D.2)", "= government revenue (D.2)"), "ergebnis", M("D2REC"), "EU_MAIN"),
        ],
        verweise=[dict(ds=f"{land}-wirtschaft", kette="entstehung", dim="einkommen", knoten="D2X3"),
                  dict(ds=f"{land}-wirtschaft", kette="abgaben", dim="abgabe", knoten="D2"),
                  dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten="D2")],
    ))

    # ── 2./3. Einkommen- und Vermögensteuern, Sozialbeiträge: zahlende und empfangende Sektoren
    for code, gid, titel, text in (
        ("D5", "d5",
         en("Einkommen- und Vermögensteuern: wer zahlt, was der Staat erhält", "Taxes on income and wealth: who pays, what government receives"),
         en("Die Sektorkonten zeigen, welcher Sektor die laufenden Steuern auf Einkommen und Vermögen zahlt. Was der Staat davon erhält, ist genau "
            "die Einnahme D.5 im Gesamtstaat. Wie viel davon auf Löhne entfällt, weisen die Quellen nicht aus: Die Einkommensteuer der Haushalte "
            "umfasst auch Steuern auf Pensionen, Kapitalerträge und Selbständigeneinkommen.",
            "The sector accounts show which sector pays current taxes on income and wealth. What government receives is exactly revenue D.5 in "
            "general government. The sources do not show how much of it relates to wages: household income tax also covers taxes on pensions, "
            "investment income and self-employment income.")),
        ("D61", "d61",
         en("Sozialbeiträge: wer zahlt, was der Staat erhält", "Social contributions: who pays, what government receives"),
         en("Im ESVG zahlen die privaten Haushalte alle Sozialbeiträge, auch den Arbeitgeberanteil, weil er Teil ihres Arbeitnehmerentgelts ist. "
            "Nicht alle Beiträge gehen an den Staat: Ein Teil fließt an Versicherungen und Pensionskassen (finanzielle Kapitalgesellschaften) "
            "und an Versorgungssysteme der Arbeitgeber.",
            "Under ESA households pay all social contributions, including the employers' share, because it is part of their compensation. "
            "Not all contributions go to government: part of them goes to insurers and pension funds (financial corporations) and to employers' "
            "own schemes.")),
    ):
        schritte = []
        for sek, de, enx in SEKT:
            w = S("PAID", code, sek)
            if any(abs(x) > 0.05 for x in w):
                schritte.append(Z(en(f"gezahlt von: {de}", f"paid by: {enx}"), "teil", w, "EU_NASA"))
        gez = plus(*[S("PAID", code, sek) for sek, _, _ in SEKT])
        schritte.insert(0, Z(en("gezahlt insgesamt", "paid, total"), "start", gez, "EU_NASA"))
        rest = gez
        for sek, de, enx in SEKT:
            if sek == "S13":
                continue
            w = S("RECV", code, sek)
            if any(abs(x) > 0.05 for x in w):
                schritte.append(Z(en(f"− erhalten von: {de}", f"− received by: {enx}"), "minus", w, "EU_NASA"))
                rest = minus(rest, w)
        ziel = M(code + "REC")
        for n, j in enumerate(JAHRE):
            pruefe(pid, f"{j}: Überleitung {code}: gezahlt − an andere Sektoren = gov_10a_main {code}REC", ziel[n], rest[n], 2 * tol)
        schritte.append(Z(en(f"= Einnahme des Staates ({code[0]}.{code[1:]})", f"= government revenue ({code[0]}.{code[1:]})"), "ergebnis", ziel, "EU_MAIN"))
        out.append(dict(id=gid, land=land, titel=titel, text=text, schritte=schritte,
                        verweise=[dict(ds=f"{land}-wirtschaft", kette="abgaben", dim="abgabe", knoten=code),
                                  dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten=code)]))

    # ── 4. Arbeitnehmerentgelt: was sich zuordnen lässt
    d1 = G("D1")
    d611, d612, d613ce = T("D611"), T("D612"), T("D613CE")
    if any(v is None for v in d611 + d612 + d613ce):
        raise SystemExit(f"{pid}: D611/D612/D613CE fehlen in gov_10a_taxag")
    rest = minus(d1, d611, d612, d613ce)
    out.append(dict(
        id="d1", land=land,
        titel=en("Arbeitnehmerentgelt und Abgaben: was sich zuordnen lässt", "Compensation of employees and levies: what can be allocated"),
        text=en("Das Arbeitnehmerentgelt ist das Bruttoeinkommen aus unselbständiger Arbeit einschließlich der Arbeitgeberbeiträge. Die Beiträge, die "
                "der Staat daraus erhält, lassen sich zuordnen; die Lohnsteuer nicht, weil die Quellen sie nicht getrennt von der übrigen "
                "Einkommensteuer der Haushalte ausweisen. Der Rest ist eine Differenz und nicht weiter aufteilbar.",
                "Compensation of employees is gross income from employment including employers' contributions. The contributions government "
                "receives out of it can be allocated; tax on wages cannot, because the sources do not show it separately from other household "
                "income tax. The remainder is a difference and cannot be split further."),
        schritte=[
            Z(en("Arbeitnehmerentgelt (D.1), im Inland gezahlt", "Compensation of employees (D.1), paid in the country"), "start", d1, "EU_NAMA"),
            Z(en("davon zahlt der Staat als Arbeitgeber", "of which paid by government as employer"), "teil", M("D1PAY"), "EU_MAIN"),
            Z(en("− tatsächliche Sozialbeiträge der Arbeitgeber an den Staat (D.611)", "− employers' actual social contributions to government (D.611)"), "minus", d611, "EU_TAX"),
            Z(en("− unterstellte Sozialbeiträge der Arbeitgeber (D.612)", "− employers' imputed social contributions (D.612)"), "minus", d612, "EU_TAX",
              en("Vor allem Pensionen, die der Staat seinen Beamt:innen direkt zahlt.", "Mainly pensions government pays directly to its civil servants.")),
            Z(en("− Pflichtbeiträge der Arbeitnehmer:innen an den Staat (D.613CE)", "− compulsory employee contributions to government (D.613CE)"), "minus", d613ce, "EU_TAX"),
            Z(en("= Rest: Nettolöhne, Lohnsteuer, Beiträge an andere Träger, Abgrenzungsunterschiede",
                 "= remainder: net wages, tax on wages, contributions to other schemes, differences in scope"), "rest", rest, None,
              en("Differenz aus Originalwerten; die Quellen erlauben keine weitere Aufteilung. Die Beiträge können auch von Gebietsfremden oder an "
                 "Gebietsfremde fließen; deshalb ist der Rest nicht exakt das Nettoeinkommen.",
                 "Difference of original values; the sources do not allow a further split. Contributions can also involve non-residents, so the "
                 "remainder is not exactly net income.")),
            Z(en("zum Vergleich: Einkommensteuern der privaten Haushalte (D.51A, D.51C1)", "for comparison: taxes on household income (D.51A, D.51C1)"), "info",
              T("D51A_C1"), "EU_TAX",
              en("Enthält auch Steuern auf Pensionen, Kapitalerträge und Selbständigeneinkommen; die Lohnsteuer allein ist nicht ausgewiesen.",
                 "Also includes taxes on pensions, investment income and self-employment income; tax on wages alone is not shown.")),
        ],
        verweise=[dict(ds=f"{land}-wirtschaft", kette="entstehung", dim="einkommen", knoten="D1"),
                  dict(ds=f"{land}-staat", kette="esvg", dim="ausart", knoten="D1"),
                  dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten="D61")],
    ))

    # ── 5. Sozialschutz und Gesamtstaat: nur Vergleich
    J = JAHRE
    soz_aus = [sozial["summen"].get(j, {}).get("ausgaben") for j in J]
    soz_ein = [sozial["summen"].get(j, {}).get("einnahmen") for j in J]
    vgl = lambda name, werte, quelle, hinweis=None: {k: v for k, v in dict(name=name, art="info", werte=[r3(x) if x is not None else None for x in werte],
                                                                           quelle=quelle, hinweis=hinweis).items() if v is not None}
    if land == "AT":
        oben = [vgl(en("Sozialausgaben laut Sozialschutzstatistik (ESSOSS, Tab. 1)", "Social expenditure according to social protection statistics (ESSPROS, table 1)"), soz_aus, "SA_TAB1"),
                vgl(en("Einnahmen laut Sozialschutzstatistik (ESSOSS, Tab. 6)", "Receipts according to social protection statistics (ESSPROS, table 6)"), soz_ein, "SA_TAB6")]
        gruende = [
            en("Die Sozialschutzstatistik umfasst auch Systeme außerhalb des Staates, etwa die Entgeltfortzahlung durch Arbeitgeber und Betriebspensionen.",
               "Social protection statistics also cover schemes outside government, such as continued pay by employers and occupational pensions."),
            en("Sie zählt Leistungen, die der Staat selbst erbringt (etwa in öffentlichen Spitälern), als Sozialleistung; im Gesamtstaat stehen sie als "
               "Arbeitnehmerentgelt und Vorleistungen.",
               "They count services government provides itself (e.g. in public hospitals) as social benefits; in general government these appear as "
               "compensation of employees and intermediate consumption."),
            en("Steuermittel sind dort eine Einnahme; im konsolidierten Gesamtstaat sind sie eine interne Zahlung.",
               "Tax funding is a receipt there; in consolidated general government it is an internal payment."),
        ]
    else:
        oben = [vgl(en("Leistungen laut Sozialbudget (I-2)", "Benefits according to the social budget (I-2)"), soz_aus, "BMAS_I2"),
                vgl(en("Finanzierung laut Sozialbudget (I-2)", "Financing according to the social budget (I-2)"), soz_ein, "BMAS_I2")]
        gruende = [
            en("Das Sozialbudget umfasst auch Arbeitgebersysteme sowie private Kranken-, Pflege- und Altersvorsorge, die nicht zum Staat gehören.",
               "The social budget also covers employer schemes and private health, long-term care and old-age provision, which are not part of government."),
            en("Es zählt Leistungen, die der Staat selbst erbringt, als Sozialleistung; im Gesamtstaat stehen sie als Arbeitnehmerentgelt und Vorleistungen.",
               "It counts services government provides itself as social benefits; in general government these appear as compensation of employees "
               "and intermediate consumption."),
            en("Zuschüsse des Staates sind dort eine Finanzierungsquelle; im konsolidierten Gesamtstaat sind sie eine interne Zahlung.",
               "Government grants are a source of financing there; in consolidated general government they are an internal payment."),
        ]
    gruende += [
        en("Die Abgrenzung folgt Funktionen (Krankheit, Alter, Familie …), nicht Sektoren. Eine exakte Überleitung bräuchte eine Zuordnung je System, "
           "die nicht veröffentlicht ist – deshalb steht hier keine Differenz.",
           "The scope follows functions (sickness, old age, family …), not sectors. An exact reconciliation would need an allocation per scheme that "
           "is not published – which is why no difference is shown here."),
        en("Das BIP der Sozialschutzrechnung hat einen anderen Datenstand; Anteile am BIP sind zwischen den Bereichen nicht direkt vergleichbar.",
           "The GDP used in the social protection accounts is from a different vintage; shares of GDP are not directly comparable across areas."),
    ]
    out.append(dict(
        id="sozial", land=land, vergleich=True,
        titel=en("Sozialschutz und Gesamtstaat: zwei Abgrenzungen", "Social protection and general government: two scopes"),
        text=en("Die Werte stehen nebeneinander, nicht in einer Rechnung. Sie messen Verschiedenes; ihre Differenz wäre keine sinnvolle Größe.",
                "The values are shown side by side, not as a calculation. They measure different things; their difference would not be meaningful."),
        schritte=oben + [
            vgl(en("Staat: Sozialleistungen (D.62 + D.632)", "Government: social benefits (D.62 + D.632)"), knoten_summe(staat, "ausart", "SOZ", J), "EU_MAIN"),
            vgl(en("Staat: Aufgabenbereich Soziale Sicherung (COFOG 10)", "Government: function social protection (COFOG 10)"), knoten_summe(staat, "cofog", "C10", J),
                "SA_COFOG" if land == "AT" else "DESTATIS_COFOG"),
            vgl(en("Staat: Aufgabenbereich Gesundheitswesen (COFOG 07)", "Government: function health (COFOG 07)"), knoten_summe(staat, "cofog", "C07", J),
                "SA_COFOG" if land == "AT" else "DESTATIS_COFOG"),
            vgl(en("Staat: Sozialbeiträge (D.61)", "Government: social contributions (D.61)"), knoten_summe(staat, "ein", "D61", J), "EU_MAIN"),
            vgl(en("BIP der Sozialschutzrechnung", "GDP used in the social protection accounts"), [sozial["bip"]["werte"].get(j) for j in J], sozial["bip"]["quelle"]),
            vgl(en("BIP laut Eurostat (Gesamtstaat, Wirtschaft)", "GDP according to Eurostat (general government, economy)"), G("B1GQ"), "EU_NAMA"),
        ],
        gruende=gruende,
        verweise=[dict(ds=f"{land}-sozial", kette=None, dim=None, knoten=None),
                  dict(ds=f"{land}-staat", kette="esvg", dim="ausart", knoten="SOZ"),
                  dict(ds=f"{land}-staat", kette="cofog", dim="cofog", knoten="C10")],
    ))
    for u in out:
        u["bip"] = W(G("B1GQ"))
    return out

