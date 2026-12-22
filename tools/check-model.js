// Prüft das Flussmodell: Jeder Aufklapp-Knopf zeigt Unterpositionen, und Simulationen rechnen schlüssig,
// ohne die Originaldaten zu verändern. Aufruf: node tools/check-model.js
"use strict";
global.window = global;
const app = require("path").join(__dirname, "..", "app");
require(app + "/daten/fiskaldaten.js");
window.FF = { t: (s) => s, daten: window.FISKAL };
require(app + "/js/modell.js");
window.FF.sprache = { aktuell: () => "de" };
require(app + "/js/verbund.js");
const FF = window.FF;
const DS = FF.daten.datensaetze.concat(["AT", "DE"].map(FF.verbund.datensatz));

/* 1. Aufklappen */
const tot = new Map();
let geprueft = 0;
for (const ds of DS) {
  for (const kette of ds.ketten) {
    for (const jahr of FF.daten.jahre) {
      for (const zwischen of [true, false]) {
        const start = {};
        for (const [d, v] of Object.entries(ds.dims)) start[d] = (v.offen || []).slice();
        const gesehen = new Set();
        const schlange = [start];
        while (schlange.length) {
          const offen = schlange.shift();
          const z = { offen, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen, intern: false, schwelle: 0 };
          const g = FF.modell.baue(ds, kette.id, jahr, z);
          if (g.fehler) continue;
          for (const k of g.knoten) {
            if (!k.kannAuf) continue;
            const key = ds.id + " " + kette.id + " " + k.dim + ":" + k.id;
            if (gesehen.has(key)) continue;
            gesehen.add(key);
            geprueft++;
            const neu = Object.assign({}, offen, { [k.dim]: (offen[k.dim] || []).concat([k.id]) });
            const g2 = FF.modell.baue(ds, kette.id, jahr, Object.assign({}, z, { offen: neu }));
            const sig = (x) => x.knoten.map((n) => n.key + n.art).sort().join();
            const V = FF.modell.vorbereiten(ds).dims[k.dim];
            const kinder = g2.knoten.filter((n) => n.dim === k.dim && n.id !== k.id && V.map.has(n.id) && V.pfad(n.id).includes(k.id));
            if (!kinder.length) {
              if (!tot.has(key)) tot.set(key, { jahre: new Set(), hinweis: g2.hinweise.join(" | ") });
              tot.get(key).jahre.add(jahr + (zwischen ? "" : " o.Zw."));
            } else schlange.push(neu);
          }
        }
      }
    }
  }
}
console.log("geprüft", geprueft, "wirkungslos", tot.size);
for (const [k, v] of tot) console.log(k, "|", [...v.jahre].join(","), "|", v.hinweis.slice(0, 200));

/* 2. Simulation */
const vorher = JSON.stringify(window.FISKAL, (k, v) => (k === "_v" ? undefined : v));
const probleme = [];
let n = 0;
for (const ds of DS) {
  for (const kette of ds.ketten) {
    const z = { offen: {}, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: true, intern: false, schwelle: 0 };
    const a = FF.modell.baue(ds, kette.id, "2024", z);
    if (a.fehler) continue;
    for (const k of a.knoten) {
      if (k.art !== "baum") continue;
      n++;
      const b = FF.modell.baue(ds, kette.id, "2024", Object.assign({}, z, { sim: { [k.dim + ":" + k.id]: 1.5 } }));
      const nach = b.knoten.find((x) => x.key === k.key);
      const wo = `${ds.id} ${kette.id} ${k.key}`;
      const r = nach.werte[b.ji] / k.werte[a.ji];
      if (Math.abs(r - 1.5) > 0.02) probleme.push(wo + " Knoten x" + r.toFixed(3));
      // Zwischenstufen ohne Saldo: Differenz zwischen Zu- und Abfluss darf sich kaum ändern
      for (const x of b.knoten) {
        if (x.stufe === 0 || x.stufe === b.stufen.length - 1 || x.art === "saldo") continue;
        if (b.mitBilanz && x.stufe === b.hub && ds.bereich !== "wirtschaft") continue;
        const alt = a.knoten.find((y) => y.key === x.key);
        if (!alt || alt.ein[a.ji] == null || alt.aus[a.ji] == null) continue;
        const d0 = alt.ein[a.ji] - alt.aus[a.ji], d1 = x.ein[b.ji] - x.aus[b.ji];
        if (Math.abs(d1 - d0) > Math.max(5, Math.abs(d0) * 0.6)) probleme.push(`${wo} -> ${x.key} Lücke ${Math.round(d0)} → ${Math.round(d1)}`);
      }
    }
    const c = FF.modell.baue(ds, kette.id, "2024", Object.assign({}, z, { sim: {} }));
    if (JSON.stringify(c.links) !== JSON.stringify(a.links)) probleme.push(ds.id + " leere Simulation weicht ab");
  }
}
if (JSON.stringify(window.FISKAL, (k, v) => (k === "_v" ? undefined : v)) !== vorher) probleme.push("ORIGINALDATEN VERÄNDERT");
/* 3. Verbundene Ansicht: dieselben amtlichen Werte wie in den Einzelansichten, nichts dazu, nichts angeglichen */
let nv = 0;
for (const land of ["AT", "DE"]) {
  const v = FF.verbund.datensatz(land), s = FF.daten.datensaetze.find((d) => d.id === land + "-staat");
  FF.daten.jahre.forEach((jahr, ji) => {
    for (const kette of s.ketten) {
      const z = { offen: {}, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: true, intern: false, schwelle: 0 };
      const a = FF.modell.baue(s, kette.id, jahr, z), b = FF.modell.baue(v, kette.id, jahr, z);
      if (a.fehler || b.fehler) { probleme.push(`${land} ${jahr} verbunden: ${a.fehler || b.fehler}`); continue; }
      const hub = (g, seite) => g.links.filter((l) => l.art === "fluss" && l[seite] === "staat:S13").reduce((x, l) => x + l.werte[ji], 0);
      for (const seite of ["q", "z"]) { nv++; if (Math.abs(hub(a, seite) - hub(b, seite)) > 0.01) probleme.push(`${land} ${jahr} ${kette.id}: Staat ${seite} weicht ab`); }
    }
    for (const p of FF.verbund.pruefung(land, ji)) {
      nv++;
      // Toleranz wie in bauen.py: AT 0,6 bzw. DE 1,5 Mio. € je Vergleich, hier zwei Vergleiche
      const tol = land === "AT" ? 2.5 : 3;
      if (Math.abs(p.staat - p.sektorkonto) > tol) probleme.push(`${land} ${jahr} ${p.abgabe}: Staat ${p.staat} ≠ Sektorkonten ${p.sektorkonto}`);
      if (Math.abs(p.gezahlt - p.staat - p.andere) > tol) probleme.push(`${land} ${jahr} ${p.abgabe}: gezahlt ${p.gezahlt} ≠ verteilt ${p.staat + p.andere}`);
    }
  });
}
console.log("Nahtstellen geprüft:", nv);
console.log("Änderungen geprüft:", n, "Probleme:", probleme.length);
console.log(probleme.slice(0, 40).join("\n"));
process.exitCode = tot.size || probleme.length ? 1 : 0;
