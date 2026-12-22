/* Rahmen wie in Büroprogrammen: Positionsbaum links, verstellbare Details, Statusleiste; am Smartphone eine
   Befehlsleiste unten. Die Daten liefert app.js über FF.rahmen.stand(). */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let zuletzt = null, unten, status, baum, blatt = "";

  function el(tag, klasse, eltern, text) {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  }
  function knopf(ic, text, eltern, fn) {
    const b = el("button", "btn", eltern);
    b.type = "button";
    b.appendChild(FF.icon(ic));
    el("span", null, b).dataset.text = text;
    b.addEventListener("click", fn);
    return b;
  }
  function zeigeBlatt(name) {
    blatt = blatt === name ? "" : name;
    if (blatt) document.body.dataset.blatt = blatt; else delete document.body.dataset.blatt;
    for (const b of unten.children) b.setAttribute("aria-expanded", String(b.dataset.blatt === blatt));
  }

  function baue() {
    const main = $("inhalt"), rumpf = el("div", "rumpf");
    main.before(rumpf);
    baum = el("aside", "positionen", rumpf);
    baum.id = "positionen";
    rumpf.appendChild(main);
    status = el("div", "statusleiste");
    status.setAttribute("role", "status");
    rumpf.after(status);
    unten = el("nav", "unten", document.body);
    for (const [name, ic, text] of [["auswahl", "regler", "Auswahl"], ["werkzeug", "layers", "Werkzeuge"], ["export", "extern", "Export"]]) {
      const b = knopf(ic, text, unten, () => zeigeBlatt(name));
      b.dataset.blatt = name;
      b.setAttribute("aria-expanded", "false");
    }
    knopf("vollbild", "Vollbild", unten, () => { zeigeBlatt(blatt); $("b-vollbild").click(); });
    const ex = el("div", "exportblatt", document.body);
    for (const [ziel, ic, text] of [["x-csv", "table", "CSV (Werte)"], ["x-svg", "flows", "SVG (Diagramm)"], ["x-png", "bild", "PNG (Bild)"]]) {
      knopf(ic, text, ex, () => { $(ziel).click(); zeigeBlatt("export"); });
    }
    document.addEventListener("pointerdown", (ev) => { if (blatt && !ev.target.closest(".unten, .exportblatt, .steuerung, #wz")) zeigeBlatt(blatt); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && blatt) zeigeBlatt(blatt); });
    breite();
    const b = knopf("seitenleiste", "Positionen", null, () => { document.body.classList.toggle("ohne-positionen"); });
    b.id = "b-positionen";
    b.classList.add("spiegel");
    document.querySelector(".band-fest").prepend(b);
  }

  /* Detailbereich breiter oder schmaler: am linken Rand ziehen, oder Alt + Pfeil links/rechts */
  function breite() {
    const flaeche = $("ansicht-fluss"), panel = $("panel");
    let ziehen = false;
    const amRand = (ev) => document.body.classList.contains("fest") && !document.body.classList.contains("vollbild")
      && panel.offsetParent && Math.abs(ev.clientX - (panel.getBoundingClientRect().left - 8)) <= 8;
    const setze = (b) => document.documentElement.style.setProperty("--panel-b", Math.min(640, Math.max(260, b)) + "px");
    flaeche.addEventListener("pointerdown", (ev) => {
      if (!amRand(ev)) return;
      ziehen = true;
      flaeche.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    flaeche.addEventListener("pointermove", (ev) => {
      if (ziehen) setze(flaeche.getBoundingClientRect().right - ev.clientX - 8);
      flaeche.classList.toggle("zieht", ziehen || !!amRand(ev));
    });
    for (const art of ["pointerup", "pointercancel"]) flaeche.addEventListener(art, () => { if (ziehen) { ziehen = false; window.dispatchEvent(new Event("resize")); } });
    document.addEventListener("keydown", (ev) => {
      if (!ev.altKey || (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") || !panel.contains(document.activeElement)) return;
      ev.preventDefault();
      setze(panel.getBoundingClientRect().width + (ev.key === "ArrowLeft" ? 40 : -40));
      window.dispatchEvent(new Event("resize"));
    });
  }

  function positionen() {
    const oben = baum.scrollTop;
    baum.replaceChildren();
    el("h2", null, baum, FF.t("Positionen"));
    const g = zuletzt && zuletzt.graph;
    if (!g) return;
    // je Stufe ein Baum: aufgeklappte Oberpositionen stehen als Zeile mit Zuklappen über ihren Teilen
    const stufen = new Map();
    for (const k of [...g.knoten].sort((a, b) => a.col - b.col || a.ord - b.ord)) {
      if (k.art === "zwischen") continue;
      if (!stufen.has(k.dim)) stufen.set(k.dim, []);
      stufen.get(k.dim).push(k);
    }
    for (const [d, knoten] of stufen) {
      const D = zuletzt.dim(d);
      stufenKopf(d, D ? D.name : "");
      const pfadVon = (k) => (D && D.map.has(k.id) ? D.pfad(k.id) : [k.id]);
      // Geschwister beieinander: nach dem Platz der ersten Position des jeweiligen Zweigs ordnen
      const rang = new Map();
      knoten.forEach((k, i) => pfadVon(k).forEach((id) => { if (!rang.has(id)) rang.set(id, i); }));
      knoten.sort((a, b) => {
        const x = pfadVon(a), y = pfadVon(b);
        for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return rang.get(x[i]) - rang.get(y[i]);
        return x.length - y.length;
      });
      const da = new Set();
      for (const k of knoten) {
        const pf = pfadVon(k);
        pf.slice(0, -1).forEach((id, tiefe) => {
          if (da.has(id)) return;
          da.add(id);
          const eltern = { dim: d, id, art: "normal", name: D.map.get(id).name };
          const z = el("div", "pos t" + Math.min(tiefe, 4), baum);
          klappe(z, true, eltern);
          const b = el("button", "pos-name pos-eltern", z);
          b.type = "button";
          el("span", "pos-text", b, eltern.name);
          b.title = eltern.name;
          b.addEventListener("click", () => zuletzt.umschalten(eltern));
        });
        zeile(g, k, Math.min(pf.length - 1, 4));
      }
    }
    baum.scrollTop = oben;
  }
  function stufenKopf(d, name) {
    const kopf = el("div", "pos-stufe", baum);
    el("h3", null, kopf, name);
    const t = zuletzt.tiefe(d);
    if (!t || !t.max) return;
    for (const [ic, text, aus, ziel] of [["minus", "{stufe}: eine Ebene weniger", t.tiefe <= 0, t.tiefe > t.voll ? t.voll : t.voll - 1], ["plus", "{stufe}: eine Ebene mehr", t.voll >= t.max, t.voll + 1]]) {
      const b = el("button", "btn icon pos-klein", kopf);
      b.type = "button";
      b.appendChild(FF.icon(ic));
      b.title = FF.t(text, { stufe: name });
      b.setAttribute("aria-label", b.title);
      b.disabled = aus;
      b.addEventListener("click", () => zuletzt.setzeTiefe(d, ziel));
    }
  }
  function klappe(zeile, offen, k) {
    const b = el("button", "btn icon pos-klein", zeile);
    b.type = "button";
    b.appendChild(FF.icon(offen ? "minus-circle" : "plus-circle"));
    b.title = FF.t(offen ? "Zuklappen" : "Aufklappen") + ": " + k.name;
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-expanded", String(offen));
    b.addEventListener("click", () => zuletzt.umschalten(k));
  }
  function zeile(g, k, tiefe) {
    const z = el("div", "pos t" + tiefe, baum);
    if (k.kannAuf) klappe(z, false, k); else el("span", "pos-leer", z);
    const b = el("button", "pos-name", z);
    b.type = "button";
    const punkt = el("span", "pos-farbe", b);
    const balken = document.querySelector(`#diagramme .kn[data-key="${CSS.escape(k.key)}"] rect.balken`);
    if (balken) punkt.appendChild(farbprobe(getComputedStyle(balken).fill));
    el("span", "pos-text", b, k.name);
    el("span", "pos-wert", b, zuletzt.wert(k));
    b.title = k.name;
    b.addEventListener("click", () => zuletzt.waehle(k));
    if (k.col !== g.hub && k.art !== "saldo") {
      const aus = el("button", "btn icon pos-klein pos-aus", z);
      aus.type = "button";
      aus.appendChild(FF.icon("eye-off"));
      aus.title = FF.t("Ausblenden") + ": " + k.name;
      aus.setAttribute("aria-label", aus.title);
      aus.addEventListener("click", () => zuletzt.ausblenden(k));
    }
  }
  /* Farbfeld als SVG: die CSP erlaubt keine style-Attribute */
  function farbprobe(farbe) {
    const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), r = document.createElementNS(ns, "rect");
    s.setAttribute("viewBox", "0 0 10 10");
    for (const [a, v] of [["width", 10], ["height", 10], ["rx", 2], ["fill", farbe]]) r.setAttribute(a, v);
    s.appendChild(r);
    return s;
  }

  FF.rahmen = {
    start: baue,
    /* info: { texte: [Statusangaben], graph, wert(k), waehle(k), ausblenden(k) } */
    stand(info) {
      zuletzt = info;
      status.replaceChildren(...info.texte.filter(Boolean).map((x) => el("span", null, null, x)));
      positionen();
      for (const e of document.querySelectorAll(".unten [data-text], .exportblatt [data-text], #b-positionen [data-text]")) {
        e.textContent = FF.t(e.dataset.text);
        const b = e.closest("button");
        b.title = e.textContent;
        b.setAttribute("aria-label", e.textContent);
      }
      for (const b of unten.children) if (b.dataset.blatt && b.dataset.blatt !== "auswahl") b.disabled = document.body.dataset.ansicht !== "fluss";
    }
  };
})(window.FF = window.FF || {});
