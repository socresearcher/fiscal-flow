/* Weltvergleich: Länder auf Karte oder Globus nach einer Kennzahl einfärben und nebeneinander stellen.
   Daten: daten/welt.js und daten/karte.js (erzeugt von daten/welt.py), erst beim ersten Öffnen geladen. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const NS = "http://www.w3.org/2000/svg";
  const MAX = 4;
  const GRUPPEN = [["wirtschaft", "Wirtschaft"], ["sozial", "Sozialschutz"], ["staat", "Gesamtstaat"], ["lage", "Gesundheit, Bildung, Arbeit"]];
  const EINHEITEN = { mrd_usd: "Mrd. US-$", usd: "US-$", int_usd: "intern. $ (KKP)", kks: "KKS", mio: "Mio. Personen", mrd_eur: "Mrd. €", bip: "% des BIP", prozent: "%", index: "Index 0–100" };
  const MARKEN = { p: "vorläufig", e: "geschätzt", b: "Reihenbruch", d: "abweichende Definition", u: "unsicher" };

  const sicht = { z: 1, x: 0, y: 0, lon: 15, lat: 30 }; // Zoom und Drehung: nur für die Sitzung
  let ziel, Z, aendern, laden = null, rangOffen = false;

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
    const l = zust().l.filter((x) => x !== iso);
    if (l.length === zust().l.length) { l.push(iso); if (l.length > MAX) l.shift(); }
    zust().l = l;
    aendern();
  }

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
      const p = s("path", { class: "welt-land w" + (w ? kl.von(w.v) : 0) + (zust().l.includes(land.i) ? " gewaehlt" : ""), "data-iso": land.i }, g);
      const text = D().laender[land.i] ? landName(land.i) : de() ? land.de : land.en;
      s("title", null, p).textContent = `${text}: ${w ? zahl(w.v, k) + " " + t(EINHEITEN[k.einheit]) + " (" + w.jahr + ")" : t("keine Daten")}`;
      return [p, land];
    });
    if (globus) s("circle", { cx: 500, cy: 250, r: 245, class: "welt-glanz", fill: "url(#welt-schatten)" }, g);
    const zeige = () => {
      gitter.setAttribute("d", netz(globus));
      for (const [p, land] of flaechen) p.setAttribute("d", pfad(land.r, globus));
      // Der Globus füllt ein Quadrat, die flache Karte ein Rechteck 2 : 1
      const b = (globus ? 500 : 1000) / sicht.z, ho = 500 / sicht.z;
      if (globus) svg.setAttribute("viewBox", `${500 - b / 2} ${250 - ho / 2} ${b} ${ho}`);
      else {
        sicht.x = Math.max(0, Math.min(1000 - b, sicht.x));
        sicht.y = Math.max(0, Math.min(500 - ho, sicht.y));
        svg.setAttribute("viewBox", `${sicht.x} ${sicht.y} ${b} ${ho}`);
      }
      huelle.classList.toggle("ziehbar", globus || sicht.z > 1);
    };
    zeige();

    // Ziehen: Globus drehen bzw. vergrößerte Karte verschieben; ein Tippen ohne Bewegung wählt das Land
    let zug = null;
    svg.addEventListener("pointerdown", (e) => { zug = { x: e.clientX, y: e.clientY, bewegt: 0, ziel: e.target }; });
    svg.addEventListener("pointermove", (e) => {
      if (!zug) return;
      const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
      zug.x = e.clientX; zug.y = e.clientY;
      zug.bewegt += Math.abs(dx) + Math.abs(dy);
      if (zug.bewegt < 5 || !huelle.classList.contains("ziehbar")) return;
      if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
      const f = (globus ? 500 : 1000) / sicht.z / ((globus ? Math.min(svg.clientWidth, svg.clientHeight) : svg.clientWidth) || 500);
      if (globus) { sicht.lon = (sicht.lon - dx * f * 0.3) % 360; sicht.lat = Math.max(-80, Math.min(80, sicht.lat + dy * f * 0.3)); }
      else { sicht.x -= dx * f; sicht.y -= dy * f; }
      zeige();
    });
    svg.addEventListener("pointerup", () => {
      if (zug && zug.bewegt < 8 && zug.ziel.dataset && zug.ziel.dataset.iso) umschaltenLand(zug.ziel.dataset.iso);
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

  /* ───────── Vergleich und Rangliste ───────── */
  function quelle(k, zelle) {
    const a = h("a", null, `${k.quelle === "EU" ? "Eurostat" : t("Weltbank")} ${k.code}`, zelle);
    a.href = D().quellen[k.quelle].url + (k.quelle === "EU" ? k.code + "/default/table" : k.code);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  function vergleich(box) {
    const l = zust().l.filter((i) => D().laender[i]);
    h("h2", null, t("Ländervergleich"), box);
    if (!l.length) { h("p", "klein", t("Land auf der Karte antippen oder oben hinzufügen: bis zu vier nebeneinander."), box); return; }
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
    const tab = h("table", "daten welt-tabelle", null, h("div", "tabelle-huelle", null, box));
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
          if (!w) { td.title = t("keine Daten"); continue; }
          const zusatz = [zust().j === "neu" ? w.jahr : "", w.flag ? marke(w.flag) : "", uneinig(x.id, iso) ? t("Quelle uneinheitlich") : ""].filter(Boolean).join(", ");
          if (zusatz) h("span", "welt-einheit", zusatz, td);
        }
        quelle(x, h("td", null, null, tr));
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
        const tr = h("tr", zust().l.includes(iso) ? "aktiv" : null, null, tb);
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
    const fokus = document.activeElement && ziel.contains(document.activeElement) ? document.activeElement.id : null;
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
    const alle = Object.keys(D().laender).map((i) => [i, landName(i)]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell()));
    auswahl(leiste, t("Land hinzufügen"), { id: "l", liste: [[null, [["", t("wählen …")]].concat(alle.filter((x) => !zust().l.includes(x[0])))]] }, "",
      (v) => { if (v) umschaltenLand(v); });

    const liste = werteAlle(k.id, zust().j), kl = klassen(liste);
    h("h2", null, `${name(k)} · ${t(EINHEITEN[k.einheit])} · ${zust().j === "neu" ? t("je Land neuestes") : zust().j}`, ziel);
    if (k.hinweis) h("p", "klein", k.hinweis[de() ? 0 : 1], ziel);
    if (zust().j === "neu") h("p", "klein welt-warnung", t("Die Länder zeigen verschiedene Jahre. Vor einem Vergleich die Jahresangabe prüfen."), ziel);
    if (!liste.length) h("p", "leer-box", t("Für dieses Jahr sind keine Werte veröffentlicht. Anderes Jahr wählen."), ziel);
    karte(ziel, kl);
    legende(ziel, k, liste, kl);
    h("p", "klein", t("Grenzen: Natural Earth (gemeinfrei), vereinfacht; keine Aussage zu völkerrechtlichen Ansprüchen. Kleinstaaten fehlen auf der Karte, stehen aber in Auswahl und Rangliste."), ziel);
    vergleich(ziel);
    rangliste(ziel, k, liste);
    if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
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
    if (window.FF_WELT && window.FF_KARTE) { aufbauen(); return; }
    ziel.replaceChildren();
    h("p", "leer-box", t("Kartendaten werden geladen …"), ziel);
    const v = document.querySelector('script[src*="js/welt.js"]').src.split("?")[1];
    laden = laden || Promise.all([skript("daten/welt.js?" + v), skript("daten/karte.js?" + v)]);
    laden.then(() => { if (!ziel.hidden) aufbauen(); }, () => {
      laden = null;
      ziel.replaceChildren();
      h("p", "leer-box", t("Die Kartendaten konnten nicht geladen werden. Seite neu laden."), ziel);
    });
  }
  FF.welt = { zeichne };
})(window.FF = window.FF || {});
