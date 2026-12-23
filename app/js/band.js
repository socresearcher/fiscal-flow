/* Menüband: Die Ansichten sind die Register, darunter liegt genau ein Band mit benannten Gruppen in fester
   Reihenfolge. Die vorhandenen Bedienelemente ziehen einmal samt Ereignissen ein; am Smartphone ist dasselbe
   Band das Blatt „Menü“ (nur das Stylesheet ändert sich). */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const breit = matchMedia("(min-width: 701px) and (min-height: 521px)");
  const hoch = matchMedia("(min-width: 1001px) and (min-height: 600px)");
  // Gruppe, Beschriftung, Inhalt
  const GRUPPEN = [
    ["auswahl", "Auswahl", ["w-land", "s-bereich", "b-kombi"]],
    ["zeit", "Zeitraum", ["f-jahr", "f-vgl", "f-von", "f-bis"]],
    ["inhalt", "Inhalt", ["f-kette", "f-zeitdim", "band-eigen"]],
    ["darstellung", "Darstellung", ["f-einheit", "f-faerbung", "b-tabelle", "b-ebenen", "b-szenarien", "s-simfarbe", "b-zuruecksetzen"]],
    ["fenster", "Fenster", ["b-positionen", "b-details", "b-legende", "zoomleiste", "b-vollbild"]],
    ["export", "Export", ["x-csv", "x-svg", "x-png"]],
    ["allgemein", "Allgemein", ["m-zurueck", "m-vor", "m-teilen", "m-thema", "m-sprache", "m-hilfe"]]
  ];
  // wirken nur in der Flussansicht
  const NUR_FLUSS = ["b-tabelle", "b-ebenen", "b-szenarien", "s-simfarbe", "b-zuruecksetzen", "b-positionen", "b-details",
    "b-legende", "zoomleiste", "b-vollbild"];
  // wirken überall, wo Diagramme mit eigenen Datenreihen stehen
  const NUR_BILD = ["x-csv", "x-svg", "x-png"], BILD_ANSICHTEN = ["fluss", "zeit", "planung", "umwelt"];
  let band, eigen;

  function el(tag, klasse, eltern) {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (eltern) eltern.appendChild(e);
    return e;
  }
  function knopf(id, ic, text, titel) {
    const b = el("button", "btn");
    b.type = "button";
    b.id = id;
    b.appendChild(FF.icon(ic));
    const s = el("span", null, b);
    s.dataset.text = text;
    if (titel) s.dataset.titel = titel;
    return b;
  }
  function baue() {
    band = el("div", "band");
    band.setAttribute("role", "toolbar");
    const neu = {
      "b-positionen": knopf("b-positionen", "seitenleiste", "Positionen"),
      "x-csv": knopf("x-csv", "table", "CSV", "CSV (Werte)"), "x-svg": knopf("x-svg", "flows", "SVG", "SVG (Diagramm)"),
      "x-png": knopf("x-png", "bild", "PNG", "PNG (Bild)")
    };
    neu["b-positionen"].classList.add("spiegel");
    // Am Smartphone ist die Kopfzeile zu schmal: diese Knöpfe lösen die dortigen aus
    for (const [id, ic, text, ziel] of [["m-zurueck", "undo", "Rückgängig", "b-zurueck"], ["m-vor", "redo", "Wiederholen", "b-vor"],
      ["m-teilen", "link", "Link kopieren", "b-teilen"], ["m-thema", "moon", "Hell oder dunkel", "b-thema"],
      ["m-sprache", "globus", "Deutsch / English", "b-sprache"], ["m-hilfe", "help", "Anleitung", "b-hilfe"]]) {
      neu[id] = knopf(id, ic, text);
      neu[id].addEventListener("click", () => $(ziel).click());
    }
    const stufe = $("w-zeitdim").closest("label");
    stufe.id = "f-zeitdim";
    eigen = el("div", "band-eigen");
    eigen.id = neu["band-eigen"] = "band-eigen";
    neu["band-eigen"] = eigen;
    for (const [id, name, teile] of GRUPPEN) {
      const g = el("div", "band-gruppe g-" + id, band);
      g.setAttribute("role", "group");
      const inhalt = el("div", "gruppe-inhalt", g);
      for (const t of teile) {
        const e = neu[t] || $(t);
        if (!e) continue;
        if (NUR_FLUSS.includes(t)) e.classList.add("nur-fluss");
        if (NUR_BILD.includes(t)) e.classList.add("nur-bild");
        inhalt.appendChild(e);
      }
      el("span", "gruppe-name", g).dataset.text = name;
    }
    document.querySelector(".ansichten").after(band);
    // Die Suche gehört zur Titelzeile
    document.querySelector(".kopf-rechts").before(document.querySelector(".suche"));
    // Doppelklick auf eine Ansicht oder Strg + F1 klappt das Band ein
    const einklappen = () => { document.body.classList.toggle("band-zu"); window.dispatchEvent(new Event("resize")); };
    const ansichten = $("s-ansicht");
    ansichten.addEventListener("dblclick", einklappen);
    ansichten.addEventListener("click", (ev) => { if (ev.detail < 2 && document.body.classList.contains("band-zu")) einklappen(); });
    document.addEventListener("keydown", (ev) => { if (ev.ctrlKey && ev.key === "F1") { ev.preventDefault(); einklappen(); } });
  }
  function ordne() {
    document.body.classList.toggle("band-an", breit.matches);
    document.body.classList.toggle("fest", breit.matches && hoch.matches);
    document.body.classList.remove("pos-offen");
    const fuss = document.querySelector(".fuss");
    if (breit.matches && hoch.matches) $("inhalt").appendChild(fuss); else $("meldung").after(fuss);
  }
  /* Gruppen ohne wirksames Bedienelement verschwinden, die übrigen behalten ihre Reihenfolge */
  function gruppen() {
    for (const g of band.querySelectorAll(".band-gruppe")) {
      g.hidden = ![...g.firstChild.children].some((e) => !e.hidden && getComputedStyle(e).display !== "none" && (e !== eigen || e.firstChild));
    }
  }
  function bildknoepfe() {
    const ansicht = document.body.dataset.ansicht;
    $("x-csv").disabled = !BILD_ANSICHTEN.includes(ansicht);
    $("x-svg").disabled = $("x-png").disabled = !BILD_ANSICHTEN.includes(ansicht) || !FF.band.bilder().length;
  }
  function texte() {
    for (const e of document.querySelectorAll("[data-text]")) {
      e.textContent = FF.t(e.dataset.text);
      const b = e.closest("button");
      if (b) { b.title = FF.t(e.dataset.titel || e.dataset.text); b.setAttribute("aria-label", b.title); }
    }
    band.setAttribute("aria-label", FF.t("Menüband"));
    for (const g of band.querySelectorAll(".band-gruppe")) g.setAttribute("aria-label", g.lastChild.textContent);
  }
  FF.band = {
    start(neuZeichnen) {
      baue();
      ordne();
      for (const m of [breit, hoch]) m.addEventListener("change", () => { ordne(); neuZeichnen(); });
    },
    /* Auswahlfelder von Karte, Kette und Klima stehen in der Gruppe „Inhalt“ */
    felder(leiste) { eigen.replaceChildren(leiste); gruppen(); queueMicrotask(bildknoepfe); },
    /* Von app.js gesetzt: die Diagramme der gezeigten Ansicht */
    bilder: () => [],
    stand(ansicht, fehlt) {
      if (document.body.dataset.ansicht !== ansicht || fehlt) eigen.replaceChildren();
      document.body.dataset.ansicht = ansicht;
      texte();
      document.body.classList.toggle("ohne-bild", !BILD_ANSICHTEN.includes(ansicht));
      queueMicrotask(() => { bildknoepfe(); gruppen(); }); // erst wenn die Ansicht fertig aufgebaut ist
    }
  };
})(window.FF = window.FF || {});
