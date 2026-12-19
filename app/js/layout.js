/* Sankey-Layout ohne Bibliothek.
   - Spalten aus dem Modell (Stufen und Ebenen), Knotenreihenfolge = Baumreihenfolge (stabil über Jahre und Länder).
   - Ein Maßstab für alle Spalten; Flüsse dürfen mehrere Spalten überspannen.
   - Leichte Entspannung zur Mitte der verbundenen Knoten, ohne die Reihenfolge zu tauschen. */
(function (FF) {
  "use strict";

  /**
   * @param graph    Ergebnis von FF.modell.baue
   * @param opt      { breite, hoehe, ji, ky (optional, fester Maßstab), umrechnen(wert, knoten) }
   */
  function berechne(graph, opt) {
    const ji = opt.ji;
    const W = opt.breite, H = opt.hoehe;
    const rand = { l: 8, r: 8 + (opt.randRechts || 0), o: 34, u: 10 };
    const nb = opt.knotenBreite || 12;
    const ncol = Math.max(...graph.knoten.map((k) => k.col)) + 1;
    const minCol = Math.min(...graph.knoten.map((k) => k.col));
    const cols = [];
    for (let c = minCol; c < ncol; c++) cols.push([]);
    const wert = (k) => k.werte[ji] || 0;
    for (const k of graph.knoten) cols[k.col - minCol].push(k);
    const rang = (k) => (k.art === "saldo" ? 3 : k.intern ? 2 : 0);
    for (const c of cols) c.sort((a, b) => rang(a) - rang(b) || a.ord - b.ord);
    const anzahl = cols.length;
    const spaltenAbstand = anzahl > 1 ? (W - rand.l - rand.r - nb) / (anzahl - 1) : 0;
    const pad = (n) => Math.max(4, Math.min(14, (H * 0.28) / Math.max(1, n)));
    // Salden (Fehlbetrag/Überschuss) stehen räumlich abgesetzt am unteren Rand ihrer Spalte
    const ABSTAND_SALDO = 22;
    const extra = (c) => (c.some((k) => k.art === "saldo") && c.some((k) => k.art !== "saldo") ? ABSTAND_SALDO : 0);
    // Maßstab
    let ky = opt.ky;
    if (!ky) {
      ky = Infinity;
      for (const jj of opt.massstabJahre || [ji]) {
        for (const c of cols) {
          const s = c.reduce((a, k) => a + (k.werte[jj] || 0), 0);
          if (!s) continue;
          ky = Math.min(ky, (H - rand.o - rand.u - pad(c.length) * (c.length - 1) - extra(c)) / s);
        }
      }
      if (!isFinite(ky)) ky = 1;
    }
    // Startpositionen
    cols.forEach((c, ci) => {
      const x = rand.l + ci * spaltenAbstand;
      const p = pad(c.length);
      const gesamt = c.reduce((a, k) => a + Math.max(1, wert(k) * ky), 0) + p * (c.length - 1) + extra(c);
      let y = rand.o + Math.max(0, (H - rand.o - rand.u - gesamt) / 2);
      for (const k of c) {
        if (k.art === "saldo" && k === c.find((x) => x.art === "saldo")) y += extra(c);
        k.x0 = x;
        k.x1 = x + nb;
        k.h = Math.max(1, wert(k) * ky);
        k.y0 = y;
        k.y1 = y + k.h;
        k._pad = p;
        y += k.h + p;
      }
    });
    const byKey = new Map(graph.knoten.map((k) => [k.key, k]));
    const links = graph.links.map((l) => Object.assign(l, { qk: byKey.get(l.q), zk: byKey.get(l.z), w: (l.werte[ji] || 0) * ky }));
    // Entspannung
    for (let it = 0; it < 6; it++) {
      const alpha = 0.55 * Math.pow(0.7, it);
      for (const c of (it % 2 ? cols.slice().reverse() : cols)) {
        for (const k of c) {
          let s = 0, gw = 0;
          for (const l of links) {
            if (l.q === k.key) { s += mitte(l.zk) * l.w; gw += l.w; }
            if (l.z === k.key) { s += mitte(l.qk) * l.w; gw += l.w; }
          }
          if (gw > 0 && k.art !== "saldo") {
            const ziel = s / gw - k.h / 2;
            const dy = (ziel - k.y0) * alpha;
            k.y0 += dy;
            k.y1 += dy;
          }
        }
        kollision(c, rand.o, H - rand.u);
      }
    }
    // Salden ans untere Ende der Spalte heften, mit sichtbarem Abstand zu den regulären Positionen
    for (const c of cols) {
      const sal = c.filter((k) => k.art === "saldo");
      if (!sal.length) continue;
      const regulaer = c.filter((k) => k.art !== "saldo");
      const tief = regulaer.length ? Math.max(...regulaer.map((k) => k.y1)) : rand.o;
      // direkt unter der untersten regulären Position (nicht am Diagrammrand: bei kleinem Maßstab, etwa
      // Österreich neben Deutschland in Mrd. €, stünde der Saldo sonst weit abseits)
      let y = tief + ABSTAND_SALDO;
      for (const k of sal) { const d = y - k.y0; k.y0 += d; k.y1 += d; y = k.y1 + k._pad; }
      if (y - sal[sal.length - 1]._pad > H - rand.u) kollision(c, rand.o, H - rand.u);
    }
    // Flussanschlüsse
    for (const k of graph.knoten) {
      const aus = links.filter((l) => l.q === k.key).sort((a, b) => mitte(a.zk) - mitte(b.zk) || a.zk.ord - b.zk.ord);
      const ein = links.filter((l) => l.z === k.key).sort((a, b) => mitte(a.qk) - mitte(b.qk) || a.qk.ord - b.qk.ord);
      const sa = aus.reduce((s, l) => s + l.w, 0), se = ein.reduce((s, l) => s + l.w, 0);
      let y = k.y0 + Math.max(0, (k.h - sa) / 2);
      for (const l of aus) { l.sy0 = y; y += l.w; l.sy1 = y; }
      y = k.y0 + Math.max(0, (k.h - se) / 2);
      for (const l of ein) { l.ty0 = y; y += l.w; l.ty1 = y; }
    }
    for (const l of links) {
      l.x0 = l.qk.x1;
      l.x1 = l.zk.x0;
    }
    const spalten = cols.map((c, ci) => ({ x: rand.l + ci * spaltenAbstand, col: ci + minCol }));
    return { knoten: graph.knoten, links, spalten, ky, breite: W, hoehe: H, nb, spaltenAbstand, rand };
  }

  function mitte(k) { return (k.y0 + k.y1) / 2; }

  function kollision(c, oben, unten) {
    let y = oben;
    const ersterSaldo = c.find((k) => k.art === "saldo");
    const mitAbstand = ersterSaldo && c.some((k) => k.art !== "saldo");
    for (const k of c) {
      if (mitAbstand && k === ersterSaldo) y += 22;
      const dy = y - k.y0;
      if (dy > 0) { k.y0 += dy; k.y1 += dy; }
      y = k.y1 + k._pad;
    }
    const ueber = y - k_pad(c) - unten;
    if (ueber > 0) {
      let yy = unten;
      for (let i = c.length - 1; i >= 0; i--) {
        const k = c[i];
        const dy = k.y1 - yy;
        if (dy > 0) { k.y0 -= dy; k.y1 -= dy; }
        yy = k.y0 - k._pad - (mitAbstand && k === ersterSaldo ? 22 : 0);
      }
      // falls oben wieder überläuft: von oben neu stapeln (Gesamthöhe passt per Maßstab)
      let y2 = oben;
      for (const k of c) {
        if (mitAbstand && k === ersterSaldo) y2 += 22;
        if (k.y0 < y2) { const d = y2 - k.y0; k.y0 += d; k.y1 += d; }
        y2 = k.y1 + k._pad;
      }
    }
  }
  function k_pad(c) { return c.length ? c[c.length - 1]._pad : 0; }

  /** Pfad eines Flussbandes (gefüllte Fläche, damit auch lange Spannen sauber bleiben) */
  function band(l, t) {
    const x0 = l.x0, x1 = l.x1;
    const xm0 = x0 + (x1 - x0) * (t || 0.5), xm1 = x1 - (x1 - x0) * (t || 0.5);
    return `M${f(x0)},${f(l.sy0)}C${f(xm0)},${f(l.sy0)} ${f(xm1)},${f(l.ty0)} ${f(x1)},${f(l.ty0)}` +
      `L${f(x1)},${f(l.ty1)}C${f(xm1)},${f(l.ty1)} ${f(xm0)},${f(l.sy1)} ${f(x0)},${f(l.sy1)}Z`;
  }
  const f = (v) => Math.round(v * 10) / 10;

  FF.layout = { berechne, band };
})(window.FF = window.FF || {});
