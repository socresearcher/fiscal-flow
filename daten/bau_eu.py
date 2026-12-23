"""EU-Staaten ohne nationale Quellen: Gesamtstaat-Gliederung COFOG und Sozialschutz (ESSPROS) aus Eurostat.
Wird von bauen.py benutzt; die Bausteine (Baum, fakt, en …) kommen von dort."""

# Eurostat-Kürzel (Griechenland = EL), deutscher und englischer Name
LAENDER = [
    ("AT", "Österreich", "Austria"), ("BE", "Belgien", "Belgium"), ("BG", "Bulgarien", "Bulgaria"), ("HR", "Kroatien", "Croatia"),
    ("CY", "Zypern", "Cyprus"), ("CZ", "Tschechien", "Czechia"), ("DK", "Dänemark", "Denmark"), ("DE", "Deutschland", "Germany"),
    ("EE", "Estland", "Estonia"), ("FI", "Finnland", "Finland"), ("FR", "Frankreich", "France"), ("EL", "Griechenland", "Greece"),
    ("HU", "Ungarn", "Hungary"), ("IE", "Irland", "Ireland"), ("IT", "Italien", "Italy"), ("LV", "Lettland", "Latvia"),
    ("LT", "Litauen", "Lithuania"), ("LU", "Luxemburg", "Luxembourg"), ("MT", "Malta", "Malta"), ("NL", "Niederlande", "Netherlands"),
    ("PL", "Polen", "Poland"), ("PT", "Portugal", "Portugal"), ("RO", "Rumänien", "Romania"), ("SK", "Slowakei", "Slovakia"),
    ("SI", "Slowenien", "Slovenia"), ("ES", "Spanien", "Spain"), ("SE", "Schweden", "Sweden"),
    # außerhalb der EU, soweit Eurostat den Staatshaushalt führt
    ("NO", "Norwegen", "Norway"), ("IS", "Island", "Iceland"), ("CH", "Schweiz", "Switzerland"),
]
NATIONAL = ("AT", "DE")  # eigene nationale Quellen; alle anderen kommen vollständig von Eurostat


def cofog(eux, land, jahre):
    """COFOG-Werte (Mio. €) aus gov_10a_exp: {(„07“ / „07.1“ / „TOTAL“, Jahr): Wert}; nur veröffentlichte Werte."""
    w = {}
    for (geo, code, jahr), v in eux.x.items():
        if geo != land or jahr not in jahre:
            continue
        c = "TOTAL" if code == "TOTAL" else code[2:4] + (f".{int(code[4:])}" if len(code) > 4 else "")
        w[(c, jahr)] = v
    return w


FUNKTIONEN = [("SICK", "krankheit"), ("DIS", "invaliditaet"), ("OLD", "alter"), ("SRV", "hinterbliebene"), ("FAM", "familie"),
              ("UNE", "arbeitslosigkeit"), ("HOU", "wohnen"), ("EXCL", "ausgrenzung")]


class Esspros:
    def __init__(self, ordner, eurostat):
        self.werte, self.status = {}, {}
        for datei, feld in (("spr_exp_func", "spfunc"), ("spr_exp_type", "spdeps"), ("spr_rec_sumt", "sptype")):
            ids, w, st = eurostat(ordner / f"{datei}_EU27.json", True)
            for k, v in w.items():
                c = dict(zip(ids, k))
                if c["unit"] == "MIO_EUR":
                    self.werte[(datei, c["geo"], c[feld], c["time"])] = v
                    if "p" in st.get(k, ""):
                        self.status[(c["geo"], c["time"])] = True

    def wert(self, datei, land, code, jahr):
        return self.werte.get((datei, land, code, jahr))


# Vergleiche zwischen verschiedenen Eurostat-Datensätzen: unterschiedlicher Datenstand, daher Hinweis statt Abbruch.
QUERPRUEFUNGEN = ("COFOG insgesamt (Eurostat) = TE", "COFOG-Blätter = TE", "gov_10a_main", "D.2 ohne Sektorzuordnung", "gezahlt (alle Sektoren")


