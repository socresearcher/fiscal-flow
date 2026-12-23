/* Menüband: Die Ansichten sind die Register, darunter liegt genau ein Band mit benannten Gruppen in fester
   Reihenfolge. Die vorhandenen Bedienelemente ziehen einmal samt Ereignissen ein; am Smartphone ist dasselbe
   Band das Blatt „Menü“ (nur das Stylesheet ändert sich). */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const breit = matchMedia("(min-width: 701px) and (min-height: 521px)");
  const hoch = matchMedia("(min-width: 1001px) and (min-height: 600px)");
  // Gruppe, Beschriftung, Inhalt. ["Titel", …] ist eine Zelle: ihr Titel steht wie bei den Auswahlfeldern über den Knöpfen
  const GRUPPEN = [
    ["auswahl", "Auswahl", [["Land", "w-land"], ["Bereich", "s-bereich", "b-kombi"]]],
    ["zeit", "Zeitraum", ["f-jahr", "f-vgl", "f-von", "f-bis"]],
    ["inhalt", "Inhalt", ["f-kette", "f-zeitdim", "band-eigen"]],
    ["darstellung", "Darstellung", ["f-einheit", "f-faerbung", ["Werkzeuge", "b-tabelle", "b-ebenen", "b-szenarien"], ["Farben der Simulation", "s-simfarbe"]]],
    ["fenster", "Fenster", [["Ein- und ausblenden", "b-positionen", "b-details", "b-legende"], ["Zoom", "zoomleiste"]]],
    ["export", "Export", [["Export", "x-csv", "x-svg", "x-png"]]],
    ["allgemein", "Allgemein", ["m-zurueck", "m-rueck", "m-vor", "m-zuruecksetzen", "m-vollbild", "m-neustart", "m-teilen", "m-thema", "m-sprache", "m-hilfe"]]
  ];
  // wirken nur in der Flussansicht
  const NUR_FLUSS = ["b-tabelle", "b-ebenen", "b-szenarien", "s-simfarbe", "b-positionen", "b-details",
    "b-legende", "zoomleiste"];
  // wirken überall, wo Diagramme mit eigenen Datenreihen stehen
  const NUR_BILD = ["x-csv", "x-svg", "x-png"], BILD_ANSICHTEN = ["fluss", "zeit", "planung", "umwelt", "welt", "laender"];
  // Menüblatt des Smartphones: Knopf, Symbol, Text, Vorbild in Kopfzeile oder Ansichtsleiste
  const MENUE = [["m-zurueck", "zurueck", "Zurück", "b-zurueck"], ["m-rueck", "undo", "Rückgängig", "b-rueck"], ["m-vor", "redo", "Wiederholen", "b-vor"],
    ["m-zuruecksetzen", "reset", "Zurücksetzen", "b-zuruecksetzen"], ["m-vollbild", "vollbild", "Vollbild", "b-vollbild"], ["m-neustart", "neustart", "Neustart", "b-neustart"],
    ["m-teilen", "link", "Link kopieren", "b-teilen"], ["m-thema", "moon", "Hell oder dunkel", "b-thema"],
    ["m-sprache", "globus", "Deutsch / English", "b-sprache"], ["m-hilfe", "help", "Anleitung", "b-hilfe"]];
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
    for (const [id, ic, text, ziel] of MENUE) {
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
      const stelle = (t, box) => {
        const e = neu[t] || $(t);
        if (!e) return;
        if (NUR_FLUSS.includes(t)) e.classList.add("nur-fluss");
        if (NUR_BILD.includes(t)) e.classList.add("nur-bild");
        box.appendChild(e);
      };
      for (const t of teile) {
        if (!Array.isArray(t)) { stelle(t, inhalt); continue; }
        const zelle = el("div", "zelle", inhalt);
        el("span", "zelle-l", zelle).dataset.text = t[0];
        const reihe = el("div", "zelle-r", zelle);
        for (const x of t.slice(1)) stelle(x, reihe);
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
    aktionen();
    const fuss = document.querySelector(".fuss");
    if (breit.matches && hoch.matches) $("inhalt").appendChild(fuss); else $("meldung").after(fuss);
  }
  /* Gruppen ohne wirksames Bedienelement verschwinden, die übrigen behalten ihre Reihenfolge */
  function gruppen() {
    const da = (e) => !e.hidden && getComputedStyle(e).display !== "none" && (e !== eigen || e.firstChild);
    // von innen nach außen; erst alles aufdecken, sonst gilt Verdecktes als leer
    const hoehlen = [...band.querySelectorAll(".zelle, .band-gruppe")];
    for (const x of hoehlen) x.hidden = false;
    for (const z of band.querySelectorAll(".zelle")) z.hidden = ![...z.lastChild.children].some(da);
    for (const g of band.querySelectorAll(".band-gruppe")) g.hidden = ![...g.firstChild.children].some((e) => (e.classList.contains("zelle") ? !e.hidden : da(e)));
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
  /* Zurücksetzen, Vollbild usw. stehen in der Ansichtsleiste; am Smartphone in der Kopfzeile, weil dort die Auswahl die
     Leiste füllt. Im Vollbild ist die Kopfzeile weg, dann immer in der Leiste. */
  let voll = false;
  function aktionen() {
    if (breit.matches || voll) document.querySelector(".ansichten").appendChild($("nav-aktionen"));
    else document.querySelector(".kopf-rechts").prepend($("b-zurueck"), $("nav-aktionen"));
    if (breit.matches || voll) $("s-ansicht").before($("b-zurueck"));
  }
  FF.band = {
    /* Die Knöpfe im Menü des Smartphones sind gesperrt, wenn es ihre Vorbilder sind */
    spiegeln() { for (const [id, , , ziel] of MENUE) $(id).disabled = $(ziel).disabled; },
    ordneAktionen(an) { voll = an; aktionen(); },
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
