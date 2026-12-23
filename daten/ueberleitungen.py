"""Überleitungen zwischen den Bereichen Wirtschaft, Gesamtstaat und Sozialschutz.

Jede Zeile ist ein amtlicher Wert oder eine Summe bzw. Differenz amtlicher Werte; Differenzen sind als solche benannt.
Wo keine exakte Überleitung möglich ist (Sozialschutz ↔ Gesamtstaat), stehen die Werte nur nebeneinander, ohne Rechnung.
Umfang: 30 Länder, alle Jahre, für die Eurostat die nötigen Werte führt.

Zeilenarten:  start   Ausgangsgröße            plus / minus   Rechenschritt          summe   Zwischenergebnis
              teil    Bestandteil (eingerückt)  ergebnis       Endgröße               rest    Differenz, nicht aufteilbar
              info    Vergleichswert, nicht Teil der Rechnung
"""


def knoten_wert(ds, dim, id_, jahr):
    """Summe aller Faktenzeilen eines Knotens samt Nachfahren in einem Jahr; None, wenn keine Tabelle ihn in diesem Jahr führt."""
    if dim not in ds["dims"]:
        return None
    kinder = {}
    for k in ds["dims"][dim]["knoten"]:
        kinder.setdefault(k.get("eltern"), []).append(k["id"])
    menge, offen = set(), [id_]
    while offen:
        x = offen.pop()
        menge.add(x)
        offen.extend(kinder.get(x, []))
    for f in ds["fakten"]:
        if dim in f["dims"] and jahr in f["jahre"]:
            i, n = f["dims"].index(dim), f["jahre"].index(jahr)
            werte = [z[-1][n] for z in f["zeilen"] if z[i] in menge]
            return sum(v or 0.0 for v in werte) if any(v is not None for v in werte) else None
    return None


class Luecke(Exception):
    """Für dieses Jahr lässt sich eine Rechnung nicht vollständig aus den Quellen bilden."""


def alle_jahre(land, quelle, dsx, jahre, r3, pruefe, en, eu_mitglied=True):
    """Jede Rechnung je Jahr einzeln bilden und zusammenfügen. quelle(jahr) → (Staat, VGR) der passenden Auszüge.
    Ein Jahr, das nicht aufgeht, bleibt leer; der Grund steht in „luecken“. Rechnungen ohne ein einziges Jahr entfallen."""
    zusammen = {}
    for n, j in enumerate(jahre):
        eu, vgr = quelle(j)
        rechnungen, luecken = ueberleitungen(land, eu, vgr, dsx, [j], r3, pruefe, en, eu_mitglied)
        for u in rechnungen:
            z = zusammen.setdefault(u["id"], dict(u, schritte=[dict(x, werte=[None] * len(jahre)) for x in u["schritte"]], bip=[None] * len(jahre), luecken={}))
            for ziel, neu in zip(z["schritte"], u["schritte"], strict=True):
                ziel["werte"][n] = neu["werte"][0]
            z["bip"][n] = u["bip"][0]
        for id_, grund in luecken.items():
            zusammen.setdefault("_" + id_, {})[j] = grund
    out = []
    for id_ in ("d2", "d5", "d61", "d1", "sozial"):
        u = zusammen.get(id_)
        if not u:
            continue
        # Zeilen, die für dieses Land in keinem Jahr einen Betrag haben, entfallen; ein nicht veröffentlichter Abzug bleibt sichtbar
        u["schritte"] = [x for x in u["schritte"] if x["art"] in ("start", "ergebnis", "summe", "rest") or any(v and abs(v) > 0.05 for v in x["werte"])
                         or (x["art"] == "minus" and all(v is None for v in x["werte"]))]
        erstes = min(j for n, j in enumerate(jahre) if any(x["werte"][n] is not None for x in u["schritte"]))
        u["luecken"] = {j: g for j, g in zusammen.get("_" + id_, {}).items() if j > erstes}
        out.append(u)
    return out


