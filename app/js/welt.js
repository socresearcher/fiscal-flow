/* Weltvergleich: Länder auf Karte oder Globus nach einer Kennzahl einfärben und nebeneinander stellen.
   Daten: daten/welt.js und daten/karte.js (erzeugt von daten/welt.py), erst beim ersten Öffnen geladen. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const NS = "http://www.w3.org/2000/svg";
  const MAX = 4;
  const GRUPPEN = [["wirtschaft", "Wirtschaft"], ["sozial", "Sozialschutz"], ["staat", "Gesamtstaat"], ["zoll", "Zölle"], ["zentral", "Zentralstaat (weltweit)"], ["umwelt", "Umwelt"], ["lage", "Gesundheit, Bildung, Arbeit"]];
  const EINHEITEN = { mrd_usd: "Mrd. US-$", usd: "US-$", int_usd: "intern. $ (KKP)", kks: "KKS", mio: "Mio. Personen", mrd_eur: "Mrd. €", bip: "% des BIP", prozent: "%", index: "Index 0–100", mt: "Mio. t CO₂e", t_kopf: "t je Kopf", jahre: "Jahre" };
  const MARKEN = { p: "vorläufig", e: "geschätzt", b: "Reihenbruch", d: "abweichende Definition", u: "unsicher" };

  // Zoom und Drehung: nur für die Sitzung; der Globus startet über Österreich
  const sicht = { z: 1, x: 0, y: 0, lon: 14, lat: 38, dreht: !window.matchMedia("(prefers-reduced-motion: reduce)").matches, ruhtBis: 0, ueber: false };
  const TEMPO = 5; // Grad je Sekunde: ein Umlauf in gut einer Minute
  let lauf = 0, male = null, zuletzt = 0;
  const breit = () => window.matchMedia("(min-width: 861px)").matches;
  /* Land der Detailkarte: ohne eigene Wahl auf breiten Fenstern das Land der App, auf schmalen geschlossen */
  const gewaehlt = () => (zust().d == null ? (breit() ? ISO[Z.land] : "") : zust().d);
  // Hervorgehoben ist immer ein Land: das der ganzen App oder eines, das es nur auf der Karte gibt
  const fokus = () => zust().d || ISO[Z.land];
  // Verglichen wird, solange nichts gewählt ist, nur das Land der App
  const verglichen = () => zust().l || [ISO[Z.land]];
  let ziel, Z, aendern, laden = null, rangOffen = false, gedreht = "AUT";

  const h = (tag, klasse, text, eltern) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const s = (tag, attr, eltern) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr || {})) e.setAttribute(k, v);
    if (eltern) eltern.appendChild(e);
    return e;
  };

  /* ───────── Daten ───────── */
  const D = () => window.FF_WELT;
  const de = () => FF.sprache.aktuell() === "de";
  const kennzahl = (id) => D().kennzahlen.find((k) => k.id === id);
  const name = (k) => (de() ? k.de : k.en);
  let namen = null;
  const EU_ISO = { AUT: "AT", BEL: "BE", BGR: "BG", HRV: "HR", CYP: "CY", CZE: "CZ", DNK: "DK", DEU: "DE", EST: "EE", FIN: "FI", FRA: "FR", GRC: "EL", HUN: "HU", IRL: "IE",
    ITA: "IT", LVA: "LV", LTU: "LT", LUX: "LU", MLT: "MT", NLD: "NL", POL: "PL", PRT: "PT", ROU: "RO", SVK: "SK", SVN: "SI", ESP: "ES", SWE: "SE", NOR: "NO", ISL: "IS", CHE: "CH" };
  const ISO = Object.fromEntries(Object.entries(EU_ISO).map(([iso, l]) => [l, iso]));
  function landName(iso) {
    if (iso === "EU27") return t("Europäische Union (27)");
    const sp = FF.sprache.aktuell();
    if (!namen || namen.sp !== sp) namen = { sp, f: new Intl.DisplayNames([sp], { type: "region", fallback: "none" }) };
    const l = D().laender[iso];
    let n = null;
    try { n = l && namen.f.of(l.a2); } catch (e) { n = null; }
    const g = window.FF_KARTE.find((x) => x.i === iso);
    return n || (g && (de() ? g.de : g.en)) || (l && l.en) || iso;
  }
  /* Wert eines Landes im gewählten Jahr; „neu“ = zuletzt veröffentlichtes Jahr des Landes */
  function wert(kid, iso, jahr) {
    const reihe = D().werte[kid][iso];
    if (!reihe) return null;
    let i = D().jahre.indexOf(jahr);
    if (jahr === "neu") for (i = reihe.length - 1; i >= 0 && reihe[i] == null; i--);
    if (i < 0 || reihe[i] == null) return null;
    const j = D().jahre[i];
    return { v: reihe[i], jahr: j, flag: (D().flags[kid][iso] || {})[j] || "" };
  }
  const zahl = (v, k) => v.toLocaleString(de() ? "de-AT" : "en-GB", { minimumFractionDigits: k.stellen, maximumFractionDigits: k.stellen });
  const marke = (flag) => [...flag].map((f) => (MARKEN[f] ? t(MARKEN[f]) : f)).join(", ");
  const uneinig = (kid, iso) => (kid === "bip" || kid === "bip_kopf") && D().uneinig.includes(iso);
  const werteAlle = (kid, jahr) => Object.keys(D().werte[kid]).filter((i) => i !== "EU27").map((i) => [i, wert(kid, i, jahr)]).filter((x) => x[1]);

  /* Sechs Klassen mit gleich vielen Ländern: Einzelne Riesen drücken die übrigen nicht in eine Farbe */
  function klassen(liste) {
    const v = liste.map((x) => x[1].v).sort((a, b) => a - b);
    const n = Math.min(6, v.length);
    const grenzen = [];
    for (let i = 1; i < n; i++) grenzen.push(v[Math.floor((i * v.length) / n)]);
    return { grenzen, min: v[0], max: v[v.length - 1], von: (x) => 1 + grenzen.filter((g) => x >= g).length };
  }

  /* ───────── Projektionen ───────── */
  const RAD = Math.PI / 180;
  // Flache Weltkarte: Natural Earth (Šavrič u. a. 2011), ein Kompromiss, der Formen wenig verzerrt
  function flach(lon, lat) {
    const f = lat * RAD, f2 = f * f, f4 = f2 * f2;
    const x = lon * RAD * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4)));
    const y = f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)));
    return [500 + 172 * x, 250 - 172 * y];
  }
  // Gradnetz alle 30°, als Linienzüge in Grad
  const NETZ = [];
  for (let lon = -180; lon < 180; lon += 30) { const l = []; for (let lat = -80; lat <= 80; lat += 4) l.push(lon, lat); NETZ.push(l); }
  for (let lat = -60; lat <= 60; lat += 30) { const l = []; for (let lon = -180; lon <= 180; lon += 4) l.push(lon, lat); NETZ.push(l); }
  function netz(globus) {
    let d = "";
    for (const l of NETZ) {
      let an = false;
      for (let i = 0; i < l.length; i += 2) {
        const p = globus ? kugel(l[i], l[i + 1]) : flach(l[i], l[i + 1]);
        if (globus && !p[2]) { an = false; continue; } // Rückseite nicht zeichnen
        d += (an ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1);
        an = true;
      }
    }
    return d;
  }
  function kugel(lon, lat) {
    const f = lat * RAD, f0 = sicht.lat * RAD, dl = (lon - sicht.lon) * RAD;
    const vorne = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(dl) >= 0;
    let x = Math.cos(f) * Math.sin(dl), y = Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(dl);
    if (!vorne) { const r = Math.hypot(x, y) || 1; x /= r; y /= r; } // Rückseite an den Rand legen
    return [500 + 245 * x, 250 - 245 * y, vorne];
  }
  function pfad(ringe, globus) {
    let d = "";
    for (const ring of ringe) {
      let teil = "", sichtbar = !globus;
      for (let i = 0; i < ring.length; i += 2) {
        const p = globus ? kugel(ring[i], ring[i + 1]) : flach(ring[i], ring[i + 1]);
        if (p[2]) sichtbar = true;
        teil += (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1);
      }
      if (sichtbar) d += teil + "Z";
    }
    return d;
  }

  /* ───────── Karte ───────── */
  const zust = () => Z.welt;
  function umschaltenLand(iso) {
    if (!D().laender[iso]) return;
    const l = verglichen().filter((x) => x !== iso);
    if (l.length === verglichen().length) { l.push(iso); if (l.length > MAX) l.shift(); }
    zust().l = l;
    aendern();
  }

  /* Schwerpunkt der größten Fläche eines Landes (Länge, Breite) */
  const mitten = new Map();
  function mitte(iso) {
    if (!mitten.has(iso)) {
      const land = window.FF_KARTE.find((x) => x.i === iso);
      let m = null;
      if (land) {
        const ring = land.r.reduce((a, b) => (b.length > a.length ? b : a));
        let x = 0, y = 0;
        for (let i = 0; i < ring.length; i += 2) { x += ring[i]; y += ring[i + 1]; }
        m = [(x * 2) / ring.length, (y * 2) / ring.length];
      }
      // Staaten ohne Fläche in der groben Geometrie (z. B. Malta, Singapur): Lage der Hauptstadt
      mitten.set(iso, m || (D().orte || {})[iso] || null);
    }
    return mitten.get(iso);
  }
  function oeffne(iso, hinrollen) {
    zust().d = iso;
    if (EU_ISO[iso]) Z.land = EU_ISO[iso]; // gilt damit in allen Ansichten
    const m = iso && mitte(iso);
    // Ein gewähltes Land dreht sich nach vorne und bleibt dort stehen; Schließen setzt die Drehung fort
    if (hinrollen && m) { sicht.lon = m[0]; sicht.lat = Math.max(-60, Math.min(60, m[1])); }
    sicht.ruhtBis = iso ? Infinity : 0;
    if (iso) gedreht = iso;
    aendern();
  }

  /* ───────── Handelsströme ───────── */
  const PARTNER = 10;
  /* Betrag in der Währung der Quelle (Eurostat: Euro, IMF: US-Dollar). Kleine Beträge in Millionen,
     damit sie nicht wie null aussehen; fehlende Werte heißen „keine Angabe“. */
  function geld(mio, hd, vorzeichen) {
    if (mio == null) return t("keine Angabe");
    const klein = Math.abs(mio) < 1000, v = klein ? mio : mio / 1000, stellen = klein && Math.abs(mio) >= 10 ? 0 : 1;
    const zahlText = v.toLocaleString(de() ? "de-AT" : "en-GB", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
    return (vorzeichen && mio > 0 ? "+" : "") + zahlText + " " + t((klein ? "Mio. " : "Mrd. ") + (hd.q === "IMF" ? "US-$" : "€"));
  }
  const handelVon = (iso) => (D().handel || {})[iso] || null;
  /* Flugbahn über der Erde: Großkreis, je weiter das Ziel, desto höher; von der Kugel verdeckte Teile werden ausgelassen */
  function bogen(a, b, globus, schritte = 56) {
    if (!globus) {
      const p = flach(a[0], a[1]), q = flach(b[0], b[1]);
      return { d: `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2 - Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.22).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`, von: p, nach: q };
    }
    const vek = ([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
    const u = vek(a), v = vek(b), w = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
    if (w < 1e-3) return { d: "" };
    let d = "", an = false, von = null, nach = null;
    for (let i = 0; i <= schritte; i++) {
      const t = i / schritte, p = u.map((x, k) => (x * Math.sin((1 - t) * w) + v[k] * Math.sin(t * w)) / Math.sin(w));
      const lon = Math.atan2(p[1], p[0]) / RAD, lat = Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD;
      const h2 = 1 + (0.04 + 0.12 * Math.min(1.6, w)) * Math.sin(Math.PI * t);
      const f = lat * RAD, f0 = sicht.lat * RAD, dl = (lon - sicht.lon) * RAD;
      let x = h2 * Math.cos(f) * Math.sin(dl), y = h2 * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(dl));
      // Hohe Bögen bleiben innerhalb der Zeichenfläche, statt am Rand abgeschnitten zu werden
      const aussen = Math.hypot(x, y) / 1.015;
      if (aussen > 1) { x /= aussen; y /= aussen; }
      const vorne = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(dl) >= 0 || Math.hypot(x, y) > 1;
      if (!vorne) { an = false; continue; }
      d += (an ? "L" : "M") + (500 + 245 * x).toFixed(1) + " " + (250 - 245 * y).toFixed(1);
      an = true;
      if (i === 0) von = [500 + 245 * x, 250 - 245 * y];
      if (i === schritte) nach = [500 + 245 * x, 250 - 245 * y];
    }
    return { d, von, nach };
  }
  /* Je Partner vier Schichten: weicher Schein, Bahn, laufende Lichtpunkte in Richtung des Saldos, Zielpunkt.
     Breite und Deckkraft zeigen das Handelsvolumen, die Farbe den Saldo. */
  function stroeme(g, globus) {
    const iso = fokus(), hd = iso && zust().h !== false && handelVon(iso), von = hd && mitte(iso);
    if (!von) return null;
    const liste = hd.partner.filter((x) => mitte(x[0])).slice(0, PARTNER);
    if (!liste.length) return null;
    const volumen = (x) => (x[1] || 0) + (x[2] || 0);
    const max = Math.max(...liste.map(volumen));
    const ebene = s("g", { class: "welt-handel" }, g);
    const start = s("circle", { class: "welt-ursprung" }, ebene);
    const puls = s("circle", { class: "welt-puls" }, ebene);
    // Schwache Verbindungen zuerst, damit die starken obenauf liegen
    const bahnen = liste.slice().reverse().map(([ziel2, ex, im]) => {
      const anteil = Math.sqrt(volumen([ziel2, ex, im]) / max), saldoBekannt = ex != null && im != null, ueber = saldoBekannt && ex >= im;
      const gr = s("g", { class: "welt-strom " + (!saldoBekannt ? "unbekannt" : ueber ? "ueberschuss" : "defizit") }, ebene);
      s("title", null, gr).textContent = t("{a} – {b}, {jahr}: Exporte {ex}, Importe {im}", { a: landName(iso), b: landName(ziel2), jahr: hd.jahr, ex: geld(ex, hd), im: geld(im, hd) });
      const breite = 0.8 + 3.2 * anteil;
      const schein = s("path", { class: "welt-schein", "data-iso": ziel2, "stroke-width": (breite * 4).toFixed(1) }, gr);
      const bahn = s("path", { class: "welt-bahn", "data-iso": ziel2, "stroke-width": breite.toFixed(1), opacity: (0.45 + 0.5 * anteil).toFixed(2) }, gr);
      const licht = s("path", { class: "welt-lauf " + (ueber ? "hinaus" : "herein") + " tempo" + Math.min(3, 1 + Math.floor(anteil * 3)), "stroke-width": Math.max(1.6, breite * 0.8).toFixed(1) }, gr);
      const punkt = s("circle", { class: "welt-ziel", "data-iso": ziel2 }, gr);
      return { nach: mitte(ziel2), name: ziel2, anteil, teile: [schein, bahn, licht], punkt };
    });
    // Die drei größten Partner werden beschriftet
    for (const b of bahnen.slice(-3)) {
      b.text = s("text", { class: "welt-marke" }, ebene);
      b.text.textContent = landName(b.name);
    }
    return {
      zeige(einheit) {
        let anfang = null;
        for (const b of bahnen) {
          const p = bogen(von, b.nach, globus);
          for (const teil of b.teile) teil.setAttribute("d", p.d);
          anfang = anfang || p.von;
          for (const [el, punkt] of [[b.punkt, p.nach], [b.text, p.nach]]) if (el) el.style.display = punkt ? "" : "none";
          if (!p.nach) continue;
          b.punkt.setAttribute("cx", p.nach[0]);
          b.punkt.setAttribute("cy", p.nach[1]);
          b.punkt.setAttribute("r", (2 + 3 * b.anteil) * einheit);
          if (b.text) {
            b.text.setAttribute("x", p.nach[0] + 7 * einheit);
            b.text.setAttribute("y", p.nach[1] - 5 * einheit);
            b.text.style.fontSize = 11 * einheit + "px";
            b.text.style.strokeWidth = 3 * einheit + "px";
          }
        }
        // Überdecken sich Namen, bleibt der des größeren Partners stehen
        const belegt = [];
        for (const b of bahnen.slice().reverse()) {
          if (!b.text || b.text.style.display === "none") continue;
          const x = +b.text.getAttribute("x"), y = +b.text.getAttribute("y"), w = b.text.textContent.length * 6.5 * einheit, hoehe = 13 * einheit;
          if (belegt.some((r) => x < r[0] + r[2] && x + w > r[0] && Math.abs(y - r[1]) < hoehe)) b.text.style.display = "none";
          else belegt.push([x, y, w]);
        }
        for (const [el, r] of [[start, 4.5], [puls, 9]]) {
          el.style.display = anfang ? "" : "none";
          if (!anfang) continue;
          el.setAttribute("cx", anfang[0]);
          el.setAttribute("cy", anfang[1]);
          el.setAttribute("r", r * einheit);
        }
      },
    };
  }

  /* ───────── Alle Ströme zugleich ─────────
     Je Länderpaar eine Verbindung. Gemeldet wird von beiden Seiten; verwendet wird die Eurostat-Meldung (€), sonst die
     des IMF (US-$), ohne Umrechnung. Die Bahnen einer Größenklasse liegen in einem gemeinsamen Pfad, damit auch
     mehr als zweitausend Verbindungen flüssig bleiben. */
  const KLASSEN = [[0.02, 2.4, 0.85], [0.08, 1.5, 0.65], [0.2, 1, 0.5], [0.45, 0.75, 0.36], [1, 0.55, 0.24]]; // Anteil, Breite, Deckkraft
  let paareMerk = null;
  function paare() {
    if (paareMerk) return paareMerk;
    const m = new Map();
    for (const [iso, hd] of Object.entries(D().handel || {})) {
      for (const [p, ex, im] of hd.partner) {
        const k = iso < p ? iso + p : p + iso, alt = m.get(k);
        if (alt && !(hd.q === "EU" && alt.hd.q !== "EU")) continue;
        m.set(k, { a: iso, b: p, ex, im, hd, v: (ex || 0) + (im || 0) });
      }
    }
    paareMerk = [...m.values()].filter((x) => x.v > 0 && mitte(x.a) && mitte(x.b)).sort((x, y) => y.v - x.v);
    return paareMerk;
  }
  function alleStroeme(g, globus) {
    const liste = paare().slice(0, zust().n || undefined);
    const ebene = s("g", { class: "welt-alle", "aria-hidden": "true" }, g);
    const bahnen = KLASSEN.map(([, breite, deck]) => s("path", { class: "welt-netzstrom", "stroke-width": breite, opacity: deck }, ebene));
    const hervor = s("path", { class: "welt-netzstrom hervor", "stroke-width": 1.6 }, ebene);
    let unter = null, einheit = 1;
    const weg = (x) => bogen(mitte(x.a), mitte(x.b), globus, 14).d;
    const zeigeHervor = () => {
      const iso = unter || zust().d; // nur ein selbst gewähltes Land hervorheben
      hervor.setAttribute("d", iso ? liste.filter((x) => x.a === iso || x.b === iso).map(weg).join("") : "");
      ebene.classList.toggle("gedimmt", !!iso);
    };
    return {
      zeige(e) {
        einheit = e;
        const d = KLASSEN.map(() => []);
        let k = 0;
        // schwächste zuerst gezeichnet (unten), starke obenauf
        liste.forEach((x, i) => { while (i >= KLASSEN[k][0] * liste.length) k++; d[k].push(weg(x)); });
        bahnen.forEach((p, i) => p.setAttribute("d", d[i].join("")));
        for (let i = 0; i < bahnen.length; i++) bahnen[i].setAttribute("stroke-width", (KLASSEN[i][1] * einheit).toFixed(2));
        for (let i = bahnen.length - 1; i >= 0; i--) ebene.insertBefore(bahnen[i], hervor);
        hervor.setAttribute("stroke-width", (1.6 * einheit).toFixed(2));
        zeigeHervor();
      },
      unter(iso) { if (iso !== unter) { unter = iso; zeigeHervor(); } },
    };
  }

  /* ───────── Eigendrehung ───────── */
  function drehe(zeit) {
    lauf = 0;
    if (!male || !male.svg.isConnected || !male.svg.getClientRects().length) return;
    const dt = Math.min(0.1, (zeit - zuletzt) / 1000 || 0);
    // etwa 30 Bilder je Sekunde genügen für die langsame Drehung
    if (dt >= 0.03) {
      zuletzt = zeit;
      if (sicht.dreht && !zust().g && !sicht.ueber && Date.now() > sicht.ruhtBis) { sicht.lon = (sicht.lon - TEMPO * dt) % 360; male.zeige(); }
    }
    lauf = requestAnimationFrame(drehe);
  }
  const starte = () => { if (!lauf) { zuletzt = performance.now(); lauf = requestAnimationFrame(drehe); } };

  function karte(box, kl) {
    const globus = zust().p === "globus";
    const k = kennzahl(zust().k);
    const huelle = h("div", "welt-karte", null, box);
    const svg = s("svg", { role: "img", "aria-label": t("Weltkarte: {name}. Die Werte stehen auch in der Rangliste darunter.", { name: name(k) }) }, huelle);
    const g = s("g", null, svg);
    if (globus) {
      huelle.classList.add("globus");
      // Kugelwirkung: Licht von links oben, Schatten zum Rand
      const defs = s("defs", null, svg);
      const lauf = (id, stopps) => {
        const v = s("radialGradient", { id, cx: "38%", cy: "34%", r: "70%" }, defs);
        for (const [o, k2] of stopps) s("stop", { offset: o, class: k2 }, v);
      };
      lauf("welt-ozean", [["0%", "welt-licht"], ["100%", "welt-tief"]]);
      lauf("welt-schatten", [["55%", "welt-s0"], ["100%", "welt-s1"]]);
      s("circle", { cx: 500, cy: 250, r: 245, class: "welt-meer", fill: "url(#welt-ozean)" }, g);
    }
    const gitter = s("path", { class: "welt-netz" }, g);
    const flaechen = window.FF_KARTE.map((land) => {
      const w = D().laender[land.i] ? wert(k.id, land.i, zust().j) : null;
      const p = s("path", { class: "welt-land w" + (w ? kl.von(w.v) : 0), "data-iso": land.i }, g);
      const text = D().laender[land.i] ? landName(land.i) : de() ? land.de : land.en;
      s("title", null, p).textContent = `${text}: ${w ? zahl(w.v, k) + " " + t(EINHEITEN[k.einheit]) + " (" + w.jahr + ")" : t("keine Daten")}`;
      return [p, land];
    });
    if (globus) s("circle", { cx: 500, cy: 250, r: 245, class: "welt-glanz", fill: "url(#welt-schatten)" }, g);
    /* Hervorhebungen liegen in einer eigenen Ebene über allen Ländern: Sonst übermalen die Nachbarn sie halb
       und dieselbe Linie wirkt mal dick, mal dünn. Drei Zustände: unter dem Zeiger, im Vergleich, ausgewählt. */
    const ebene = s("g", { class: "welt-rahmen", "aria-hidden": "true" }, g);
    const rahmen = [];
    const rahme = (iso, art) => {
      // Kleinstaaten ohne Fläche bekommen an ihrer Lage einen Ring in derselben Linienart
      const m = mitte(iso);
      const ring = m && [Array.from({ length: 13 }, (_, k) => [m[0] + 1.3 * Math.cos(k * Math.PI / 6), m[1] + 1.3 * Math.sin(k * Math.PI / 6)]).flat()];
      const land = window.FF_KARTE.find((l) => l.i === iso) || (ring && { r: ring });
      if (land) rahmen.push([s("path", { class: "welt-umriss " + art }, ebene), land]);
    };
    for (const iso of verglichen()) if (iso !== fokus()) rahme(iso, "vergleich");
    if (fokus()) { rahme(fokus(), "hof"); rahme(fokus(), "wahl"); }
    const zeiger = s("path", { class: "welt-umriss zeiger" }, ebene);
    let unter = null;
    const zeigeUnter = () => zeiger.setAttribute("d", unter ? pfad(unter.r, globus) : "");
    svg.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const iso = e.target.dataset && e.target.dataset.iso;
      const land = (iso && window.FF_KARTE.find((l) => l.i === iso)) || null;
      if (land !== unter) { unter = land; zeigeUnter(); if (netzAlle) netzAlle.unter(land && land.i); }
    });
    svg.addEventListener("pointerleave", () => { unter = null; zeigeUnter(); if (netzAlle) netzAlle.unter(null); });
    const netzAlle = zust().g ? alleStroeme(g, globus) : null;
    const handel = netzAlle ? null : stroeme(g, globus);
    const zeige = () => {
      gitter.setAttribute("d", netz(globus));
      for (const [p, land] of flaechen) p.setAttribute("d", pfad(land.r, globus));
      for (const [p, land] of rahmen) p.setAttribute("d", pfad(land.r, globus));
      zeigeUnter();
      // Der Globus füllt ein Quadrat, die flache Karte ein Rechteck 2 : 1
      const b = (globus ? 500 : 1000) / sicht.z, ho = 500 / sicht.z;
      if (globus) svg.setAttribute("viewBox", `${500 - b / 2} ${250 - ho / 2} ${b} ${ho}`);
      else {
        sicht.x = Math.max(0, Math.min(1000 - b, sicht.x));
        sicht.y = Math.max(0, Math.min(500 - ho, sicht.y));
        svg.setAttribute("viewBox", `${sicht.x} ${sicht.y} ${b} ${ho}`);
      }
      huelle.classList.toggle("ziehbar", globus || sicht.z > 1);
      // Punkte und Beschriftungen bleiben in jeder Zoomstufe gleich groß auf dem Bildschirm
      if (handel || netzAlle) {
        const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
        const einheit = r.width && r.height ? Math.max(vb.width / r.width, vb.height / r.height) : 1 / sicht.z;
        if (handel) handel.zeige(einheit); else netzAlle.zeige(einheit);
      }
    };
    zeige();
    requestAnimationFrame(zeige); // erst jetzt steht die Größe auf dem Bildschirm fest
    male = { svg, zeige };
    svg._bild = {
      titel: ziel.querySelector("h2").textContent, breite: globus ? 700 : 1100,
      vor() {
        const einheit = svg.viewBox.baseVal.width / this.breite;
        if (handel) handel.zeige(einheit); else if (netzAlle) netzAlle.zeige(einheit);
        return zeige;
      },
      get legende() {
        const aus = [...box.querySelectorAll(".welt-legende li")].map((li) => ({ name: li.textContent.trim(), farbe: getComputedStyle(li.querySelector("rect")).fill, flaeche: true }));
        for (const [klasse, text] of [["ueberschuss", "Exportüberschuss"], ["defizit", "Importüberschuss"]]) {
          const bahn = svg.querySelector(".welt-strom." + klasse + " .welt-bahn");
          if (bahn) aus.push({ name: `${landName(fokus())}: ${t(text)}`, farbe: getComputedStyle(bahn).stroke });
        }
        return aus;
      },
      get quelle() {
        const namen = [D().quellen[k.quelle].name].concat(handel || netzAlle ? [t("Warenhandel: Eurostat und IMF")] : []);
        return t("Daten: {quellen}; Grenzen: Natural Earth (vereinfacht). Eigene Darstellung.", { quellen: namen.join("; ") });
      },
      get tabelle() {
        return { titel: this.titel, zeilen: [["ISO", t("Land"), t(EINHEITEN[k.einheit]), t("Jahr"), t("Kennzeichnung")]].concat(
          werteAlle(k.id, zust().j).slice().sort((a, b) => b[1].v - a[1].v).map(([iso, w]) => [iso, landName(iso), w.v, String(w.jahr), w.flag ? marke(w.flag) : ""])) };
      },
    };
    if (globus) {
      starte();
      // Unter dem Mauszeiger steht der Globus, damit man lesen und gezielt antippen kann
      svg.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") sicht.ueber = true; });
      svg.addEventListener("pointerleave", () => { sicht.ueber = false; });
      sicht.ueber = false;
    }
    // Strg/⌘ + Rad bzw. Trackpad-Pinch zoomt die Karte, wie im Flussdiagramm
    svg.addEventListener("wheel", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopPropagation();
      zoom(Math.min(1.2, Math.max(1 / 1.2, Math.exp(-e.deltaY * 0.01))));
    }, { passive: false });
    karte.zoome = (f) => zoom(f);

    // Zwei Finger: zoomen
    const finger = new Map();
    let abstand = 0;
    const weite = () => { const [a, b] = [...finger.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    svg.addEventListener("pointerdown", (e) => { finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (finger.size === 2) { abstand = weite(); zug = null; } });
    svg.addEventListener("pointermove", (e) => {
      if (!finger.has(e.pointerId)) return;
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2 && abstand) { const d = weite(); if (d) { zoom(d / abstand); abstand = d; } }
    });
    for (const art of ["pointerup", "pointercancel", "pointerleave"]) svg.addEventListener(art, (e) => { finger.delete(e.pointerId); });

    // Ziehen: Globus drehen bzw. vergrößerte Karte verschieben; ein Tippen ohne Bewegung wählt das Land
    let zug = null;
    svg.addEventListener("pointerdown", (e) => { if (finger.size < 2) zug = { x: e.clientX, y: e.clientY, bewegt: 0, ziel: e.target }; sicht.ruhtBis = Math.max(sicht.ruhtBis, Date.now() + 4000); });
    svg.addEventListener("pointermove", (e) => {
      if (!zug) return;
      const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
      zug.x = e.clientX; zug.y = e.clientY;
      zug.bewegt += Math.abs(dx) + Math.abs(dy);
      sicht.ruhtBis = Math.max(sicht.ruhtBis, Date.now() + 4000);
      if (zug.bewegt < 5 || !huelle.classList.contains("ziehbar")) return;
      if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
      const f = (globus ? 500 : 1000) / sicht.z / ((globus ? Math.min(svg.clientWidth, svg.clientHeight) : svg.clientWidth) || 500);
      if (globus) { sicht.lon = (sicht.lon - dx * f * 0.3) % 360; sicht.lat = Math.max(-80, Math.min(80, sicht.lat + dy * f * 0.3)); }
      else { sicht.x -= dx * f; sicht.y -= dy * f; }
      zeige();
    });
    svg.addEventListener("pointerup", () => {
      if (zug && zug.bewegt < 8 && zug.ziel.dataset && D().laender[zug.ziel.dataset.iso]) oeffne(zug.ziel.dataset.iso, true);
      zug = null;
    });
    svg.addEventListener("pointercancel", () => { zug = null; });

    const tasten = h("div", "welt-tasten", null, box);
    const taste = (text, titel, fn) => {
      const b = h("button", "btn", text, tasten);
      b.type = "button";
      b.title = titel;
      b.setAttribute("aria-label", titel);
      b.addEventListener("click", fn);
    };
    const zoom = (f) => {
      const alt = sicht.z;
      sicht.z = Math.max(1, Math.min(8, sicht.z * f));
      sicht.x += 500 / alt - 500 / sicht.z;
      sicht.y += 250 / alt - 250 / sicht.z;
      zeige();
    };
    taste("−", t("Verkleinern"), () => zoom(1 / 1.6));
    taste("+", t("Vergrößern"), () => zoom(1.6));
    if (globus && !zust().g) {
      const dreh = h("button", "btn", sicht.dreht && sicht.ruhtBis !== Infinity ? t("Drehung anhalten") : t("Drehen"), tasten);
      dreh.type = "button";
      dreh.id = "welt-drehen";
      dreh.addEventListener("click", () => {
        sicht.dreht = !(sicht.dreht && sicht.ruhtBis !== Infinity);
        sicht.ruhtBis = 0;
        dreh.textContent = sicht.dreht ? t("Drehung anhalten") : t("Drehen");
      });
    }
    if (globus) {
      taste("←", t("Nach Westen drehen"), () => { sicht.lon -= 30; zeige(); });
      taste("→", t("Nach Osten drehen"), () => { sicht.lon += 30; zeige(); });
    }
    taste(t("Europa"), t("Auf Europa zoomen"), () => {
      sicht.z = globus ? 2.2 : 4.5; sicht.lon = 12; sicht.lat = 50;
      const [x, y] = flach(14, 52);
      sicht.x = x - 500 / sicht.z; sicht.y = y - 250 / sicht.z;
      zeige();
    });
    taste(t("Welt"), t("Ganze Welt"), () => { sicht.z = 1; sicht.x = sicht.y = 0; zeige(); });
  }

  function legende(box, k, liste, kl) {
    const leg = h("ul", "welt-legende", null, box);
    const punkt = (klasse, text) => {
      const li = h("li", null, null, leg);
      s("rect", { width: 14, height: 14, rx: 3, class: "welt-land " + klasse }, s("svg", { width: 14, height: 14, "aria-hidden": "true" }, li));
      h("span", null, text, li);
    };
    if (liste.length) {
      const g = [kl.min, ...kl.grenzen, kl.max];
      for (let i = 0; i < g.length - 1; i++) punkt("w" + (i + 1), `${zahl(g[i], k)} – ${zahl(g[i + 1], k)}`);
    }
    punkt("w0", t("keine Daten"));
  }

  /* ───────── Detailkarte ───────── */
  function detail(box, iso) {
    const aside = h("aside", "welt-detail", null, box);
    aside.setAttribute("aria-label", t("Details"));
    const kopf = h("div", "welt-detail-kopf", null, aside);
    h("h2", null, landName(iso), kopf);
    const zu = h("button", "btn icon", null, kopf);
    zu.type = "button";
    zu.id = "welt-zu";
    zu.title = t("Details schließen");
    zu.setAttribute("aria-label", zu.title);
    zu.appendChild(FF.icon("chevron-right"));
    zu.addEventListener("click", () => oeffne("", false));
    const knoepfe = h("div", "welt-chips", null, aside);
    const knopf = (text, fn) => { const b = h("button", "btn", text, knoepfe); b.type = "button"; b.addEventListener("click", fn); };
    if (D().laender[iso]) knopf(verglichen().includes(iso) ? t("Aus dem Vergleich") : t("In den Vergleich"), () => umschaltenLand(iso));
    const eigen = EU_ISO[iso];
    if (eigen) {
      knopf(t("Flussdiagramm öffnen"), () => { Z.land = eigen; Z.ansicht = "fluss"; aendern(); });
      knopf(t("Klima öffnen"), () => { Z.land = eigen; Z.ansicht = "umwelt"; aendern(); });
    }
    for (const [gid, gname] of GRUPPEN) {
      const zeilen = D().kennzahlen.filter((x) => x.gruppe === gid).map((x) => [x, wert(x.id, iso, zust().j) || wert(x.id, iso, "neu")]).filter((x) => x[1]);
      if (!zeilen.length) continue;
      h("h3", null, t(gname), aside);
      const dl = h("dl", "welt-werte", null, aside);
      for (const [x, w] of zeilen) {
        h("dt", null, name(x), dl);
        const dd = h("dd", null, zahl(w.v, x) + " " + t(EINHEITEN[x.einheit]), dl);
        if (w.jahr !== zust().j) h("span", "welt-einheit", w.jahr, dd);
      }
    }
    h("h3", null, t("Handelsbeziehungen"), aside);
    const hd = handelVon(iso);
    if (!hd) h("p", "klein", t("Für dieses Land liegen keine Partnerdaten vor: Weder Eurostat noch der IMF weisen sie aus. Das bedeutet nicht, dass es keinen Handel gibt."), aside);
    else {
      const [ex, im] = hd.gesamt, imf = hd.q === "IMF";
      h("p", null, t("{jahr}: Exporte {ex}, Importe {im}, Saldo {saldo}.", { jahr: hd.jahr, ex: geld(ex, hd), im: geld(im, hd), saldo: ex != null && im != null ? geld(ex - im, hd, true) : t("keine Angabe") }), aside);
      h("p", "welt-umfang", imf ? t("Nur Waren, US-Dollar (IMF)") : t("Waren und Dienstleistungen, Euro (Eurostat)"), aside);
      const schalter = h("label", "schalter", null, aside), c = h("input", null, null, schalter);
      c.type = "checkbox";
      c.id = "welt-stroeme";
      c.checked = zust().h !== false;
      c.addEventListener("change", () => { zust().h = c.checked; aendern(); });
      h("span", null, t("Ströme zu den {n} größten Partnern zeigen", { n: Math.min(PARTNER, hd.partner.length) }), schalter);
      const leg = h("p", "welt-stromlegende", null, aside);
      h("span", "ueberschuss", t("Exportüberschuss"), leg);
      h("span", "defizit", t("Importüberschuss"), leg);
      h("p", "klein", t("Breite und Deckkraft zeigen das Handelsvolumen. Die Lichtpunkte laufen beim Exportüberschuss zum Partner, beim Importüberschuss zurück."), aside);
      const tab = h("table", "daten", null, h("div", "tabelle-huelle", null, aside));
      tab._titel = `${t("Warenhandel")} ${landName(iso)} ${hd.jahr}`;
      const tr0 = h("tr", null, null, h("thead", null, null, tab));
      for (const [text, klasse] of [[t("Partner")], [t("Exporte"), "zahl"], [t("Importe"), "zahl"]]) h("th", klasse, text, tr0).scope = "col";
      const tb = h("tbody", null, null, tab);
      let geschaetzt = !!hd.geschaetzt;
      for (const [p, e, i, sch] of hd.partner.slice(0, PARTNER)) {
        geschaetzt = geschaetzt || !!sch;
        const tr = h("tr", null, null, tb);
        const b = h("button", "welt-name", landName(p), h("td", null, null, tr));
        b.type = "button";
        b.addEventListener("click", () => oeffne(p, true));
        h("td", "zahl", geld(e, hd) + (sch ? " *" : ""), tr);
        h("td", "zahl", geld(i, hd) + (sch ? " *" : ""), tr);
      }
      const satz = wert("zoll_gew", iso, "neu");
      if (satz) h("p", null, t("Angewandter Zollsatz auf Einfuhren {jahr} (gewogenes Mittel, alle Partner): {wert} %.", { jahr: satz.jahr, wert: zahl(satz.v, D().kennzahlen.find((x) => x.id === "zoll_gew")) }), aside);
      if (hd.zoelle != null) h("p", null, t("Zölle und andere Einfuhrabgaben {jahr} (Staat und EU): {wert}.", { jahr: hd.jahr, wert: geld(hd.zoelle, { q: "EU" }) }), aside);
      if (geschaetzt) h("p", "klein", t("Summe oder * : vom IMF als Schätzung gekennzeichnet."), aside);
      const q = D().quellen[hd.q === "IMF" ? "IMF" : "EU"];
      h("p", "klein", imf
        ? t("Warenhandel nach IMF, International Trade in Goods by partner country (Exporte fob, Importe cif einschließlich Fracht und Versicherung), Stand {stand}. Nicht mit den Eurostat-Werten anderer Länder vergleichbar.", { stand: new Date(q.stand).toLocaleDateString(de() ? "de-AT" : "en-GB") })
        : t("Waren und Dienstleistungen nach Zahlungsbilanz (Eurostat bop_c6_a). Zölle gibt es nur als Summe je Land, nicht je Partner."), aside);
      const a = h("a", null, t("Zur Datenquelle"), h("p", "klein", null, aside));
      a.href = imf ? q.url : q.url + "bop_c6_a/default/table";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
  }

  /* ───────── Vergleich und Rangliste ───────── */
  function quelle(k, zelle) {
    const a = h("a", null, `${k.quelle === "EU" ? "Eurostat" : t("Weltbank")} ${k.code}`, zelle);
    a.href = D().quellen[k.quelle].url + (k.quelle === "EU" ? k.code + "/default/table" : k.code);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  function vergleich(box) {
    const l = verglichen().filter((i) => D().laender[i]);
    h("h2", null, t("Ländervergleich"), box);
    if (!l.length) { h("p", "klein", t("Land in der Rangliste wählen, oben oder in den Details hinzufügen: bis zu vier nebeneinander."), box); return; }
    const chips = h("div", "welt-chips", null, box);
    for (const iso of l) {
      const b = h("button", "btn", landName(iso) + " ×", chips);
      b.type = "button";
      b.setAttribute("aria-label", t("{name} aus dem Vergleich nehmen", { name: landName(iso) }));
      b.addEventListener("click", () => umschaltenLand(iso));
    }
    // Balken zur gewählten Kennzahl
    const k = kennzahl(zust().k);
    const werte = l.map((i) => [i, wert(k.id, i, zust().j)]);
    const max = Math.max(0, ...werte.map((x) => (x[1] ? x[1].v : 0)));
    const balken = h("div", "welt-balken", null, box);
    for (const [iso, w] of werte) {
      const zeile = h("div", null, null, balken);
      h("span", null, landName(iso), zeile);
      const b = s("svg", { viewBox: "0 0 100 10", preserveAspectRatio: "none", "aria-hidden": "true" }, zeile);
      if (w && max) s("rect", { width: (100 * w.v) / max, height: 10 }, b);
      h("span", null, w ? `${zahl(w.v, k)} ${t(EINHEITEN[k.einheit])} (${w.jahr})` : t("keine Daten"), zeile);
    }
    const tab = h("table", "daten welt-tabelle pl-karten", null, h("div", "tabelle-huelle", null, box));
    tab._titel = t("Ländervergleich");
    const kopf = h("tr", null, null, h("thead", null, null, tab));
    h("th", null, t("Kennzahl"), kopf).scope = "col";
    for (const iso of l) h("th", "zahl", landName(iso), kopf).scope = "col";
    h("th", null, t("Quelle"), kopf).scope = "col";
    const tb = h("tbody", null, null, tab);
    for (const [gid, gname] of GRUPPEN) {
      const th = h("th", "welt-gruppe", t(gname), h("tr", null, null, tb));
      th.colSpan = l.length + 2;
      th.scope = "colgroup";
      for (const x of D().kennzahlen.filter((y) => y.gruppe === gid)) {
        const tr = h("tr", x.id === k.id ? "aktiv" : null, null, tb);
        const zelle = h("th", null, name(x), tr);
        zelle.scope = "row";
        h("span", "welt-einheit", t(EINHEITEN[x.einheit]), zelle);
        for (const iso of l) {
          const w = wert(x.id, iso, zust().j), td = h("td", "zahl", w ? zahl(w.v, x) : "–", tr);
          td.dataset.l = landName(iso);
          if (!w) { td.title = t("keine Daten"); continue; }
          const zusatz = [zust().j === "neu" ? w.jahr : "", w.flag ? marke(w.flag) : "", uneinig(x.id, iso) ? t("Quelle uneinheitlich") : ""].filter(Boolean).join(", ");
          if (zusatz) h("span", "welt-einheit", zusatz, td);
        }
        const herkunft = h("td", "welt-herkunft", null, tr);
        herkunft.dataset.l = t("Quelle");
        quelle(x, herkunft);
      }
    }
    h("p", "klein", t("„–“: für dieses Land und Jahr nicht veröffentlicht. Nichts wird geschätzt oder fortgeschrieben. Abrufstand {datum}.", { datum: D().stand }), box);
  }
  function rangliste(box, k, liste) {
    const det = h("details", "welt-rang", null, box);
    det.open = rangOffen;
    h("summary", null, t("Rangliste: {n} Länder mit Daten", { n: liste.length }), det);
    const fuellen = () => {
      if (det.querySelector("table")) return;
      const tab = h("table", "daten", null, h("div", "tabelle-huelle", null, det));
      const kopf = h("tr", null, null, h("thead", null, null, tab));
      ["#", t("Land"), t(EINHEITEN[k.einheit]), t("Jahr")].forEach((x, i) => (h("th", i === 2 ? "zahl" : null, x, kopf).scope = "col"));
      const tb = h("tbody", null, null, tab);
      liste.slice().sort((a, b) => b[1].v - a[1].v).forEach(([iso, w], i) => {
        const tr = h("tr", verglichen().includes(iso) ? "aktiv" : null, null, tb);
        h("td", null, String(i + 1), tr);
        const b = h("button", "welt-name", landName(iso), h("td", null, null, tr));
        b.type = "button";
        b.addEventListener("click", () => umschaltenLand(iso));
        h("td", "zahl", zahl(w.v, k), tr);
        h("td", null, w.jahr + (w.flag ? ` (${marke(w.flag)})` : ""), tr);
      });
    };
    if (det.open) fuellen();
    det.addEventListener("toggle", () => { rangOffen = det.open; if (det.open) fuellen(); });
  }

  /* ───────── Aufbau ───────── */
  function auswahl(box, beschriftung, optionen, wahl, fn) {
    const lab = h("label", "feld", null, box);
    h("span", null, beschriftung, lab);
    const sel = h("select", null, null, lab);
    sel.id = "welt-" + optionen.id;
    for (const [gruppe, liste] of optionen.liste) {
      const eltern = gruppe ? h("optgroup", null, null, sel) : sel;
      if (gruppe) eltern.label = gruppe;
      for (const [v, text] of liste) h("option", null, text, eltern).value = v;
    }
    sel.value = wahl;
    sel.addEventListener("change", () => fn(sel.value));
  }
  function aufbauen() {
    const feld = document.activeElement && (ziel.contains(document.activeElement) || document.activeElement.closest(".welt-leiste")) ? document.activeElement.id : null;
    ziel.replaceChildren();
    if (!D().kennzahlen.some((k) => k.id === zust().k)) zust().k = "bip_kopf_kkp";
    const k = kennzahl(zust().k);
    const leiste = h("div", "welt-leiste", null, ziel);
    auswahl(leiste, t("Kennzahl"), { id: "k", liste: GRUPPEN.map(([g, n]) => [t(n), D().kennzahlen.filter((x) => x.gruppe === g).map((x) => [x.id, name(x)])]) }, zust().k,
      (v) => { zust().k = v; aendern(); });
    auswahl(leiste, t("Bezugsjahr"), { id: "j", liste: [[null, D().jahre.slice().reverse().map((j) => [j, j]).concat([["neu", t("je Land neuestes")]])]] }, zust().j,
      (v) => { zust().j = v; aendern(); });
    auswahl(leiste, t("Ansicht"), { id: "p", liste: [[null, [["karte", t("Karte")], ["globus", t("Globus")]]]] }, zust().p,
      (v) => { zust().p = v; sicht.z = 1; sicht.x = sicht.y = 0; aendern(); });
    auswahl(leiste, t("Handelsströme"), { id: "g", liste: [[null, [["land", t("gewähltes Land")], ["alle", t("alle Länder zugleich")]]]] }, zust().g ? "alle" : "land",
      (v) => { zust().g = v === "alle"; aendern(); });
    if (zust().g) {
      auswahl(leiste, t("Umfang"), { id: "n", liste: [[null, [["0", t("alle Verbindungen")], ["500", t("die 500 größten")], ["100", t("die 100 größten")]]]] }, String(zust().n || 0),
        (v) => { zust().n = +v; aendern(); });
    }
    const alle = Object.keys(D().laender).map((i) => [i, landName(i)]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell()));
    auswahl(leiste, t("Land hinzufügen"), { id: "l", liste: [[null, [["", t("wählen …")]].concat(alle.filter((x) => !verglichen().includes(x[0])))]] }, "",
      (v) => { if (v) umschaltenLand(v); });
    if (FF.band) FF.band.felder(leiste);

    const liste = werteAlle(k.id, zust().j), kl = klassen(liste);
    h("h2", null, `${name(k)} · ${t(EINHEITEN[k.einheit])} · ${zust().j === "neu" ? t("je Land neuestes") : zust().j}`, ziel);
    if (zust().j === "neu") h("p", "klein welt-warnung", t("Die Länder zeigen verschiedene Jahre. Vor einem Vergleich die Jahresangabe prüfen."), ziel);
    if (!liste.length) h("p", "leer-box", t("Für dieses Jahr sind keine Werte veröffentlicht. Anderes Jahr wählen."), ziel);
    const offen = gewaehlt();
    // Auch ein anderswo, per Link oder Rückgängig gewähltes Land dreht sich nach vorne
    if (fokus() !== gedreht) {
      const m = mitte(fokus());
      if (m) { sicht.lon = m[0]; sicht.lat = Math.max(-60, Math.min(60, m[1])); sicht.ruhtBis = zust().d ? Infinity : 0; }
    }
    gedreht = fokus();
    const buehne = h("div", "welt-buehne" + (offen ? " mit-detail" : ""), null, ziel), haupt = h("div", "welt-haupt", null, buehne);
    karte(haupt, kl);
    legende(haupt, k, liste, kl);
    if (zust().g) h("p", "klein", t("{n} Handelsverbindungen (Waren): je Land die größten Partner laut Datengrundlage. Stärke nach Exporten plus Importen; Werte aus Eurostat (€) und IMF (US-$) sind nicht umgerechnet, die Stärken daher nur ungefähr vergleichbar. Zeiger oder Antippen hebt die Verbindungen eines Landes hervor.",
      { n: (zust().n ? Math.min(zust().n, paare().length) : paare().length).toLocaleString(de() ? "de-AT" : "en-GB") }), haupt);
    if (k.hinweis) h("p", "klein", k.hinweis[de() ? 0 : 1], haupt);
    if (offen) detail(buehne, offen);
    else {
      // Griff am Rand wie bei den Seitenleisten der Flussansicht: öffnet die Details des gewählten Landes
      const g = h("button", "welt-griff", null, buehne);
      g.type = "button";
      g.id = "welt-auf";
      g.title = t("Details zu {land} zeigen", { land: landName(ISO[Z.land]) });
      g.setAttribute("aria-label", g.title);
      g.appendChild(FF.icon("chevron-left"));
      h("span", null, t("Details"), g);
      g.addEventListener("click", () => oeffne(ISO[Z.land], true));
    }
    h("p", "klein", t("Grenzen: Natural Earth (gemeinfrei), vereinfacht; keine Aussage zu völkerrechtlichen Ansprüchen. Kleinstaaten fehlen auf der Karte, stehen aber in Auswahl und Rangliste."), ziel);
    vergleich(ziel);
    rangliste(ziel, k, liste);
    if (feld) document.getElementById(feld)?.focus({ preventScroll: true });
  }

  function skript(src) {
    return new Promise((ok, nein) => {
      const e = document.createElement("script");
      e.src = src;
      e.onload = ok;
      e.onerror = () => { e.remove(); nein(); };
      document.head.appendChild(e);
    });
  }
  function zeichne(box, zustand, beiAenderung) {
    ziel = box; Z = zustand; aendern = beiAenderung;
    // Ein in einer anderen Ansicht gewähltes Land gilt auch hier
    if (EU_ISO[zust().d] && EU_ISO[zust().d] !== Z.land) zust().d = ISO[Z.land];
    if (window.FF_WELT && window.FF_KARTE) { aufbauen(); return; }
    ziel.replaceChildren();
    h("p", "leer-box", t("Kartendaten werden geladen …"), ziel);
    const v = document.querySelector('script[src*="js/welt.js"]').src.split("?")[1];
    laden = laden || Promise.all([skript("daten/welt.js?" + v), skript("daten/karte.js?" + v)]);
    laden.then(() => { if (!ziel.hidden) aendern(); }, () => {
      laden = null;
      ziel.replaceChildren();
      h("p", "leer-box", t("Die Kartendaten konnten nicht geladen werden. Seite neu laden."), ziel);
    });
  }
  /* Länder, die es nur auf der Karte gibt: [ISO3, Name]; leer, solange die Kartendaten nicht geladen sind */
  const nurKarte = () => (D() ? Object.keys(D().laender).filter((i) => !EU_ISO[i]).map((i) => [i, landName(i)]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell())) : []);
  FF.welt = { nurKarte, iso: (land) => ISO[land], land: (iso) => EU_ISO[iso], zeichne, zoome: (f) => { if (karte.zoome) karte.zoome(f); } };
})(window.FF = window.FF || {});
