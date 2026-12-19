/* Einheitliches Symbolset (24er-Raster, teils nach Lucide/Feather, siehe THIRD-PARTY-NOTICES.md; Strich 2 px, runde Enden).
   FF.icon("sun") liefert ein <svg>; Platzhalter <span data-ic="sun"></span> im HTML werden beim Start ersetzt. */
(function (FF) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  // [Pfade, gefüllt?]
  const P = {
    sun: [["M12 2v2", "M12 20v2", "M4.9 4.9l1.4 1.4", "M17.7 17.7l1.4 1.4", "M2 12h2", "M20 12h2", "M4.9 19.1l1.4-1.4", "M17.7 6.3l1.4-1.4", "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"]],
    moon: [["M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"]],
    link: [["M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2", "M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"]],
    check: [["M5 12.5l4.5 4.5L19 7.5"]],
    play: [["M8 5.5v13l10.5-6.5z"], true],
    pause: [["M7.5 5h3v14h-3z", "M13.5 5h3v14h-3z"], true],
    plus: [["M12 5v14", "M5 12h14"]],
    minus: [["M5 12h14"]],
    "zoom-in": [["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "M20.5 20.5l-4.5-4.5", "M11 8v6", "M8 11h6"]],
    "zoom-out": [["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "M20.5 20.5l-4.5-4.5", "M8 11h6"]],
    fit: [["M4 9V4h5", "M15 4h5v5", "M20 15v5h-5", "M9 20H4v-5"]],
    table: [["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M3 10h18", "M3 15h18", "M9 10v10"]],
    layers: [["M12 3l9 5-9 5-9-5z", "M3 13l9 5 9-5", "M3 17.5l9 5 9-5"]],
    reset: [["M3.5 12a8.5 8.5 0 1 0 2.7-6.2", "M3 4v5h5"]],
    undo: [["M9 14L4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"]],
    redo: [["M15 14l5-5-5-5", "M20 9H9.5a5.5 5.5 0 0 0 0 11H13"]],
    search: [["M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "M20.5 20.5l-4.5-4.5"]],
    x: [["M6 6l12 12", "M18 6L6 18"]],
    "plus-circle": [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M12 8v8", "M8 12h8"]],
    "minus-circle": [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M8 12h8"]],
    fokus: [["M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z", "M12 2v4", "M12 18v4", "M2 12h4", "M18 12h4", "M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"]],
    "eye-off": [["M3 3l18 18", "M10.6 6.1A9.6 9.6 0 0 1 12 6c5.5 0 9 6 9 6a15.8 15.8 0 0 1-3.1 3.7", "M6.6 6.7C4.2 8.3 3 12 3 12s3.5 6 9 6a8.9 8.9 0 0 0 4.3-1.1", "M9.9 9.9a3 3 0 0 0 4.2 4.2"]],
    eye: [["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"]],
    merge: [["M5 4l7 8 7-8", "M12 12v8"]],
    split: [["M12 4v8", "M12 12l-7 8", "M12 12l7 8"]],
    info: [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M12 11v5", "M12 7.5v.5"]],
    help: [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6", "M12 16.8v.4"]],
    globus: [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M3 12h18", "M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"]],
    bruecke: [["M3 17V8", "M21 17V8", "M3 10c3 5 15 5 18 0", "M2 17h20", "M9 13.3V17", "M15 13.3V17"]],
    flows: [["M3 5c7.5 0 9 7 18 7", "M3 12h18", "M3 19c7.5 0 9-7 18-7"]],
    chart: [["M3 3v18h18", "M7 15l4-4 3 3 5-6"]],
    book: [["M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z", "M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5", "M8 7h8"]],
    landmark: [["M3 21h18", "M4 10h16", "M12 3l8 5H4z", "M6 10v8", "M10 10v8", "M14 10v8", "M18 10v8"]],
    fabrik: [["M3 21h18", "M4 21V11l5 3v-3l5 3V4h5v17", "M8 17.5h2", "M14 17.5h2"]],
    umbrella: [["M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z", "M12 12v6a2 2 0 0 0 4 0"]],
    extern: [["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"]],
    "chevron-down": [["M6 9l6 6 6-6"]],
    pfad: [["M4 12h16", "M15 7l5 5-5 5"]],
    kalender: [["M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "M3 10h18", "M8 3v4", "M16 3v4"]],
    vergleich: [["M8 4v16", "M16 4v16", "M4 8h4", "M16 16h4"]],
    farbe: [["M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4 0-.8.6-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z", "M8 11h.01", "M10.5 7.5h.01", "M15 8h.01"]],
    einheit: [["M5 19L19 5", "M8.5 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z", "M18.5 17a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"]],
    regler: [["M3 6h11", "M18 6h3", "M3 12h5", "M12 12h9", "M3 18h13", "M20 18h1", "M16 4v4", "M10 10v4", "M18 16v4"]],
    vollbild: [["M4 9V4h5", "M15 4h5v5", "M20 15v5h-5", "M9 20H4v-5", "M4 4l5.5 5.5", "M20 4l-5.5 5.5", "M20 20l-5.5-5.5", "M4 20l5.5-5.5"]],
    "vollbild-aus": [["M9 4v5H4", "M20 9h-5V4", "M15 20v-5h5", "M4 15h5v5"]],
    seitenleiste: [["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M15 4v16", "M17.5 8h1", "M17.5 11h1"]],
    legende: [["M4 6h3", "M4 12h3", "M4 18h3", "M10 6h10", "M10 12h10", "M10 18h10"]],
    hand: [["M8 13V5.5a1.5 1.5 0 0 1 3 0V11", "M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6", "M14 10.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L3.3 14a1.5 1.5 0 0 1 2.4-1.8L8 14.5"]],
  };

  function icon(name, cls) {
    const def = P[name];
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ic" + (cls ? " " + cls : ""));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    if (!def) return svg;
    for (const d of def[0]) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      if (def[1]) p.setAttribute("class", "gefuellt");
      svg.appendChild(p);
    }
    return svg;
  }
  function einsetzen(wurzel) {
    for (const s of (wurzel || document).querySelectorAll("[data-ic]")) {
      const i = icon(s.getAttribute("data-ic"), s.getAttribute("data-ic-klasse"));
      s.replaceWith(i);
    }
  }
  /* Pfade für eigene SVG-Zeichnungen (z. B. im Diagramm) */
  function pfade(name) { return P[name] ? P[name][0] : []; }

  FF.icon = icon;
  FF.icons = { einsetzen, pfade, namen: Object.keys(P) };
})(window.FF = window.FF || {});
