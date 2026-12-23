// Prüft das Flussmodell: Jeder Aufklapp-Knopf zeigt Unterpositionen, und Simulationen rechnen schlüssig,
// ohne die Originaldaten zu verändern. Aufruf: node tools/check-model.js
"use strict";
global.window = global;
const app = require("path").join(__dirname, "..", "app");
require("./load-data.js");
Object.assign(window.FF, { t: (s) => s, daten: window.FISKAL });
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
    // je Tabellensatz genügt ein Jahr: Der Aufbau hängt nur an den Tabellen
    const saetze = new Map(FF.daten.jahre.map((j) => [FF.modell.herkunft(ds, kette, j), j]).filter((x) => x[0]));
    for (const jahr of saetze.values()) {
      for (const zwischen of [true, false]) {
        const start = {};
        for (const [d, v] of Object.entries(ds.dims)) start[d] = (v.offen || []).slice();
        const gesehen = new Set();
        const schlange = [start];
        while (schlange.length) {
          const offen = schlange.shift();
          const z = { offen, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen, intern: false, schwelle: 0, nurJahr: true };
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
  const v = FF.verbund.datensatz(land), s = FF.daten.datensaetze.find((d) => d.id === land + "-staat"), w = FF.daten.datensaetze.find((d) => d.id === land + "-wirtschaft");
  FF.daten.jahre.forEach((jahr, ji) => {
    if (!s.fakten.some((f) => f.jahre.includes(jahr))) return;
    for (const kette of s.ketten) {
      const z = { offen: {}, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: true, intern: false, schwelle: 0 };
      const a = FF.modell.baue(s, kette.id, jahr, z), b = FF.modell.baue(v, kette.id, jahr, z);
      if (a.fehler && b.fehler) continue; // Jahr ohne Daten
      // verbunden braucht es zusätzlich Sektorkonten; fehlen sie, fehlt das Jahr nur dort
      if (!a.fehler && b.fehler && !w.fakten.some((f) => f.dims.includes("sektor") && f.jahre.includes(jahr))) continue;
      if (a.fehler || b.fehler) { probleme.push(`${land} ${jahr} verbunden: ${a.fehler || b.fehler}`); continue; }
      const hub = (g, seite) => g.links.filter((l) => l.art === "fluss" && l[seite] === "staat:S13").reduce((x, l) => x + l.werte[ji], 0);
      for (const seite of ["q", "z"]) { nv++; if (Math.abs(hub(a, seite) - hub(b, seite)) > 0.01) probleme.push(`${land} ${jahr} ${kette.id}: Staat ${seite} weicht ab`); }
    }
    if (v.fakten.some((f) => f.dims[0] === "abgabe" && f.jahre.includes(jahr))) for (const p of FF.verbund.pruefung(land, ji)) {
      nv++;
      // Toleranz wie in bauen.py: AT 0,6 bzw. DE 1,5 Mio. € je Vergleich, hier zwei Vergleiche
      const tol = land === "AT" ? 2.5 : 3;
      if (Math.abs(p.staat - p.sektorkonto) > tol) probleme.push(`${land} ${jahr} ${p.abgabe}: Staat ${p.staat} ≠ Sektorkonten ${p.sektorkonto}`);
      if (Math.abs(p.gezahlt - p.staat - p.andere) > tol) probleme.push(`${land} ${jahr} ${p.abgabe}: gezahlt ${p.gezahlt} ≠ verteilt ${p.staat + p.andere}`);
    }
  });
}
/* 4. Jede Position zeigt die Summe der Zeilen unter ihr (keine Doppelzählung), in jeder Aufklappung. Verbunden
   zeigen die Positionen des Staates genau dieselben Werte wie in der Staatsansicht. */
let nw = 0;
const zustand = (ds, alle) => ({ offen: Object.fromEntries(Object.entries(ds.dims).map(([d, v]) => [d, alle ? v.knoten.map((k) => k.id) : (v.offen || []).slice()])),
  versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: true, intern: false, schwelle: 0, nurJahr: true });
for (const ds of DS) {
  const V = FF.modell.vorbereiten(ds);
  for (const kette of ds.ketten) {
    FF.daten.jahre.forEach((jahr, ji) => {
      const schlange = [zustand(ds, false), zustand(ds, true)], erledigt = new Set();
      while (schlange.length) {
        const z = schlange.shift(), g = FF.modell.baue(ds, kette.id, jahr, z);
        if (g.fehler) continue;
        for (const k of g.knoten) {
          const D = V.dims[k.dim];
          if (k.kannAuf && !erledigt.has(k.key)) {
            erledigt.add(k.key);
            schlange.push(Object.assign({}, z, { offen: Object.assign({}, z.offen, { [k.dim]: z.offen[k.dim].concat([k.id]) }) }));
          }
          if (k.art === "saldo" || !D.map.has(k.id) || k.werte[ji] == null) continue;
          const soll = [];
          for (const p of g.paare) {
            if (k.dim !== p.a && k.dim !== p.b) continue;
            const f = ds.fakten.find((x) => x.id === p.fakt), ix = f.dims.indexOf(k.dim);
            let s = null;
            for (const r of f.zeilen) {
              if (f.dims.some((d, i) => V.dims[d].map.get(r[i]).internAb) || !D.pfad(r[ix]).includes(k.id)) continue;
              if (r[r.length - 1][ji] != null) s = (s || 0) + r[r.length - 1][ji];
            }
            if (s != null) soll.push(s);
          }
          nw++;
          if (soll.length && Math.min(...soll.map((s) => Math.abs(k.werte[ji] - s))) > Math.max(3, Math.abs(k.werte[ji]) * 0.001)) {
            probleme.push(`${ds.id} ${kette.id} ${jahr} ${k.key}: zeigt ${Math.round(k.werte[ji])}, Zeilen ${soll.map(Math.round)}`);
          }
        }
      }
    });
  }
}
for (const land of ["AT", "DE"]) {
  const v = FF.verbund.datensatz(land), s = FF.daten.datensaetze.find((d) => d.id === land + "-staat");
  for (const kette of s.ketten) {
    FF.daten.jahre.forEach((jahr, ji) => {
      for (const alle of [false, true]) {
        const a = FF.modell.baue(s, kette.id, jahr, zustand(s, alle)), b = FF.modell.baue(v, kette.id, jahr, zustand(v, alle));
        if (a.fehler || b.fehler) continue;
        for (const k of a.knoten) {
          nw++;
          const x = b.knoten.find((y) => y.key === k.key);
          if (!x || Math.abs((x.werte[ji] || 0) - (k.werte[ji] || 0)) > 3) probleme.push(`${land} ${jahr} ${kette.id} ${k.key}: verbunden weicht von der Staatsansicht ab`);
        }
      }
    });
  }
}
console.log("Positionswerte geprüft:", nw);
/* 5. Werte anderer Jahre: Was ein Diagramm für ein anderes Jahr nennt, stimmt mit dem Diagramm dieses Jahres überein */
let na = 0;
for (const ds of DS) for (const kette of ds.ketten) {
  const jahre = FF.daten.jahre.filter((j) => FF.modell.herkunft(ds, kette, j));
  if (!jahre.length) continue;
  const g = FF.modell.baue(ds, kette.id, jahre[jahre.length - 1], Object.assign(zustand(ds, false), { nurJahr: false }));
  for (const j of jahre.filter((_, i) => i % 4 === 0)) {
    const x = FF.modell.baue(ds, kette.id, j, zustand(ds, false)), kn = new Map(x.knoten.map((k) => [k.key, k]));
    for (const k of g.knoten) {
      const q = kn.get(k.key);
      if (!q || k.rest || k.art === "saldo" || k.werte[x.ji] == null) continue;
      na++;
      if (Math.abs(q.werte[x.ji] - k.werte[x.ji]) > 0.01) probleme.push(`${ds.id} ${kette.id} ${k.key} ${j}: ${k.werte[x.ji]} statt ${q.werte[x.ji]}`);
    }
  }
}
console.log("Werte anderer Jahre geprüft:", na);
console.log("Nahtstellen geprüft:", nv);
console.log("Änderungen geprüft:", n, "Probleme:", probleme.length);
console.log(probleme.slice(0, 40).join("\n"));
process.exitCode = tot.size || probleme.length ? 1 : 0;
