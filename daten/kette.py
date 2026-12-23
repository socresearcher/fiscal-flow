"""Baut app/daten/kette.js (Namen, Jahre) und app/daten/kette/XX.js (je Land): Wertschöpfung und Einkommensentstehung je
Wirtschaftsbereich und Einkommen je Sektor, 30 Länder.

Aufruf:  python daten/kette.py            baut aus <Quellordner>/Original/Staat/EU/ (AT, DE) und …/EU27/ (übrige Länder)
         python daten/kette.py --laden    holt die beiden Auszüge für die übrigen Länder vorher neu
Die Verknüpfungen selbst stehen in app/js/kettenmodell.js; Staatseinnahmen, -ausgaben und Sozialschutz kommen aus
demselben Datenpaket wie die Diagramme (fiskaldaten.js), damit es jeden Wert nur einmal gibt.
Österreich und Deutschland behalten die Auszüge, aus denen auch ihre Diagramme gebaut sind (gleicher Datenstand).
B.2a3g je Bereich ist nicht veröffentlicht und wird als B.1g − D.1 − (D.29 − D.39) berechnet (Identität).
"""
import itertools
import json
import sys
import urllib.request
from pathlib import Path

from eu27 import API, LAENDER

HIER = Path(__file__).resolve().parent
APP = HIER.parent / "app" / "daten"
JAHRE = ["2023", "2024", "2025"]
NATIONAL = ("AT", "DE")
POSTEN = ["B1G", "D1", "D11", "D29X39"]
HAUPT = ("B1GQ", "B1G", "D21X31", "D21", "D31", "D1", "B2A3G", "D2X3")
SEKTOREN = ["S11", "S12", "S13", "S14_S15", "S2"]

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


def laden(ordner):
    codes = ["TOTAL", *(k for ks in BAUM.values() for k in ks.split())]
    for name, abfrage in (
        ("nama_10_a64", "nama_10_a64?unit=CP_MEUR" + "".join(f"&na_item={x}" for x in POSTEN) + "".join(f"&nace_r2={x}" for x in codes)),
        ("nasa_10_nf_tr_einkommen", "nasa_10_nf_tr?unit=CP_MEUR&na_item=D1&na_item=B2A3G&direct=PAID&direct=RECV" + "".join(f"&sector={x}" for x in ["S1", *SEKTOREN])),
    ):
        url = API + abfrage + "&format=JSON&lang=EN" + "".join(f"&geo={g}" for g in LAENDER) + f"&sinceTimePeriod={JAHRE[0]}"
        with urllib.request.urlopen(url, timeout=300) as r:
            roh = r.read()
        if not json.loads(roh).get("value"):
            raise SystemExit(f"{name}: keine Werte")
        (ordner / f"{name}_EU27.json").write_bytes(roh)
        print(f"geladen: {name} ({len(roh) // 1024} KB)")


