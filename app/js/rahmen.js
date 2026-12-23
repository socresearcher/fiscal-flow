/* Rahmen wie in Büroprogrammen: Positionsbaum links, verstellbare Details, Statusleiste; am Smartphone eine
   Kopfzeile mit Auswahl und
   eine Navigationsleiste unten. Die Daten liefert app.js über FF.rahmen.stand(). */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let zuletzt = null, unten, status, baum, kontext, blatt = "", gedrueckt = () => {};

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
    // Eingeklappt bleibt am Rand ein schmaler Griff stehen: Dort, wo die Leiste war, kommt sie auch wieder
    griff("links", "Positionen", "b-positionen", main);
    griff("rechts", "Details", "b-details", null);
    status = el("div", "statusleiste");
    status.setAttribute("role", "status");
    rumpf.after(status);
    handy();
    breite();
    schublade();
  }
  function griff(seite, text, ziel, vor) {
    const b = el("button", "griff griff-" + seite);
    b.type = "button";
    b.appendChild(FF.icon(seite === "links" ? "chevron-right" : "chevron-left"));
    const s = el("span", null, b);
    s.dataset.text = text;
    s.dataset.titel = text + " einblenden";
    b.addEventListener("click", () => $(ziel).click());
    document.querySelector(".rumpf").insertBefore(b, vor);
  }
  /* Positionsliste: breit und hoch als Spalte, sonst als Schublade, am Smartphone unter dem Diagramm */
  function schublade() {
    const b = $("b-positionen"), K = document.body.classList;
    // Im Vollbild liegt die Liste als Schublade über dem Diagramm
    const spalte = () => K.contains("fest") && !K.contains("vollbild");
    gedrueckt = () => b.setAttribute("aria-pressed", String(spalte() ? !K.contains("ohne-positionen") : K.contains("pos-offen")));
    const zu = () => { K.remove("pos-offen"); gedrueckt(); };
    b.addEventListener("click", () => {
      if (spalte()) { K.toggle("ohne-positionen"); window.dispatchEvent(new Event("resize")); }
      else if (K.contains("band-an")) K.toggle("pos-offen");
      else requestAnimationFrame(() => baum.scrollIntoView());
      gedrueckt();
    });
    document.addEventListener("pointerdown", (ev) => { if (K.contains("pos-offen") && !ev.target.closest(".positionen, #b-positionen")) zu(); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && K.contains("pos-offen")) zu(); });
    baum.addEventListener("click", (ev) => { if (ev.target.closest(".pos-zu")) { if (spalte()) b.click(); else zu(); } });
    gedrueckt();
  }

  /* Smartphone: oben steht, was gezeigt wird, unten wohin man wechseln kann. Die Blätter lösen vorhandene Knöpfe aus. */
  function handy() {
    const nav = document.querySelector(".ansichten");
    kontext = el("div", "kontext");
    nav.prepend(kontext);
    // Das Land ist in jeder Ansicht direkt wählbar; das Feld spiegelt die Auswahl im Menü
    const land = el("select", "kontext-land", kontext);
    land.addEventListener("change", () => { $("w-land").value = land.value; $("w-land").dispatchEvent(new Event("change")); });
    const wahl = el("button", "btn kontext-wahl", kontext);
    wahl.type = "button";
    wahl.setAttribute("aria-haspopup", "true");
    el("span", "kontext-text", wahl);
    wahl.appendChild(FF.icon("regler"));
    wahl.addEventListener("click", () => zeigeBlatt("menue"));
    knopf("search", "Suchen", kontext, () => {
      if (document.body.dataset.ansicht !== "fluss") ansicht("fluss");
      if (blatt !== "suche") zeigeBlatt("suche");
      $("w-suche").focus();
    }).classList.add("icon");

    unten = el("nav", "unten", document.body);
    for (const [v, ic, text] of [["fluss", "flows", "Flüsse"], ["zeit", "chart", "Verlauf"], ["welt", "globus", "Karte"]]) {
      const b = knopf(ic, text, unten, () => { if (blatt) zeigeBlatt(blatt); ansicht(v); });
      b.dataset.v = v;
    }
    for (const [name, ic, text] of [["ansichten", "layers", "Ansichten"], ["menue", "regler", "Menü"]]) {
      const b = knopf(ic, text, unten, () => zeigeBlatt(name));
      b.dataset.blatt = name;
      b.setAttribute("aria-expanded", "false");
    }
    el("div", "blatt blatt-ansichten", document.body);

    // Befehle im Menüblatt schließen es; Auswahlfelder und Zoom lassen es offen
    document.querySelector(".band").addEventListener("click", (ev) => {
      if (blatt === "menue" && ev.target.closest(".g-darstellung .btn, .g-fenster .zelle-r > .btn, .g-export .btn, .g-allgemein .btn")) zeigeBlatt(blatt);
    });
    $("suche-liste").addEventListener("click", () => { if (blatt === "suche") zeigeBlatt(blatt); });
    document.addEventListener("pointerdown", (ev) => { if (blatt && !ev.target.closest(".unten, .blatt, .band, .suche, .kontext")) zeigeBlatt(blatt); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && blatt) zeigeBlatt(blatt); });
  }
  function ansicht(v) {
    const b = document.querySelector(`#s-ansicht [data-v="${v}"]`);
    if (b) b.click();
    FF.rahmen.roller().scrollTo(0, 0);
  }
  /* Kopfzeile und Leiste dem aktuellen Stand angleichen */
  function angleichen() {
    const gewaehlt = (id) => { const b = $(id).querySelector('[aria-checked="true"]'); return b ? b.textContent.trim() : ""; };
    const v = document.body.dataset.ansicht, land = kontext.querySelector(".kontext-land");
    land.replaceChildren(...[...$("w-land").children].map((x) => x.cloneNode(true)));
    land.value = $("w-land").value;
    land.setAttribute("aria-label", FF.t("Land"));
    const teile = [$("s-bereich").hidden ? "" : gewaehlt("s-bereich"), $("f-jahr").hidden ? "" : $("w-jahr").value].filter(Boolean);
    kontext.querySelector(".kontext-text").textContent = teile.join(" · ") || FF.t("Auswahl");
    const blattA = document.querySelector(".blatt-ansichten");
    for (const q of document.querySelectorAll("#s-ansicht button")) {
      let b = blattA.querySelector(`[data-v="${q.dataset.v}"]`);
      if (!b) {
        b = el("button", "btn", blattA);
        b.type = "button";
        b.dataset.v = q.dataset.v;
        b.addEventListener("click", () => { zeigeBlatt(blatt); ansicht(q.dataset.v); });
      }
      b.replaceChildren(...[...q.childNodes].map((n) => n.cloneNode(true)));
      b.setAttribute("aria-pressed", String(q.dataset.v === v));
    }
    const haupt = ["fluss", "zeit", "welt"].includes(v);
    for (const b of unten.children) {
      if (b.dataset.v) { if (b.dataset.v === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
      else if (b.dataset.blatt === "ansichten") b.classList.toggle("hier", !haupt);
    }
    for (const e of document.querySelectorAll(".unten [data-text], .kontext [data-text]")) {
      e.textContent = FF.t(e.dataset.text);
      const b = e.closest("button");
      b.title = e.textContent;
      b.setAttribute("aria-label", e.textContent);
    }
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
    const titel = el("div", "pos-titel", baum);
    el("h2", null, titel, FF.t("Positionen"));
    const zu = el("button", "btn icon pos-klein pos-zu", titel);
    zu.type = "button";
    zu.appendChild(FF.icon("chevron-left"));
    zu.title = FF.t("Positionen ausblenden");
    zu.setAttribute("aria-label", zu.title);
    const g = zuletzt && zuletzt.graph;
    if (!g) return;
    // Reihenfolge und Bestand aus dem Graphen ohne Ausblendungen: Ausgeblendetes bleibt an seinem Platz, nur blass
    const voll = zuletzt.voll && !zuletzt.voll.fehler ? zuletzt.voll : g, sichtbar = new Map(g.knoten.map((k) => [k.key, k])), im = new Set(voll.knoten.map((k) => k.key));
    const alle = voll === g ? g.knoten : voll.knoten.filter((k) => k.art !== "saldo" || sichtbar.has(k.key)).map((k) => (sichtbar.has(k.key) ? Object.assign({}, sichtbar.get(k.key), { col: k.col, ord: k.ord }) : k))
      .concat(g.knoten.filter((k) => !im.has(k.key)));
    // je Stufe ein Baum: aufgeklappte Oberpositionen stehen als Zeile mit Zuklappen über ihren Teilen
    const stufen = new Map();
    for (const k of [...alle].sort((a, b) => a.col - b.col || a.ord - b.ord)) {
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
        zeile(g, k, Math.min(pf.length - 1, 4), !sichtbar.has(k.key));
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
  function zeile(g, k, tiefe, fehlt) {
    const z = el("div", "pos t" + tiefe + (fehlt ? " aus" : ""), baum), weg = fehlt && zuletzt.istAus(k);
    if (k.kannAuf && !fehlt) klappe(z, false, k); else el("span", "pos-leer", z);
    const b = el("button", "pos-name", z);
    b.type = "button";
    const punkt = el("span", "pos-farbe", b);
    const balken = document.querySelector(`#diagramme .kn[data-key="${CSS.escape(k.key)}"] rect.balken`);
    if (balken) punkt.appendChild(farbprobe(getComputedStyle(balken).fill));
    el("span", "pos-text", b, k.name);
    el("span", "pos-wert", b, zuletzt.wert(k));
    b.title = weg ? FF.t("Wieder einblenden") + ": " + k.name : k.name;
    if (fehlt && !weg) b.disabled = true; // ohne eigene Ausblendung kein Fluss mehr übrig
    b.addEventListener("click", () => (weg ? zuletzt.einblenden(k) : zuletzt.waehle(k)));
    if (k.col !== g.hub && k.art !== "saldo" && (!fehlt || weg)) {
      const aus = el("button", "btn icon pos-klein pos-aus", z);
      aus.type = "button";
      aus.appendChild(FF.icon(weg ? "eye-off" : "eye"));
      aus.title = FF.t(weg ? "Wieder einblenden" : "Ausblenden") + ": " + k.name;
      aus.setAttribute("aria-label", aus.title);
      aus.addEventListener("click", () => (weg ? zuletzt.einblenden(k) : zuletzt.ausblenden(k)));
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
    /* Was rollt: in der festen Arbeitsfläche der Inhalt, sonst die Seite */
    roller: () => (document.body.classList.contains("fest") ? document.getElementById("inhalt") : window),
    start: baue,
    kontext: angleichen,
    schalter: () => gedrueckt(),
    /* info: { texte: [Statusangaben], graph, wert(k), waehle(k), ausblenden(k) } */
    stand(info) {
      zuletzt = info;
      status.replaceChildren(...info.texte.filter(Boolean).map((x) => el("span", null, null, x)));
      positionen();
      gedrueckt();
    }
  };
})(window.FF = window.FF || {});
