/* Menüband (ab 701 × 521 px): ordnet die vorhandenen Bedienelemente in Register. Nichts wird neu gebaut, die
   Elemente samt Ereignissen ziehen nur um – und auf kleinen Geräten wieder zurück. */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const breit = matchMedia("(min-width: 701px) and (min-height: 521px)");
  const hoch = matchMedia("(min-width: 1101px) and (min-height: 700px)");
  // Register → Gruppen; „*“ = Gruppe nur in der Flussansicht
  const REGISTER = [
    ["start", "Start", [["w-land", "s-bereich", "b-kombi"], ["f-kette", "f-jahr"]]],
    ["darstellung", "Darstellung", [["f-vgl", "f-einheit", "f-faerbung"], ["*", "b-tabelle", "b-ebenen", "b-szenarien", "s-simfarbe", "b-zuruecksetzen"]]],
    ["daten", "Daten", [["*", "x-csv", "x-svg", "x-png"], ["x-quellen"]]],
    ["karte", "Karte", [[]]]
  ];
  const FEST = ["zoomleiste", "b-details", "b-legende", "b-vollbild"];
  const platz = new Map();
  let band, neu, heim, aktiv = "start";

  function el(tag, klasse, eltern) {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (eltern) eltern.appendChild(e);
    return e;
  }
  function knopf(id, ic, text) {
    const b = el("button", "btn");
    b.type = "button";
    b.id = id;
    b.appendChild(FF.icon(ic));
    el("span", null, b).dataset.text = text;
    return b;
  }
  function baue() {
    band = el("div", "band");
    const kopf = el("div", "band-kopf", band);
    const reiter = el("div", "band-register", kopf);
    reiter.setAttribute("role", "tablist");
    el("div", "band-fest nur-fluss", kopf);
    neu = { "x-csv": knopf("x-csv", "table", "CSV (Werte)"), "x-svg": knopf("x-svg", "flows", "SVG (Diagramm)"),
      "x-png": knopf("x-png", "bild", "PNG (Bild)"), "x-quellen": knopf("x-quellen", "book", "Quellen") };
    for (const [id, name, gruppen] of REGISTER) {
      const r = el("button", "seg-b", reiter);
      r.type = "button";
      r.id = "r-" + id;
      r.setAttribute("role", "tab");
      r.dataset.text = name;
      r.addEventListener("click", () => zeige(id));
      const zeile = el("div", "band-zeile", band);
      zeile.id = "z-" + id;
      zeile.setAttribute("role", "tabpanel");
      zeile.setAttribute("aria-labelledby", r.id);
      for (const g of gruppen) el("div", "band-gruppe" + (g[0] === "*" ? " nur-fluss" : ""), zeile);
    }
    document.querySelector(".ansichten").before(band);
    // Pfeiltasten wechseln das Register; Doppelklick oder Strg + F1 klappt das Band ein
    const einklappen = () => { document.body.classList.toggle("band-zu"); window.dispatchEvent(new Event("resize")); };
    reiter.addEventListener("dblclick", einklappen);
    reiter.addEventListener("click", () => { if (document.body.classList.contains("band-zu")) einklappen(); });
    reiter.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      const r = [...reiter.children].filter((x) => !x.hidden);
      const ziel = r[(r.indexOf(ev.target) + (ev.key === "ArrowRight" ? 1 : r.length - 1)) % r.length];
      if (!ziel) return;
      ev.preventDefault();
      ev.stopPropagation();
      ziel.click();
      ziel.focus();
    });
    document.addEventListener("keydown", (ev) => { if (ev.ctrlKey && ev.key === "F1" && !band.hidden) { ev.preventDefault(); einklappen(); } });
    // Die neuen Knöpfe müssen immer im Dokument stehen, auch wenn das Band am Smartphone verborgen ist
    for (const [id, , gruppen] of REGISTER) gruppen.forEach((g, i) => g.filter((x) => neu[x]).forEach((x) => ziehe(x, $("z-" + id).children[i])));
    zeige(aktiv);
  }
  function zeige(id) {
    aktiv = id;
    for (const [r] of REGISTER) {
      $("r-" + r).setAttribute("aria-selected", String(r === id));
      $("z-" + r).hidden = r !== id;
    }
  }
  function ziehe(id, ziel) {
    const e = typeof id === "string" ? (neu[id] || $(id) || document.querySelector(id)) : id;
    if (!e) return;
    if (e.parentNode && !neu[id] && !platz.has(e)) { const m = document.createComment("platz"); e.before(m); platz.set(e, m); }
    ziel.appendChild(e);
  }
  function ordne() {
    const an = breit.matches;
    document.body.classList.toggle("band-an", an);
    document.body.classList.toggle("fest", hoch.matches);
    band.hidden = !an;
    if (an) {
      for (const [id, , gruppen] of REGISTER) gruppen.forEach((g, i) => g.filter((x) => x !== "*").forEach((x) => ziehe(x, $("z-" + id).children[i])));
      FEST.forEach((x) => ziehe(x, band.querySelector(".band-fest")));
      const suche = document.querySelector(".suche");
      ziehe(suche, document.querySelector(".kopfzeile"));
      document.querySelector(".kopf-rechts").before(suche);
    } else for (const [e, m] of platz) m.after(e);
    if (!an && heim) { const leiste = $("z-karte").firstElementChild.firstElementChild; if (leiste) heim.prepend(leiste); }
    const fuss = document.querySelector(".fuss");
    if (fuss) { if (hoch.matches) ziehe(fuss, $("inhalt")); else if (platz.has(fuss)) platz.get(fuss).after(fuss); }
  }
  function texte() {
    for (const e of document.querySelectorAll("[data-text]")) {
      e.textContent = FF.t(e.dataset.text);
      const b = e.closest("button");
      if (b) { b.title = e.textContent; b.setAttribute("aria-label", e.textContent); }
    }
  }
  FF.band = {
    start(neuZeichnen) {
      baue();
      ordne();
      for (const m of [breit, hoch]) m.addEventListener("change", () => { ordne(); neuZeichnen(); });
    },
    /* Auswahlfelder von Karte, Kette und Klima: ein eigenes Register, nur in der jeweiligen Ansicht */
    felder(leiste) {
      if (!breit.matches) return;
      heim = leiste.parentNode;
      $("z-karte").firstElementChild.replaceChildren(leiste);
    },
    stand(ansicht, tabelle, fehlt) {
      const eigene = !fehlt && { welt: "Karte", kette: "Kette", umwelt: "Klima" }[ansicht];
      const vorher = document.body.dataset.ansicht;
      document.body.dataset.ansicht = ansicht;
      $("r-karte").hidden = !eigene;
      if (eigene) $("r-karte").dataset.text = eigene;
      if (eigene && vorher !== ansicht) zeige("karte");
      else if (!eigene && aktiv === "karte") zeige("start");
      texte();
      $("x-csv").disabled = ansicht !== "fluss";
      $("x-svg").disabled = $("x-png").disabled = ansicht !== "fluss" || tabelle;
    }
  };
})(window.FF = window.FF || {});
