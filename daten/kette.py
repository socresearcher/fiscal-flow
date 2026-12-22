"""Baut app/daten/kette.js: Wertschöpfung und Einkommensentstehung je Wirtschaftsbereich und Einkommen je Sektor.

Aufruf:  python daten/kette.py      liest nur <Quellordner>/Original/Staat/EU/
Die Verknüpfungen selbst stehen in app/js/kettenmodell.js; Staatseinnahmen, -ausgaben und Sozialschutz kommen aus
demselben Datenpaket wie die Diagramme (fiskaldaten.js), damit es jeden Wert nur einmal gibt.
B.2a3g je Bereich ist nicht veröffentlicht und wird als B.1g − D.1 − (D.29 − D.39) berechnet (Identität).
"""
import itertools
import json
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
JAHRE = ["2023", "2024", "2025"]
LAENDER = ["AT", "DE"]
POSTEN = ["B1G", "D1", "D11", "D29X39"]

# Gliederung NACE Rev. 2 (A*10 → A*64). Deckungsgleiche Einzelkinder (D35, O84, P85, L68, U99) entfallen;
# L68A ist eine „darunter“-Position (unterstellte Mieten) und würde doppelt zählen.
BAUM = {
    "TOTAL": "A B-E F G-I J K L M_N O-Q R-U", "A": "A01 A02 A03", "B-E": "B C D E",
    "C": "C10-C12 C13-C15 C16-C18 C19 C20 C21 C22_C23 C24_C25 C26 C27 C28 C29_C30 C31-C33",
    "C16-C18": "C16 C17 C18", "C22_C23": "C22 C23", "C24_C25": "C24 C25", "C29_C30": "C29 C30", "C31-C33": "C31_C32 C33",
    "E": "E36 E37-E39", "G-I": "G H I", "G": "G45 G46 G47", "H": "H49 H50 H51 H52 H53", "J": "J58-J60 J61 J62_J63",
    "J58-J60": "J58 J59_J60", "K": "K64 K65 K66", "M_N": "M N", "M": "M69-M71 M72 M73-M75", "M69-M71": "M69_M70 M71",
    "M73-M75": "M73 M74_M75", "N": "N77 N78 N79 N80-N82", "O-Q": "O P Q", "Q": "Q86 Q87_Q88", "R-U": "R S T U",
    "R": "R90-R92 R93", "S": "S94 S95 S96",
}


