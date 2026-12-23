/* Export: CSV aus Tabellen und Datenreihen, SVG und PNG aus den gezeichneten Diagrammen. Alles lokal.
   Diagramme außerhalb der Flussansicht tragen svg._bild = { titel, legende: [{ name, farbe, gestrichelt }], reihen: [{ name, punkte }] };
   Titel und Legende stehen dort sonst nur als HTML neben dem Bild. */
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
    const zeilen = tabellen.flatMap((tab) => [...tab.rows].map((r) => [...r.cells].map((c) => feld((c.querySelector("input") ? c.querySelector("input").value + " " : "") + c.textContent.trim())).join(";")));
    speichern(name + ".csv", new Blob(["\ufeff" + zeilen.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
  }
  /* Ein selbstständiges SVG: berechnete Stile als Attribute (die CSP verbietet style-Attribute), Diagramme untereinander */
  function bild(svgs, titel, quellen) {
    const hintergrund = getComputedStyle(document.body).backgroundColor, schrift = getComputedStyle(document.body);
    const aus = document.createElementNS(NS, "svg");
    const mess = document.createElement("canvas").getContext("2d");
    const weite = (x, px) => { mess.font = px + "px " + schrift.fontFamily; return mess.measureText(x).width; };
    const schreibe = (x, y, inhalt, px, dicke, eltern) => {
      const e = document.createElementNS(NS, "text");
      for (const [k, v] of [["x", x], ["y", y], ["fill", schrift.color], ["font-family", schrift.fontFamily], ["font-size", px], ["font-weight", dicke]]) e.setAttribute(k, v);
      e.textContent = inhalt;
      eltern.appendChild(e);
    };
    /** Text auf Zeilen verteilen, die in die Bildbreite passen */
    const zeilenVon = (inhalt, platz, px) => {
      const aus = [""];
      for (const wort of inhalt.split(" ")) {
        const neu = (aus[aus.length - 1] + " " + wort).trim();
        if (weite(neu, px) > platz && aus[aus.length - 1]) aus.push(wort); else aus[aus.length - 1] = neu;
      }
      return aus;
    };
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
      return { kopie, breite: box.width, hoehe: box.height, b: svg._bild };
    });
    const breite = Math.ceil(Math.max(...teile.map((x) => x.breite)));
    let y = 32;
    for (const x of teile) {
      if (x.b) {
        for (const z of zeilenVon(x.b.titel, breite - 16, 13)) { schreibe(8, y + 14, z, 13, 600, aus); y += 18; }
        let lx = 8;
        y += 14;
        for (const l of x.b.legende || []) {
          const w = weite(l.name, 11) + 40;
          if (lx > 8 && lx + w > breite) { lx = 8; y += 16; }
          const strich = document.createElementNS(NS, "line");
          for (const [k, v] of [["x1", lx], ["x2", lx + 18], ["y1", y - 4], ["y2", y - 4], ["stroke", l.farbe], ["stroke-width", 3], ["stroke-dasharray", l.gestrichelt ? "5 3" : "none"]]) strich.setAttribute(k, v);
          aus.appendChild(strich);
          schreibe(lx + 24, y, l.name, 11, 400, aus);
          lx += w;
        }
        y += 10;
      }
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
    for (const z of zeilenVon(quellen || FF.t("Daten: Eurostat, Statistik Austria, Destatis, BMAS; eigene Berechnung und Darstellung."), breite - 16, 11)) { schreibe(8, y + 14, z, 11, 400, aus); y += 15; }
    y += 9;
    grund.setAttribute("height", y);
    aus.prepend(grund, text);
    for (const [k, v] of [["width", breite], ["height", y], ["viewBox", `0 0 ${breite} ${y}`]]) aus.setAttribute(k, v);
    return { text: new XMLSerializer().serializeToString(aus), breite, hoehe: y };
  }
  function svg(name, svgs, titel, quellen) { speichern(name + ".svg", new Blob([bild(svgs, titel, quellen).text], { type: "image/svg+xml" })); }
  function png(name, svgs, titel, quellen) {
    const b = bild(svgs, titel, quellen), img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = b.breite * 2;
      c.height = b.hoehe * 2;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((blob) => { if (blob) speichern(name + ".png", blob); });
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(b.text);
  }
  /* Tabellen einer Ansicht für die CSV: Datenreihen der Diagramme, sichtbare Tabellen und Balkenlisten, je mit Überschrift */
  function tabellen(ziel) {
    const aus = [];
    const tab = (titel, zeilen) => {
      const e = document.createElement("table");
      for (const z of [[titel], ...zeilen, [""]]) { const r = e.insertRow(); for (const x of z) r.insertCell().textContent = x == null ? "" : x; }
      aus.push(e);
    };
    const roh = (v) => (v == null || !isFinite(v) ? "" : String(+v.toPrecision(12)).replace(".", FF.sprache.aktuell() === "en" ? "." : ","));
    const kopfVon = (e) => { const k = e.closest(".karte"), h2 = k && k.querySelector("h2"); return h2 ? h2.textContent : ""; };
    for (const e of ziel.querySelectorAll("svg, table.daten, .um-liste")) {
      if (e._bild && e._bild.reihen) {
        const jahre = [...new Set(e._bild.reihen.flatMap((r) => r.punkte.map((p) => p[0])))].sort((a, b) => a - b);
        const je = e._bild.reihen.map((r) => new Map(r.punkte));
        tab(e._bild.titel, [[FF.t("Jahr"), ...e._bild.reihen.map((r) => r.name)], ...jahre.map((j) => [e._bild.jahr ? e._bild.jahr(j) : j, ...je.map((m) => roh(m.get(j)))])]);
      } else if (e.matches("table") && !e.closest("details")) {
        tab(kopfVon(e), [...e.rows].map((r) => [...r.cells].map((c) => (c.querySelector("input") ? c.querySelector("input").value : c.textContent.trim()))));
      } else if (e.matches(".um-liste")) tab(kopfVon(e), [...e.children].map((z) => [...z.children].filter((c) => !c.matches(".um-bahn")).map((c) => c.textContent.trim())));
    }
    return aus;
  }
  /** Farbe und Strichart je Linie so, wie sie gerade gezeichnet sind (helles oder dunkles Thema) */
  function legende(svg, reihen) {
    const linien = [...svg.querySelectorAll(".um-linie")];
    return reihen.map((r, i) => { const s = getComputedStyle(linien[i]); return { name: r.name, farbe: s.stroke, gestrichelt: s.strokeDasharray !== "none" }; });
  }
  FF.export = { csv, svg, png, bild, tabellen, legende };
})(window.FF = window.FF || {});