def bip_differenz(d, zeilen, en):
    """Irland weist zwischen den Rechenwegen und dem BIP eine statistische Differenz aus."""
    treffer = [p for p in zeilen if p[5] == "ABWEICHUNG" and p[0] == "IE-wirtschaft" and ("Entstehung: " in p[1] or "Verteilung: " in p[1])]
    for p in treffer:
        p[5] = "Hinweis"
    if d and treffer:
        d["hinweise"].append(en("Irland: Die Rechenwege von Eurostat weichen vom veröffentlichten BIP ab (statistische Differenz); sie erscheint als Differenz der Rechenwege.",
                                "Ireland: Eurostat's approaches differ from published GDP (statistical discrepancy); it appears as the difference between the approaches."))


def querhinweise(d, zeilen, en):
    """Stuft Abweichungen zwischen Datensätzen als Hinweis ein und nennt die größte je Jahr im Datensatz."""
    groesste = {}
    for p in zeilen:
        if p[5] == "ABWEICHUNG" and p[4] and any(q in p[1] for q in QUERPRUEFUNGEN):
            p[5] = "Hinweis"
            j, betrag = p[1][:4], abs(float(p[4]))
            groesste[j] = max(groesste.get(j, 0), betrag)
    if d and groesste:
        liste = ", ".join(f"{j}: {w:,.0f}".replace(",", " ") for j, w in sorted(groesste.items()))
        d["hinweise"].append(en(f"Die Eurostat-Datensätze haben unterschiedliche Datenstände; größte Abweichung zwischen ihnen in Mio. €: {liste}. "
                                "Ein Saldo im Diagramm kann diese Abweichung enthalten.",
                                f"The Eurostat datasets have different vintages; largest discrepancy between them in € million: {liste}. "
                                "A balance shown in the chart may include this discrepancy."))


