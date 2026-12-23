/* Befehlsverzeichnis: welche Aktionen die Suche kennt. Jede Aktion löst den vorhandenen Knopf aus, damit
   Zustand und Sperren nur an einer Stelle gepflegt werden. */
(function (FF) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // Knopf-ID → Symbol
  const KNOEPFE = { "x-csv": "table", "x-svg": "flows", "x-png": "bild", "b-tabelle": "table", "b-ebenen": "layers",
    "b-zurueck": "zurueck", "b-rueck": "undo", "b-vor": "redo", "b-neustart": "neustart", "b-zuruecksetzen": "reset", "b-details": "seitenleiste", "b-legende": "legende", "b-vollbild": "vollbild",
    "b-positionen": "seitenleiste", "b-teilen": "link", "b-thema": "moon", "b-sprache": "globus", "b-hilfe": "help" };
  FF.befehle = {
    liste() {
      const aus = [...document.querySelectorAll("#s-ansicht button")].map((b) => ({ name: b.textContent.trim(), art: "Ansicht", ic: "flows", fn: () => b.click() }));
      for (const [id, ic] of Object.entries(KNOEPFE)) {
        const b = $(id);
        if (b && !b.disabled) aus.push({ name: b.getAttribute("aria-label") || b.textContent.trim(), art: "Befehl", ic, fn: () => b.click() });
      }
      const land = $("w-land");
      for (const o of land.options) aus.push({ name: o.textContent, art: "Land", ic: "globus", fn: () => { land.value = o.value; land.dispatchEvent(new Event("change")); } });
      return aus;
    }
  };
})(window.FF = window.FF || {});
