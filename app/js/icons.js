/* Einheitliches Symbolset (24er-Raster, teils nach Lucide/Feather, siehe THIRD-PARTY-NOTICES.md; Strich 2 px, runde Enden).
   FF.icon("sun") liefert ein <svg>; Platzhalter <span data-ic="sun"></span> im HTML werden beim Start ersetzt. */
(function (FF) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  // Getönte Flächen unter den Linien (zweifarbige Symbole, selbst gezeichnet)
  const KREIS = "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", LUPE = "M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z";
  const AKZENT = {
    globus: [KREIS], help: [KREIS], info: [KREIS], search: [LUPE], "zoom-in": [LUPE], "zoom-out": [LUPE],
    landmark: ["M12 3l8 5H4z"], fabrik: ["M3 21V11l6 3.5V11l6 3.5V6h6v15z"], umbrella: ["M3 12a9 9 0 0 1 18 0z"], merge: ["M5 4h14l-7 8z"],
    table: ["M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4H3z"], layers: ["M12 3l9 5-9 5-9-5z"], flows: ["M3 5c7.5 0 9 7 18 7-9 0-10.5 7-18 7z"],
    chart: ["M7 18v-3l4-4 3 3 5-6v10z"], book: ["M6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5v-14A2.5 2.5 0 0 1 6.5 3z"],
    bruecke: ["M3 10c3 5 15 5 18 0v7H3z"], seitenleiste: ["M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4z"], legende: ["M3 4h5v16H3z"],
    vollbild: ["M8 8h8v8H8z"], fit: ["M8 9h8v6H8z"], sun: ["M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"], moon: ["M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"],
    bild: ["M4 18l5-6 4 4 3-3 4 5z"], regler: ["M3 4h18v16H3z"]
  };
  // [Pfade, gefüllt?]
  const P = {
    bild: [["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M4 18l5-6 4 4 3-3 4 5", "M16.5 8.5v.5"]],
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
    zurueck: [["M11 5l-7 7 7 7", "M4 12h16"]],
    neustart: [["M12 3v8", "M6.6 6.6a7.5 7.5 0 1 0 10.8 0"]],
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
    "chevron-left": [["M15 6l-6 6 6 6"]],
    "chevron-right": [["M9 6l6 6-6 6"]],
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
    // Positionen im Diagramm (Zuordnung in symbole.js), eigene Zeichnungen
    code: [["M8 7l-5 5 5 5", "M16 7l5 5-5 5", "M13.5 5l-3 14"]],
    person: [["M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z", "M5 20.5v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"]],
    personen: [["M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M3 20v-1.5a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4V20", "M15.5 5.2a3 3 0 0 1 0 5.6", "M18 14.8a4 4 0 0 1 3 3.7V20"]],
    familie: [["M9.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z", "M19.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z", "M13.7 13.2a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0z", "M3 20v-5a3.5 3.5 0 0 1 4-3.5", "M21 20v-5a3.5 3.5 0 0 0-4-3.5", "M8.5 20.5a3.5 3 0 0 1 7 0"]],
    alter: [["M12.5 5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z", "M9.5 10.5L8 15l-2 6", "M9.5 10.5l1 5 2 5.5", "M9.5 10.5l6 3", "M15.5 21v-8.5a2 2 0 0 1 4 0"]],
    haus: [["M3 11.5L12 4l9 7.5", "M5.5 9.700V20h13V9.7", "M10 20v-6h4v6"]],
    stadt: [["M3 21h18", "M5 21V10h6v11", "M11 21V4h8v17", "M8 13.5v.01", "M8 17v.01", "M15 8v.01", "M15 12v.01", "M15 16v.01"]],
    region: [["M12 21.5s-7-6.3-7-11.5a7 7 0 0 1 14 0c0 5.2-7 11.5-7 11.5z", "M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"]],
    geld: [["M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z", "M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z", "M6 12h.01", "M18 12h.01"]],
    schild: [["M12 3l8 3v5.5c0 4.7-3.3 8-8 9.5-4.7-1.5-8-4.8-8-9.5V6z"]],
    herz: [["M12 20.5C6 16 3 12.8 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.8-3 7-9 11.5z"]],
    beleg: [["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9.5 8h5", "M9.5 12h5"]],
    etikett: [["M3.5 4.5v7l9 9 7.5-7.5-9-8.5z", "M8 8.5v.01"]],
    boerse: [["M18 7V5a1 1 0 0 0-1-1H5.5a2.5 2.5 0 0 0 0 5H20v11H5a2 2 0 0 1-2-2V6.5", "M16 14.5h.01"]],
    tausch: [["M4 8h15", "M15 4l4 4-4 4", "M20 16H5", "M9 12l-4 4 4 4"]],
    waage: [["M12 4v16", "M8 20h8", "M5 7l7-1.5L19 7", "M5 7l-3 7a3 3 0 0 0 6 0z", "M19 7l-3 7a3 3 0 0 0 6 0z"]],
    zahnrad: [["M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "M12 2v3", "M12 19v3", "M2 12h3", "M19 12h3", "M4.9 4.900L7 7", "M17 17l2.1 2.1", "M4.9 19.100L7 17", "M17 7l2.1-2.1"]],
    blatt: [["M5 19C3 10 9 4 20 4c0 11-5 17-13 15", "M4 21c2-5 5-8 10-11"]],
    gesundheit: [["M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z"]],
    musik: [["M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M9 18V6l12-2.5V16"]],
    hut: [["M2 9.5L12 5l10 4.5L12 14z", "M6 11.5V16c3 3 9 3 12 0v-4.5", "M22 9.5V15"]],
    laster: [["M2 6h12v11H2z", "M14 10h4l4 4v3h-8", "M8.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z", "M19.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"]],
    aehre: [["M12 21V8", "M12 8c-2-1.5-2-4 0-5.5 2 1.5 2 4 0 5.5z", "M12 13c-3.5 0-5-2-5-4.5 3 0 5 1.5 5 4.5z", "M12 13c3.5 0 5-2 5-4.5-3 0-5 1.5-5 4.5z", "M12 18c-3.5 0-5-2-5-4.5 3 0 5 1.5 5 4.5z", "M12 18c3.5 0 5-2 5-4.5-3 0-5 1.5-5 4.5z"]],
    blitz: [["M13 2.5L5 14h6l-1 7.5L19 10h-6z"]],
    signal: [["M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z", "M8 16a5.6 5.6 0 0 1 0-8", "M16 8a5.6 5.6 0 0 1 0 8", "M5 19a10 10 0 0 1 0-14", "M19 5a10 10 0 0 1 0 14"]],
    tropfen: [["M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z"]],
    flamme: [["M12 3c1 4 6 6 6 11.5a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5.5 1.5 1 2.2 2 3C10.5 9 10.5 6 12 3z"]],
    koffer: [["M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M8.5 8V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v3", "M3 13.5h18"]],
    "koffer-aus": [["M11 8h9a1 1 0 0 1 1 1v9", "M18 20H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h2", "M8.5 5.5V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v3", "M3 3l18 18"]],
    paket: [["M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9z", "M3.5 7.5L12 12l8.5-4.5", "M12 12v9"]],
    kran: [["M7 21V3", "M4 21h6", "M3 7h18", "M7 3l11 4", "M17 7v6", "M14.5 13h5v4h-5z"]],
    helm: [["M3 17h18v2.5H3z", "M5 17v-2a7 7 0 0 1 14 0v2", "M10 13V7.5h4V13"]],
    rollstuhl: [["M11 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z", "M9.5 8.5v6h6l2.5 5h2", "M9.5 11h5", "M7 12.5a5 5 0 1 0 7.5 5.5"]],
    kerze: [["M8.5 11.5h7V21h-7z", "M5.5 21h13", "M12 11.5V9.5", "M12 2.5c1.8 2 2.2 3 2.2 4a2.2 2.2 0 0 1-4.4 0c0-1 .4-2 2.2-4z"]],
    rettungsring: [["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z", "M5.6 5.600l3.9 3.9", "M14.5 14.5l3.9 3.9", "M18.4 5.600l-3.9 3.9", "M9.5 14.5l-3.9 3.9"]],
    akte: [["M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3", "M9 2.5h6v4H9z", "M8.5 11.5h7", "M8.5 16h7"]],
    punkte: [["M6.2 12a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z", "M13.2 12a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z", "M20.2 12a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z"]],
    laden: [["M4 10v10h16V10", "M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z", "M10 20v-5h4v5"]],
    pflege: [["M3 14v6", "M3 19l7 2.5 10-5a1.8 1.8 0 0 0-2-3L13 16", "M3 14.5c3-2 5-1 7 0h2.5a1.5 1.5 0 0 1 0 3H9.5", "M14 10.5c-3-2-4.5-3.6-4.5-5.5a2.2 2.2 0 0 1 4.5-.8 2.2 2.2 0 0 1 4.5.8c0 1.9-1.5 3.5-4.5 5.5z"]],
    bausteine: [["M8 3.5h8V11H8z", "M3.5 13H11v7.5H3.5z", "M13 13h7.5v7.5H13z"]],
  };

  function icon(name, cls) {
    const def = P[name];
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ic" + (cls ? " " + cls : ""));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    if (!def) return svg;
    // Grundwerte als Attribute: ohne Stylesheet sonst schwarze Flächen
    for (const [k, v] of [["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"]]) svg.setAttribute(k, v);
    for (const d of AKZENT[name] || []) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("class", "akzent");
      svg.appendChild(p);
    }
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