def ueberleitungen(land, eu, vgr, dsx, JAHRE, r3, pruefe, en, eu_mitglied=True):
    """dsx: dict id → Datensatz. en(de, englisch) registriert die englische Fassung und gibt den deutschen Text zurück.
    Liefert (Rechnungen, Gründe fehlender Rechnungen je Kennung)."""
    tol = 0.6 if land == "AT" else 1.5
    national = land in ("AT", "DE")
    fehlt = en("Eurostat führt für dieses Jahr nicht alle nötigen Werte.", "Eurostat does not publish all values needed for this year.")
    ohne_konten = en("Eurostat führt für dieses Jahr keine Sektorkonten.", "Eurostat publishes no sector accounts for this year.")
    uneins = en("Die Eurostat-Tabellen passen für dieses Jahr nicht zusammen (negative Subventionen als Differenz).",
                "The Eurostat tables do not fit together for this year (negative subsidies as a difference).")
    datenstand = lambda: en("Unterschied zwischen zwei Eurostat-Tabellen (Datenstand oder Buchung). Er wird ausgewiesen, nicht angeglichen.",
                            "Difference between two Eurostat tables (vintage or recording). It is shown, not adjusted.")

    def voll(xs):
        if any(x is None for x in xs):
            raise Luecke(fehlt)
        return xs

    G = lambda code: voll([vgr.g.get((land, code, j)) for j in JAHRE])
    M = lambda code: voll([eu.wert("M", land, code, j) for j in JAHRE])
    T = lambda code: voll([eu.wert("T", land, code, j) for j in JAHRE])
    offen = lambda code: [eu.wert("T", land, code, j) for j in JAHRE]
    S = lambda richt, code, sek: [vgr.s.get((land, richt, code, sek, j)) or 0.0 for j in JAHRE]
    plus = lambda *xs: [sum(v) for v in zip(*xs)]
    minus = lambda a, *bs: [x - sum(v) for x, *v in zip(a, *bs)]
    W = lambda xs: [None if x is None else r3(x) for x in xs]
    gleich = lambda a, b, t: [x - y if abs(x - y) > t else 0.0 for x, y in zip(a, b)]  # ausgewiesener Unterschied zweier Tabellen
    Z = lambda name, art, werte, quelle=None, hinweis=None: {k: v for k, v in dict(name=name, art=art, werte=W(werte), quelle=quelle, hinweis=hinweis).items() if v is not None}
    pid = f"{land}-ueberleitung"
    staat, wirt, sozial = dsx[f"{land}-staat"], dsx[f"{land}-wirtschaft"], dsx[f"{land}-sozial"]
    SEKT = [("S14_S15", "private Haushalte und Organisationen ohne Erwerbszweck (S.14–S.15)", "households and non-profit institutions (S.14–S.15)"),
            ("S11", "nichtfinanzielle Kapitalgesellschaften (S.11)", "non-financial corporations (S.11)"),
            ("S12", "finanzielle Kapitalgesellschaften (S.12)", "financial corporations (S.12)"),
            ("S13", "Staat (S.13)", "general government (S.13)"),
            ("S2", "übrige Welt (S.2)", "rest of the world (S.2)")]
    out, luecken = [], {}
    if not any(vgr.s.get((land, "PAID", "D5", "S14_S15", j)) is not None for j in JAHRE):
        luecken.update(d2=ohne_konten, d5=ohne_konten, d61=ohne_konten)

    # ── 1. Produktions- und Importabgaben: netto (BIP) → brutto (Staat)
    def d2():
        d2x3, d21x31, d3s = G("D2X3"), G("D21X31"), M("D3PAY")
        d2_s13, d2_s2 = S("RECV", "D2", "S13"), S("RECV", "D2", "S2")
        d2_ges = plus(d2_s13, d2_s2)
        eu_sub = minus(d2_ges, d2x3, d3s)
        if any(x < -tol for x in eu_sub):
            raise Luecke(uneins)
        stand = gleich(M("D2REC"), minus(d2_ges, d2_s2), tol)
        for n, j in enumerate(JAHRE):
            pruefe(pid, f"{j}: Überleitung D.2: Abgaben brutto − an die übrige Welt = gov_10a_main D2REC", M("D2REC")[n], d2_ges[n] - d2_s2[n], tol)
        out.append(dict(
            id="d2", land=land,
            titel=en("Produktions- und Importabgaben: von der BIP-Rechnung zur Staatseinnahme", "Taxes on production and imports: from GDP to government revenue"),
            text=en("In der Verteilungsrechnung des BIP stehen die Produktions- und Importabgaben netto – abzüglich aller Subventionen – und für die "
                    "ganze Volkswirtschaft, einschließlich der Abgaben an die EU. Der Gesamtstaat weist brutto aus, was er selbst erhält. Die Rechnung "
                    "verwendet nur amtliche Werte; die Subventionen der EU-Institutionen ergeben sich als Differenz.",
                    "In the income approach to GDP, taxes on production and imports are shown net of all subsidies and for the whole economy, including "
                    "taxes paid to the EU. General government reports gross what it receives itself. The calculation uses official values only; the "
                    "subsidies paid by EU institutions are derived as a difference.") if eu_mitglied else
            en("In der Verteilungsrechnung des BIP stehen die Produktions- und Importabgaben netto, abzüglich aller Subventionen, und für die ganze "
               "Volkswirtschaft. Der Gesamtstaat weist brutto aus, was er selbst erhält. Die Rechnung verwendet nur amtliche Werte; die übrigen "
               "Subventionen ergeben sich als Differenz.",
               "In the income approach to GDP, taxes on production and imports are shown net of all subsidies and for the whole economy. General "
               "government reports gross what it receives itself. The calculation uses official values only; other subsidies are derived as a difference."),
            schritte=[
                Z(en("Abgaben abzüglich Subventionen (D.2 − D.3), Verteilungsrechnung des BIP", "Taxes less subsidies (D.2 − D.3), income approach to GDP"), "start", d2x3, "EU_NAMA"),
                Z(en("darin Gütersteuern netto (D.21 − D.31), Entstehungsrechnung", "of which net taxes on products (D.21 − D.31), production approach"), "teil", d21x31, "EU_NAMA"),
                Z(en("darin sonstige Produktionsabgaben netto (D.29 − D.39), in der Wertschöpfung enthalten",
                     "of which net other taxes on production (D.29 − D.39), included in value added"), "teil", minus(d2x3, d21x31), "EU_NAMA",
                  en("Differenz der beiden Originalwerte darüber.", "Difference of the two original values above.")),
                Z(en("+ Subventionen des Staates (D.3)", "+ subsidies paid by government (D.3)"), "plus", d3s, "EU_MAIN"),
                Z(en("+ Subventionen der EU-Institutionen", "+ subsidies paid by EU institutions") if eu_mitglied else
                  en("+ übrige Subventionen", "+ other subsidies"), "plus", eu_sub, "EU_NASA",
                  en("Differenz: Abgaben brutto minus Abgaben netto minus Subventionen des Staates. Subventionen zahlen laut ESVG nur der Staat und EU-Institutionen.",
                     "Difference: gross taxes less net taxes less subsidies paid by government. Under ESA only government and EU institutions pay subsidies.") if eu_mitglied else
                  en("Differenz: Abgaben brutto minus Abgaben netto minus Subventionen des Staates.", "Difference: gross taxes less net taxes less subsidies paid by government.")),
                Z(en("= Produktions- und Importabgaben insgesamt, brutto (D.2)", "= taxes on production and imports, total, gross (D.2)"), "summe", d2_ges, "EU_NASA"),
                Z(en("− an EU-Institutionen abgeführt (v. a. Zölle)", "− paid to EU institutions (mainly customs duties)") if eu_mitglied else
                  en("− an die übrige Welt", "− paid to the rest of the world"), "minus", d2_s2, "EU_NASA"),
                Z(en("± Unterschied der Tabellen", "± difference between tables"), "plus", stand, "EU_MAIN", datenstand()),
                Z(en("= Einnahme des Staates (D.2)", "= government revenue (D.2)"), "ergebnis", M("D2REC"), "EU_MAIN"),
            ],
            verweise=[dict(ds=f"{land}-wirtschaft", kette="entstehung", dim="einkommen", knoten="D2X3"),
                      dict(ds=f"{land}-wirtschaft", kette="abgaben", dim="abgabe", knoten="D2"),
                      dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten="D2")],
        ))

    # ── 2./3. Einkommen- und Vermögensteuern, Sozialbeiträge: zahlende und empfangende Sektoren
    ABGABEN = (
        ("D5", "d5",
         en("Einkommen- und Vermögensteuern: wer zahlt, was der Staat erhält", "Taxes on income and wealth: who pays, what government receives"),
         en("Die Sektorkonten zeigen, welcher Sektor die laufenden Steuern auf Einkommen und Vermögen zahlt. Was der Staat davon erhält, "
            "entspricht der Einnahme D.5 im Gesamtstaat. Wie viel davon auf Löhne entfällt, weisen die Quellen nicht aus: Die Einkommensteuer der Haushalte "
            "umfasst auch Steuern auf Pensionen, Kapitalerträge und Selbständigeneinkommen.",
            "The sector accounts show which sector pays current taxes on income and wealth. What government receives corresponds to revenue D.5 in "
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
    )

    def abgabe(code, gid, titel, text):
        schritte = []
        for sek, de, enx in SEKT:
            w = S("PAID", code, sek)
            schritte.append(Z(en(f"gezahlt von: {de}", f"paid by: {enx}"), "teil", w, "EU_NASA"))
        gez = plus(*[S("PAID", code, sek) for sek, _, _ in SEKT])
        schritte.insert(0, Z(en("gezahlt insgesamt", "paid, total"), "start", gez, "EU_NASA"))
        rest = gez
        for sek, de, enx in SEKT:
            if sek == "S13":
                continue
            w = S("RECV", code, sek)
            schritte.append(Z(en(f"− erhalten von: {de}", f"− received by: {enx}"), "minus", w, "EU_NASA"))
            rest = minus(rest, w)
        ziel = M(code + "REC")
        for n, j in enumerate(JAHRE):
            pruefe(pid, f"{j}: Überleitung {code}: gezahlt − an andere Sektoren = gov_10a_main {code}REC", ziel[n], rest[n], 2 * tol)
        schritte.append(Z(en("± Unterschied der Tabellen", "± difference between tables"), "plus", gleich(ziel, rest, 2 * tol), "EU_MAIN", datenstand()))
        schritte.append(Z(en(f"= Einnahme des Staates ({code[0]}.{code[1:]})", f"= government revenue ({code[0]}.{code[1:]})"), "ergebnis", ziel, "EU_MAIN"))
        out.append(dict(id=gid, land=land, titel=titel, text=text, schritte=schritte,
                        verweise=[dict(ds=f"{land}-wirtschaft", kette="abgaben", dim="abgabe", knoten=code),
                                  dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten=code)]))

    # ── 4. Arbeitnehmerentgelt: was sich zuordnen lässt
    def d1_():
        d1 = G("D1")
        d611, d612, d613ce = T("D611"), offen("D612"), offen("D613CE")
        null = lambda xs: [x or 0.0 for x in xs]  # was Eurostat nicht gesondert führt, bleibt im Rest und steht als „nicht veröffentlicht“ da
        rest = minus(d1, d611, null(d612), null(d613ce))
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
                  offen("D51A_C1"), "EU_TAX",
                  en("Enthält auch Steuern auf Pensionen, Kapitalerträge und Selbständigeneinkommen; die Lohnsteuer allein ist nicht ausgewiesen.",
                     "Also includes taxes on pensions, investment income and self-employment income; tax on wages alone is not shown.")),
            ],
            verweise=[dict(ds=f"{land}-wirtschaft", kette="entstehung", dim="einkommen", knoten="D1"),
                      dict(ds=f"{land}-staat", kette="esvg", dim="ausart", knoten="D1"),
                      dict(ds=f"{land}-staat", kette="esvg", dim="ein", knoten="D61")],
        ))

    # ── 5. Sozialschutz und Gesamtstaat: nur Vergleich
    def sozialschutz():
        J = JAHRE
        K = lambda dim, id_: [knoten_wert(staat, dim, id_, j) for j in J]
        cofog = "SA_COFOG" if land == "AT" else "DESTATIS_COFOG" if land == "DE" else "EU_EXP"
        soz_aus = [sozial["summen"].get(j, {}).get("ausgaben") for j in J]
        soz_ein = [sozial["summen"].get(j, {}).get("einnahmen") for j in J]
        if soz_aus[0] is None and soz_ein[0] is None:
            raise Luecke(en("Für dieses Jahr gibt es keine Sozialschutzstatistik.", "There are no social protection statistics for this year."))
        vgl = lambda name, werte, quelle, hinweis=None: {k: v for k, v in dict(name=name, art="info", werte=[r3(x) if x is not None else None for x in werte],
                                                                               quelle=quelle, hinweis=hinweis).items() if v is not None}
        if not national:
            oben = [vgl(en("Sozialausgaben laut Sozialschutzstatistik (ESSPROS)", "Social expenditure according to social protection statistics (ESSPROS)"), soz_aus, "EU27_ESSPROS_AUS"),
                    vgl(en("Einnahmen laut Sozialschutzstatistik (ESSPROS)", "Receipts according to social protection statistics (ESSPROS)"), soz_ein, "EU27_ESSPROS_EIN")]
        elif land == "AT":
            oben = [vgl(en("Sozialausgaben laut Sozialschutzstatistik (ESSOSS, Tab. 1)", "Social expenditure according to social protection statistics (ESSPROS, table 1)"), soz_aus, "SA_TAB1"),
                    vgl(en("Einnahmen laut Sozialschutzstatistik (ESSOSS, Tab. 6)", "Receipts according to social protection statistics (ESSPROS, table 6)"), soz_ein, "SA_TAB6")]
        if land != "DE":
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
        ] + ([
            en("Das BIP der Sozialschutzrechnung hat einen anderen Datenstand; Anteile am BIP sind zwischen den Bereichen nicht direkt vergleichbar.",
               "The GDP used in the social protection accounts is from a different vintage; shares of GDP are not directly comparable across areas."),
        ] if national else [])
        out.append(dict(
            id="sozial", land=land, vergleich=True,
            titel=en("Sozialschutz und Gesamtstaat: zwei Abgrenzungen", "Social protection and general government: two scopes"),
            text=en("Die Werte stehen nebeneinander, nicht in einer Rechnung. Sie messen Verschiedenes; ihre Differenz wäre keine sinnvolle Größe.",
                    "The values are shown side by side, not as a calculation. They measure different things; their difference would not be meaningful."),
            schritte=oben + [
                vgl(en("Staat: Sozialleistungen (D.62 + D.632)", "Government: social benefits (D.62 + D.632)"), K("ausart", "SOZ"), "EU_MAIN"),
                vgl(en("Staat: Aufgabenbereich Soziale Sicherung (COFOG 10)", "Government: function social protection (COFOG 10)"), K("cofog", "C10"),
                    cofog),
                vgl(en("Staat: Aufgabenbereich Gesundheitswesen (COFOG 07)", "Government: function health (COFOG 07)"), K("cofog", "C07"),
                    cofog),
                vgl(en("Staat: Sozialbeiträge (D.61)", "Government: social contributions (D.61)"), K("ein", "D61"), "EU_MAIN"),
                *([vgl(en("BIP der Sozialschutzrechnung", "GDP used in the social protection accounts"), [sozial["bip"]["werte"].get(j) for j in J], sozial["bip"]["quelle"])] if national else []),
                vgl(en("BIP laut Eurostat (Gesamtstaat, Wirtschaft)", "GDP according to Eurostat (general government, economy)"), G("B1GQ"), "EU_NAMA"),
            ],
            gruende=gruende,
            verweise=[dict(ds=f"{land}-sozial", kette=None, dim=None, knoten=None),
                      dict(ds=f"{land}-staat", kette="esvg", dim="ausart", knoten="SOZ"),
                      dict(ds=f"{land}-staat", kette="cofog", dim="cofog", knoten="C10")],
        ))

    for gid, bau in (("d2", d2), *((x[1], lambda x=x: abgabe(*x)) for x in ABGABEN), ("d1", d1_), ("sozial", sozialschutz)):
        if gid in luecken:
            continue
        vorher = len(out)
        try:
            bau()
            G("B1GQ")
        except Luecke as e:
            del out[vorher:]
            luecken[gid] = str(e)
    for u in out:
        u["bip"] = W(G("B1GQ"))
    return out, luecken

