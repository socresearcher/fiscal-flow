#!/usr/bin/env python3
"""Erzeugt app/vorschau.png (1200 × 630), das Bild beim Teilen eines Links.

Das Flussbild zeigt echte Werte: Einnahmen und Ausgaben des österreichischen Gesamtstaats aus app/daten/land/AT.js,
oberste Ebene. Ohne Schrift im Diagramm, damit das Bild auch klein lesbar bleibt. Aufruf: python tools/vorschaubild.py
Schrift: Segoe UI (Windows); nur gerenderte Buchstaben, keine Schriftdatei im Repository.
"""
import json
import re

from PIL import Image, ImageDraw, ImageFont

from icons import APP, bezier, symbol

B, H, U = 1200, 630, 2
GRUND, TEXT, GRAU, STAAT = "#191919", "#f2f2f2", "#b4b4b4", "#9aa0a6"
FARBEN = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"]


def seite(ds, dim, stelle):
    """Werte der obersten Ebene für das jüngste Jahr: {Knoten: Mio. €} aus der ersten Verbindung, die das Jahr führt"""
    eltern = {k["id"]: k.get("eltern") for k in ds["dims"][dim]["knoten"]}
    jahr = max(ds["summen"])
    for f in ds["fakten"]:
        if jahr in f["jahre"] and f["dims"][stelle] == dim and "staat" in f["dims"]:
            aus = {}
            for z in f["zeilen"]:
                k, w = z[stelle], z[-1][f["jahre"].index(jahr)]
                while eltern[k]:
                    k = eltern[k]
                aus[k] = aus.get(k, 0) + (w or 0)
            return jahr, {k: w for k, w in aus.items() if w > 0}
    raise SystemExit(f"Keine Verbindung für {dim} im Jahr {jahr}")


def band(bild, x0, x1, a0, a1, b0, b1, farbe):
    m = (x0 + x1) / 2
    ebene = Image.new("RGBA", bild.size, (0, 0, 0, 0))
    oben, unten = bezier((x0, a0), (m, a0), (m, b0), (x1, b0)), bezier((x1, b1), (m, b1), (m, a1), (x0, a1))
    ImageDraw.Draw(ebene).polygon([*oben, *unten], fill=farbe + "8c")
    bild.alpha_composite(ebene)


def main():
    text = (APP / "daten" / "land" / "AT.js").read_text(encoding="utf-8")
    daten = json.loads(re.search(r"=\s*(\{.*\})\s*;?\s*$", text, re.S).group(1))
    ds = next(d for d in daten["datensaetze"] if d["id"] == "AT-staat")
    jahr, ein = seite(ds, "ein", 0)
    _, aus = seite(ds, "cofog", 1)
    summe = ds["summen"][jahr]
    for name, soll, ist in (("Einnahmen", summe["einnahmen"], sum(ein.values())), ("Ausgaben", summe["ausgaben"], sum(aus.values()))):
        if abs(soll - ist) > max(100, soll * 0.005):
            raise SystemExit(f"{name}: Summe der Positionen {ist:.0f} statt {soll:.0f} Mio. €")

    bild = Image.new("RGBA", (B * U, H * U), GRUND)
    stift = ImageDraw.Draw(bild)
    links, mitte, rechts, breit = 560 * U, 850 * U, 1140 * U, 14 * U
    oben, hoehe, luecke = 70 * U, 490 * U, 8 * U
    ky = (hoehe - luecke * (len(aus) - 1)) / sum(aus.values())
    staat = sum(aus.values()) * ky
    my = oben + (hoehe - staat) / 2
    for werte, x0, x1, nach_rechts in ((ein, links + breit, mitte, False), (aus, mitte + breit, rechts, True)):
        gesamt = sum(werte.values()) * ky + luecke * (len(werte) - 1)
        y, s = oben + (hoehe - gesamt) / 2, my
        for i, (k, w) in enumerate(werte.items()):
            d, farbe = w * ky, FARBEN[i % len(FARBEN)]
            if nach_rechts:
                band(bild, x0, x1, s, s + d, y, y + d, farbe)
                stift.rectangle((rechts, y, rechts + breit, y + max(d, U)), fill=farbe)
            else:
                band(bild, x0, x1, y, y + d, s, s + d, farbe)
                stift.rectangle((links, y, links + breit, y + max(d, U)), fill=farbe)
            y, s = y + d + luecke, s + d
    stift.rectangle((mitte, my, mitte + breit, my + staat), fill=STAAT)

    schrift = lambda px, fett=False: ImageFont.truetype("C:/Windows/Fonts/" + ("segoeuib.ttf" if fett else "segoeui.ttf"), px * U)
    bild.alpha_composite(symbol(84 * U), (60 * U, 150 * U))
    stift.text((60 * U, 250 * U), "Fiscal Flow", font=schrift(68, True), fill=TEXT)
    for i, z in enumerate(("Economy, government", "and social protection")):
        stift.text((60 * U, (348 + i * 42) * U), z, font=schrift(32), fill=TEXT)
    stift.text((60 * U, 450 * U), "30 European countries · 1995–2025", font=schrift(24), fill=GRAU)
    stift.text((links, 584 * U), f"Austria, general government {jahr}: revenue → expenditure", font=schrift(17), fill=GRAU)
    bild.convert("RGB").resize((B, H), Image.LANCZOS).save(APP / "vorschau.png", optimize=True)
    print(f"app/vorschau.png: {(APP / 'vorschau.png').stat().st_size // 1024} KB, Jahr {jahr}, {len(ein)} Einnahmen, {len(aus)} Ausgaben")


if __name__ == "__main__":
    main()
