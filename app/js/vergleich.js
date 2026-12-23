/* Zeitverlauf, Struktur und Ländervergleich: Werte einer Stufe über alle Jahre mit Daten, je Land oder gegenübergestellt. */
(function (FF) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attr, eltern) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr || {})) if (v != null) e.setAttribute(k, v);
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };

  /**
   * Werte einer Stufe für alle Jahre: Für jedes Jahr wird der Graph mit demselben Ansichtszustand gebaut
   * (ohne automatische Bündelung). Fehlt die Stufe in der gewählten Kette für ein Jahr, wird eine andere
   * Kette desselben Datensatzes verwendet, die die Stufe in diesem Jahr enthält – vermerkt in „herkunft“.
   */
  function reihen(ds, ketteId, dim, zust) {
    const J = FF.daten.jahre;
    const z = Object.assign({}, zust, { schwelle: 0, nurJahr: true, fokus: zust.fokus && zust.fokus.dim === dim ? null : zust.fokus });
    const zeilen = new Map();
    const herkunft = J.map(() => null);
    const vermerke = new Set(); // Tabellen mit abweichendem Datenstand
    const ketten = [ds.ketten.find((k) => k.id === ketteId)].concat(ds.ketten.filter((k) => k.id !== ketteId)).filter(Boolean);
    J.forEach((jahr, ji) => {
      for (const k of ketten) {
        if (!k.dims.includes(dim)) continue;
        const g = FF.modell.baue(ds, k.id, jahr, z);
        if (g.fehler || !g.stufen.includes(dim)) continue;
        // In anderen Ketten nur Knoten übernehmen, die gleich gegliedert sind
        const ks = g.knoten.filter((n) => n.dim === dim && n.art !== "saldo" && n.art !== "zwischen");
        if (!ks.length) continue;
        if (k.id !== ketteId && zeilen.size && !ks.some((n) => zeilen.has(n.id))) continue;
        herkunft[ji] = k.id === ketteId ? null : k.name;
        for (const p of g.paare) if ((p.a === dim || p.b === dim) && p.jahrHinweis && p.jahrHinweis[jahr]) vermerke.add(p.jahrHinweis[jahr]);
        for (const n of ks) {
          if (!zeilen.has(n.id)) zeilen.set(n.id, { id: n.id, name: n.name, ord: n.ord, tiefe: n.tiefe, intern: n.intern, art: n.art, dim, werte: J.map(() => null) });
          zeilen.get(n.id).werte[ji] = n.werte[ji];
        }
        break;
      }
    });
    const liste = [...zeilen.values()].sort((a, b) => (a.intern - b.intern) || a.ord - b.ord);
    const summe = J.map((_, ji) => {
      const v = liste.filter((r) => !r.intern).map((r) => r.werte[ji]).filter((x) => x != null);
      return v.length ? v.reduce((a, b) => a + b, 0) : null;
    });
    return { zeilen: liste, summe, herkunft, vermerke: [...vermerke] };
  }

  function basisFuer(ds, einheit, summe, ji) {
    if (einheit === "bip") return ds.bip.werte[FF.daten.jahre[ji]];
    if (einheit === "anteil") return summe[ji];
    return null;
  }

  /* Wirkung einer Zunahme auf den Saldo: +1 verbessert, −1 verschlechtert, 0 ohne fiskalische Wertung */
  function wirkung(bereich, dim) {
    if (bereich !== "staat" && bereich !== "sozial") return 0;
    if (dim === "ein" || dim === "sektor" || dim === "art") return 1;
    if (dim === "cofog" || dim === "ausart" || dim === "funktion") return -1;
    return 0;
  }
  const urteil = (p, w) => (!w || !p ? "" : p * w > 0 ? "gut" : "schlecht");

  /* 100-%-Strukturbalken je Jahr (und Land) */
  function struktur(ziel, bloecke, opt) {
    const C = FF.sankey.farben();
    const J = FF.daten.jahre;
    const breite = Math.max(240, ziel.clientWidth || 600);
    const schmal = breite < 520;
    const beschr = schmal ? (bloecke.length > 1 ? 62 : 42) : 74, rechts = 8, zh = 30, gap = 10;
    const zeilen = [];
    if (opt.jahre.length > 6) { saeulen(ziel, bloecke, opt); return; }
    for (const b of bloecke) opt.jahre.forEach((ji) => zeilen.push({ b, ji, label: (bloecke.length > 1 ? b.land + " " : "") + J[ji] }));
    const H = zeilen.length * (zh + gap) + 6;
    const svg = svgEl("svg", { viewBox: `0 0 ${breite} ${H}`, width: breite, height: H, class: "struktur", role: "img", "aria-label": FF.t("Struktur je Jahr in Prozent") });
    const W = breite - beschr - rechts;
    zeilen.forEach((z, i) => {
      const y = i * (zh + gap) + 3;
      const t = svgEl("text", { x: beschr - 8, y: y + zh / 2, "text-anchor": "end", "dominant-baseline": "middle", class: "achse" }, svg);
      t.textContent = z.label;
      const s = z.b.daten.summe[z.ji];
      if (!s) {
        const tt = svgEl("text", { x: beschr, y: y + zh / 2, "dominant-baseline": "middle", class: "achse leer" }, svg);
        tt.textContent = FF.t("keine Daten für dieses Jahr");
        return;
      }
      let x = beschr;
      for (const r of z.b.daten.zeilen) {
        if (r.intern) continue;
        const v = r.werte[z.ji];
        if (!v) continue;
        const w = (v / s) * W;
        const farbe = farbeFuer(z.b.ds, r, C);
        const rect = svgEl("rect", { x: x, y: y, width: Math.max(0, w - 2), height: zh, rx: 3, fill: farbe, class: "stueck" }, svg);
        rect._info = { r, ji: z.ji, b: z.b, anteil: (v / s) * 100 };
        if (schmal ? w > 46 : w > 64) {
          const tt = svgEl("text", { x: x + 6, y: y + zh / 2, "dominant-baseline": "middle", class: "seg-t" + (hell(farbe) ? " dunkel" : "") }, svg);
          const name = r.name.length > Math.floor(w / 7) - 6 ? r.name.slice(0, Math.max(3, Math.floor(w / 7) - 8)) + "…" : r.name;
          tt.textContent = schmal ? FF.fmt.prozent((v / s) * 100) : name + " " + FF.fmt.prozent((v / s) * 100);
        }
        x += w;
      }
    });
    svg._bild = { titel: opt.titel || FF.t("Struktur je Jahr in Prozent"), legende: legendeVon(bloecke, C) };
    svg.addEventListener("pointermove", (ev) => {
      const r = ev.target.closest(".stueck");
      if (!r) { opt.tooltip.weg(); return; }
      const i = r._info;
      opt.tooltip.zeige([{ wert: FF.fmt.prozent(i.anteil) }, { titel: i.r.name }, { zeile: `${i.b.land} ${FF.daten.jahre[i.ji]}: ${FF.fmt.wert(i.r.werte[i.ji], "mrd")}` }], ev.clientX, ev.clientY);
    });
    svg.addEventListener("pointerleave", () => opt.tooltip.weg());
    ziel.replaceChildren(svg);
  }

  /* Runde Achsenschritte */
  function schritte(max) {
    const roh = max / 4, zehn = Math.pow(10, Math.floor(Math.log10(roh || 1)));
    const s = [1, 2, 2.5, 5, 10].map((x) => x * zehn).find((x) => x >= roh);
    const out = [];
    for (let v = 0; v <= max * 1.0001; v += s) out.push(v);
    return out;
  }
  /* Viele Jahre: eine gestapelte Säule je Jahr, in der gewählten Einheit. Jahre ohne Daten bleiben leer. */
  function saeulen(ziel, bloecke, opt) {
    const C = FF.sankey.farben(), J = FF.daten.jahre;
    const breite = Math.max(260, ziel.clientWidth || 600), H = breite < 520 ? 250 : 300;
    const links = opt.einheit === "mrd" ? 74 : 46, unten = 22, oben = 8, W = breite - links - 6, h0 = H - unten - oben;
    const svg = svgEl("svg", { viewBox: `0 0 ${breite} ${H * bloecke.length}`, width: breite, height: H * bloecke.length, class: "struktur saeulen", role: "img", "aria-label": opt.titel + ", " + J[opt.jahre[0]] + "–" + J[opt.jahre[opt.jahre.length - 1]] });
    bloecke.forEach((b, bi) => {
      const y0 = bi * H + oben;
      const wert = (v, ji) => { const basis = basisFuer(b.ds, opt.einheit, b.daten.summe, ji); return v == null ? null : opt.einheit === "mrd" ? v / 1000 : basis ? (v / basis) * 100 : null; };
      const max = Math.max(1e-9, ...opt.jahre.map((ji) => wert(b.daten.summe[ji], ji) || 0));
      const y = (v) => y0 + h0 - (v / max) * h0;
      for (const v of schritte(max)) {
        svgEl("line", { x1: links, x2: breite - 6, y1: y(v), y2: y(v), class: v ? "raster" : "nulllinie" }, svg);
        svgEl("text", { x: links - 6, y: y(v), "text-anchor": "end", "dominant-baseline": "middle", class: "achse" }, svg).textContent = opt.einheit === "mrd" ? FF.fmt.wert(v * 1000, "mrd") : FF.fmt.prozentGanz(v);
      }
      const sch = W / opt.jahre.length, bw = Math.min(26, sch - (sch > 14 ? 4 : 2)), jede = Math.ceil(34 / sch);
      opt.jahre.forEach((ji, i) => {
        const x = links + i * sch + (sch - bw) / 2;
        if ((opt.jahre.length - 1 - i) % jede === 0) svgEl("text", { x: x + bw / 2, y: y0 + h0 + 15, "text-anchor": "middle", class: "achse" }, svg).textContent = J[ji];
        let lauf = 0;
        for (const r of b.daten.zeilen) {
          const v = r.intern ? null : wert(r.werte[ji], ji);
          if (!v || v < 0) continue;
          const hh = (v / max) * h0;
          const rect = svgEl("rect", { x, y: y(lauf + v), width: bw, height: Math.max(0.5, hh - (hh > 3 ? 1 : 0)), fill: farbeFuer(b.ds, r, C), class: "stueck" }, svg);
          rect._info = { r, ji, b };
          lauf += v;
        }
      });
    });
    svg._bild = { titel: opt.titel, legende: legendeVon(bloecke, C) };
    svg.addEventListener("pointermove", (ev) => {
      const seg = ev.target.closest(".stueck");
      if (!seg) { opt.tooltip.weg(); return; }
      const { r, ji, b } = seg._info, basis = basisFuer(b.ds, opt.einheit, b.daten.summe, ji), s = b.daten.summe[ji];
      opt.tooltip.zeige([{ wert: FF.fmt.wert(r.werte[ji], opt.einheit, basis) }, { titel: r.name + " · " + J[ji] },
        { zeile: FF.t("{anteil} der Summe von {summe}", { anteil: FF.fmt.prozent((r.werte[ji] / s) * 100), summe: FF.fmt.wert(s, "mrd") }) }], ev.clientX, ev.clientY);
    });
    svg.addEventListener("pointerleave", () => opt.tooltip.weg());
    ziel.replaceChildren(svg);
  }

  /* Helle Füllung → dunkle Schrift (Kontrast ≥ 4,5:1 in beiden Richtungen prüfen) */
  function hell(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return false;
    const n = parseInt(m[1], 16);
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return (1.05) / (L + 0.05) < (L + 0.05) / 0.05; // Weiß kontrastärmer als Schwarz
  }
  /** Legende für den Bildexport: jede gezeichnete Position einmal, mit ihrer Farbe */
  const legendeVon = (bloecke, C) => [...new Map(bloecke.flatMap((x) => x.daten.zeilen.filter((r) => !r.intern && r.werte.some(Boolean)).map((r) => [r.name, { name: r.name, farbe: farbeFuer(x.ds, r, C) }]))).values()];
  function farbeFuer(ds, r, C) {
    const V = FF.modell.vorbereiten(ds);
    const D = V.dims[r.dim];
    const id = D.map.has(r.id) ? r.id : null;
    if (!id) return C.intern;
    const slot = katSlotsLokal(ds, r.dim).get(D.pfad(id)[0]);
    return slot == null ? C.intern : C.kat[slot];
  }
  function katSlotsLokal(ds, dim) {
    // dieselbe Zuordnung wie im Flussdiagramm (über beide Länder stabil)
    return FF.sankey._katSlots ? FF.sankey._katSlots(ds.bereich, dim) : new Map();
  }

  /* Veränderung je Position: divergierende Balken (Prozent) zwischen zwei Jahren */
  function veraenderung(ziel, bloecke, ja, jb, opt) {
    const C = FF.sankey.farben();
    const J = FF.daten.jahre;
    const breite = Math.max(240, ziel.clientWidth || 600);
    const schmal = breite < 520; // Hochformat: Name steht über dem Balken statt daneben
    const namen = schmal ? 0 : Math.min(260, Math.max(130, breite * 0.36));
    const kopfZeile = schmal ? 19 : 0;
    const zeilen = [];
    const ids = [];
    for (const b of bloecke) for (const r of b.daten.zeilen) if (!r.intern && !ids.includes(r.id)) ids.push(r.id);
    for (const id of ids) {
      const proLand = bloecke.map((b) => {
        const r = b.daten.zeilen.find((x) => x.id === id);
        return r ? { b, r, p: FF.fmt.aenderung(r.werte[jb], r.werte[ja]) } : { b, r: null, p: null };
      });
      const r0 = proLand.find((x) => x.r);
      zeilen.push({ id, name: r0.r.name, proLand });
    }
    const zh = bloecke.length > 1 ? 13 : 16, zabst = bloecke.length > 1 ? 10 : 6;
    const H = zeilen.length * (zh * bloecke.length + zabst + kopfZeile) + 30;
    const svg = svgEl("svg", { viewBox: `0 0 ${breite} ${H}`, width: breite, height: H, class: "veraenderung", role: "img", "aria-label": FF.t("Veränderung {a} bis {b} in Prozent", { a: J[ja], b: J[jb] }) });
    const alle = zeilen.flatMap((z) => z.proLand.map((p) => p.p)).filter((p) => p != null && isFinite(p));
    const maxAbs = Math.min(100, Math.max(5, ...alle.map(Math.abs)));
    const rand = bloecke.length > 1 ? 84 : 62; // Platz für die Zahl am Balkenende
    const x0 = namen + (breite - namen) / 2;
    const sk = Math.max(10, (breite - namen) / 2 - rand) / maxAbs;
    svgEl("line", { x1: x0, x2: x0, y1: 18, y2: H - 4, class: "nulllinie" }, svg);
    const kopf = svgEl("text", { x: x0, y: 11, "text-anchor": "middle", class: "achse" }, svg);
    kopf.textContent = `${FF.fmt.prozent(0)} (${J[ja]} → ${J[jb]})`;
    let y = 24;
    for (const z of zeilen) {
      const t = svgEl("text", { x: 0, y: y + (schmal ? 9 : (zh * bloecke.length) / 2), "dominant-baseline": "middle", class: "achse name" }, svg);
      const maxZ = Math.floor((schmal ? breite : namen) / 6.6);
      const kurz = z.name.length > maxZ ? z.name.replace(/\s*\([^)]*\)\s*$/, "") : z.name; // zuerst den Code weglassen
      t.textContent = kurz.length > maxZ ? kurz.slice(0, maxZ - 1) + "…" : kurz;
      z.proLand.forEach((p, i) => {
        const yy = y + kopfZeile + i * zh;
        if (p.p == null || !isFinite(p.p)) {
          const tt = svgEl("text", { x: x0 + 4, y: yy + zh / 2, "dominant-baseline": "middle", class: "achse leer" }, svg);
          tt.textContent = (bloecke.length > 1 ? p.b.land + ": " : "") + "–";
          return;
        }
        const w = Math.max(1, Math.abs(Math.max(-maxAbs, Math.min(maxAbs, p.p))) * sk);
        const u = urteil(p.p, wirkung(p.b.ds.bereich, p.r.dim));
        const farbe = u === "gut" ? C.gut : u === "schlecht" ? C.schlecht : p.p >= 0 ? C.pos : C.intern;
        const r = svgEl("rect", { x: p.p >= 0 ? x0 : x0 - w, y: yy + 1, width: w, height: zh - 3, rx: 2, fill: farbe, class: "bar" + (bloecke.length > 1 && i === 1 ? " bar-2" : "") }, svg);
        r._info = { z, p, ja, jb };
        const tt = svgEl("text", { x: p.p >= 0 ? x0 + w + 4 : x0 - w - 4, y: yy + zh / 2, "text-anchor": p.p >= 0 ? "start" : "end", "dominant-baseline": "middle", class: "wert" }, svg);
        tt.textContent = (bloecke.length > 1 ? p.b.land + " " : "") + FF.fmt.prozent(p.p, true);
      });
      y += zh * bloecke.length + zabst + kopfZeile;
    }
    svg.addEventListener("pointermove", (ev) => {
      const r = ev.target.closest(".bar");
      if (!r) { opt.tooltip.weg(); return; }
      const i = r._info;
      const u = urteil(i.p.p, wirkung(i.p.b.ds.bereich, i.p.r.dim));
      opt.tooltip.zeige([{ wert: FF.fmt.prozent(i.p.p, true) }, { titel: `${i.z.name} (${i.p.b.land})` },
        { zeile: `${J[i.ja]}: ${FF.fmt.wert(i.p.r.werte[i.ja], "mrd")}` }, { zeile: `${J[i.jb]}: ${FF.fmt.wert(i.p.r.werte[i.jb], "mrd")}` },
        ...(u ? [{ hinweis: FF.t(u === "gut" ? "Verbessert den Saldo" : "Verschlechtert den Saldo") }] : [])], ev.clientX, ev.clientY);
    });
    svg.addEventListener("pointerleave", () => opt.tooltip.weg());
    ziel.replaceChildren(svg);
  }

  /* Tabelle: Werte je Jahr (und Land) in der gewählten Einheit, mit Veränderung vom ersten zum letzten Jahr mit Wert */
  function tabelle(ziel, bloecke, opt) {
    const J = FF.daten.jahre, jahre = opt.jahre, a = jahre[0], z = jahre[jahre.length - 1];
    const t = h("table", "daten" + (jahre.length * bloecke.length > 6 ? " viele" : ""));
    const cap = h("caption", null, opt.titel, t);
    cap.className = "unsichtbar";
    const thead = h("thead", null, null, t);
    const tr1 = h("tr", null, null, thead);
    h("th", null, FF.t("Position"), tr1).scope = "col";
    const land = (b) => (bloecke.length > 1 ? b.land + " " : "");
    const dKopf = FF.t(opt.real ? "Δ real" : "Δ nominal") + " " + J[a] + "→" + J[z];
    for (const b of bloecke) { const th = h("th", "zahl delta", land(b) + dKopf, tr1); th.scope = "col"; }
    // Neuestes Jahr zuerst: Es steht so ohne Rollen neben der Position
    const folge = jahre.length > 6 ? [...jahre].reverse() : jahre;
    for (const b of bloecke) for (const ji of folge) { const th = h("th", "zahl", land(b) + J[ji], tr1); th.scope = "col"; }
    const tb = h("tbody", null, null, t);
    const ids = [];
    for (const b of bloecke) for (const r of b.daten.zeilen) if (!ids.includes(r.id) && jahre.some((ji) => r.werte[ji] != null)) ids.push(r.id);
    const zeile = (name, werteVon, cls, dim) => {
      const tr = h("tr", cls, null, tb);
      const th = h("th", null, name, tr);
      th.scope = "row";
      for (const b of bloecke) {
        const mit = jahre.filter((ji) => werteVon(b, ji) != null), i0 = mit[0], i1 = mit[mit.length - 1];
        const p = mit.length > 1 ? FF.fmt.aenderung(werteVon(b, i1), werteVon(b, i0)) : null;
        const td = h("td", "zahl delta", p == null ? "–" : FF.fmt.prozent(p, true) + (i0 !== a || i1 !== z ? ` (${J[i0]}→${J[i1]})` : ""), tr);
        td.dataset.l = land(b) + dKopf;
        const u = p == null || !dim ? "" : urteil(p, wirkung(b.ds.bereich, dim));
        if (u) { td.classList.add(u); td.title = FF.t(u === "gut" ? "Verbessert den Saldo" : "Verschlechtert den Saldo"); }
      }
      for (const b of bloecke) for (const ji of folge) {
        const v = werteVon(b, ji);
        const td = h("td", "zahl", v == null ? "–" : FF.fmt.wert(v, opt.einheit, basisFuer(b.ds, opt.einheit, b.daten.summe, ji)), tr);
        td.dataset.l = land(b) + J[ji]; // Spaltenname für die Kartenansicht am Smartphone
      }
    };
    for (const id of ids) {
      const r0 = bloecke.map((b) => b.daten.zeilen.find((x) => x.id === id)).find(Boolean);
      zeile(r0.name + (r0.intern ? " (" + FF.t("intern") + ")" : ""), (b, ji) => { const r = b.daten.zeilen.find((x) => x.id === id); return r ? r.werte[ji] : null; }, r0.intern ? "intern" : "", r0.intern ? null : r0.dim);
    }
    zeile(FF.t("Summe (ohne interne)"), (b, ji) => b.daten.summe[ji], "summe", (bloecke[0].daten.zeilen[0] || {}).dim);
    const huelle = h("div", "tabelle-huelle");
    huelle.tabIndex = 0;
    huelle.setAttribute("role", "region");
    huelle.setAttribute("aria-label", opt.titel);
    huelle.appendChild(t);
    ziel.replaceChildren(huelle);
    FF.panel.begriffListe(ziel, bloecke.flatMap((b) => {
      const D = b.daten.zeilen.length ? FF.modell.vorbereiten(b.ds).dims[b.daten.zeilen[0].dim] : null;
      return D ? b.daten.zeilen.map((r) => D.map.get(r.id)).filter(Boolean) : [];
    }), bloecke.map((b) => b.ds));
  }

  /* Kennzahlen (amtliche Summen) */
  function kennzahlen(ziel, dsListe, jahr, vgl, einheit, deltas) {
    ziel.replaceChildren();
    const J = FF.daten.jahre;
    const ji = J.indexOf(jahr);
    dsListe.forEach((ds, i) => {
      const delta = deltas && deltas[i];
      const gruppe = h("div", "kz-gruppe" + (delta ? " mit-sim" : ""), null, ziel);
      if (dsListe.length > 1) h("div", "kz-land", dsListe.every((x) => x.land === ds.land) ? ds.titel.split(" (")[0] : ds.land, gruppe);
      const basisArt = ds.summenBasis || "ausgaben";
      for (const art of Object.keys(ds.summenNamen)) {
        const v = ds.summen[jahr] ? ds.summen[jahr][art] : null;
        const kachel = h("div", "kz kz-" + art, null, gruppe);
        h("div", "kz-t", ds.summenNamen[art], kachel);
        const bip = ds.bip.werte[jahr];
        const basis = einheit === "bip" ? bip : einheit === "anteil" ? (ds.summen[jahr] && ds.summen[jahr][basisArt]) : null;
        h("div", "kz-w", v == null ? FF.t("nicht veröffentlicht") : FF.fmt.wert(v, einheit === "anteil" ? "mrd" : einheit, basis), kachel);
        const d = delta && delta[art];
        if (v != null && d && (Math.abs(d[0]) >= 0.5 || Math.abs(d[1]) >= 0.5)) simZeile(kachel, art, v, d, (x) => FF.fmt.wert(x, einheit === "anteil" ? "mrd" : einheit, basis));
        if (vgl != null && vgl !== ji && v != null) {
          const va = ds.summen[J[vgl]] ? ds.summen[J[vgl]][art] : null;
          if (va != null) {
            const p = art === "saldo" ? null : FF.fmt.aenderung(v, va);
            const u = p == null || (ds.bereich !== "staat" && ds.bereich !== "sozial") ? "" : urteil(p, art === "einnahmen" ? 1 : art === "ausgaben" ? -1 : 0);
            h("div", "kz-d" + (u ? " " + u : ""), art === "saldo" ? `${J[vgl]}: ${FF.fmt.wert(va, einheit === "anteil" ? "mrd" : einheit, einheit === "bip" ? ds.bip.werte[J[vgl]] : null)}` : FF.t("{p} gegenüber {jahr}", { p: FF.fmt.prozent(p, true), jahr: J[vgl] }), kachel);
          }
        }
      }
      const st = h("div", "kz kz-status", null, gruppe);
      h("div", "kz-t", FF.t("Datenstand {jahr}", { jahr }), st);
      // gleiche Schrift wie die übrigen Karten: kurzer Stand als Wert, genauer Wortlaut darunter
      const stand = ds.jahrStatus[jahr] || "–", kurz = stand.length <= 14 ? stand : FF.t((ds.jahrFest || {})[jahr] ? "nicht vorläufig" : "vorläufig");
      h("div", "kz-w", kurz, st);
      if (kurz !== stand) h("div", "kz-d", stand, st);
      if (delta) h("div", "kz-sim-hinweis", FF.t("oben amtlich, darunter Simulation"), st);
    });
  }

  /* Zweite Zeile einer Karte: simulierter Wert und Abstand zum amtlichen; Farbe = Wirkung auf den Haushalt */
  function simZeile(kachel, art, v, d, form) {
    const spanne = (a, f) => (Math.abs(a[1] - a[0]) < 0.5 ? f(a[0]) : FF.t("{von} bis {bis}", { von: f(a[0]), bis: f(a[1]) }));
    const plus = (x) => (Math.abs(x) < 0.5 ? "±0" : (x > 0 ? "+" : "−") + form(Math.abs(x)));
    const richtung = art === "ausgaben" ? -1 : 1;
    const gut = d[0] * richtung > 0.5 && d[1] * richtung > 0.5, schlecht = d[0] * richtung < -0.5 && d[1] * richtung < -0.5;
    const z = h("div", "kz-sim" + (gut ? " gut" : schlecht ? " schlecht" : ""), null, kachel);
    h("span", "kz-sim-l", FF.t("Sim."), z);
    h("b", null, spanne([v + d[0], v + d[1]], form), z);
    h("span", null, spanne(d, plus), z);
  }

  FF.vergleich = { reihen, struktur, veraenderung, tabelle, kennzahlen, basisFuer, wirkung };
})(window.FF = window.FF || {});
