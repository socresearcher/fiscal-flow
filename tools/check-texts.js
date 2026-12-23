/* Checks the two languages: node tools/check-texts.js
   1. every text used in the code (FF.t, t) and in the markup (data-t*) has an English version
   2. the English text written in index.html equals the dictionary
   3. every display text of the data package has an English version
   4. placeholders such as {jahr} match in both languages
   5. every item symbol exists and belongs to an existing item; every short address is served by app/_redirects
   Exit code 1 if anything is missing. */
"use strict";
const fs = require("fs");
const path = require("path");
const APP = path.join(__dirname, "..", "app");
const read = (f) => fs.readFileSync(path.join(APP, f), "utf8");

global.window = {};
global.document = { querySelectorAll: () => [], querySelector: () => null, documentElement: {} };
require("./load-data.js");
for (const f of ["daten/texte-en.js", "js/sprache.js"]) require(path.join(APP, f));
const { EN } = window.FF.sprache;
const DATA = window.FISKAL_EN;
const errors = [];
const decode = (s) => s.replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

// 1a. Code: string literals inside t( … ), matched by bracket depth
const used = new Set();
for (const f of fs.readdirSync(path.join(APP, "js")).filter((x) => x !== "sprache.js")) {
  const src = read("js/" + f);
  for (const m of src.matchAll(/(?:\bFF\.t|(?<![\w.$])t)\(/g)) {
    let i = m.index + m[0].length, depth = 1, object = 0, literal = null;
    for (; i < src.length && depth; i++) {
      const c = src[i];
      if (literal != null) {
        if (c === "\\") { literal += src[++i]; continue; }
        if (c !== '"') { literal += c; continue; }
        // only direct arguments: not values inside the { … } of placeholders, not comparisons
        if (!object && depth === 1 && !/[=!]==\s*$/.test(src.slice(0, i - literal.length - 1).slice(-8))) used.add(literal);
        literal = null;
      } else if (c === '"') literal = "";
      else if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === "{") object++;
      else if (c === "}") object--;
    }
  }
}
require(path.join(APP, "js/folgekosten.js"));
require(path.join(APP, "js/preise.js"));
require(path.join(APP, "js/laender.js"));
for (const x of [...window.FF.folgekosten.TEXTE, ...window.FF.preise.TEXTE, ...window.FF.laender.TEXTE]) used.add(x); // Namen aus Listen, nicht als t("…") im Code
for (const x of used) if (!(x in EN)) errors.push(`no English version (code): ${x}`);

// 1b. + 2. Markup
const html = read("index.html");
for (const m of html.matchAll(/data-t(?:-title|-label|-platz)?="([^"]*)"/g)) if (!(decode(m[1]) in EN)) errors.push(`no English version (markup): ${m[1]}`);
for (const m of html.matchAll(/<(\w+)[^>]*\sdata-t="([^"]*)"[^>]*>([^<]*)<\/\1>/g)) {
  if (EN[decode(m[2])] !== decode(m[3])) errors.push(`index.html differs from the dictionary: ${m[2]}`);
}
for (const m of html.matchAll(/<\w+[^>]*>/g)) {
  const tag = m[0];
  for (const [own, key] of [["title", "data-t-title"], ["aria-label", "data-t-label"], ["placeholder", "data-t-platz"]]) {
    const k = tag.match(new RegExp(`\\s${key}="([^"]*)"`)), v = tag.match(new RegExp(`\\s${own}="([^"]*)"`));
    if (k && (!v || EN[decode(k[1])] !== decode(v[1]))) errors.push(`index.html: ${own} differs from the dictionary: ${k[1]}`);
  }
}

// 3. Data package: switch to English and look for texts that stayed German although they are listed as display texts
window.FF.sprache.setze("en");
const germanLeft = [];
(function walk(o) {
  for (const [k, v] of Object.entries(o)) {
    if (k === "_v" || k === "zeilen") continue; // "zeilen" holds keys and numbers only
    if (v && typeof v === "object") walk(v);
    else if (typeof v === "string" && v in DATA && DATA[v] !== v && !["id", "quelle"].includes(k)) germanLeft.push(v);
  }
})({ d: window.FISKAL.datensaetze, u: window.FISKAL.ueberleitungen, b: window.FISKAL.begriffe, g: window.FISKAL.grundsaetze, q: window.FISKAL.quellen });
const englishValues = new Set(Object.values(DATA));
for (const x of new Set(germanLeft)) if (!englishValues.has(x)) errors.push(`data text not translated: ${x}`);

// 4. Placeholders
const slots = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
for (const [de, en] of Object.entries(EN)) if (slots(de) !== slots(en)) errors.push(`placeholders differ: ${de}`);

// 5. Symbols and addresses
global.location = { protocol: "file:", hash: "", href: "" };
for (const f of ["js/modell.js", "js/icons.js", "js/symbole.js", "js/adresse.js"]) require(path.join(APP, f));
const icons = new Set(window.FF.icons.namen);
for (const [area, dims] of Object.entries(window.FF.symbol.zuordnung)) for (const [dim, items] of Object.entries(dims)) {
  const ids = new Set(window.FISKAL.datensaetze.filter((d) => d.bereich === area && d.dims[dim]).flatMap((d) => d.dims[dim].knoten.map((k) => k.id)));
  for (const [id, name] of Object.entries(items)) {
    if (!icons.has(name)) errors.push(`unknown symbol: ${name}`);
    if (!ids.has(id)) errors.push(`symbol for an unknown item: ${area}/${dim}/${id}`);
  }
}
for (const ds of window.FISKAL.datensaetze) for (const [dim, d] of Object.entries(ds.dims)) for (const k of d.knoten) {
  if (!window.FF.symbol(ds, dim, k.id)) errors.push(`no symbol: ${ds.id}/${dim}/${k.id}`);
}
const routes = new Set(read("_redirects").split(/\r?\n/).map((l) => l.split(/\s+/)[0]));
for (const [lang, words] of Object.entries(window.FF.adresse.WORTE)) for (const w of ["", ...Object.values(words).map((x) => "/" + x)]) {
  if (!routes.has("/" + lang + w)) errors.push(`app/_redirects: missing /${lang}${w}`);
}

const unused = Object.keys(EN).filter((k) => !used.has(k) && !html.includes(`"${k.replace(/&/g, "&amp;")}"`) && !allSources().includes(`"${k}"`));
function allSources() {
  if (!allSources.cache) allSources.cache = fs.readdirSync(path.join(APP, "js")).filter((x) => x !== "sprache.js").map((f) => read("js/" + f)).join("\n");
  return allSources.cache;
}
if (unused.length) console.log(`note: ${unused.length} unused texts: ${unused.join(" | ")}`);
if (errors.length) { console.error(errors.join("\n")); console.error(`${errors.length} errors`); process.exit(1); }
console.log(`ok: ${used.size} texts in code, ${Object.keys(EN).length} in the dictionary, ${Object.keys(DATA).length} data texts`);