def leser(d, w):
    """Zugriff nach Dimensionsnamen statt nach Reihenfolge"""
    ids = d["id"]
    return lambda **c: w.get(tuple(c[k] for k in ids))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    pfad = HIER / "quellen.pfad"
    staat = ((HIER / pfad.read_text(encoding="utf-8").strip()).resolve() if pfad.exists() else HIER / "quellen") / "Original" / "Staat"
    if "--laden" in sys.argv:
        laden(staat / "EU27")
    auszug = {}
    for art, ordner, zusatz in (("national", "EU", "AT_DE"), ("eurostat", "EU27", "EU27")):
        teile = [jsonstat(staat / ordner / f"{n}_{zusatz}.json") for n in ("nama_10_a64", "nasa_10_nf_tr_einkommen", "nama_10_gdp_komponenten")]
        auszug[art] = dict(meta=[d for d, _ in teile], lies=[leser(d, w) for d, w in teile])
    namen_de = jsonstat(staat / "EU" / "nama_10_a64_namen_de.json")[0]["dimension"]["nace_r2"]["category"]["label"]
    namen_en = auszug["national"]["meta"][0]["dimension"]["nace_r2"]["category"]["label"]
    eltern = {k: p for p, ks in BAUM.items() for k in ks.split()}
    bereiche = [dict(id=c, eltern=eltern.get(c), de=namen_de[c], en=namen_en[c]) for c in ["TOTAL", *eltern]]
    n, fehler, unvollstaendig, hinweise, groesse = 0, [], 0, [], 0
    (APP / "kette").mkdir(exist_ok=True)

    for l in LAENDER:
        q = auszug["national" if l in NATIONAL else "eurostat"]
        fest = dict(freq="A", unit="CP_MEUR", geo=l)
        a64, nasa, gdp = q["lies"]
        werte = {b["id"]: {p: [a64(nace_r2=b["id"], na_item=p, time=j, **fest) for j in JAHRE] for p in POSTEN} for b in bereiche}
        einkommen = {f"{art}_{p}": {s: [nasa(direct=art, na_item=p, sector=s, time=j, **fest) for j in JAHRE] for s in ["S1", *SEKTOREN]}
                     for art in ("PAID", "RECV") for p in ("D1", "B2A3G")}
        bip = {p: [gdp(na_item=p, time=j, **fest) for j in JAHRE] for p in HAUPT}
        abweichung = {}

        def pruefe(jahr, was, a, b, tol, zwischen=None):
            """zwischen: Vergleich zweier Datensätze. Verschiedene Datenstände werden mit Betrag ausgewiesen, nicht angeglichen."""
            nonlocal n
            n += 1
            if a is not None and b is not None and abs(a - b) <= tol:
                return
            if zwischen and a is not None and b is not None and l not in NATIONAL:
                abweichung.setdefault(jahr, {})[zwischen] = round(a - b, 1)
                hinweise.append(f"{l} {jahr} {was}: {a:.1f} / {b:.1f}")
            else:
                fehler.append(f"{l} {jahr} {was}: {a} / {b}")

        for i, j in enumerate(JAHRE):
            v = lambda c, p: werte[c][p][i]
            for p, ks in BAUM.items():
                for posten in POSTEN:
                    teile = [v(k, posten) for k in ks.split()]
                    if v(p, posten) is None or any(t is None for t in teile):
                        unvollstaendig += 1
                        continue
                    pruefe(j, f"{p} {posten}: Teile = Summe", sum(teile), v(p, posten), 0.5 + 0.11 * len(teile) if l == "AT" else 1 + len(teile))
            G = lambda p: bip[p][i]
            if v("TOTAL", "B1G") is not None:
                pruefe(j, "B.1g je Bereich = Hauptaggregat", v("TOTAL", "B1G"), G("B1G"), 1, "B1G")
                pruefe(j, "D.1 je Bereich = Hauptaggregat", v("TOTAL", "D1"), G("D1"), 1, "D1")
                if v("TOTAL", "D29X39") is not None:
                    pruefe(j, "B.2a3g berechnet = Hauptaggregat", v("TOTAL", "B1G") - v("TOTAL", "D1") - v("TOTAL", "D29X39"), G("B2A3G"), 2, "B2A3G")
            # Irland weist eine statistische Differenz zwischen den Rechenwegen aus
            diff = "DIFF" if l == "IE" else None
            if G("B1GQ") is not None:
                pruefe(j, "BIP = B.1g + D.21−D.31", G("B1G") + G("D21X31"), G("B1GQ"), 2, diff)
                pruefe(j, "BIP = D.1 + B.2a3g + D.2−D.3", G("D1") + G("B2A3G") + G("D2X3"), G("B1GQ"), 2, diff)
            e = einkommen
            for posten in ("D1", "B2A3G"):
                if e[f"PAID_{posten}"]["S1"][i] is None:
                    continue
                teile = [e[f"PAID_{posten}"][x][i] or 0 for x in ("S11", "S12", "S13", "S14_S15")]
                pruefe(j, f"{posten}: Sektoren = Gesamtwirtschaft", sum(teile), e[f"PAID_{posten}"]["S1"][i], 3, "SEKTOR" if l == "IE" else None)
            if e["PAID_B2A3G"]["S1"][i] is not None:
                pruefe(j, "B.2a3g Sektorkonten = VGR", e["PAID_B2A3G"]["S1"][i], G("B2A3G"), max(5, G("B2A3G") * 0.005), "SEKTOR")
        leer = lambda o: all(x is None for r in o.values() for x in r)
        daten = dict(
            stand=dict(nama=q["meta"][0]["updated"][:10], nasa=q["meta"][1]["updated"][:10]),
            werte={c: w for c, w in werte.items() if not leer(w)}, bip=bip,
            einkommen=None if all(leer(o) for o in einkommen.values()) else einkommen, abweichung=abweichung)
        text = f"/* erzeugt von daten/kette.py, nicht von Hand ändern */\nwindow.FF_KETTE.laender.{l} = " + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n"
        (APP / "kette" / f"{l}.js").write_text(text, encoding="utf-8", newline="\n")
        groesse += len(text)
    if fehler:
        raise SystemExit(f"{len(fehler)} von {n} Prüfungen abweichend:\n  " + "\n  ".join(fehler[:25]))
    kern = dict(jahre=JAHRE, bereiche=bereiche, laender={})
    text = "/* erzeugt von daten/kette.py, nicht von Hand ändern */\nwindow.FF_KETTE = " + json.dumps(kern, ensure_ascii=False, separators=(",", ":")) + ";\n"
    (APP / "kette.js").write_text(text, encoding="utf-8", newline="\n")
    with open(HIER / "kette_pruefung.csv", "w", encoding="utf-8-sig", newline="") as fh:
        fh.write("Hinweis: Eurostat-Datensätze mit verschiedenem Datenstand bzw. statistische Differenz; Mio. Euro, nicht angeglichen\n" + "\n".join(hinweise) + "\n")
    print(f"kette.js {len(text) // 1024} KB, {len(LAENDER)} Länder {groesse // 1024} KB; {len(bereiche) - 1} Bereiche; {n} Prüfungen, 0 Abweichungen, "
          f"{len(hinweise)} Hinweise; {unvollstaendig} Summen nicht prüfbar (Teile nicht veröffentlicht)")


if __name__ == "__main__":
    main()