def jsonstat(pfad):
    d = json.loads(pfad.read_text(encoding="utf-8"))
    codes = [sorted(d["dimension"][k]["category"]["index"], key=d["dimension"][k]["category"]["index"].get) for k in d["id"]]
    aus = {}
    for p, kombi in enumerate(itertools.product(*codes)):
        v = d["value"].get(str(p))
        if v is not None:
            aus[kombi] = v
    return d, aus


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    pfad = HIER / "quellen.pfad"
    ordner = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original" / "Staat" / "EU"
    a64, w = jsonstat(ordner / "nama_10_a64_AT_DE.json")
    namen_de = jsonstat(ordner / "nama_10_a64_namen_de.json")[0]["dimension"]["nace_r2"]["category"]["label"]
    namen_en = a64["dimension"]["nace_r2"]["category"]["label"]
    nf, s = jsonstat(ordner / "nasa_10_nf_tr_einkommen_AT_DE.json")
    haupt, h = jsonstat(ordner / "nama_10_gdp_komponenten_AT_DE.json")

    eltern = {k: p for p, ks in BAUM.items() for k in ks.split()}
    bereiche = [dict(id=c, eltern=eltern.get(c), de=namen_de[c], en=namen_en[c]) for c in ["TOTAL", *eltern]]
    werte = {l: {b["id"]: {n: [w.get(("A", "CP_MEUR", b["id"], n, l, j)) for j in JAHRE] for n in POSTEN} for b in bereiche} for l in LAENDER}
    sektoren = ["S11", "S12", "S13", "S14_S15", "S2"]
    einkommen = {l: {f"{art}_{posten}": {sek: [s.get(("A", "CP_MEUR", art, posten, sek, l, j)) for j in JAHRE] for sek in ["S1", *sektoren]}
                     for art in ("PAID", "RECV") for posten in ("D1", "B2A3G")} for l in LAENDER}
    # Gesamtwirtschaftliche Posten; Reihenfolge der Dimensionen wie in der Datei
    def gesamt(l, posten, j):
        c = dict(freq="A", unit="CP_MEUR", na_item=posten, geo=l, time=j)
        return h.get(tuple(c[k] for k in haupt["id"]))
    bip = {l: {p: [gesamt(l, p, j) for j in JAHRE] for p in ("B1GQ", "B1G", "D21X31", "D21", "D31", "D1", "B2A3G", "D2X3")} for l in LAENDER}

    n, fehler = 0, []

    def pruefe(was, a, b, tol):
        nonlocal n
        n += 1
        if a is None or b is None or abs(a - b) > tol:
            fehler.append(f"{was}: {a} / {b}")

    unvollstaendig = 0
    for l in LAENDER:
        for i, j in enumerate(JAHRE):
            v = lambda c, p: werte[l][c][p][i]
            for p, ks in BAUM.items():
                for posten in POSTEN:
                    teile = [v(k, posten) for k in ks.split()]
                    if v(p, posten) is None or any(t is None for t in teile):
                        unvollstaendig += 1
                        continue
                    pruefe(f"{l} {j} {p} {posten}: Teile = Summe", sum(teile), v(p, posten), 0.5 + 0.11 * len(teile) if l == "AT" else 1 + len(teile))
            pruefe(f"{l} {j} B.1g je Bereich = Hauptaggregat", v("TOTAL", "B1G"), bip[l]["B1G"][i], 1)
            pruefe(f"{l} {j} D.1 je Bereich = Hauptaggregat", v("TOTAL", "D1"), bip[l]["D1"][i], 1)
            rest = v("TOTAL", "B1G") - v("TOTAL", "D1") - v("TOTAL", "D29X39")
            pruefe(f"{l} {j} B.2a3g berechnet = Hauptaggregat", rest, bip[l]["B2A3G"][i], 2)
            pruefe(f"{l} {j} BIP = B.1g + D.21−D.31", bip[l]["B1G"][i] + bip[l]["D21X31"][i], bip[l]["B1GQ"][i], 2)
            pruefe(f"{l} {j} BIP = D.1 + B.2a3g + D.2−D.3", bip[l]["D1"][i] + bip[l]["B2A3G"][i] + bip[l]["D2X3"][i], bip[l]["B1GQ"][i], 2)
            e = einkommen[l]
            for posten in ("D1", "B2A3G"):
                teile = [e[f"PAID_{posten}"][x][i] or 0 for x in ("S11", "S12", "S13", "S14_S15")]
                pruefe(f"{l} {j} {posten}: Sektoren = Gesamtwirtschaft", sum(teile), e[f"PAID_{posten}"]["S1"][i], 3)
            pruefe(f"{l} {j} B.2a3g Sektorkonten = VGR", e["PAID_B2A3G"]["S1"][i], bip[l]["B2A3G"][i], max(5, bip[l]["B2A3G"][i] * 0.005))
    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:25]))
    daten = dict(jahre=JAHRE, stand=dict(nama=a64["updated"][:10], nasa=nf["updated"][:10]), bereiche=bereiche, werte=werte, einkommen=einkommen, bip=bip)
    text = "/* erzeugt von daten/kette.py, nicht von Hand ändern */\nwindow.FF_KETTE = " + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n"
    (APP / "kette.js").write_text(text, encoding="utf-8", newline="\n")
    print(f"kette.js {len(text) // 1024} KB; {len(bereiche) - 1} Bereiche; {n} Prüfungen, 0 Abweichungen; {unvollstaendig} Summen nicht prüfbar (Teile nicht veröffentlicht)")


if __name__ == "__main__":
    main()
