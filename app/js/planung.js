/* Ansicht „Planung“: Haushalt, Maßnahmen, Verteilung, Bevölkerung, Wirtschaft und Klima für alle 30 Länder und die EU.
   Daten: daten/indikatoren.js (daten/indikatoren.py; AMECO und Eurostat) und die Staatsdaten des Landes.
   Amtliche Werte, amtliche Prognosen und eigene Annahmen bleiben unterscheidbar. Rechenweg der Schuldenquote:
     d_t = d_(t−1) · (1 + i)/(1 + g) − s_t      d Schulden, s Primärsaldo (beide in % des BIP), i Durchschnittszins,
                                                g nominales Wachstum; bis zum letzten Prognosejahr gilt die Kommission
     Maßnahme: Abstand Δ zur amtlichen Prognose, Δ_t = Δ_(t−1) · (1 + i)/(1 + g) − Δs, ab dem ersten Jahr nach dem laufenden
     stabilisierender Primärsaldo: s* = d · (i − g)/(1 + g)
     Alterung: Veränderung der amtlichen Projektion (Ageing Report) seit dem letzten Prognosejahr, sonst Pensionen × Altenquotient
     Szenario aus „Folgekosten“ (js/folgekosten.js): wirkt wie eine Maßnahme auf Δ und senkt das BIP dauerhaft um v; Quoten durch (1 − v)
   Statisch gerechnet: ohne Verhaltensänderung und ohne Rückwirkung auf Wachstum oder Zinsen. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const NS = "http://www.w3.org/2000/svg";
  const D = () => window.FF_IND;
  const ENDE = 2050;
  let ziel, Z, aendern;

  const h = (tag, klasse, text, eltern) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const svg = (tag, attr, eltern, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const en = () => FF.sprache.aktuell() === "en";
  const da = (v) => v != null && isFinite(v);
  const zahl = (v, stellen = 1) => (!da(v) ? "–"
    : new Intl.NumberFormat(en() ? "en-GB" : "de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).format(Math.abs(v) < 0.5 * Math.pow(10, -stellen) ? 0 : v).replace(/^-/, "−"));
  const mitZeichen = (form) => (v) => (v > 0 ? "+" : "") + form(v);
  const proz = (v, stellen = 1) => (da(v) ? zahl(v, stellen) + (en() ? "%" : "\u00a0%") : "–");
  const punkte = (v) => mitZeichen((x) => zahl(x))(v) + " " + t("Pp.");
  const geld = (mio) => FF.fmt.wert(mio, "mrd");
  const land = (l) => (l === "EU" ? t("EU-27") : (window.FISKAL.laender.find((x) => x.id === l) || { name: l }).name);

  /* ───────── Einheiten ───────── */
  const EINHEITEN = {
    bip: [(v) => proz(v), "% des BIP"], potbip: [(v) => proz(v), "% des Potenzial-BIP"], prozent: [(v) => proz(v), "Prozent"], mrd: [(v) => geld(v * 1000), "Mrd. €"],
    index_eu: [(v) => zahl(v, 0), "EU = 100"], index20: [(v) => zahl(v, 1), "2020 = 100"], index90: [(v) => zahl(v, 1), "1990 = 100"], gini: [(v) => zahl(v, 1), "0 = gleich, 100 = ungleich"],
    faktor: [(v) => zahl(v, 2), "Verhältnis"], zahl: [(v) => zahl(v, 2), "Kinder je Frau"], jahre: [(v) => zahl(v, 1), "Jahre"], tonnen: [(v) => zahl(v, 1) + " t", "Tonnen CO₂e je Kopf"],
    kgoe: [(v) => zahl(v, 0), "kg Öläquivalent je 1.000 €"],
  };
  const form = (k) => EINHEITEN[D().reihen[k].einheit][0];
  const einheitText = (k) => t(EINHEITEN[D().reihen[k].einheit][1]);
  const inProzent = (k) => ["bip", "potbip", "prozent"].includes(D().reihen[k].einheit);
  const nameVon = (k) => D().reihen[k][en() ? "en" : "de"];
  const STATUS = { p: "vorläufig", e: "geschätzt", b: "Zeitreihenbruch", d: "abweichende Definition", u: "geringe Zuverlässigkeit", s: "Eurostat-Schätzung", i: "ergänzt" };

  /* ───────── Zustand ───────── */
  const THEMEN = [["haushalt", "Haushalt und Maßnahmen", ["haushalt"]], ["verteilung", "Verteilung", ["verteilung"]], ["demografie", "Bevölkerung und Pensionen", ["demografie"]],
    ["wirtschaft", "Wirtschaft und Arbeit", ["wirtschaft", "arbeit"]], ["preise", "Preise und Kaufkraft", ["preise"]], ["klima", "Klima und Energie", ["klima"]], ["folgekosten", "Folgekosten", []], ["vergleich", "Ländervergleich", []]];
  const GRENZEN = { z: [0, 8, 0.1], g: [-2, 8, 0.1], s: [-6, 6, 0.1] };
  function pruefe(roh) {
    const p = Object.assign({ t: "haushalt", v: "EU", k: null, z: null, g: null, s: null, a: false, m: [], j: null, y: null, f: "alterung", al: null, aw: null, ap: null, lo: null, mi: null, ue: false }, roh);
    FF.folgekosten.pruefe(p);
    FF.preise.pruefe(p);
    if (!THEMEN.some(([x]) => x === p.t)) p.t = "haushalt";
    const ind = D();
    if (typeof p.v === "string") p.v = p.v.toUpperCase();
    if (typeof p.v !== "string" || (p.v !== "EU" && !window.FISKAL.laender.some((l) => l.id === p.v))) p.v = "EU";
    if (!ind || !Object.prototype.hasOwnProperty.call(ind.reihen, p.k)) p.k = null;
    for (const k of ["z", "g", "s"]) p[k] = p[k] == null || p[k] === "" || !isFinite(+p[k]) ? null : Math.min(GRENZEN[k][1], Math.max(GRENZEN[k][0], +p[k]));
    p.a = p.a === true || p.a === "1";
    p.y = ind && ind.jahre.includes(+p.y) && +p.y < ind.prognoseAb ? String(+p.y) : null;
    p.j = /^(19|20)\d\d$/.test(p.j) ? String(p.j) : null;
    const gesehen = new Set();
    p.m = (Array.isArray(p.m) ? p.m : []).filter((m) => Array.isArray(m) && /^(ein|cofog):[A-Za-z0-9_.]+$/.test(m[0]) && isFinite(+m[1]) && !gesehen.has(m[0]) && gesehen.add(m[0]))
      .slice(0, 8).map((m) => [m[0], Math.min(100, Math.max(-100, Math.round(+m[1] * 10) / 10))]);
    return p;
  }
  /* „ein:D211*10,cofog:C09*-5“ ↔ Liste der Maßnahmen, für die Adresse */
  const alsText = (m) => m.map(([k, v]) => k + "*" + v).join(",");
  const ausText = (x) => x.split(",").map((e) => { const [k, v] = e.split("*"); return [k, +v]; });

  /* ───────── Werte ───────── */
  const reihe = (k, l) => (D().werte[k] || {})[l] || null;
  const wert = (k, l, j) => { const r = reihe(k, l); return r ? r[D().jahre.indexOf(+j)] : null; };
  /** letztes Jahr mit veröffentlichtem, nicht prognostiziertem Wert */
  function letztes(k, l) {
    const r = reihe(k, l), js = D().jahre;
    if (r) for (let i = js.length - 1; i >= 0; i--) if (js[i] < D().prognoseAb && da(r[i])) return js[i];
    return null;
  }
  /** Jahr der Kennzahlkarten: das neueste mit Wert, bei gewähltem Stichjahr das neueste bis dorthin */
  function stand(k, l) {
    if (!Z.pl.y) return letztes(k, l);
    const r = reihe(k, l), js = D().jahre;
    if (r) for (let i = js.indexOf(+Z.pl.y); i >= 0; i--) if (da(r[i])) return js[i];
    return null;
  }
  const kennzeichen = (k, l, j) => {
    const f = ((D().zeichen[k] || {})[l] || {})[j];
    return f ? [...f].map((c) => STATUS[c]).filter(Boolean).map((x) => t(x)).join(", ") : "";
  };
  const punkteVon = (k, l) => (reihe(k, l) || []).map((v, i) => [D().jahre[i], v]);
  const prognoseEnde = (k, l) => { const p = punkteVon(k, l).filter((x) => da(x[1])); return p.length ? p[p.length - 1][0] : null; };

  /* ───────── Bausteine ───────── */
  function karte(titel, hinweis, klasse) {
    const k = h("section", "karte " + (klasse || ""), null, ziel);
    if (titel) h("h2", null, titel, k);
    if (hinweis) h("p", "um-hinweis", hinweis, k);
    return k;
  }
  function tabelle(box, kopf, zeilen, klasse) {
    const huelle = h("div", "tabelle-huelle", null, box), tab = h("table", "daten " + (klasse || "pl-tab"), null, huelle);
    const z = h("tr", null, null, h("thead", null, null, tab));
    kopf.forEach((x, i) => { h("th", i ? "zahl" : null, x, z).scope = "col"; });
    const koerper = h("tbody", null, null, tab);
    for (const r of zeilen) {
      const tr = h("tr", r.klasse || null, null, koerper);
      r.zellen.forEach((x, i) => {
        const c = h(i ? "td" : "th", i ? "zahl" + (x && x.klasse ? " " + x.klasse : "") : r.jahr ? "jahr" : null, x && x.text != null ? x.text : typeof x === "object" && x ? null : x, tr);
        if (!i) c.scope = "row"; else c.dataset.l = kopf[i];
        if (x && x.knoten) c.appendChild(x.knoten);
      });
    }
    return tab;
  }
  function auswahl(box, titel, id, optionen, wertJetzt, beiWahl) {
    const f = h("label", "um-feld", null, box);
    h("span", null, titel, f);
    const s = h("select", null, null, f);
    s.id = id;
    for (const o of optionen) {
      if (o.gruppe) {
        const g = h("optgroup", null, null, s);
        g.label = o.gruppe;
        for (const [v, text] of o.liste) h("option", null, text, g).value = v;
      } else h("option", null, o[1], s).value = o[0];
    }
    s.value = wertJetzt;
    s.addEventListener("change", () => beiWahl(s.value));
    return s;
  }
  /** Liniendiagramm; reihen: [{ name, art, punkte: [[Jahr, Wert]] }], null unterbricht die Linie */
  function linien(box, reihen, o) {
    const legende = h("div", "um-legende", null, box);
    for (const r of reihen) h("span", "um-leg " + r.art, r.name, legende);
    const B = Math.max(280, Math.min(1100, (o.breite || ziel.clientWidth || 600) - 34)), H = B < 500 ? 220 : 270, li = 46, re = 10, ob = 10, un = 22;
    const alle = reihen.flatMap((r) => r.punkte).filter((p) => da(p[1])), marken = (o.marken || []).map((m) => m[0]);
    if (!alle.length) { h("p", "leer-box", t("Keine Werte veröffentlicht."), box); return; }
    const von = Math.min(...alle.map((p) => p[0])), bis = Math.max(...alle.map((p) => p[0]), von + 1);
    let min = Math.min(...alle.map((p) => p[1]), ...marken), max = Math.max(...alle.map((p) => p[1]), ...marken);
    if (o.null0) { min = Math.min(0, min); max = Math.max(0, max); }
    if (max - min < 1e-9) { max += 1; min -= 1; }
    const roh = (max - min) / 4, st = Math.pow(10, Math.floor(Math.log10(roh))), schritt = [1, 2, 2.5, 5, 10].map((x) => x * st).find((x) => x >= roh);
    const unten = Math.floor(min / schritt + 1e-9) * schritt, oben = Math.ceil(max / schritt - 1e-9) * schritt;
    const x = (j) => li + ((j - von) / (bis - von)) * (B - li - re), y = (v) => ob + (1 - (v - unten) / (oben - unten)) * (H - ob - un);
    const s = svg("svg", { viewBox: `0 0 ${B} ${H}`, class: "um-svg", role: "img", "aria-label": o.titel }, box);
    const stellen = schritt < 0.1 ? 2 : schritt % 1 ? 1 : 0;
    for (let v = unten; v <= oben + schritt / 1e6; v += schritt) {
      svg("line", { x1: li, x2: B - re, y1: y(v), y2: y(v), class: "um-raster" + (Math.abs(v) < schritt / 1e6 && unten < 0 ? " null" : "") }, s);
      svg("text", { x: li - 6, y: y(v) + 4, "text-anchor": "end" }, s, zahl(v, stellen));
    }
    const weite = Math.ceil((bis - von) / (B < 500 ? 4 : 9) / 5) * 5 || 1, erst = bis - von < 6 ? 1 : weite;
    for (let j = Math.ceil(von / erst) * erst; j <= bis; j += erst) svg("text", { x: x(j), y: H - 6, "text-anchor": x(j) > B - 24 ? "end" : "middle" }, s, j);
    if (o.ab && o.ab > von && o.ab <= bis) {
      svg("line", { x1: x(o.ab - 0.5), x2: x(o.ab - 0.5), y1: ob, y2: H - un, class: "um-heute" }, s);
      const rechts = x(o.ab - 0.5) > B - 90;
      svg("text", { x: x(o.ab - 0.5) + (rechts ? -4 : 4), y: ob + 10, "text-anchor": rechts ? "end" : "start" }, s, t("Prognose"));
    }
    for (const [v, text] of o.marken || []) {
      svg("line", { x1: li, x2: B - re, y1: y(v), y2: y(v), class: "pl-marke" }, s);
      svg("text", { x: li + 4, y: y(v) + 13 }, s, text);
    }
    for (const r of reihen) {
      let d = "", neu = true;
      for (const [j, v] of r.punkte) { if (!da(v)) { neu = true; continue; } d += (neu ? "M" : "L") + x(j).toFixed(1) + " " + y(v).toFixed(1); neu = false; }
      svg("path", { d, class: "um-linie " + r.art }, s);
      for (const [j, v] of r.punkte) if (da(v)) svg("title", {}, svg("circle", { cx: x(j), cy: y(v), r: 4, class: "um-punkt" }, s), `${r.name} ${o.jahr ? o.jahr(j) : j}: ${o.form(v)}`);
    }
    s._bild = { titel: o.titel, reihen, jahr: o.jahr, get legende() { return FF.export.legende(s, reihen); } };
  }
  /** Veröffentlicht durchgezogen, Prognose gestrichelt und am letzten Wert angeschlossen */
  function mitPrognose(name, art, p) {
    const ab = D().prognoseAb, ist = p.filter((x) => x[0] < ab), vor = p.filter((x) => x[0] >= ab - 1);
    const aus = [{ name, art, punkte: ist }];
    if (vor.some((x) => x[0] >= ab && da(x[1]))) aus.push({ name: name + ", " + t("Prognose"), art: art + " pfad", punkte: vor });
    return aus;
  }

  /* ───────── Kennzahlen eines Themas ───────── */
  function kennzahlen(gruppen, titel) {
    const l = Z.land, v = Z.pl.v, liste = Object.keys(D().reihen).filter((k) => gruppen.includes(D().reihen[k].gruppe));
    const gewaehlt = liste.includes(Z.pl.k) ? Z.pl.k : liste[0];
    const k = karte(titel, t("Eine Kennzahl antippen, um ihren Verlauf zu sehen. Die Änderung bezieht sich auf das Jahr davor."), "pl-kennzahlen");
    const gitter = h("div", "pl-gitter", null, k);
    gitter.setAttribute("role", "group");
    for (const x of liste) {
      const j = stand(x, l), w = j && wert(x, l, j), vor = j && wert(x, l, j - 1), f = form(x), jv = stand(x, v);
      const b = h("button", "kz pl-kz", null, gitter);
      b.type = "button";
      b.id = "pl-k-" + x;
      b.setAttribute("aria-pressed", String(x === gewaehlt));
      h("span", "kz-t", nameVon(x), b);
      const z = h("span", "pl-zeile", null, b);
      h("span", "kz-w", j ? f(w) : "–", z);
      if (j && da(vor)) {
        const d = w - vor, wirkt = D().reihen[x].wirkung * d;
        h("span", "kz-d" + (wirkt > 0 ? " gut" : wirkt < 0 ? " schlecht" : ""), inProzent(x) ? punkte(d) : mitZeichen(f)(d), z);
      }
      const kz = j ? kennzeichen(x, l, j) : "";
      h("span", "kz-d", j ? j + (kz ? " (" + kz + ")" : "") : t("nicht veröffentlicht"), b);
      if (v !== l) h("span", "kz-d", land(v) + ": " + (jv ? f(wert(x, v, jv)) + (jv !== j ? " (" + jv + ")" : "") : "–"), b);
      b.addEventListener("click", () => { Z.pl.k = x; aendern(); });
    }
    verlauf(k, gewaehlt);
  }
  function verlauf(k, x) {
    const l = Z.land, v = Z.pl.v, m = D().reihen[x], f = form(x);
    h("h3", null, nameVon(x) + " (" + einheitText(x) + ")", k);
    const reihen = mitPrognose(land(l), "r1", punkteVon(x, l));
    if (v !== l) reihen.push(...mitPrognose(land(v), "r2", punkteVon(x, v)));
    linien(k, reihen, { titel: nameVon(x) + " (" + einheitText(x) + ")", form: f, ab: Math.max(prognoseEnde(x, l) || 0, prognoseEnde(x, v) || 0) >= D().prognoseAb ? D().prognoseAb : null });
    h("p", "um-hinweis", t("Quelle: {quelle}, {code}.", { quelle: m.quelle, code: m.code }) + (m.ohne.length ? " " + t("Ohne Werte: {laender}.", { laender: m.ohne.map(land).join(", ") }) : ""), k);
    const mehr = h("details", "um-mehr", null, k);
    h("summary", null, t("Werte als Tabelle"), mehr);
    mehr.addEventListener("toggle", () => {
      if (!mehr.open || mehr.querySelector("table")) return;
      const js = D().jahre.filter((j) => da(wert(x, l, j)) || da(wert(x, v, j))).reverse();
      tabelle(mehr, [t("Jahr"), land(l)].concat(v !== l ? [land(v)] : []), js.map((j) => ({ jahr: true, zellen: [j + (j >= D().prognoseAb ? " (" + t("Prognose") + ")" : ""), f(wert(x, l, j))].concat(v !== l ? [f(wert(x, v, j))] : []) })));
    });
  }

  /* ───────── Haushalt: Maßnahmen und Schuldenpfad ───────── */
  /** Beträge aller Positionen einer Seite im letzten (oder im angegebenen) Jahr: { jahr, karte: Kennung → { name, eltern, wert } } */
  function positionen(dim, l = Z.land, fest) {
    const ds = window.FISKAL.datensaetze.find((d) => d.land === l && d.bereich === "staat"), J = window.FISKAL.jahre;
    if (!ds) return null;
    const jahr = [...J].reverse().find((j) => (!fest || j === fest) && ds.fakten.some((f) => f.dims.includes(dim) && f.dims.includes("staat") && f.jahre.includes(j)) && ds.bip.werte[j]);
    const f = jahr && ds.fakten.find((x) => x.dims.includes(dim) && x.dims.includes("staat") && x.jahre.includes(jahr));
    if (!f) return null;
    const aus = new Map(ds.dims[dim].knoten.map((k) => [k.id, { id: k.id, name: k.name, eltern: k.eltern || null, wert: 0, da: false }]));
    const i = f.dims.indexOf(dim), n = J.indexOf(jahr);
    for (const z of f.zeilen) {
      const v = z[z.length - 1][n];
      if (!da(v)) continue;
      for (let k = aus.get(z[i]); k; k = k.eltern && aus.get(k.eltern)) { k.wert += v; k.da = true; }
    }
    return { jahr, bip: ds.bip.werte[jahr], karte: aus };
  }
  const ahnen = (karteP, id) => { const a = []; for (let k = karteP.get(id); k && k.eltern; k = karteP.get(k.eltern)) a.push(k.eltern); return a; };
  const ZINSEN = ["C01", "C01.7"]; // enthalten Zinsen und gehören nicht zum Primärsaldo
  function massnahmen() {
    const P = { ein: positionen("ein"), cofog: positionen("cofog") }, aus = [];
    for (const [k, p] of Z.pl.m) {
      const [dim, id] = k.split(":"), q = P[dim], x = q && q.karte.get(id);
      const doppelt = x && ahnen(q.karte, id).some((a) => Z.pl.m.some((m) => m[0] === dim + ":" + a));
      const gilt = !!(x && x.da) && !doppelt && !ZINSEN.includes(id);
      const mio = gilt ? (x.wert * p) / 100 : 0;
      aus.push({ k, dim, id, p, name: x ? x.name : id, basis: x && x.da ? x.wert : null, jahr: q && q.jahr, gilt, doppelt, mio, wirkung: gilt ? ((dim === "ein" ? mio : -mio) / q.bip) * 100 : 0 });
    }
    return { P, liste: aus, summe: aus.reduce((s, m) => s + m.wirkung, 0), mio: aus.reduce((s, m) => s + (m.dim === "ein" ? m.mio : -m.mio), 0) };
  }
  /** Amtlicher Ausgangspunkt; null, wenn die Kommission für das Land keine vollständige Prognose veröffentlicht */
  function basis() {
    const l = Z.land, js = D().jahre, b = js[js.length - 1], w = (k, j) => wert(k, l, j);
    const wachstum = (j) => (da(w("bip_mrd", j)) && da(w("bip_mrd", j - 1)) ? (w("bip_mrd", j) / w("bip_mrd", j - 1) - 1) * 100 : null);
    const aus = { jahr: b, d: w("schuld", b), z: w("zinssatz", b), s: w("primaer", b), g: wachstum(b), wachstum };
    return [aus.d, aus.z, aus.s, aus.g].every(da) ? aus : null;
  }
  const rund = (v) => Math.round(v * 10) / 10;
  const annahme = (k, b) => (Z.pl[k] == null ? b[k] : Z.pl[k]);
  /** Zusätzliche Ausgaben durch die Alterung (% des BIP) gegenüber dem Jahr ab: amtliche Projektion, wo es sie gibt;
      sonst Pensionsausgaben, wenn sich nur die Altersstruktur ändert */
  function alterung(j, ab) {
    const amtlich = FF.folgekosten.alter(Z.land, j);
    if (amtlich != null) return amtlich - FF.folgekosten.alter(Z.land, ab);
    const B = D().bevoelkerung, w = B.werte[Z.land], pj = letztes("pensionen", Z.land);
    if (!w || !pj) return null;
    const q = (x) => w.alt[B.jahre.indexOf(x)];
    return wert("pensionen", Z.land, pj) * (q(j) / q(ab) - 1);
  }
  /** Szenarien, die in den Pfad übernommen sind, zusammengefasst: Wirkung auf den Saldo, BIP-Niveau und Zins (Punkte je Jahr) */
  function folgen(zustand) {
    const alle = [FF.folgekosten.fuerPfad(zustand), FF.preise.fuerPfad(zustand)], liste = alle.filter(Boolean);
    if (!liste.length) return null;
    return { bip: liste.reduce((s, x) => s + x.bip, 0), verlust: (1 - liste.reduce((p, x) => p * (1 - x.verlust / 100), 1)) * 100,
      zins: (j) => liste.reduce((s, x) => s + (x.zins ? x.zins(j) : 0), 0), arbeit: alle[0], preise: alle[1] };
  }
  function rechne(b, delta, mitAlter, primaer, folge) {
    const l = Z.land, start = D().prognoseAb + 1, aus = [];
    const z = annahme("z", b), g = annahme("g", b), s = primaer == null ? annahme("s", b) : primaer;
    const v = folge ? 1 - folge.verlust / 100 : 1; // gerechnet wird in Einheiten des BIP ohne Szenario
    if (folge) delta += folge.bip;
    const dz = (j) => (folge && folge.zins ? folge.zins(j) : 0); // zusätzlicher Durchschnittszins in Punkten
    let abstand = 0, d = null;
    for (let j = start - 1; j <= ENDE; j++) {
      if (j <= b.jahr) {
        const zj = wert("zinssatz", l, j), gj = b.wachstum(j), dj = wert("schuld", l, j);
        const mehr = j >= start && da(d) && da(gj) ? (d * dz(j)) / 100 / (1 + gj / 100) : 0;
        if (j >= start && da(zj) && da(gj)) abstand = abstand * ((1 + zj / 100) / (1 + gj / 100)) - delta + mehr;
        d = da(dj) ? dj + abstand : null;
        aus.push([j, d, da(wert("saldo", l, j)) ? wert("saldo", l, j) + (j >= start ? delta - mehr : 0) : null]);
      } else {
        const pb = s + delta - (mitAlter ? alterung(j, b.jahr) || 0 : 0), zj = z + dz(j), zins = d * (zj / 100) / (1 + g / 100);
        d = d * ((1 + zj / 100) / (1 + g / 100)) - pb;
        aus.push([j, d, pb - zins]);
      }
    }
    return folge ? aus.map((x) => (x[0] >= start ? [x[0], x[1] == null ? null : x[1] / v, x[2] == null ? null : x[2] / v] : x)) : aus;
  }
  /** Primärsaldo ab dem ersten Jahr nach der Prognose, der im Endjahr genau das Ziel trifft (die Schuld ist darin linear) */
  function noetig(b, delta, mitAlter, zielwert) {
    const ende = (s) => { const r = rechne(b, delta, mitAlter, s); return r[r.length - 1][1]; };
    const a = ende(0), c = ende(1);
    return (zielwert - a) / (c - a);
  }
  function regler(box, feld, titel, w, f, hinweis, neu, grenzen) {
    const [min, max, schritt] = grenzen || GRENZEN[feld], l = h("label", "um-regler", null, box), kopf = h("span", "um-regler-kopf", null, l);
    h("span", null, titel, kopf);
    const aus = h("output", null, f(w), kopf), r = h("input", null, null, l);
    r.type = "range"; r.id = "pl-" + feld; r.min = min; r.max = max; r.step = schritt; r.value = w;
    r.addEventListener("input", () => { Z.pl[feld] = +r.value; aus.textContent = f(+r.value); neu(); });
    r.addEventListener("change", () => aendern());
    if (hinweis) h("small", null, hinweis, l);
  }
  function massnahmenKarte() {
    const M = massnahmen(), P = M.P;
    const k = karte(t("Maßnahmen durchrechnen"), t("Eigene Annahme: Positionen des Haushalts um einen Prozentsatz ändern. Gerechnet wird statisch auf Grundlage der letzten veröffentlichten Beträge, ohne Verhaltensänderung und ohne Rückwirkung auf die Wirtschaft."), "pl-massnahmen");
    if (!P.ein || !P.cofog) { h("p", "leer-box", t("Für {land} sind keine Staatsdaten geladen.", { land: land(Z.land) }), k); return M; }
    const frei = (dim) => {
      const q = P[dim].karte, belegt = Z.pl.m.filter((m) => m[0].startsWith(dim + ":")).map((m) => m[0].slice(dim.length + 1));
      return [...q.values()].filter((x) => x.da && Math.abs(x.wert) > 0 && !(dim === "cofog" && ZINSEN.includes(x.id)) && !belegt.includes(x.id)
        && !ahnen(q, x.id).some((a) => belegt.includes(a)) && !belegt.some((b) => ahnen(q, b).includes(x.id)))
        .map((x) => [dim + ":" + x.id, "\u2007\u2007".repeat(ahnen(q, x.id).length) + x.name + " · " + geld(x.wert)]);
    };
    const leiste = h("div", "pl-leiste", null, k);
    const wahl = auswahl(leiste, t("Position hinzufügen"), "pl-neu", [["", t("Steuer, Abgabe oder Ausgabe wählen")], { gruppe: t("Einnahmen"), liste: frei("ein") }, { gruppe: t("Ausgaben nach Aufgaben"), liste: frei("cofog") }], "",
      (v) => { if (v) { Z.pl.m = Z.pl.m.concat([[v, v.startsWith("ein:") ? 5 : -5]]); aendern(); } });
    wahl.disabled = Z.pl.m.length >= 8;
    if (Z.pl.m.length) {
      const b = h("button", "btn", t("Alle entfernen"), leiste);
      b.type = "button";
      b.addEventListener("click", () => { Z.pl.m = []; aendern(); });
    }
    if (!M.liste.length) return M;
    const zeilen = M.liste.map((m) => {
      const eingabe = h("span", "pl-eingabe"), i = h("input", null, null, eingabe);
      i.type = "number"; i.min = -100; i.max = 100; i.step = 0.5; i.value = m.p; i.id = "pl-m-" + m.k.replace(/\W/g, "_");
      i.setAttribute("aria-label", t("Änderung von {name} in Prozent", { name: m.name }));
      i.addEventListener("change", () => { const n = Z.pl.m.find((x) => x[0] === m.k); n[1] = Math.min(100, Math.max(-100, +i.value || 0)); aendern(); });
      h("span", null, "%", eingabe);
      const weg = h("button", "btn icon", null, eingabe);
      weg.type = "button"; weg.title = t("Entfernen"); weg.setAttribute("aria-label", t("{name} entfernen", { name: m.name }));
      weg.appendChild(FF.icon("x"));
      weg.addEventListener("click", () => { Z.pl.m = Z.pl.m.filter((x) => x[0] !== m.k); aendern(); });
      const art = m.wirkung > 0 ? "gut" : m.wirkung < 0 ? "schlecht" : "";
      return { zellen: [m.name + (m.doppelt ? " – " + t("bereits in der übergeordneten Position enthalten, zählt nicht") : !m.gilt ? " – " + t("für dieses Land nicht verfügbar") : ""), m.basis == null ? "–" : geld(m.basis) + " (" + m.jahr + ")", { knoten: eingabe }, mitZeichen(geld)(m.mio), { text: punkte2(m.wirkung), klasse: art }] };
    });
    zeilen.push({ klasse: "summe", zellen: [t("Wirkung auf den Primärsaldo"), "", "", mitZeichen(geld)(M.mio), { text: punkte2(M.summe), klasse: M.summe > 0 ? "gut" : M.summe < 0 ? "schlecht" : "" }] });
    tabelle(k, [t("Position"), t("Ausgangswert"), t("Änderung"), t("Betrag je Jahr"), t("Saldo, % des BIP")], zeilen, "pl-tab pl-karten");
    verteilungswirkung(k, M);
    return M;
  }
  const punkte2 = (v) => mitZeichen((x) => zahl(x, 2))(v);
  /** Nur für die Mehrwertsteuer gibt es vergleichbare Belastungen nach Einkommen; alles andere bleibt ausdrücklich offen */
  function verteilungswirkung(k, M) {
    const mwst = M.liste.find((m) => m.gilt && m.dim === "ein" && ["D211", "D21", "D2", "STEUERN"].includes(m.id)), q = (D().klassen.mwst || {})[Z.land];
    h("h3", null, t("Verteilungswirkung nach Einkommen"), k);
    if (mwst && q) {
      h("p", "um-hinweis", t("Mehrwertsteuer: zusätzliche Belastung in Prozentpunkten des Bruttoeinkommens, wenn sie voll an die Haushalte weitergegeben wird. Grundlage: Median der Belastung je Einkommensfünftel, {jahr}.", { jahr: q.jahr }), k);
      tabelle(k, [t("Einkommensfünftel"), t("Belastung heute"), t("Änderung")], fuenftel().map((n, i) => ({ zellen: [n, proz(q.werte[i]), { text: punkte2((q.werte[i] * mwst.p) / 100), klasse: mwst.p > 0 ? "schlecht" : mwst.p < 0 ? "gut" : "" }] })));
    } else if (mwst) h("p", "um-hinweis", t("Für {land} veröffentlicht Eurostat keine Mehrwertsteuerbelastung nach Einkommen.", { land: land(Z.land) }), k);
    const rest = M.liste.filter((m) => m.gilt && m !== mwst);
    if (rest.length) h("p", "um-hinweis", t("Ohne Aussage zur Verteilung, weil vergleichbare Daten fehlen: {liste}.", { liste: rest.map((m) => m.name).join("; ") }), k);
    if (Z.land === "AT" || Z.land === "DE") {
      const b = h("button", "btn", t("Ausführliche Szenarien öffnen"), k);
      b.type = "button";
      b.addEventListener("click", () => { Z.ansicht = "szenarien"; aendern(); });
    }
  }
  function schuldenpfad(M) {
    const b = basis();
    const k = karte(t("Schuldenquote: Prognose und eigene Fortschreibung bis {jahr}", { jahr: ENDE }), b ? t("Bis {jahr} gilt die Prognose der Europäischen Kommission ({stand}). Danach ist die Linie eine Rechnung aus deinen Annahmen und keine Vorhersage.", { jahr: b.jahr, stand: amecoStand() }) : null, "pl-pfad");
    if (!b) { h("p", "leer-box", t("Für {land} veröffentlicht die Kommission keine vollständige Prognose der Staatsschuld. Eine Fortschreibung wäre erfunden.", { land: land(Z.land) }), k); return; }
    const gitter = h("div", "um-regler-gitter", null, k), ergebnis = h("div", null, null, k);
    const f = (v) => proz(v), wie = (k2) => t("Prognose {jahr}: {wert}", { jahr: b.jahr, wert: proz(b[k2]) });
    const neu = () => pfadErgebnis(ergebnis, b, M);
    regler(gitter, "s", t("Primärsaldo ab {jahr} (% des BIP)", { jahr: b.jahr + 1 }), rund(annahme("s", b)), f, wie("s"), neu);
    regler(gitter, "g", t("Nominales Wachstum je Jahr"), rund(annahme("g", b)), f, wie("g"), neu);
    regler(gitter, "z", t("Durchschnittszins der Schuld"), rund(annahme("z", b)), f, wie("z"), neu);
    const zeile = h("div", "pl-leiste", null, null);
    if (alterung(ENDE, b.jahr) != null) {
      const l = h("label", "pl-haken", null, zeile), c = h("input", null, null, l);
      c.type = "checkbox"; c.id = "pl-alter"; c.checked = Z.pl.a;
      h("span", null, FF.folgekosten.alter(Z.land, ENDE) != null ? t("Alterung einrechnen: Pensionen, Gesundheit, Pflege und Bildung laut EU-Kommission") : t("Alterung einrechnen: Pensionsausgaben wachsen mit dem Altenquotienten"), l);
      c.addEventListener("change", () => { Z.pl.a = c.checked; aendern(); });
    }
    const alleF = folgen(Z), folge = alleF && alleF.arbeit, preis = alleF && alleF.preise;
    if (preis) {
      const l = h("label", "pl-haken", null, zeile), c = h("input", null, null, l);
      c.type = "checkbox"; c.id = "pl-preisszenario"; c.checked = true;
      h("span", null, t("Szenario „Preisschock“ eingerechnet: Saldo {saldo}, nominales BIP {bip}, Zins {zins}", { saldo: punkte2(preis.bip) + " " + t("Pp."), bip: mitZeichen((x) => proz(x, 2))(-preis.verlust), zins: punkte2(preis.zinsZiel) + " " + t("Pp.") }), l);
      c.addEventListener("change", () => { Z.pl.up = false; aendern(); });
    }
    if (folge) {
      const l = h("label", "pl-haken", null, zeile), c = h("input", null, null, l);
      c.type = "checkbox"; c.id = "pl-szenario"; c.checked = true;
      h("span", null, t("Szenario „Arbeitslosigkeit“ eingerechnet: Saldo {saldo}, BIP {bip}", { saldo: punkte2(folge.bip) + " " + t("Pp."), bip: proz(-folge.verlust) }), l);
      c.addEventListener("change", () => { Z.pl.ue = false; aendern(); });
    }
    const z = h("button", "btn", t("Auf Prognosewerte zurücksetzen"), zeile);
    z.type = "button";
    z.disabled = Z.pl.s == null && Z.pl.g == null && Z.pl.z == null && !Z.pl.a && !Z.pl.ue && !Z.pl.up;
    z.addEventListener("click", () => { Z.pl.s = Z.pl.g = Z.pl.z = null; Z.pl.a = Z.pl.ue = Z.pl.up = false; aendern(); });
    k.insertBefore(zeile, ergebnis);
    neu();
  }
  function pfadErgebnis(box, b, M) {
    box.replaceChildren();
    const ohne = rechne(b, 0, Z.pl.a), folge = folgen(Z), mit = rechne(b, M.summe, Z.pl.a, null, folge), m = Math.abs(M.summe) > 1e-9, hat = m || !!folge;
    const eigen = hat ? mit : ohne, ende = eigen[eigen.length - 1], z = annahme("z", b), g = annahme("g", b);
    const stabil = (b.d * (z - g)) / 100 / (1 + g / 100), ist = annahme("s", b) + M.summe + (folge ? folge.bip : 0), reicht = noetig(b, 0, Z.pl.a, 60);
    const werte = h("div", "pl-gitter", null, box);
    const kachel = (titel, w, zusatz, art) => { const x = h("div", "kz", null, werte); h("span", "kz-t", titel, x); h("span", "kz-w", w, x); if (zusatz) h("span", "kz-d" + (art ? " " + art : ""), zusatz, x); };
    kachel(t("Schuldenquote {jahr}", { jahr: ENDE }), proz(ende[1]), t("{jahr}: {wert}", { jahr: b.jahr, wert: proz(b.d) }), ende[1] > b.d ? "schlecht" : "gut");
    const abstand = ende[1] - ohne[ohne.length - 1][1];
    if (hat) kachel(!folge ? t("Wirkung der Maßnahmen {jahr}", { jahr: ENDE }) : m ? t("Wirkung von Maßnahmen und Szenario {jahr}", { jahr: ENDE }) : t("Wirkung des Szenarios {jahr}", { jahr: ENDE }), punkte(abstand), folge ? t("gegenüber der eigenen Fortschreibung") : t("gegenüber dem Pfad ohne Maßnahmen"), abstand < 0 ? "gut" : "schlecht");
    kachel(t("Finanzierungssaldo {jahr}", { jahr: ENDE }), proz(ende[2]), t("Referenzwert der EU: −3 %").replace(/ (?=%)/, "\u00a0"), ende[2] < -3 ? "schlecht" : "gut");
    kachel(t("Schuldenstabilisierender Primärsaldo"), proz(stabil), t("angenommen: {wert}", { wert: proz(ist) }), ist >= stabil ? "gut" : "schlecht");
    kachel(t("Primärsaldo für 60 % im Jahr {jahr}", { jahr: ENDE }), proz(reicht), t("dauerhaft ab {jahr}", { jahr: b.jahr + 1 }));
    const l = Z.land, vor = punkteVon("schuld", l), ab = D().prognoseAb;
    const reihen = mitPrognose(t("Schuldenquote"), "r1", vor);
    reihen.push({ name: t("Eigene Fortschreibung"), art: "r2 pfad", punkte: ohne.filter((p) => p[0] >= b.jahr) });
    if (hat) reihen.push({ name: !folge ? t("Mit Maßnahmen") : m ? t("Mit Maßnahmen und Szenario") : t(!folge.preise ? "Mit Szenario „Arbeitslosigkeit“" : !folge.arbeit ? "Mit Szenario „Preisschock“" : "Mit beiden Szenarien"), art: "r3 pfad", punkte: mit });
    h("h3", null, t("Schuldenquote (% des BIP)"), box);
    linien(box, reihen, { titel: t("Schuldenquote (% des BIP)"), form: (v) => proz(v), ab, marken: [[60, t("Referenzwert 60 %")]], null0: true });
    h("p", "um-hinweis", t("Rechenweg: Schuldenquote = Vorjahr × (1 + Zins) / (1 + Wachstum) − Primärsaldo. Vermögensverkäufe, Garantien und Wechselkurse sind nicht enthalten.") + (!Z.pl.a ? "" : FF.folgekosten.alter(l, ENDE) != null ? " " + t("Alterung: Veränderung der Ausgaben für Pensionen, Gesundheit, Pflege und Bildung seit {jahr} laut Ageing Report 2024 bei unveränderter Rechtslage.", { jahr: b.jahr }) : " " + t("Alterung: Pensionsausgaben in % des BIP steigen im selben Verhältnis wie die Zahl der Personen ab 65 je 100 im Alter von 15 bis 64 (Eurostat EUROPOP2025). Reformen, Erwerbsbeteiligung und Pensionshöhe bleiben unverändert.")), box);
    if (folge && folge.preise) h("p", "um-hinweis", t("Szenario „Preisschock“: Der einmalige Preissprung wirkt ab {jahr} dauerhaft auf Einnahmen, Ausgaben und nominales BIP. Höhere Zinsen treffen nur den Teil der Schuld, der jedes Jahr fällig und neu aufgenommen wird.", { jahr: ab + 1 }), box);
    if (folge && folge.arbeit) h("p", "um-hinweis", t("Szenario: Der Verlust an Haushaltsmitteln und Wertschöpfung gilt ab {jahr} dauerhaft und in jedem Jahr gleich.", { jahr: ab + 1 }), box);
  }
  const amecoStand = () => D().amecoStand[en() ? "en" : "de"];

  /* ───────── Verteilung ───────── */
  const fuenftel = () => [t("unterstes Fünftel"), t("zweites Fünftel"), t("mittleres Fünftel"), t("viertes Fünftel"), t("oberstes Fünftel")];
  function verteilung() {
    const l = Z.land, v = Z.pl.v, K = D().klassen;
    kennzahlen(["verteilung"], t("Einkommen und Armut in {land}", { land: land(l) }));
    // Umverteilung: dieselbe Quelle vor und nach Sozialleistungen
    const j = stand("gini", l);
    if (j && da(wert("gini_vor", l, j))) {
      const k = karte(t("Was Pensionen und Sozialleistungen verändern ({jahr})", { jahr: j }), t("Alle Werte nach direkten Steuern. Der Vergleich zeigt die Rechenwirkung der Leistungen, nicht was ohne sie geschähe."));
      const zeile = (n, kx, x) => ({ zellen: [n, form(kx)(wert(kx, l, x))].concat(v !== l ? [form(kx)(wert(kx, v, x))] : []) });
      tabelle(k, [t("Kennzahl"), land(l)].concat(v !== l ? [land(v)] : []), [
        zeile(t("Gini vor allen Leistungen"), "gini_vor", j), zeile(t("Gini nach Pensionen, vor Sozialleistungen"), "gini_vor_ohne", j), zeile(t("Gini nach allen Leistungen"), "gini", j),
        zeile(t("Armutsgefährdung vor Sozialleistungen (ohne Pensionen)"), "armut_vor", j), zeile(t("Armutsgefährdung nach Sozialleistungen"), "armut", j)]);
    }
    const an = (K.anteile || {})[l], av = (K.anteile || {})[v];
    if (an) {
      const k = karte(t("Anteil der Einkommensfünftel am gesamten Einkommen ({jahr})", { jahr: an.jahr }), t("Verfügbares Äquivalenzeinkommen. Bei völliger Gleichheit hätte jedes Fünftel 20 %."));
      balken(k, an.werte.map((w, i) => ({ name: fuenftel()[i], wert: w, neben: v !== l && av ? land(v) + ": " + proz(av.werte[i]) : "" })), proz);
    }
    const s = [["direkt", t("Direkte Steuern und Sozialbeiträge")], ["mwst", t("Mehrwertsteuer")]].filter(([x]) => (K[x] || {})[l]);
    if (s.length) {
      const k = karte(t("Belastung nach Einkommen"), t("Anteil am Bruttoeinkommen des Haushalts, Median je Fünftel. Statistik in Entwicklung (Eurostat), ohne Unternehmensteuern."));
      tabelle(k, [t("Einkommensfünftel")].concat(s.map(([x, n]) => n + " (" + K[x][l].jahr + ")")), fuenftel().map((n, i) => ({ zellen: [n].concat(s.map(([x]) => proz(K[x][l].werte[i]))) })));
    } else karte(t("Belastung nach Einkommen"), t("Für {land} veröffentlicht Eurostat keine Steuerbelastung nach Einkommen.", { land: land(l) }));
    const e = [["einkommen", t("Verfügbares Einkommen")], ["konsum", t("Konsumausgaben")], ["vermoegen", t("Nettovermögen")]].filter(([x]) => (K[x] || {})[l]);
    if (e.length) {
      const k = karte(t("Einkommen, Konsum und Vermögen je Haushalt"), t("Mittelwert in Euro je Einkommensfünftel. Statistik in Entwicklung (Eurostat)."));
      tabelle(k, [t("Einkommensfünftel")].concat(e.map(([x, n]) => n + " (" + K[x][l].jahr + ")")), fuenftel().map((n, i) => ({ zellen: [n].concat(e.map(([x]) => (en() ? "€" : "") + zahl(K[x][l].werte[i], 0) + (en() ? "" : " €"))) })), "pl-tab pl-karten");
    }
    const hh = (K.haushalte || {})[l], hv = (K.haushalte || {})[v];
    if (hh) {
      const k = karte(t("Armutsgefährdung nach Haushalt ({jahr})", { jahr: hh.jahr }), t("Anteil der Personen mit weniger als 60 % des Medianeinkommens."));
      balken(k, D().haushalte.map((x, i) => ({ name: x[en() ? "en" : "de"], wert: hh.werte[i], neben: v !== l && hv ? land(v) + ": " + proz(hv.werte[i]) : "" })), proz);
    }
  }
  function balken(box, zeilen, f) {
    const max = Math.max(...zeilen.map((z) => Math.abs(z.wert || 0))), liste = h("div", "um-liste", null, box);
    for (const z of zeilen) {
      const e = h("div", "um-zeile pl-balken", null, liste);
      h("span", "um-name", z.name, e).title = z.name;
      h("span", "um-balken", null, h("span", "um-bahn", null, e)).style.width = (max ? Math.max(0.5, (Math.abs(z.wert) / max) * 100) : 0) + "%";
      h("span", "um-wert", f(z.wert), e);
      h("span", "um-diff", z.neben || "", e);
    }
  }

  /* ───────── Bevölkerung ───────── */
  function bevoelkerung() {
    const l = Z.land, v = Z.pl.v, B = D().bevoelkerung, w = B.werte[l], wv = B.werte[v];
    kennzahlen(["demografie"], t("Bevölkerung und Pensionen in {land}", { land: land(l) }));
    if (!w) return;
    const k = karte(t("Altersstruktur bis 2070"), t("Bevölkerungsvorausschätzung EUROPOP2025 von Eurostat, Basisszenario; Anteile an der Bevölkerung in Prozent."));
    const p = (x) => B.jahre.map((j, i) => [j, w[x][i]]).filter((q) => q[0] <= 2070);
    linien(k, [{ name: t("20 bis 64 Jahre"), art: "r1", punkte: p("mitte") }, { name: t("65 Jahre und älter"), art: "r2", punkte: p("ab65") }, { name: t("unter 20 Jahre"), art: "r3", punkte: p("jung") }], { titel: t("Altersstruktur bis 2070"), form: (x) => proz(x), null0: true });
    const k2 = karte(t("Was die Alterung rechnerisch bedeutet"), t("Pensionsausgaben in % des BIP, wenn nur die Altersstruktur wirkt und Pensionshöhe, Erwerbsbeteiligung und Antrittsalter gleich bleiben. Eigene Rechnung, keine Prognose."));
    const pj = letztes("pensionen", l), basisjahr = B.jahre[0];
    const jahre = [basisjahr, 2030, 2040, 2050, 2060, 2070], i = (j) => B.jahre.indexOf(j);
    const kopf = [t("Jahr"), t("Bevölkerung (Mio.)"), t("Altenquotient")].concat(v !== l && wv ? [t("Altenquotient") + ", " + land(v)] : []).concat(pj ? [t("Pensionen, % des BIP")] : []);
    tabelle(k2, kopf, jahre.map((j) => ({ jahr: true, zellen: [String(j), zahl(w.bev[i(j)] / 1e6, 2), zahl(w.alt[i(j)])].concat(v !== l && wv ? [zahl(wv.alt[i(j)])] : []).concat(pj ? [proz(wert("pensionen", l, pj) * (w.alt[i(j)] / w.alt[0]))] : []) })), "pl-tab pl-karten");
    if (pj) h("p", "um-hinweis", t("Ausgangswert: {wert} im Jahr {jahr} (Eurostat, ESSOSS). Der Altenquotient zählt Personen ab 65 je 100 im Alter von 15 bis 64.", { wert: proz(wert("pensionen", l, pj)), jahr: pj }), k2);
  }

  /* ───────── Ländervergleich ───────── */
  const GRUPPENNAMEN = { haushalt: "Staatsfinanzen", wirtschaft: "Wirtschaft", arbeit: "Arbeit", preise: "Preise und Kaufkraft", verteilung: "Verteilung", demografie: "Bevölkerung", klima: "Klima und Energie" };
  function vergleich() {
    const R = D().reihen, x = Z.pl.k || "schuld", f = form(x), laender = window.FISKAL.laender.map((l) => l.id);
    const k = karte(t("Länder im Vergleich"), null, "pl-vergleich");
    const leiste = h("div", "pl-leiste", null, k);
    auswahl(leiste, t("Kennzahl"), "pl-kennzahl", Object.keys(GRUPPENNAMEN).map((g) => ({ gruppe: t(GRUPPENNAMEN[g]), liste: Object.keys(R).filter((q) => R[q].gruppe === g).map((q) => [q, nameVon(q)]) })), x, (v) => { Z.pl.k = v; Z.pl.j = null; aendern(); });
    const anzahl = (j) => laender.filter((l) => da(wert(x, l, j))).length;
    const jahre = D().jahre.filter((j) => anzahl(j)), beobachtet = jahre.filter((j) => j < D().prognoseAb), voll = Math.max(...beobachtet.map(anzahl));
    // Voreinstellung: jüngstes Jahr, für das fast alle Länder gemeldet haben
    const vor = [...beobachtet].reverse().find((j) => anzahl(j) >= voll - 2), j = jahre.includes(+Z.pl.j) ? +Z.pl.j : vor;
    auswahl(leiste, t("Jahr"), "pl-jahr", [...jahre].reverse().map((q) => [q, q + (q >= D().prognoseAb ? " (" + t("Prognose") + ")" : "")]), j, (v) => { Z.pl.j = +v === vor ? null : v; aendern(); });
    const w = R[x].wirkung, zeilen = laender.concat("EU").map((l) => ({ l, w: wert(x, l, j), a: wert(x, l, j - 5) })).filter((r) => da(r.w)).sort((a, b) => (w < 0 ? a.w - b.w : b.w - a.w));
    const b = h("button", "btn", t("CSV laden"), leiste);
    b.type = "button";
    b.addEventListener("click", () => FF.export.csv("fiscal-flow-" + x + "-" + j, [k.querySelector("table")]));
    h("h3", null, nameVon(x) + " (" + einheitText(x) + "), " + j, k);
    const max = Math.max(...zeilen.map((r) => Math.abs(r.w)));
    let rang = 0;
    tabelle(k, [t("Land"), t("Rang"), t("Wert"), t("Vergleich"), t("Änderung seit {jahr}", { jahr: j - 5 })], zeilen.map((r) => {
      const eu = r.l === "EU", name = h(eu ? "b" : "button", eu ? null : "pl-land", land(r.l));
      if (!eu) { name.type = "button"; name.title = t("Zu {land} wechseln", { land: land(r.l) }); name.addEventListener("click", () => { Z.land = r.l; aendern(); }); rang++; }
      const bahn = h("span", "um-bahn pl-bahn"), bk = h("span", "um-balken" + (r.w < 0 ? " neg" : ""), null, bahn);
      bk.style.width = (max ? Math.max(1, (Math.abs(r.w) / max) * 100) : 0) + "%";
      const d = da(r.a) ? r.w - r.a : null, kz = kennzeichen(x, r.l, j);
      return { klasse: r.l === Z.land ? "gewaehlt" : r.l === Z.pl.v ? "verglichen" : null, zellen: [{ knoten: name }, eu ? "–" : String(rang), f(r.w) + (kz ? " *" : ""), { knoten: bahn }, d == null ? "–" : { text: inProzent(x) ? punkte(d) : mitZeichen(f)(d), klasse: d * w > 0 ? "gut" : d * w < 0 ? "schlecht" : "" }] };
    }), "pl-tab pl-rang");
    const fehlt = laender.filter((l) => !da(wert(x, l, j)));
    h("p", "um-hinweis", (w ? t("Rang 1 ist der günstigste Wert.") : t("Sortiert nach der Höhe, ohne Wertung.")) + " " + t("Quelle: {quelle}, {code}.", { quelle: R[x].quelle, code: R[x].code })
      + (fehlt.length ? " " + t("Ohne Wert für {jahr}: {laender}.", { jahr: j, laender: fehlt.map(land).join(", ") }) : "")
      + (zeilen.some((r) => kennzeichen(x, r.l, j)) ? " " + t("* vorläufig, geschätzt, Zeitreihenbruch oder abweichende Definition.") : ""), k);
  }

  /* ───────── Quellen ───────── */
  function quellen() {
    const k = karte(t("Datenstand und Methode"), null, "um-quellen");
    const folgen = Z.pl.t === "folgekosten";
    const datum = new Date((folgen && window.FF_FK ? window.FF_FK.stand : D().stand) + "T12:00:00").toLocaleDateString(en() ? "en-GB" : "de-AT");
    if (folgen) h("p", null, t("Abgerufen am {datum}. Amtliche Veröffentlichungen und Reihen von Eurostat, siehe Liste. Fehlende Werte bleiben leer und werden nicht geschätzt.", { datum }), k);
    else h("p", null, t("Abgerufen am {datum}. Staatsfinanzen und Prognosen bis {ende}: AMECO, Europäische Kommission ({stand}). Alle übrigen Reihen: Eurostat, auf Grundlage der Meldungen der nationalen Statistikämter. Fehlende Werte bleiben leer und werden nicht geschätzt.", { datum, ende: D().jahre[D().jahre.length - 1], stand: amecoStand() }), k);
    if (!folgen) h("p", "um-hinweis", t("AMECO und Eurostat können sich um kleine Beträge unterscheiden, weil sie zu verschiedenen Zeitpunkten erstellt werden; die Schuldenquote der EU zählt AMECO ohne Bereinigung um Kredite zwischen den Staaten. Einkommensjahre der Verteilungsstatistik liegen meist ein Jahr vor dem Erhebungsjahr."), k);
    const liste = h("ul", null, null, k);
    const link = (text, url) => { const a = h("a", null, text, h("li", null, null, liste)); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; };
    if (!folgen) link("AMECO", "https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en");
    const gruppen = (THEMEN.find(([x]) => x === Z.pl.t) || [])[2] || [];
    const codes = new Set(Object.values(D().reihen).filter((r) => r.quelle === "Eurostat" && (gruppen.includes(r.gruppe) || Z.pl.t === "vergleich")).map((r) => r.code));
    if (Z.pl.t === "verteilung") for (const c of Object.values(D().klassenQuellen)) codes.add(c);
    if (Z.pl.t === "haushalt") codes.add(D().klassenQuellen.mwst).add("spr_exp_pens").add(D().bevoelkerung.quelle);
    if (Z.pl.t === "demografie") codes.add(D().bevoelkerung.quelle);
    if (folgen) for (const q of FF.folgekosten.QUELLEN[Z.pl.f]) if (Array.isArray(q)) link(q[0], q[1]); else codes.add(q);
    if (Z.pl.t === "haushalt" && Z.pl.a) link(...FF.folgekosten.QUELLEN.alterung[0]);
    if (Z.pl.t === "preise") for (const q of FF.preise.QUELLEN) if (Array.isArray(q)) link(q[0], q[1]); else codes.add(q);
    for (const c of codes) link("Eurostat: " + c, "https://ec.europa.eu/eurostat/databrowser/view/" + c + "/default/table?lang=" + (en() ? "en" : "de"));
  }

  /** Bausteine für js/folgekosten.js */
  const WERKZEUG = { h, en, karte, tabelle, linien, regler, zahl, proz, geld, punkte, punkte2, mitZeichen, land, runde: rund, wert, auswahl, kennzahlen, mitPrognose, positionen, fuenftel,
    link: (eltern, text, url) => { const a = h("a", null, text, eltern); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; } };

  /* ───────── Aufbau ───────── */
  function zeichne(box, zustand, beiAenderung) {
    ziel = box; Z = zustand; aendern = beiAenderung;
    const fokus = document.activeElement && ziel.contains(document.activeElement) ? document.activeElement.id : null;
    const offen = [...ziel.querySelectorAll("details")].map((d) => d.open);
    ziel.replaceChildren();
    if (!D()) { h("p", "leer-box", t("Die Kennzahlen konnten nicht geladen werden. Seite neu laden."), ziel); return; }
    const wahl = h("div", "um-wahl", null, ziel);
    auswahl(wahl, t("Vergleichen mit"), "pl-mit", [["EU", land("EU")]].concat(window.FISKAL.laender.map((l) => [l.id, l.name]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell()))), Z.pl.v, (v) => { Z.pl.v = v; aendern(); });
    // Das Stichjahr gilt für die Kennzahlkarten; Vergleich, Projektionen und Rechnungen führen ihre Jahre selbst
    if (["haushalt", "verteilung", "wirtschaft", "klima"].includes(Z.pl.t)) auswahl(wahl, t("Jahr"), "pl-stand", [["", t("neueste Werte")]].concat(D().jahre.filter((j) => j < D().prognoseAb).reverse().map((j) => [j, j])), Z.pl.y || "", (v) => { Z.pl.y = v || null; aendern(); });
    if (FF.band) FF.band.felder(wahl);
    const themen = h("div", "seg pl-themen", null, ziel);
    themen.setAttribute("role", "radiogroup");
    themen.setAttribute("aria-label", t("Thema"));
    for (const [x, name] of THEMEN) {
      const b = h("button", "seg-b", t(name), themen);
      b.type = "button"; b.id = "pl-t-" + x;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(x === Z.pl.t));
      b.tabIndex = x === Z.pl.t ? 0 : -1;
      b.addEventListener("click", () => { Z.pl.t = x; aendern(); });
    }
    themen.addEventListener("keydown", (ev) => {
      const r = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key], i = THEMEN.findIndex(([x]) => x === Z.pl.t);
      if (!r) return;
      ev.preventDefault();
      const n = document.getElementById("pl-t-" + THEMEN[(i + r + THEMEN.length) % THEMEN.length][0]);
      n.focus(); n.click();
    });
    const an = themen.querySelector('[aria-checked="true"]');
    themen.scrollLeft = an.offsetLeft - themen.offsetLeft - 40;
    if (Z.pl.t === "haushalt") {
      kennzahlen(["haushalt"], t("Staatsfinanzen in {land}", { land: land(Z.land) }));
      schuldenpfad(massnahmenKarte());
    } else if (Z.pl.t === "verteilung") verteilung();
    else if (Z.pl.t === "demografie") bevoelkerung();
    else if (Z.pl.t === "wirtschaft") {
      kennzahlen(["wirtschaft", "arbeit"], t("Wirtschaft und Arbeit in {land}", { land: land(Z.land) }));
    } else if (Z.pl.t === "klima") {
      kennzahlen(["klima"], t("Klima und Energie in {land}", { land: land(Z.land) }));
      const b = h("button", "btn", t("Transformationspfade in der Klimaansicht öffnen"), karte(null));
      b.type = "button";
      b.addEventListener("click", () => { Z.ansicht = "umwelt"; aendern(); });
    } else if (Z.pl.t === "folgekosten") FF.folgekosten.zeichne(WERKZEUG, Z, aendern);
    else if (Z.pl.t === "preise") FF.preise.zeichne(WERKZEUG, Z, aendern);
    else vergleich();
    quellen();
    if (offen.length) [...ziel.querySelectorAll("details")].forEach((d, i) => { d.open = !!offen[i]; });
    if (fokus) { const e = document.getElementById(fokus); if (e) e.focus({ preventScroll: true }); }
  }
  FF.planung = { linien, zeichne, pruefe, alsText, ausText, positionen, wert, rechnen: { folgen, rechne, noetig, basis, massnahmen, setze: (z) => { Z = z; } } };
})(window.FF = window.FF || {});
