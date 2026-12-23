"""Lange Zeitreihen: baut die Jahre vor dem Kernzeitraum (2023–2025) einzeln mit denselben Bausteinen wie bauen.py und fügt sie an.

Jedes Jahr wird für sich gegliedert. So bleibt die Tiefe der jüngeren Jahre erhalten, auch wenn eine Statistik früher gröber war
oder eine Position fehlte. Jahre, deren Gliederungen sich nicht widersprechen, teilen sich eine Tabelle; sonst entsteht eine eigene
(„ein_staat~2“ …). Nichts wird zurückgerechnet, interpoliert oder aufgefüllt: Ein Jahr ohne vollständige Werte bleibt eine Lücke
und steht mit Grund in daten/abdeckung.csv."""

import sys

AB = 1990


class Lang:
    def __init__(self, B):
        self.B = B
        self.kern = list(B.JAHRE)
        self.alt = [str(j) for j in range(int(self.kern[0]) - 1, AB - 1, -1)]
        self.jahre = [str(j) for j in range(AB, int(self.kern[-1]) + 1)]
        self.abdeckung = []   # (Datensatz, Jahr, Stand, Grund)
        self.pruef = []       # Gegenproben der älteren Jahre (vollständig nur in pruefprotokoll.csv)

    # ── ein Jahr bauen
    def einzeln(self, id_, jahr, bau, en):
        """Baut einen Datensatz für ein Jahr; None, wenn er sich aus den Quellen nicht vollständig bilden lässt."""
        B = self.B
        merk, vorher = B.JAHRE, len(B.PRUEF)
        B.JAHRE = [jahr]
        d, grund = None, None
        try:
            d = bau()
        except (SystemExit, KeyError, TypeError, StopIteration) as e:
            # Ein fehlender Schlüssel heißt: Die Quelle führt für dieses Jahr einen notwendigen Wert nicht
            grund = f"notwendiger Wert fehlt in der Quelle: {e}" if isinstance(e, KeyError) else f"{type(e).__name__}: {e}"
        finally:
            B.JAHRE = merk
        neu = B.PRUEF[vorher:]
        del B.PRUEF[vorher:]
        return d, neu, grund

    # ── zusammenfügen
    @staticmethod
    def _jahre_als_dict(f):
        return {tuple(z[:-1]): {j: v for j, v in zip(f["_j"], z[-1]) if v is not None} for z in f["zeilen"]}

    def vorbereiten(self, d, jahre):
        for f in d["fakten"]:
            f["_j"] = jahre
            f["_w"] = self._jahre_als_dict(f)
        return d

    @staticmethod
    def _ahnen(dims):
        """Vorfahren je Knoten"""
        out = {}
        for dim, v in dims.items():
            eltern = {k["id"]: k.get("eltern") for k in v["knoten"]}
            for i in eltern:
                p, a = eltern[i], set()
                while p:
                    a.add(p)
                    p = eltern.get(p)
                out[(dim, i)] = a
        return out

    def anfuegen(self, basis, neu, jahr):
        """Fügt einen Einzeljahr-Datensatz an den Bestand an."""
        for dim, v in neu["dims"].items():
            if dim not in basis["dims"]:
                basis["dims"][dim] = v
                continue
            ziel = basis["dims"][dim]["knoten"]
            ids = {k["id"] for k in ziel}
            dazu = [dict(k) for k in v["knoten"] if k["id"] not in ids]
            for k in dazu:
                # Hinweise mit Beträgen oder Gründen einzelner Jahre gelten nicht für die ganze Reihe
                if k.get("hinweis", "").startswith(("Keine Aufgliederung", "Für ")):
                    del k["hinweis"]
            if dazu:
                b = self.B.Baum()
                b.knoten = ziel + dazu
                basis["dims"][dim]["knoten"] = b.ordne()
        ahnen = self._ahnen(basis["dims"])
        for f in neu["fakten"]:
            if not f["zeilen"]:
                continue
            for g in basis["fakten"]:
                if g["_id"] != f["id"] or g["dims"] != f["dims"] or g["quellen"] != f["quellen"] or jahr in g["jahre"] or g.get("nurVorrang"):
                    continue
                if self._vertraeglich(g, f, ahnen):
                    for k, w in f["_w"].items():
                        g["_w"].setdefault(k, {}).update(w)
                    g["jahre"].append(jahr)
                    break
            else:
                n = sum(1 for g in basis["fakten"] if g["_id"] == f["id"])
                basis["fakten"].append(dict(f, _id=f["id"], id=f["id"] + (f"~{n + 1}" if n else ""), jahre=[jahr], _w=dict(f["_w"])))
        for feld in ("jahrStatus", "summen"):
            basis[feld][jahr] = neu[feld].get(jahr)
        basis["bip"]["werte"][jahr] = neu["bip"]["werte"].get(jahr)
        for q in neu["quellenListe"]:
            if q not in basis["quellenListe"]:
                basis["quellenListe"].append(q)
        for k in neu["ketten"]:
            if k["id"] not in [x["id"] for x in basis["ketten"]]:
                basis["ketten"].append(k)

    @staticmethod
    def _vertraeglich(g, f, ahnen):
        """Keine Zeile der einen Tabelle darf eine Ober- oder Unterposition der anderen sein."""
        for i, dim in enumerate(f["dims"]):
            a, b = {k[i] for k in g["_w"]}, {k[i] for k in f["_w"]}
            if any(ahnen[(dim, x)] & b for x in a - b) or any(ahnen[(dim, x)] & a for x in b - a):
                return False
        return True

    def verlaengere(self, basis, stufen, en):
        """basis: Datensatz des Kernzeitraums (oder None); stufen: Funktion jahr -> [(bau, nachbereitung)], die erste, die gelingt, gilt."""
        B = self.B
        ident = basis["id"]
        self.vorbereiten(basis, self.kern)
        for f in basis["fakten"]:
            f["_id"] = f["id"]
        groesste, n_ok = {}, 0
        for jahr in self.alt:
            letzter = "keine Werte in den Quellen"
            for bau, nach in stufen(jahr):
                d, pruef, grund = self.einzeln(ident, jahr, bau, en)
                if d is None or not any(f["zeilen"] for f in d["fakten"]):
                    letzter = grund or letzter
                    continue
                if nach:
                    d = nach(d, pruef)
                fehler = [p for p in pruef if p[5] == "ABWEICHUNG"]
                if fehler:
                    letzter = "Gegenprobe weicht ab: " + "; ".join(f"{p[1]} ({p[4]})" for p in fehler[:2])
                    self.pruef += [[p[0], p[1], p[2], p[3], p[4], "ABWEICHUNG – Jahr nicht übernommen" if p[5] == "ABWEICHUNG" else p[5]] for p in fehler]
                    continue
                self.pruef += pruef
                n_ok += sum(1 for p in pruef if p[5] == "ok" and p[2])
                for p in pruef:
                    if p[5] == "Hinweis" and p[4]:
                        groesste[jahr] = max(groesste.get(jahr, 0), abs(float(p[4])))
                self.vorbereiten(d, [jahr])
                self.anfuegen(basis, d, jahr)
                self.abdeckung.append((ident, jahr, "übernommen", ", ".join(sorted({f["id"] for f in d["fakten"]}))))
                break
            else:
                self.abdeckung.append((ident, jahr, "Lücke", letzter))
        self.fertig(basis)
        basis["langPruef"] = dict(n=n_ok, groesste=max(groesste.values()) if groesste else 0, jahr=max(groesste, key=groesste.get) if groesste else None)
        return basis

    def fertig(self, d):
        """Endform: Tabellen mit Werten nur für ihre eigenen Jahre, aufsteigend."""
        for f in d["fakten"]:
            f["jahre"] = sorted(f["jahre"])
            f["zeilen"] = [list(k) + [[self.B.r3(w.get(j)) for j in f["jahre"]]] for k, w in f["_w"].items() if any(w.values())]
            for x in ("_w", "_j", "_id"):
                f.pop(x, None)
        for feld in ("jahrStatus", "summen"):
            d[feld] = {j: d[feld].get(j) for j in self.jahre if d[feld].get(j) is not None}
        d["bip"]["werte"] = {j: d["bip"]["werte"].get(j) for j in self.jahre}
