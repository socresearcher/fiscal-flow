/* Export der Flussansicht: CSV aus den Tabellenzeilen, SVG und PNG aus dem gezeichneten Diagramm. Alles lokal. */
(function (FF) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const STIL = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linejoin", "opacity",
    "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "paint-order", "display", "visibility"];

  function speichern(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function csv(name, tabellen) {
    const feld = (s) => '"' + s.replace(/^(?=[=+@])/, "'").replace(/"/g, '""') + '"';
    const zeilen = tabellen.flatMap((tab) => [...tab.rows].map((r) => [...r.cells].map((c) => feld(c.textContent.trim())).join(";")));
    speichern(name + ".csv", new Blob(["\ufeff" + zeilen.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
  }
  /* Ein selbstständiges SVG: berechnete Stile als Attribute (die CSP verbietet style-Attribute), Diagramme untereinander */
  function bild(svgs, titel) {
    const hintergrund = getComputedStyle(document.body).backgroundColor, schrift = getComputedStyle(document.body);
    const aus = document.createElementNS(NS, "svg");
    const teile = svgs.map((svg) => {
      const kopie = svg.cloneNode(true);
      const alt = [svg, ...svg.querySelectorAll("*")], neu = [kopie, ...kopie.querySelectorAll("*")];
      alt.forEach((e, i) => {
        const s = getComputedStyle(e);
        for (const p of STIL) { const v = s.getPropertyValue(p); if (v) neu[i].setAttribute(p, v); }
        if (/aufknopf|aufknoepfe/.test(neu[i].getAttribute("class") || "")) neu[i].setAttribute("display", "none"); // Bedienknöpfe gehören nicht ins Bild
        neu[i].removeAttribute("class");
      });
      for (const e of kopie.querySelectorAll("[display=none]")) e.remove();
      const box = svg.viewBox.baseVal;
      return { kopie, breite: box.width, hoehe: box.height };
    });
    const breite = Math.ceil(Math.max(...teile.map((x) => x.breite)));
    let y = 32;
    for (const x of teile) {
      x.kopie.setAttribute("x", 0);
      x.kopie.setAttribute("y", y);
      x.kopie.setAttribute("width", x.breite);
      x.kopie.setAttribute("height", x.hoehe);
      aus.appendChild(x.kopie);
      y += Math.ceil(x.hoehe) + 16;
    }
    const grund = document.createElementNS(NS, "rect"), text = document.createElementNS(NS, "text");
    for (const [k, v] of [["width", breite], ["height", y], ["fill", hintergrund]]) grund.setAttribute(k, v);
    for (const [k, v] of [["x", 8], ["y", 20], ["fill", schrift.color], ["font-family", schrift.fontFamily], ["font-size", 14], ["font-weight", 600]]) text.setAttribute(k, v);
    text.textContent = titel;
    const quelle = text.cloneNode();
    for (const [k, v] of [["y", y + 14], ["font-size", 11], ["font-weight", 400]]) quelle.setAttribute(k, v);
    quelle.textContent = FF.t("Daten: Eurostat, Statistik Austria, Destatis, BMAS; eigene Berechnung und Darstellung.");
    y += 24;
    grund.setAttribute("height", y);
    aus.prepend(grund, text);
    aus.appendChild(quelle);
    for (const [k, v] of [["width", breite], ["height", y], ["viewBox", `0 0 ${breite} ${y}`]]) aus.setAttribute(k, v);
    return { text: new XMLSerializer().serializeToString(aus), breite, hoehe: y };
  }
  function svg(name, svgs, titel) { speichern(name + ".svg", new Blob([bild(svgs, titel).text], { type: "image/svg+xml" })); }
  function png(name, svgs, titel) {
    const b = bild(svgs, titel), img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = b.breite * 2;
      c.height = b.hoehe * 2;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((blob) => { if (blob) speichern(name + ".png", blob); });
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(b.text);
  }
  FF.export = { csv, svg, png, bild };
})(window.FF = window.FF || {});