def sozial(land, ess, vgr, B, nur_ausgaben=False):
    """B: Modul bauen (Baum, fakt, pruefe, r3, en, JAHRE, FUNK_TOP)."""
    ds, en, JAHRE = f"{land}-sozial", B.en, B.JAHRE
    A = lambda code, j: ess.wert("spr_exp_func", land, code, j)
    T = lambda code, j: ess.wert("spr_exp_type", land, code, j)
    R = lambda code, j: ess.wert("spr_rec_sumt", land, code, j)
    aus_j = [j for j in JAHRE if T("TOTAL", j) is not None and T("SPR", j) is not None]
    ein_j = [j for j in JAHRE if R("TOTAL", j) is not None and not nur_ausgaben]
    if not aus_j:
        return None
    tol = 2.0  # bis zu acht Einzelwerte, je auf 0,01 Mio. € bzw. umgerechnete Landeswährung gerundet
    ba, ein = B.Baum(), {}
    ba.add("versicherte", en("Beiträge der geschützten Personen", "Contributions by protected persons"))
    ba.add("arbeitgeber", en("Sozialbeiträge der Arbeitgeber", "Employers' social contributions"))
    ba.add("steuer", en("Zuschüsse des Staates", "General government contributions"), hinweis=en("Mittel aus den Haushalten der Gebietskörperschaften.", "Funds from government budgets."))
    ba.add("steuer|zweck", en("Zweckgebundene Steuern", "Earmarked taxes"), "steuer")
    ba.add("steuer|allgemein", en("Allgemeine Staatsmittel", "General government revenue"), "steuer")
    ba.add("sonstige", en("Sonstige Einnahmen", "Other receipts"))
    ba.add("sonstige|besitz", en("Besitzeinkommen", "Property income"), "sonstige")
    ba.add("sonstige|sonst", en("Sonstige", "Other"), "sonstige")
    for blatt, code in (("versicherte", "SCO_PER_PRO"), ("arbeitgeber", "SCO_EMPL"), ("steuer|zweck", "GOV_GEN_EM"),
                        ("steuer|allgemein", "GOV_GEN_REVGEN"), ("sonstige|besitz", "REC_OTH_PROP"), ("sonstige|sonst", "REC_OTH_O")):
        w = {j: R(code, j) for j in ein_j if R(code, j) is not None}
        if any(w.values()):
            ein[(blatt, "SOS")] = w
    for j in ein_j:
        B.pruefe(ds, f"{j}: ESSPROS Summe der Einnahmenarten = Einnahmen insgesamt", R("TOTAL", j), sum(v.get(j, 0) for v in ein.values()), tol)
    bf, aus = B.Baum(), {}
    namen = dict(B.FUNK_TOP)
    for code, fid in FUNKTIONEN:
        w = {j: A(code, j) for j in aus_j if A(code, j) is not None}
        if any(w.values()):
            bf.add(fid, namen[fid])
            aus[("SOS", fid)] = w
    for fid, code in (("verwaltung", "ADM"), ("sonstige", "OTH")):
        w = {j: T(code, j) for j in aus_j if T(code, j) is not None}
        if any(w.values()):
            bf.add(fid, namen[fid])
            aus[("SOS", fid)] = w
    for j in aus_j:
        B.pruefe(ds, f"{j}: ESSPROS Summe der Funktionen = Sozialleistungen", T("SPR", j), sum(A(c, j) or 0 for c, _ in FUNKTIONEN), tol)
        B.pruefe(ds, f"{j}: ESSPROS Leistungen, Verwaltung und Sonstiges = Ausgaben insgesamt", T("TOTAL", j), sum(v.get(j, 0) for v in aus.values()), tol)
    g = B.Baum()
    g.add("SOS", en("Sozialschutz insgesamt", "Social protection, total"), hinweis=en("Alle Sozialschutzsysteme nach ESSPROS, ohne Zahlungen zwischen den Systemen.",
                                                                               "All social protection schemes under ESSPROS, excluding transfers between schemes."))
    fakten = [B.fakt("ausgaben", ["gesamt", "funktion"], ["EU27_ESSPROS_AUS"], aus)]
    if ein:
        fakten.insert(0, B.fakt("einnahmen", ["art", "gesamt"], ["EU27_ESSPROS_EIN"], ein))
    summen = {}
    for j in JAHRE:
        e, a = R("TOTAL", j), T("TOTAL", j)
        summen[j] = dict(einnahmen=B.r3(e), ausgaben=B.r3(a), saldo=B.r3(e - a) if e is not None and a is not None else None)
    status = {j: ("noch nicht veröffentlicht" if j not in aus_j else "vorläufig laut Eurostat" if ess.status.get((land, j)) else
                  "von Eurostat nicht als vorläufig gekennzeichnet") for j in JAHRE}
    en("noch nicht veröffentlicht", "not yet published")
    return dict(
        id=ds, land=land, bereich="sozial", titel=en("Sozialschutz (ESSPROS)", "Social protection (ESSPROS)"), einheit="Mio. €",
        jahrStatus=status,
        dims={"art": dict(name="Einnahmenarten", kurz="Einnahmenart", seite="links", knoten=ba.knoten),
              "gesamt": dict(name="Sozialschutz", kurz="Gesamt", seite="mitte", knoten=g.knoten),
              "funktion": dict(name=en("Funktionen", "Functions"), kurz="Funktion", seite="rechts", knoten=bf.knoten)},
        fakten=fakten,
        ketten=[dict(id="arten", name="Einnahmenarten → Sozialschutz → Funktionen", dims=["art", "gesamt", "funktion"], bilanz="gesamt")],
        bilanzNamen=dict(zu=en("Fehlbetrag", "Shortfall"), ab=en("Überschuss", "Surplus"),
                         hinweis=en("Differenz zwischen Einnahmen und Ausgaben nach ESSPROS.", "Difference between receipts and expenditure under ESSPROS.")),
        summen=summen,
        summenNamen=dict(einnahmen=en("Einnahmen insgesamt", "Total receipts"), ausgaben=en("Ausgaben insgesamt", "Total expenditure"), saldo="Saldo"),
        bip=dict(werte={j: B.r3(vgr.g.get((land, "B1GQ", j))) for j in JAHRE}, quelle="EU27_NAMA"),
        quellenListe=["EU27_ESSPROS_EIN", "EU27_ESSPROS_AUS", "EU27_NAMA"],
        hinweise=[en("Europäische Sozialschutzstatistik ESSPROS in der Gliederung von Eurostat. Sie ist nicht mit dem Aufgabenbereich Soziale Sicherung (COFOG 10) "
                     "gleichzusetzen und gliedert gröber als die nationalen Tabellen für Österreich und Deutschland.",
                     "European social protection statistics (ESSPROS) in Eurostat's breakdown. They are not the same as the government function social protection "
                     "(COFOG 10) and are less detailed than the national tables for Austria and Germany.")],
    )
