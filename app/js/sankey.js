/* SVG-Darstellung eines Flussgraphen mit Übergängen, Hervorhebung, Tastaturbedienung und Tooltip. */
(function (FF) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attr, eltern) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr || {})) if (v != null) e.setAttribute(k, v);
    if (eltern) eltern.appendChild(e);
    return e;
  };
  /* Textbreite der Diagrammbeschriftung (12 px) messen, mit Zwischenspeicher */
  let messer = null;
  const breiten = new Map();
  function textmesser() {
    if (!messer) messer = document.createElement("canvas").getContext("2d");
    messer.font = "500 12px " + getComputedStyle(document.body).fontFamily;
    return (t) => {
      let b = breiten.get(t);
      if (b == null) { b = messer.measureText(t).width; if (breiten.size > 4000) breiten.clear(); breiten.set(t, b); }
      return b;
    };
  }
  const SYMBOL = 14; // Kantenlänge der Symbole vor den Beschriftungen
  const weniger = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let musterZaehler = 0;

  function farben() {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    return {
      ein: g("--ein"), aus: g("--aus"), saldo: g("--saldo"), intern: g("--intern"), hub: g("--hub"), text: g("--text"), text2: g("--text-2"),
      surface: g("--surface"), pos: g("--pos"), neg: g("--neg"), gut: g("--gut"), schlecht: g("--schlecht"), mitte: g("--mitte"), akzent: g("--accent"),
      kat: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => g("--k" + i)),
    };
  }
  function hexRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mische(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
  }

  /* Kategorienfarben: feste Zuordnung je Dimension (größte Oberkategorien über alle Jahre, beide Länder) */
  const katCache = new Map();
  function katSlots(bereich, dim) {
    const key = bereich + "|" + dim;
    if (katCache.has(key)) return katCache.get(key);
    const rang = (FF.daten.farbPlaetze[bereich] || {})[dim] || []; // über alle Länder fest (bauen.py): gleiche Farbe in jedem Land
    const m = new Map(rang.map((id, i) => [id, i]));
    // Zusammengefasste Positionen älterer Jahre tragen die Farbe ihres größeren Teils
    for (const [alt, neu] of [["wohnen_ausgrenzung", "wohnen"], ["verwaltung_sonstige", "verwaltung"]]) if (m.has(neu)) m.set(alt, m.get(neu));
    katCache.set(key, m);
    return m;
  }

  /* Farbe einer Kategorie (Oberkategorie im Baum, feste Slots) */
  function katFarbe(k, graph, C) {
    const ds = graph.ds;
    const D = FF.modell.vorbereiten(ds).dims[k.dim];
    const id = (k.art === "gruppe" || k.art === "auto") && k.mitglieder ? k.mitglieder[0] : k.id;
    if (!D || !D.map.has(id)) return C.intern;
    const slot = katSlots(ds.bereich, k.dim).get(D.pfad(id)[0]);
    return slot == null ? C.intern : C.kat[slot];
  }
  /* Farbstufen wie in den V4-Abbildungen: links die Stufe direkt vor dem Mittelpunkt (z. B. Einnahmenart),
     rechts die äußerste Stufe (z. B. Funktion). Andere Stufen (Sektoren, Systeme) bleiben neutral. */
  function farbStufen(graph) {
    const n = graph.stufen.length;
    return { ein: graph.hub > 0 ? graph.hub - 1 : null, aus: graph.hub < n - 1 ? n - 1 : null };
  }
  function farbEnde(l, graph) {
    const fs = farbStufen(graph);
    const ks = [l.qk, l.zk].filter((k) => k.art !== "saldo");
    // Flüsse ohne Ende in der Farbstufe (z. B. Sektor → Sektorgruppe) bleiben neutral
    return ks.find((k) => k.stufe === (l.seite === "ein" ? fs.ein : fs.aus)) || null;
  }

  function linkFarbe(l, opt, C, graph) {
    if (l.art === "saldo") return opt.saldoMuster || C.saldo;
    if (l.qk.intern || l.zk.intern) return C.intern;
    if (opt.faerbung === "veraenderung") {
      const vj = opt.vgl != null ? opt.vgl : opt.ji - 1;
      if (vj < 0 || vj === opt.ji) return C.mitte;
      const p = FF.fmt.aenderung(l.werte[opt.ji], l.werte[vj]);
      if (p == null) return C.mitte;
      const t = Math.max(-1, Math.min(1, p / 15));
      // Farbe nach Wirkung auf den Saldo, nicht nach Vorzeichen; ohne Wertung: Zunahme blau, Abnahme grau
      const w = graph && (graph.ds.bereich === "staat" || graph.ds.bereich === "sozial") ? (l.seite === "ein" ? 1 : -1) : 0;
      if (!w) return mische(C.mitte, t >= 0 ? C.pos : C.intern, Math.abs(t));
      return mische(C.mitte, t * w >= 0 ? C.gut : C.schlecht, Math.abs(t));
    }
    if (opt.faerbung === "kategorie") {
      const k = farbEnde(l, graph);
      return k ? katFarbe(k, graph, C) : C.hub;
    }
    return l.seite === "ein" ? C.ein : C.aus;
  }
  function knotenFarbe(k, graph, C, opt) {
    if (k.art === "saldo") return opt && opt.saldoMuster ? opt.saldoMuster : C.saldo;
    if (k.intern) return C.intern;
    if (opt && opt.faerbung === "kategorie") {
      const fs = farbStufen(graph);
      return k.stufe === fs.ein || k.stufe === fs.aus ? katFarbe(k, graph, C) : C.hub;
    }
    if (k.stufe === graph.hub && graph.ds.dims[k.dim].knoten.length === 1) return C.hub;
    if (k.stufe < graph.hub) return C.ein;
    if (k.stufe > graph.hub) return C.aus;
    return C.hub;
  }
  /* Farbverlauf eines Bandes: am Ende, das an einer neutralen Position hängt, ins Grau der neutralen Stufe
     übergehend. So ist auf den ersten Blick sichtbar, woher ein Fluss kommt und wohin er geht. */
  function verlaufStopps(l, basis, graph, C, opt) {
    if (opt.faerbung === "veraenderung" || l.art === "saldo" || !/^#/.test(basis)) return null;
    const neutral = (k) => { const f = knotenFarbe(k, graph, C, opt); return f === C.hub && basis !== C.hub; };
    const a = neutral(l.qk) ? mische(basis, C.hub, 0.55) : basis;
    const b = neutral(l.zk) ? mische(basis, C.hub, 0.55) : basis;
    return a === b ? null : [a, b];
  }

  /* ───────── Hervorheben über die Legende ───────── */
  const legWahl = new Set();
  function legTags(l, graph, opt) {
    if (l.art === "saldo") return ["saldo"];
    if (l.qk.intern || l.zk.intern) return ["intern"];
    if (opt.faerbung !== "kategorie") return l.art === "kontext" ? ["kontext", l.seite] : [l.seite];
    const k = farbEnde(l, graph);
    let tag = "neutral";
    if (k) {
      const top = FF.modell.vorbereiten(graph.ds).dims[k.dim].pfad(k.id)[0];
      tag = "kat:" + k.dim + ":" + (katSlots(graph.ds.bereich, k.dim).has(top) ? top : "~");
    }
    return l.art === "kontext" ? ["kontext", tag] : [tag];
  }
  const diagramme = () => [...document.querySelectorAll("#diagramme svg.sankey")];
  /* Kategorien der im Diagramm gewählten Position bzw. des Flusses, sonst null */
  const ausDiagramm = () => diagramme().map((s) => s._auswahlTags && s._auswahlTags()).find(Boolean) || null;
  /* Gleicht Legende und Diagramm ab: Eine Auswahl im Diagramm bestimmt die Legende, sonst die Legende das Diagramm */
  function legAnwenden() {
    const knoepfe = [...document.querySelectorAll("#legende [data-leg]")];
    const aktiv = ausDiagramm() || new Set(knoepfe.map((b) => b.dataset.leg).filter((x) => legWahl.has(x)));
    for (const b of knoepfe) {
      const an = aktiv.has(b.dataset.leg);
      b.setAttribute("aria-pressed", String(an));
      b.classList.toggle("leg-matt", aktiv.size > 0 && !an);
    }
    for (const svg of diagramme()) if (svg._zeig) svg._zeig();
  }
  function legKlick(tag) {
    const vonDiagramm = ausDiagramm();
    if (!vonDiagramm) {
      if (!legWahl.delete(tag)) legWahl.add(tag);
      legAnwenden();
      return;
    }
    // Die Legende übernimmt: Auswahl im Diagramm aufheben, ihre Kategorien ab- oder die neue anwählen
    legWahl.clear();
    if (!vonDiagramm.has(tag)) legWahl.add(tag);
    else for (const x of vonDiagramm) if (x !== tag) legWahl.add(x);
    if (FF.sankey.beiAbwahl) FF.sankey.beiAbwahl();
    legAnwenden();
  }
  /* Ein Fluss steht für die Position an seinem äußeren Ende (weiter vom Mittelpunkt weg) */
  function endKnoten(graph, l) {
    const q = graph.knoten.find((k) => k.key === l.q), z = graph.knoten.find((k) => k.key === l.z);
    const mitte = (graph.knoten.find((k) => k.stufe === graph.hub) || q).col;
    const dq = Math.abs(q.col - mitte), dz = Math.abs(z.col - mitte);
    return dq > dz ? q : dz > dq ? z : l.seite === "ein" ? q : z;
  }

  /* ───────── Frei verschobene Positionen (nur für die Sitzung) ─────────
     Versatz je Datensatz und Position als Anteil der Zeichenfläche, damit er andere Fenstergrößen übersteht. */
  const versatz = new Map();
  const versatzVon = (id) => { if (!versatz.has(id)) versatz.set(id, new Map()); return versatz.get(id); };
  const verschoben = (id) => (versatz.get(id) || new Map()).size > 0;
  const ordne = (id) => versatz.delete(id);
  function versetze(L, graph) {
    const v = versatz.get(graph.ds.id);
    if (!v || !v.size) return;
    const d = new Map();
    for (const k of L.knoten) {
      const x = v.get(k.key);
      if (!x) continue;
      const dx = x[0] * L.breite, dy = x[1] * L.hoehe;
      k.x0 += dx; k.x1 += dx; k.y0 += dy; k.y1 += dy;
      d.set(k.key, dy);
    }
    for (const l of L.links) {
      const q = d.get(l.q) || 0, z = d.get(l.z) || 0;
      l.sy0 += q; l.sy1 += q; l.ty0 += z; l.ty1 += z;
      l.x0 = l.qk.x1; l.x1 = l.zk.x0;
    }
  }

  /* ───────── Kamera: Zoom und Ausschnitt, getrennt vom Verschieben der Positionen ───────── */
  const kameras = new Map(); // Ausschnitt je Datensatz, nur für die Sitzung
  const kameraVon = (id) => { if (!kameras.has(id)) kameras.set(id, { x: 0, y: 0 }); return kameras.get(id); };
  const imVollbild = () => document.body.classList.contains("vollbild");
  function rahme(svg) {
    const r = svg._r, cam = kameraVon(r.id), z = r.zoom;
    const breite = r.huelle.clientWidth || r.W;
    // Beim Herauszoomen bleibt das Fenster so groß wie bisher: Die freie Fläche wächst, statt zu schrumpfen
    const hoehe = Math.round(imVollbild() ? r.H : Math.max(r.H * Math.max(1, z), r.hv * z));
    svg.setAttribute("width", breite);
    svg.setAttribute("height", hoehe);
    svg.setAttribute("viewBox", `${cam.x} ${cam.y} ${breite / z} ${hoehe / z}`);
  }
  /* Ausschnitt um Bildschirmpunkte verschieben */
  function schiebe(svg, dx, dy) {
    const cam = kameraVon(svg._r.id);
    cam.x += dx / svg._r.zoom;
    cam.y += dy / svg._r.zoom;
    rahme(svg);
  }
  /* Neuer Zoom; der Punkt unter dem Anker bleibt stehen. Ohne Anker im Diagramm: Mitte des sichtbaren Teils.
     Rückgabe: um wie viel die Seite senkrecht rollen muss (außerhalb des Vollbilds) */
  function zoome(svg, z, anker) {
    const r = svg._r, cam = kameraVon(r.id), box = svg.getBoundingClientRect();
    const roller = FF.rahmen.roller(), feld = roller === window ? 0 : roller.getBoundingClientRect().top;
    const oben = Math.max(box.top, feld), unten = Math.min(box.bottom, window.innerHeight);
    const drin = anker && anker.x >= box.left && anker.x <= box.right && anker.y >= box.top && anker.y <= box.bottom;
    const x = (drin ? anker.x : box.left + box.width / 2) - box.left;
    const y = (drin ? anker.y : (oben + Math.max(oben, unten)) / 2) - box.top;
    const px = cam.x + x / r.zoom, py = cam.y + y / r.zoom;
    r.zoom = z;
    cam.x = px - x / z;
    let rollen = 0;
    if (imVollbild()) cam.y = py - y / z;
    else rollen = (py - cam.y) * z - y;
    rahme(svg);
    return rollen;
  }
  /* Ganzes Diagramm samt verschobenen Positionen in die Breite (im Vollbild auch in die Höhe) bringen */
  function einpassen(svg) {
    const b = svg.firstElementChild.nextElementSibling.getBBox();
    const breite = svg._r.huelle.clientWidth || svg._r.W;
    const z = Math.max(0.25, Math.min(1, (breite - 8) / b.width, imVollbild() ? (svg._r.hv - 8) / b.height : 1));
    const cam = kameraVon(svg._r.id);
    cam.x = b.x - (breite / z - b.width) / 2;
    cam.y = Math.min(0, b.y);
    return z;
  }
  const kameraBewegt = () => [...kameras.values()].some((c) => Math.abs(c.x) > 0.5 || Math.abs(c.y) > 0.5);
  function kameraZurueck() {
    for (const c of kameras.values()) c.x = c.y = 0;
    for (const svg of document.querySelectorAll("#diagramme svg.sankey")) rahme(svg);
  }

  /**
   * zeichne(huelle, graph, opt)
   * opt: { ji, vgl, faerbung, einheit, basis(k)→Basis für Prozent, hoehe, zoom, auswahl:Set, fokusKey,
   *        beiKlick(k,ev), beiDoppel(k), beiLinkKlick(l), tooltip:{zeige(html-Teile, x, y), weg()} }
   */
  function zeichne(huelle, graph, opt) {
    const C = farben();
    const flaeche = huelle.querySelector(".zf") || huelle;
    // So eng wie lesbar: Die Fläche staucht und dehnt sich mit dem Fenster und den Details, statt zu rollen
    const ncol = Math.max(1, graph.spalten.length + (graph.knoten.some((k) => k.col < 0) ? 1 : 0));
    // Schmal: bis zu drei Spalten passen auf den Bildschirm, mehr rollen waagrecht
    const minSp = opt.minSpalte || (window.innerWidth < 700 ? (ncol <= 3 ? 100 : 140) : 110);
    const Wbasis = Math.max(huelle.clientWidth - 2, ncol * minSp);
    const W = Wbasis;
    const H = opt.hoehe;
    // Rechts nur so viel freihalten, wie die Beschriftung der letzten Spalte wirklich braucht
    const messe = textmesser();
    const spalteMax = Math.max(...graph.knoten.map((k) => k.col));
    const bedarf = Math.max(0, ...graph.knoten.filter((k) => k.col === spalteMax)
      .map((k) => Math.max(messe(k.name), messe(FF.fmt.wert(k.werte[opt.ji], opt.einheit, opt.basis(k))) + (opt.vgl != null && opt.vgl !== opt.ji ? 70 : 0)))) + 60;
    const randRechts = Math.round(Math.max(110, Math.min(bedarf, 260, W * 0.24)));
    const L = FF.layout.berechne(graph, { breite: W, hoehe: H, ji: opt.ji, ky: opt.ky, massstabJahre: opt.massstabJahre, knotenBreite: 12, randRechts });
    versetze(L, graph);
    const vorher = huelle._geom || null;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: Math.round(W * opt.zoom), height: Math.round(H * opt.zoom), class: "sankey" + (opt.effekt && opt.effektFarben ? " effekt" : ""), role: "img",
      "aria-label": FF.t("Flussdiagramm {land} {jahr}: {name}", { land: graph.ds.land, jahr: graph.jahr, name: graph.kette.name }) });
    // Schraffur für Salden: Fehlbetrag und Überschuss sind keine Zahlungsströme und sollen nicht so aussehen
    const musterId = "saldo-" + (++musterZaehler);
    const defs = el("defs", {}, svg);
    const muster = el("pattern", { id: musterId, patternUnits: "userSpaceOnUse", width: 7, height: 7, patternTransform: "rotate(45)" }, defs);
    // In der Kategorie-Färbung bekommt der Saldo eine eigene, kategoriefreie Farbe (Textfarbe), sonst Gelb
    const saldoFarbe = opt.faerbung === "kategorie" ? C.text : C.saldo;
    el("rect", { width: 7, height: 7, fill: saldoFarbe, "fill-opacity": "0.14" }, muster);
    el("rect", { width: 2.5, height: 7, fill: saldoFarbe, "fill-opacity": "0.8" }, muster);
    const verlaufPrefix = "vl-" + musterZaehler + "-";
    opt = Object.assign({}, opt, { saldoMuster: `url(#${musterId})`, saldoFarbe });
    const wurzel = el("g", {}, svg);

    // Spaltenköpfe
    const koepfe = el("g", { class: "koepfe" }, wurzel);
    const gesehen = new Set();
    const xVon = new Map(L.spalten.map((s) => [s.col, s.x]));
    for (const sp of graph.spalten) {
      if (gesehen.has(sp.stufe)) continue;
      gesehen.add(sp.stufe);
      const colIx = graph.spalten.indexOf(sp);
      const x = xVon.get(colIx);
      if (x == null) continue;
      const seite = sp.stufe < graph.hub ? "ein" : sp.stufe > graph.hub ? "aus" : "hub";
      const amEnde = false;
      const t = el("text", { x: amEnde ? x + L.nb : x, y: 14, class: "kopf kopf-" + seite, "text-anchor": amEnde ? "end" : "start" }, koepfe);
      t.textContent = seite === "ein" ? sp.titel + " →" : seite === "aus" ? "→ " + sp.titel : sp.titel;
      if (sp.ebenen > 1) {
        const t2 = el("text", { x: amEnde ? x + L.nb : x, y: 27, class: "kopf-klein", "text-anchor": amEnde ? "end" : "start" }, koepfe);
        t2.textContent = FF.t("{n} Ebenen", { n: sp.ebenen });
      }
    }

    // Das SVG hängt noch nicht im Dokument, daher über den Messer; Köpfe sind fett
    const laenge = (x) => messe(x) * 1.06;
    // Läuft ein Spaltenkopf in den nächsten, wird er gekürzt; der volle Text bleibt als Hinweis
    const kopfTexte = [...koepfe.querySelectorAll(".kopf")].sort((a, b) => a.getAttribute("x") - b.getAttribute("x"));
    kopfTexte.forEach((k, i) => {
      const platz = i + 1 < kopfTexte.length ? kopfTexte[i + 1].getAttribute("x") - k.getAttribute("x") - 6 : 0, voll = k.textContent;
      if (platz <= 0 || laenge(k.textContent) <= platz) return;
      for (let n = voll.length - 1; n > 3 && laenge(k.textContent) > platz; n--) k.textContent = voll.slice(0, n).trimEnd() + "…";
      el("title", {}, k).textContent = voll;
    });

    const gL = el("g", { class: "links" }, wurzel);
    const gR = el("g", { class: "richtung", "aria-hidden": "true" }, wurzel);
    const gV = el("g", { class: "vergleich" }, wurzel);
    const gK = el("g", { class: "knoten" }, wurzel);
    const gT = el("g", { class: "beschriftung" }, wurzel);
    const gA = el("g", { class: "aufknoepfe" }, wurzel);
    const linkEls = [], knotEls = [];

    L.links.forEach((l, i) => {
      const basisFarbe = linkFarbe(l, opt, C, graph);
      const stopps = verlaufStopps(l, basisFarbe, graph, C, opt);
      let fuellung = basisFarbe, grad = null;
      if (stopps) {
        grad = el("linearGradient", { id: verlaufPrefix + i, gradientUnits: "userSpaceOnUse", x1: l.x0, x2: l.x1, y1: 0, y2: 0 }, defs);
        el("stop", { offset: "0", "stop-color": stopps[0] }, grad);
        el("stop", { offset: "1", "stop-color": stopps[1] }, grad);
        fuellung = `url(#${verlaufPrefix + i})`;
      }
      const e = opt.effekt && opt.effekt.links.get(l.key);
      const p = el("path", { d: FF.layout.band(l), fill: fuellung, class: "fl fl-" + l.art + (e ? (e > 0 ? " sim-plus" : " sim-minus") : ""), "data-key": l.key }, gL);
      if (l.art === "saldo") p.style.stroke = opt.saldoFarbe;
      p._l = l;
      p._grad = grad;
      p._tags = legTags(l, graph, opt);
      linkEls.push(p);
    });
    const basis = opt.basis;
    const spAbst = L.spaltenAbstand || W;
    const mitDelta = opt.vgl != null && opt.vgl !== opt.ji;
    const messen = textmesser();
    const letzteSpalte = Math.max(...graph.knoten.map((k) => k.col));
    // Beschriftungen ohne Überlappung: je Spalte die größten Knoten zuerst platzieren.
    // Zweizeilig (Name / Wert), wenn Platz ist; sonst einzeilig; sonst nur beim Hervorheben.
    const modus = new Map();
    const proSpalte = new Map();
    for (const k of L.knoten) { if (!proSpalte.has(k.col)) proSpalte.set(k.col, []); proSpalte.get(k.col).push(k); }
    for (const ks of proSpalte.values()) {
      const belegt = [];
      const frei = (lo, hi) => !belegt.some(([a, b]) => lo < b && hi > a);
      ks.slice().sort((a, b) => (b.art === "saldo") - (a.art === "saldo") || b.h - a.h).forEach((k) => {
        const m = (k.y0 + k.y1) / 2;
        if (frei(m - 14, m + 14)) { belegt.push([m - 14, m + 14]); modus.set(k.key, 2); }
        else if (frei(m - 6.5, m + 6.5)) { belegt.push([m - 6.5, m + 6.5]); modus.set(k.key, 1); }
      });
    }
    // Auf-/Zuklapp-Knöpfe stehen in einer eigenen Spalte: Hat eine Diagrammspalte mindestens einen Knopf,
    // beginnen alle Beschriftungen dieser Spalte auf derselben Höhe dahinter.
    const istKlappbar = (k) => !!opt.beiAuf && k.art !== "saldo" && k.art !== "auto" && (k.kannAuf || k.offen || k.art === "zwischen" || k.art === "gruppe");
    const knopfSpalten = new Set(L.knoten.filter((k) => istKlappbar(k) && modus.get(k.key)).map((k) => k.col));
    // Symbole vor den Namen: je Spalte einheitlich, nur wo neben dem Namen genug Platz bleibt
    const symbolVon = (k) => (k.art === "saldo" || k.art === "auto" || k.art === "gruppe" ? null : FF.symbol(graph.ds, k.dim, k.id));
    const platzIn = (col) => (col === letzteSpalte ? randRechts - 2 : spAbst - L.nb - 8) - (knopfSpalten.has(col) ? 28 : 7);
    const symbolSpalten = new Set(L.knoten.filter((k) => platzIn(k.col) >= 108 && modus.get(k.key) && symbolVon(k)).map((k) => k.col));
    // Zu lange Namen auf zwei Zeilen umbrechen, wenn darüber und darunter nichts steht (Modus 3: zwei Namenszeilen und Wert)
    const einzugVon = (col) => (knopfSpalten.has(col) ? 28 : 7) + (symbolSpalten.has(col) ? SYMBOL + 5 : 0);
    const platzFuer = (col) => (col === letzteSpalte ? randRechts - 2 : spAbst - L.nb - 8) - einzugVon(col);
    const ohneCode = (x) => x.replace(/\s*\([^)]*\)\s*$/, "");
    const oberkante = Math.min(...L.knoten.map((k) => k.y0)) - 8;
    for (const ks of proSpalte.values()) {
      const halb = { 1: 6.5, 2: 14, 3: 20.5 };
      for (const k of ks) {
        if (modus.get(k.key) !== 2 || messen(ohneCode(k.name)) <= platzFuer(k.col) || !/[\s-]\S/.test(ohneCode(k.name))) continue;
        const m = (k.y0 + k.y1) / 2;
        const frei = m - 20.5 >= oberkante && !ks.some((o) => { const b = o !== k && halb[modus.get(o.key)], n = (o.y0 + o.y1) / 2; return b && m - 20.5 < n + b && m + 20.5 > n - b; });
        if (frei) modus.set(k.key, 3);
      }
    }
    /** Erste Zeile: so viele Wörter, wie passen; Trennstelle ist ein Leerzeichen oder ein Bindestrich */
    const umbruch = (text, px) => {
      let teil = 0;
      for (const m of text.matchAll(/[\s-](?=\S)/g)) { const bis = m.index + 1; if (messen(text.slice(0, bis).trimEnd()) <= px) teil = bis; else break; }
      return teil ? [text.slice(0, teil).trimEnd(), text.slice(teil)] : null;
    };
    for (const k of L.knoten) {
      const g = el("g", { class: "kn kn-" + k.art + (opt.auswahl && opt.auswahl.has(k.key) ? " gewaehlt" : "") + (k.kontext ? " kn-kontext" : "") + (opt.effekt && opt.effekt.knoten.has(k.key) ? " kn-sim " + (opt.effekt.knoten.get(k.key) > 0 ? "sim-plus" : "sim-minus") : ""),
        tabindex: "0", role: "button", "data-key": k.key,
        "aria-label": `${k.name}: ${FF.fmt.wert(k.werte[opt.ji], opt.einheit, basis(k))}` + (k.kannAuf ? ", " + FF.t("aufklappbar") : k.offen ? ", " + FF.t("aufgeklappt") : "") }, gK);
      el("rect", { x: k.x0 - 6, y: k.y0 - 3, width: L.nb + 12, height: Math.max(k.h, 1) + 6, class: "treffer" }, g);
      el("rect", { x: k.x0, y: k.y0, width: L.nb, height: Math.max(k.h, 1), rx: Math.min(2, k.h / 2), fill: knotenFarbe(k, graph, C, opt), class: "balken" }, g);
      if (opt.vgl != null && opt.vgl !== opt.ji && k.werte[opt.vgl] && k.art !== "saldo") {
        const hv = Math.max(1, k.werte[opt.vgl] * L.ky);
        el("rect", { x: k.x0 - 3, y: k.y0, width: L.nb + 6, height: hv, class: "geist", "data-key": k.key }, gV);
      }
      g._k = k;
      knotEls.push(g);
      // Beschriftung
      let md = modus.get(k.key) || 0;
      if (!md && opt.auswahl && opt.auswahl.has(k.key)) md = 1;
      const ty = (k.y0 + k.y1) / 2;
      // Sichtbarer Knopf zum Auf- und Zuklappen (statt nur Doppelklick); nur wo die Beschriftung Platz hat
      const mitKnopf = istKlappbar(k) && md > 0;
      const links = knopfSpalten.has(k.col) ? 28 : 7;
      const einzug = einzugVon(k.col);
      const oben = md === 3 ? ty - 13 : md === 2 ? ty - 6.5 : ty; // Mitte der ersten Zeile
      const gespiegelt = false; // die Fläche ist offen, Beschriftungen bleiben auf ihrer Seite
      const richtung = gespiegelt ? -1 : 1, anker = gespiegelt ? k.x0 : k.x1;
      const symbol = symbolSpalten.has(k.col) ? symbolVon(k) : null;
      if (symbol) {
        const s = el("g", { class: "lab-sym" + (md ? "" : " lab-aus"), "data-key": k.key,
          transform: `translate(${gespiegelt ? k.x0 - links - SYMBOL : k.x1 + links} ${oben - SYMBOL / 2}) scale(${SYMBOL / 24})` }, gT);
        for (const d of FF.icons.pfade(symbol)) { el("path", { d, class: "hof" }, s); }
        for (const d of FF.icons.pfade(symbol)) el("path", { d }, s);
      }
      if (mitKnopf) {
        const zu = !k.kannAuf;
        const titel = k.name + ": " + FF.t(k.art === "gruppe" ? "Gruppe auftrennen" : zu ? "zuklappen" : "Unterpositionen aufklappen");
        const cx = anker + 16 * richtung, cy = oben;
        const b = el("g", { class: "auf-b" + (zu ? " zu" : ""), tabindex: "0", role: "button", "aria-label": titel, "data-key": k.key }, gA);
        el("title", {}, b).textContent = titel;
        el("rect", { x: cx - 13, y: cy - 13, width: 26, height: 26, class: "auf-treffer" }, b);
        el("circle", { cx, cy, r: 7.5, class: "auf-kreis" }, b);
        el("path", { d: zu || k.art === "gruppe" ? `M${cx - 3.5} ${cy}h7` : `M${cx - 3.5} ${cy}h7M${cx} ${cy - 3.5}v7`, class: "auf-zeichen" }, b);
        b._k = k;
      }
      const platz = platzFuer(k.col);
      const tx = anker + einzug * richtung;
      const t = el("text", { x: tx, "text-anchor": gespiegelt ? "end" : "start", y: oben, class: "lab" + (md ? "" : " lab-aus") + (k.art === "saldo" ? " lab-saldo" : ""), "dominant-baseline": "middle", "data-key": k.key }, gT);
      const zeichen = mitKnopf ? "" : k.art === "zwischen" ? "− " : k.kannAuf ? "+ " : "";
      const wertText = FF.fmt.wert(k.werte[opt.ji], opt.einheit, basis(k));
      let deltaText = "";
      if (mitDelta) {
        const p = FF.fmt.aenderung(k.werte[opt.ji], k.werte[opt.vgl]);
        if (p != null) deltaText = (p > 0 ? "▲ " : p < 0 ? "▼ " : "") + FF.fmt.prozent(Math.abs(p));
      }
      const kuerze = (txt, px) => {
        if (messen(txt) <= px) return txt;
        // zuerst den Klammerzusatz (Code wie „(D.61)“) weglassen, erst dann abschneiden
        const ohne = ohneCode(txt);
        if (ohne !== txt && messen(ohne) <= px) return ohne;
        let n = ohne.length - 1;
        while (n > 3 && messen(ohne.slice(0, n).trimEnd() + "…") > px) n--;
        return ohne.slice(0, n).trimEnd() + "…";
      };
      const ts1 = el("tspan", { class: "lab-n" }, t);
      if (md >= 2) {
        const zeilen = md === 3 ? umbruch(zeichen + ohneCode(k.name), platz) : null;
        ts1.textContent = zeilen ? zeilen[0] : kuerze(zeichen + k.name, platz);
        if (zeilen) el("tspan", { class: "lab-n", x: tx, dy: "13" }, t).textContent = kuerze(zeilen[1], platz);
        const ts2 = el("tspan", { class: "lab-w", x: tx, dy: "13" }, t);
        ts2.textContent = wertText;
        if (deltaText) { const ts3 = el("tspan", { class: "lab-d", dx: "5" }, t); ts3.textContent = deltaText; }
      } else {
        const rest = platz - 6 - messen(wertText) - (deltaText ? messen(deltaText) + 5 : 0);
        if (rest >= 52) {
          ts1.textContent = kuerze(zeichen + k.name, rest);
          const ts2 = el("tspan", { class: "lab-w", dx: "6" }, t);
          ts2.textContent = wertText;
          if (deltaText) { const ts3 = el("tspan", { class: "lab-d", dx: "5" }, t); ts3.textContent = deltaText; }
        } else ts1.textContent = kuerze(zeichen + k.name, platz);
      }
    }

    flaeche.replaceChildren(svg);
    // Das SVG ist ein Fenster auf eine unbegrenzte Fläche; die Kamera bestimmt, welcher Ausschnitt zu sehen ist
    svg._r = { huelle, id: graph.ds.id, W, H, hv: H, zoom: opt.zoom };
    // Unter das Diagramm verschobene Positionen vergrößern das Fenster
    function hoeheAnpassen() {
      svg._r.hv = Math.max(H, Math.ceil(Math.max(...L.knoten.map((k) => k.y1)) + 10));
      rahme(svg);
    }
    hoeheAnpassen();

    /* Positionen verschieben: eine, oder alle gemeinsam markierten */
    const roh = new Map(); // Verschiebung seit dem Zeichnen, je Position
    const gruppeVon = (key) => (opt.auswahl && opt.auswahl.has(key) && opt.auswahl.size > 1 ? L.knoten.filter((k) => opt.auswahl.has(k.key)) : L.knoten.filter((k) => k.key === key));
    function bewege(knoten, dx, dy) {
      const keys = new Set(knoten.map((k) => k.key));
      for (const k of knoten) {
        k.x0 += dx; k.x1 += dx; k.y0 += dy; k.y1 += dy;
        const r = roh.get(k.key) || [0, 0];
        roh.set(k.key, [r[0] + dx, r[1] + dy]);
        versatzVon(graph.ds.id).set(k.key, [((versatzVon(graph.ds.id).get(k.key) || [0, 0])[0]) + dx / W, ((versatzVon(graph.ds.id).get(k.key) || [0, 0])[1]) + dy / H]);
      }
      for (const e of svg.querySelectorAll(".kn, .vergleich rect, .beschriftung > *, .auf-b")) {
        const key = e.getAttribute("data-key");
        if (!keys.has(key)) continue;
        if (e._basis == null) e._basis = e.getAttribute("transform") || "";
        const r = roh.get(key);
        e.setAttribute("transform", `translate(${r[0]} ${r[1]}) ${e._basis}`);
      }
      for (const p of linkEls) {
        const l = p._l;
        if (!keys.has(l.q) && !keys.has(l.z)) continue;
        if (keys.has(l.q)) { l.sy0 += dy; l.sy1 += dy; }
        if (keys.has(l.z)) { l.ty0 += dy; l.ty1 += dy; }
        l.x0 = l.qk.x1; l.x1 = l.zk.x0;
        p.setAttribute("d", FF.layout.band(l));
        if (p._grad) { p._grad.setAttribute("x1", l.x0); p._grad.setAttribute("x2", l.x1); }
        neuGeom.l.set(l.key, { x0: l.x0, x1: l.x1, sy0: l.sy0, sy1: l.sy1, ty0: l.ty0, ty1: l.ty1 });
      }
      for (const k of knoten) neuGeom.k.set(k.key, { x0: k.x0, y0: k.y0, h: k.h });
      gR.replaceChildren();
      hoeheAnpassen();
    }
    let zug = null, sperre = 0;
    const fertig = () => { if (zug) clearTimeout(zug.warten); zug = null; svg.classList.remove("verschiebt"); };
    svg.addEventListener("pointerdown", (ev) => {
      const g = ev.target.closest(".kn"), p = g ? null : ev.target.closest(".fl");
      if ((!g && !p) || ev.button !== 0 || !ev.isPrimary) return;
      fertig();
      zug = { id: ev.pointerId, key: g ? g._k.key : endKnoten(graph, p._l).key, x: ev.clientX, y: ev.clientY, zieht: false, bereit: true };
      // Mit dem Finger auf einem Fluss erst nach kurzem Halten: sonst ließe sich die Seite dort nicht rollen
      if (p && ev.pointerType === "touch") {
        zug.bereit = false;
        zug.warten = setTimeout(() => { if (zug) { zug.bereit = true; svg.classList.add("verschiebt"); } }, 350);
      }
    });
    svg.addEventListener("pointermove", (ev) => {
      if (!zug || ev.pointerId !== zug.id) return;
      if (ev.pointerType === "mouse" && !(ev.buttons & 1)) { fertig(); return; }
      const weit = Math.hypot(ev.clientX - zug.x, ev.clientY - zug.y);
      if (!zug.bereit) { if (weit > 8) fertig(); return; }
      const f = 1 / svg._r.zoom;
      const dx = (ev.clientX - zug.x) * f, dy = (ev.clientY - zug.y) * f;
      if (!zug.zieht) {
        if (weit < 5) return;
        zug.zieht = true;
        zug.knoten = gruppeVon(zug.key);
        svg.classList.add("verschiebt");
        try { svg.setPointerCapture(zug.id); } catch (e) { /* Zeiger schon weg */ }
        opt.tooltip.weg();
      }
      bewege(zug.knoten, dx, dy);
      zug.x = ev.clientX; zug.y = ev.clientY;
    });
    svg.addEventListener("contextmenu", (ev) => { if (zug) ev.preventDefault(); });
    const losgelassen = () => {
      if (zug && zug.zieht) {
        sperre = Date.now() + 250;
        if (opt.beiVerschieben) opt.beiVerschieben();
        // Neu zeichnen ordnet die Beschriftungen an der neuen Stelle; erst nach dem Klick-Ereignis
        if (opt.nachZug) setTimeout(opt.nachZug, 0);
      }
      fertig();
    };
    svg.addEventListener("pointerup", losgelassen);
    svg.addEventListener("pointercancel", losgelassen);
    // Auf Touch-Geräten darf der Browser nicht rollen, solange eine Position gezogen wird
    svg.addEventListener("touchstart", (ev) => { if (ev.touches.length > 1) fertig(); }, { passive: true });
    svg.addEventListener("touchmove", (ev) => { if (zug && zug.bereit && ev.touches.length === 1 && ev.cancelable) ev.preventDefault(); }, { passive: false });
    for (const art of ["click", "dblclick"]) svg.addEventListener(art, (ev) => { if (Date.now() < sperre) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
    svg.addEventListener("keydown", (ev) => {
      const g = ev.target.closest(".kn");
      const r = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[ev.key];
      if (!g || !ev.shiftKey || !r) return;
      ev.preventDefault();
      bewege(gruppeVon(g._k.key), r[0], r[1]);
      if (opt.beiVerschieben) opt.beiVerschieben();
    });

    /* Interaktion */
    // Ruhezustand: die im Detail gewählte Position bleibt hervorgehoben, bis sie geschlossen wird
    let ruhe = opt.aktiv || null;
    // Verbundene Flüsse entlang der ganzen Kette: direkt (an) und mittelbar (an2), jeweils weg vom gewählten Element
    const linkVon = new Map(), linkNach = new Map();
    for (const l of L.links) {
      if (!linkVon.has(l.q)) linkVon.set(l.q, []);
      linkVon.get(l.q).push(l);
      if (!linkNach.has(l.z)) linkNach.set(l.z, []);
      linkNach.get(l.z).push(l);
    }
    const kette = (key) => {
      const direkt = new Set(), mittel = new Set(), knoten = new Set();
      const lk = L.links.find((l) => l.key === key);
      const auf = [], ab = [];
      if (lk) { direkt.add(lk.key); knoten.add(lk.q); knoten.add(lk.z); auf.push(lk.q); ab.push(lk.z); }
      else {
        knoten.add(key);
        for (const l of linkVon.get(key) || []) { direkt.add(l.key); knoten.add(l.z); ab.push(l.z); }
        for (const l of linkNach.get(key) || []) { direkt.add(l.key); knoten.add(l.q); auf.push(l.q); }
      }
      const gehe = (start, karte, nachbar) => {
        const offen = start.slice(), gesehen = new Set(start);
        while (offen.length) {
          const x = offen.pop();
          for (const l of karte.get(x) || []) {
            if (l.art === "saldo" && !direkt.has(l.key)) continue;
            if (!direkt.has(l.key)) mittel.add(l.key);
            const n = nachbar(l);
            knoten.add(n);
            if (!gesehen.has(n)) { gesehen.add(n); offen.push(n); }
          }
        }
      };
      gehe(auf, linkNach, (l) => l.q);
      gehe(ab, linkVon, (l) => l.z);
      return { direkt, mittel, knoten };
    };
    // Fließrichtung: wandernde Punkte auf den direkt verbundenen Flüssen
    const richtungZeigen = (keys) => {
      gR.replaceChildren();
      if (weniger()) return;
      for (const p of linkEls) {
        const l = p._l;
        if (!keys.has(l.key) || l.w < 3) continue;
        const y0 = (l.sy0 + l.sy1) / 2, y1 = (l.ty0 + l.ty1) / 2, xm = (l.x0 + l.x1) / 2;
        el("path", { d: `M${l.x0},${y0}C${xm},${y0} ${xm},${y1} ${l.x1},${y1}`, class: "fluss-punkte" }, gR);
      }
    };
    const leer = { direkt: new Set(), mittel: new Set(), knoten: new Set() };
    // Kategorien der Legende: dieselbe Verfolgung wie beim Antippen jedes ihrer Flüsse
    const ausLegende = () => {
      const alle = { direkt: new Set(), mittel: new Set(), knoten: new Set() };
      for (const p of linkEls) {
        if (!p._tags.some((x) => legWahl.has(x))) continue;
        const k = kette(p._l.key);
        for (const art of ["direkt", "mittel", "knoten"]) for (const x of k[art]) alle[art].add(x);
      }
      return alle;
    };
    const vorhanden = (key) => L.knoten.some((k) => k.key === key) || L.links.some((l) => l.key === key);
    const tagsVon = (key) => {
      const direkt = kette(key).direkt, tags = new Set(), alle = new Set();
      for (const p of linkEls) for (const x of p._tags) { alle.add(x); if (direkt.has(p._l.key)) tags.add(x); }
      return tags.size < alle.size ? tags : new Set(); // der Mittelpunkt berührt alles: nichts ausgrauen
    };
    const hervor = (key) => {
      key = key || ruhe;
      const legende = !key && legWahl.size ? ausLegende() : null;
      const an = !!key || !!(legende && legende.direkt.size);
      svg.classList.toggle("hat-hover", an);
      const k = key ? kette(key) : legende || leer;
      for (const p of linkEls) { p.classList.toggle("an", k.direkt.has(p._l.key)); p.classList.toggle("an2", k.mittel.has(p._l.key)); }
      for (const g of knotEls) {
        g.classList.toggle("an", !!key && g._k.key === key);
        g.classList.toggle("an2", k.knoten.has(g._k.key) && g._k.key !== key);
        g.classList.toggle("aktiv", !!ruhe && g._k.key === ruhe);
      }
      for (const t of gT.children) {
        const tk = t.getAttribute("data-key");
        t.classList.toggle("an", !!key && tk === key);
        t.classList.toggle("an2", k.knoten.has(tk) && tk !== key);
      }
      richtungZeigen(k.direkt);
    };
    if (ruhe && !vorhanden(ruhe)) ruhe = null;
    svg._ruhe = (key) => { ruhe = key && vorhanden(key) ? key : null; legAnwenden(); };
    svg._zeig = () => hervor(null);
    svg._auswahlTags = () => (ruhe ? tagsVon(ruhe) : null);
    const tip = opt.tooltip;
    const tipKnoten = (k, ev) => {
      const v = k.werte[opt.ji];
      const teile = [{ wert: FF.fmt.wert(v, opt.einheit, basis(k)), symbol: symbolVon(k) }, { titel: k.name }];
      if (opt.einheit !== "mrd") teile.push({ zeile: FF.fmt.mio(v) });
      if (opt.vgl != null && opt.vgl !== opt.ji) {
        const p = FF.fmt.aenderung(v, k.werte[opt.vgl]);
        teile.push({ zeile: `${FF.daten.jahre[opt.vgl]}: ${FF.fmt.wert(k.werte[opt.vgl], opt.einheit, basis(k, opt.vgl))}` + (p != null ? ` (${FF.fmt.prozent(p, true)})` : "") });
      }
      if (k.kontext) teile.push({ hinweis: FF.t("Kontext: nicht nach dem Fokus aufteilbar") });
      if (k.art === "zwischen") teile.push({ hinweis: FF.t("Zwischenebene – Doppelklick klappt zu") });
      else if (k.kannAuf) teile.push({ hinweis: FF.t("Doppelklick klappt auf") });
      if (k.art === "saldo") teile.push({ hinweis: k.hinweis });
      tip.zeige(teile, ev.clientX, ev.clientY);
    };
    const tipLink = (l, ev) => {
      const v = l.werte[opt.ji];
      const teile = [{ wert: FF.fmt.wert(v, opt.einheit, basis(l.zk)) }, { titel: `${l.qk.name} → ${l.zk.name}` }];
      const anteil = l.qk.werte[opt.ji] ? (v / l.qk.werte[opt.ji]) * 100 : null;
      if (anteil != null && l.art !== "ebene") teile.push({ zeile: FF.t("{anteil} von „{name}“", { anteil: FF.fmt.prozent(anteil), name: l.qk.name }) });
      if (opt.vgl != null && opt.vgl !== opt.ji) {
        const p = FF.fmt.aenderung(v, l.werte[opt.vgl]);
        teile.push({ zeile: `${FF.daten.jahre[opt.vgl]}: ${FF.fmt.wert(l.werte[opt.vgl], opt.einheit, basis(l.zk, opt.vgl))}` + (p != null ? ` (${FF.fmt.prozent(p, true)})` : "") });
      }
      if (l.art === "kontext") teile.push({ hinweis: FF.t("Kontext: Diese Tabelle lässt sich nicht nach dem Fokus aufteilen.") });
      if (l.art === "ebene") teile.push({ hinweis: FF.t("Zusammenfassung innerhalb derselben Gliederung (kein Zahlungsstrom).") });
      if (l.art === "saldo") teile.push({ hinweis: graph.ds.bilanzNamen.hinweis });
      tip.zeige(teile, ev.clientX, ev.clientY);
    };
    svg.addEventListener("pointermove", (ev) => {
      if (ev.pointerType === "touch") return;
      const ab = ev.target.closest(".auf-b");
      if (ab) { hervor(ab._k.key); tip.weg(); return; }
      const g = ev.target.closest(".kn");
      const p = ev.target.closest(".fl");
      if (g) { hervor(g._k.key); tipKnoten(g._k, ev); }
      else if (p) { hervor(p._l.key); tipLink(p._l, ev); }
      else { hervor(null); tip.weg(); }
    });
    svg.addEventListener("pointerleave", () => { hervor(null); tip.weg(); });
    svg.addEventListener("click", (ev) => {
      const ab = ev.target.closest(".auf-b");
      if (ab) { tip.weg(); opt.beiAuf(ab._k); return; }
      const g = ev.target.closest(".kn");
      if (g) { legWahl.clear(); opt.beiKlick(g._k, ev); return; }
      const p = ev.target.closest(".fl");
      if (p) { legWahl.clear(); if (opt.beiLinkKlick) opt.beiLinkKlick(p._l, ev); return; }
      // Klick auf den Hintergrund hebt jede Auswahl auf
      legWahl.clear();
      if (FF.sankey.beiAbwahl) FF.sankey.beiAbwahl();
      legAnwenden();
    });
    svg.addEventListener("dblclick", (ev) => {
      const g = ev.target.closest(".kn");
      if (g) { ev.preventDefault(); opt.beiDoppel(g._k); }
    });
    svg.addEventListener("keydown", (ev) => {
      const ab = ev.target.closest(".auf-b");
      if (ab && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); opt.beiAuf(ab._k); return; }
      const g = ev.target.closest(".kn");
      if (!g) return;
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); opt.beiKlick(g._k, ev); }
      else if (ev.key === "+" || ev.key === "-" || ev.key === "ArrowRight" && ev.altKey) { ev.preventDefault(); opt.beiDoppel(g._k); }
    });
    // Am HTML-Behälter, nicht am SVG: Mit Fokus-Lauschern macht Chrome das SVG selbst fokussierbar und zeichnet beim
    // Klick auf den Hintergrund seinen Fokusring darum, vom Behälter rundum beschnitten
    flaeche.onfocusin = (ev) => { const g = ev.target.closest(".kn, .auf-b"); if (g) hervor(g._k.key); };
    flaeche.onfocusout = () => hervor(null);

    /* Übergang von der vorherigen Geometrie */
    const neuGeom = { k: new Map(), l: new Map() };
    for (const k of L.knoten) neuGeom.k.set(k.key, { x0: k.x0, y0: k.y0, h: k.h });
    for (const l of L.links) neuGeom.l.set(l.key, { x0: l.x0, x1: l.x1, sy0: l.sy0, sy1: l.sy1, ty0: l.ty0, ty1: l.ty1 });
    huelle._geom = neuGeom;
    if (vorher && !weniger() && opt.animiert !== false) {
      const t0 = performance.now(), dauer = 420;
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      gT.classList.add("verdeckt");
      gA.classList.add("verdeckt");
      const schritt = (now) => {
        const t = ease(Math.min(1, (now - t0) / dauer));
        for (const p of linkEls) {
          const a = vorher.l.get(p._l.key), b = neuGeom.l.get(p._l.key);
          if (a) {
            const m = {};
            for (const kk of Object.keys(b)) m[kk] = a[kk] + (b[kk] - a[kk]) * t;
            p.setAttribute("d", FF.layout.band(m));
            if (p._grad) { p._grad.setAttribute("x1", m.x0); p._grad.setAttribute("x2", m.x1); }
          } else p.style.opacity = String(t);
        }
        for (const g of knotEls) {
          const a = vorher.k.get(g._k.key), b = neuGeom.k.get(g._k.key);
          const r = g.querySelector(".balken");
          if (a) {
            r.setAttribute("x", a.x0 + (b.x0 - a.x0) * t);
            r.setAttribute("y", a.y0 + (b.y0 - a.y0) * t);
            r.setAttribute("height", Math.max(1, a.h + (b.h - a.h) * t));
          } else g.style.opacity = String(t);
        }
        if (t < 1) requestAnimationFrame(schritt);
        else {
          for (const p of linkEls) {
            p.setAttribute("d", FF.layout.band(p._l)); p.style.opacity = "";
            if (p._grad) { p._grad.setAttribute("x1", p._l.x0); p._grad.setAttribute("x2", p._l.x1); }
          }
          for (const g of knotEls) {
            const r = g.querySelector(".balken"), k = g._k;
            r.setAttribute("x", k.x0); r.setAttribute("y", k.y0); r.setAttribute("height", Math.max(1, k.h)); g.style.opacity = "";
          }
          gT.classList.remove("verdeckt");
          gA.classList.remove("verdeckt");
        }
      };
      requestAnimationFrame(schritt);
    }
    legAnwenden();
    return { layout: L, svg };
  }

  /* Legende passend zur Färbung */
  /* Ein Eintrag mit Auge: blendet die Kategorie aus und an derselben Stelle wieder ein. e: { farbe, text, symbol, tag, aus, beiAuge } */
  function legendenEintrag(ziel, e) {
    const paar = document.createElement("span");
    paar.className = "leg-paar" + (e.aus ? " aus" : "");
    const s = document.createElement(e.tag || e.aus ? "button" : "span");
    s.className = "leg";
    if (e.tag || e.aus) s.type = "button";
    if (e.aus) { s.title = FF.t("Wieder einblenden") + ": " + e.text; s.addEventListener("click", e.beiAuge); }
    else if (e.tag) { s.dataset.leg = e.tag; s.title = FF.t("Flüsse dieser Kategorie hervorheben"); s.addEventListener("click", () => legKlick(e.tag)); }
    const m = document.createElement("i");
    m.className = "leg-m";
    m.style.background = e.farbe;
    s.append(m);
    if (e.symbol) s.append(FF.icon(e.symbol));
    s.append(document.createTextNode(e.text));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "leg-auge";
    b.title = FF.t(e.aus ? "Wieder einblenden" : "Ausblenden") + ": " + e.text;
    b.setAttribute("aria-label", b.title);
    b.appendChild(FF.icon(e.aus ? "eye-off" : "eye"));
    b.addEventListener("click", e.beiAuge);
    paar.append(s, b);
    ziel.appendChild(paar);
  }
  function legende(ziel, graph, opt) {
    const C = farben();
    ziel.replaceChildren();
    const eintrag = (farbe, text, form, symbol, tag) => {
      // Einträge mit Flüssen sind Schalter: Klick hebt die Flüsse hervor, erneuter Klick hebt es auf
      const s = document.createElement(tag ? "button" : "span");
      s.className = "leg";
      if (tag) {
        s.type = "button";
        s.dataset.leg = tag;
        s.title = FF.t("Flüsse dieser Kategorie hervorheben");
        s.addEventListener("click", () => legKlick(tag));
      }
      const m = document.createElement("i");
      m.className = "leg-m" + (form ? " leg-" + form : "");
      if (farbe !== "transparent") m.style.background = farbe;
      s.append(m);
      if (symbol) s.append(FF.icon(symbol));
      s.append(document.createTextNode(text));
      ziel.appendChild(s);
    };
    if (!graph || graph.fehler) return;
    const hatSaldo = graph.knoten.some((k) => k.art === "saldo");
    if (opt.faerbung === "veraenderung") {
      const vj = opt.vgl != null ? opt.vgl : opt.ji - 1;
      const s = document.createElement("span");
      s.className = "leg leg-skala";
      if (vj < 0 || vj === opt.ji) { s.textContent = FF.t("Veränderung: kein Vorjahr in den Daten – Vergleichsjahr wählen"); ziel.appendChild(s); return; }
      const wertend = graph.ds.bereich === "staat" || graph.ds.bereich === "sozial";
      const a = document.createElement("span"); a.textContent = wertend ? FF.t("Saldo schlechter") : FF.fmt.prozent(-15);
      const b = document.createElement("i"); b.className = "leg-verlauf";
      b.style.background = `linear-gradient(90deg, ${wertend ? C.schlecht : C.intern}, ${C.mitte}, ${wertend ? C.gut : C.pos})`;
      const c = document.createElement("span"); c.textContent = wertend ? FF.t("Saldo besser") : FF.fmt.prozent(15, true);
      const d = document.createElement("span"); d.className = "leg-t"; d.textContent = FF.t("Veränderung {a} → {b}", { a: FF.daten.jahre[vj], b: FF.daten.jahre[opt.ji] });
      s.append(d, a, b, c);
      ziel.appendChild(s);
    } else if (opt.faerbung === "kategorie") {
      const fs = farbStufen(graph);
      const lg = graph.kette.legende || {};
      const gruppe = (stufe, vorsatz, kopfText) => {
        if (stufe == null) return;
        const dim = graph.stufen[stufe];
        const D = FF.modell.vorbereiten(graph.ds).dims[dim];
        const slots = katSlots(graph.ds.bereich, dim);
        const vorhanden = new Set((opt.voll && !opt.voll.fehler ? opt.voll : graph).knoten.filter((k) => k.dim === dim && D.map.has(k.id)).map((k) => D.pfad(k.id)[0]));
        if (!vorhanden.size) return;
        const kopf = document.createElement("span");
        kopf.className = "leg leg-kopf";
        // im Englischen mitten im Satz klein („Expenditure by functions“)
        const name = graph.ds.dims[dim].name;
        const im = FF.sprache.aktuell() === "en" ? name[0].toLowerCase() + name.slice(1) : name;
        kopf.textContent = kopfText ? `${kopfText}:` : `${vorsatz} ${im}:`;
        ziel.appendChild(kopf);
        const mitAuge = (ids, farbe, text, symbol, tag) => {
          const aus = ids.every((id) => opt.kategorieAus(dim, id));
          legendenEintrag(ziel, { farbe, text, symbol, tag, aus, beiAuge: () => opt.beiAuge(dim, ids, !aus) });
        };
        for (const [id, sl] of slots) if (vorhanden.has(id)) mitAuge([id], C.kat[sl], D.map.get(id).name, FF.symbol(graph.ds, dim, id), "kat:" + dim + ":" + id);
        const uebrige = [...vorhanden].filter((id) => !slots.has(id));
        if (uebrige.length) mitAuge(uebrige, C.intern, FF.t("übrige"), null, "kat:" + dim + ":~");
      };
      gruppe(fs.ein, FF.t("Einnahmen nach"), lg.ein);
      gruppe(fs.aus, FF.t("Ausgaben nach"), lg.aus);
      const neutral = graph.stufen.filter((_, i) => i !== fs.ein && i !== fs.aus).map((d) => graph.ds.dims[d].kurz);
      if (neutral.length) eintrag(C.hub, FF.t("neutral: {namen}", { namen: neutral.join(", ") }), null, null, "neutral");
    } else {
      const lg = graph.kette.legende || {};
      eintrag(C.ein, lg.richtungEin || FF.t("Einnahmen, Finanzierung (fließt zum Mittelpunkt)"), null, null, "ein");
      eintrag(C.aus, lg.richtungAus || FF.t("Ausgaben, Leistungen (fließt vom Mittelpunkt weg)"), null, null, "aus");
    }
    if (hatSaldo) eintrag("transparent", FF.t("schraffiert, unten abgesetzt: Saldo, kein Zahlungsstrom – {a} / {b}", { a: graph.ds.bilanzNamen.zu.split(" (")[0], b: graph.ds.bilanzNamen.ab.split(" (")[0] }), opt.faerbung === "kategorie" ? "saldo-neutral" : "saldo", null, "saldo");
    if (graph.knoten.some((k) => k.intern)) eintrag(C.intern, FF.t("intern (nicht additiv)"), null, null, "intern");
    if (graph.links.some((l) => l.art === "kontext")) eintrag(C.intern, FF.t("Kontext: nicht nach dem Fokus aufteilbar"), "blass", null, "kontext");
    if (opt.vgl != null && opt.vgl !== opt.ji) eintrag("transparent", FF.t("Rahmen: Wert {jahr}", { jahr: FF.daten.jahre[opt.vgl] }), "geist");
    legAnwenden();
  }

  FF.sankey = { zeichne, legende, legendenEintrag, farben, verschoben, ordne, endKnoten, rahme, schiebe, zoome, einpassen, kameraBewegt, kameraZurueck, _katSlots: katSlots };
})(window.FF = window.FF || {});
