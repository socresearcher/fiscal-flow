/* Für die Prüfskripte: Kern und die Datensätze aller Länder laden, genau wie die App (js/laden.js). */
"use strict";
const fs = require("fs"), path = require("path");
const app = path.join(__dirname, "..", "app");
global.window = global.window || global;
require(path.join(app, "daten", "fiskaldaten.js"));
window.FF = window.FF || {};
require(path.join(app, "js", "laden.js"));
for (const f of fs.readdirSync(path.join(app, "daten", "land"))) {
  require(path.join(app, "daten", "land", f));
  window.FF.laden.uebernehmen(f.slice(0, 2));
}
