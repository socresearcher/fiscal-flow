#!/usr/bin/env python3
"""Erzeugt die PNG-Symbole für Homescreen und Installation aus derselben Geometrie wie app/icon.svg.

iOS verlangt ein deckendes PNG (apple-touch-icon), Android/Chrome 192 und 512 px im Manifest sowie eine
„maskable“-Fassung, deren Zeichen in der inneren Schutzzone liegt. Aufruf: python tools/icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

APP = Path(__file__).resolve().parent.parent / "app"
GRUND, ORANGE, BLAU = "#191919", "#f47230", "#257de0"
UEBER = 4  # vierfach größer zeichnen und verkleinern: glatte Kanten


def bezier(p0, p1, p2, p3, n=200):
    for i in range(n + 1):
        t = i / n
        yield tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d
                    for a, b, c, d in zip(p0, p1, p2, p3))


# Die beiden Bänder aus icon.svg (Koordinaten im 32er-Raster)
BAENDER = [
    (ORANGE, [*bezier((5, 8), (15, 8), (17, 16), (27, 16)), *bezier((27, 22), (17, 22), (15, 14), (5, 14))]),
    (BLAU, [*bezier((5, 18), (15, 18), (17, 16), (27, 16)), *bezier((27, 22), (17, 22), (15, 24), (5, 24))]),
]


def symbol(kante, ecken=True, anteil=1.0):
    """kante: Pixel; ecken: abgerundeter Grund mit durchsichtigen Ecken; anteil: Größe der Zeichnung im Feld"""
    g = kante * UEBER
    bild = Image.new("RGBA", (g, g), (0, 0, 0, 0) if ecken else GRUND)
    stift = ImageDraw.Draw(bild)
    if ecken:
        stift.rounded_rectangle((0, 0, g - 1, g - 1), radius=g * 7 / 32, fill=GRUND)
    f = g / 32 * anteil
    # Die Zeichnung reicht von x 5–27 und y 8–24: Mitte (16, 16)
    for farbe, punkte in BAENDER:
        stift.polygon([(g / 2 + (x - 16) * f, g / 2 + (y - 16) * f) for x, y in punkte], fill=farbe)
    return bild.resize((kante, kante), Image.LANCZOS)


def main():
    ordner = APP / "icons"
    ordner.mkdir(exist_ok=True)
    # iOS rundet selbst und kennt keine Durchsichtigkeit; Safari fragt den Namen auch ohne Verweis im Wurzelordner an
    symbol(180, ecken=False).convert("RGB").save(APP / "apple-touch-icon.png", optimize=True)
    for kante in (192, 512):
        symbol(kante).save(ordner / f"icon-{kante}.png", optimize=True)
        # maskable: deckend bis zum Rand, Zeichen innerhalb des Kreises mit 80 % Durchmesser
        symbol(kante, ecken=False, anteil=0.9).convert("RGB").save(ordner / f"maskable-{kante}.png", optimize=True)
    symbol(48).save(APP / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("Symbole geschrieben:", ", ".join(sorted(p.name for p in ordner.iterdir())), "+ apple-touch-icon.png, favicon.ico")


if __name__ == "__main__":
    main()
