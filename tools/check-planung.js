/* Planungsansicht nachrechnen: Schuldenpfad gegen die geschlossene Formel, Zielsaldo, Wirkung von Maßnahmen.
   Aufruf: node tools/check-planung.js */
"use strict";
const path = require("path");
const app = path.join(__dirname, "..", "app");
global.window = global;
require("./load-data.js");
Object.assign(window.FF, { t: (s) => s, daten: window.FISKAL, sprache: { aktuell: () => "de" } });
require(path.join(app, "daten", "indikatoren.js"));
require(path.join(app, "daten", "folgekosten.js"));
require(path.join(app, "js", "folgekosten.js"));
require(path.join(app, "js", "planung.js"));
const K = window.FF.folgekosten.rechnen, F = window.FF_FK, R = window.FF.planung.rechnen, D = window.FF_IND, probleme = [], ohne = [];
let n = 0;
const pruefe = (was, a, b, tol) => { n++; if (!(Math.abs(a - b) <= tol)) probleme.push(`${was}: ${a} / ${b}`); };
for (const { id: land } of window.FISKAL.laender) {
  const Z = { land, pl: window.FF.planung.pruefe({}) };
  R.setze(Z);
  const b = R.basis();
  if (b) {
    const q = (1 + b.z / 100) / (1 + b.g / 100), T = 2050 - b.jahr;
    const pfad = R.rechne(b, 0, false), ende = pfad[pfad.length - 1];
    // d_T = d_0·q^T − s·(q^T − 1)/(q − 1)
    const reihe = Math.abs(q - 1) < 1e-12 ? T : (Math.pow(q, T) - 1) / (q - 1);
    pruefe(`${land} geschlossene Formel`, ende[1], b.d * Math.pow(q, T) - b.s * reihe, 1e-6);
    // Prognosejahre bleiben die der Kommission
    for (const p of pfad) if (p[0] <= b.jahr) pruefe(`${land} ${p[0]} Prognose`, p[1], D.werte.schuld[land][D.jahre.indexOf(p[0])], 1e-9);
    // Saldo und Schuld passen zusammen: d_t = d_(t−1)/(1+g) − Saldo_t
    for (let i = 1; i < pfad.length; i++) if (pfad[i][0] > b.jahr) pruefe(`${land} ${pfad[i][0]} Saldo`, pfad[i][1], pfad[i - 1][1] / (1 + b.g / 100) - pfad[i][2], 1e-9);
    for (const alter of [false, true]) {
      const s = R.noetig(b, 0, alter, 60), r = R.rechne(b, 0, alter, s);
      pruefe(`${land} Ziel 60 %`, r[r.length - 1][1], 60, 1e-6);
    }
    const stabil = (b.d * (b.z - b.g)) / 100 / (1 + b.g / 100), fest = R.rechne(b, 0, false, stabil);
    pruefe(`${land} stabilisierender Saldo`, fest[fest.length - 1][1], b.d, 1e-6);
  } else ohne.push(land);
  // Maßnahmen: alle Einnahmen +1 % und alle Ausgaben außer Zinsen −1 % gegen die veröffentlichten Summen
  const ds = window.FISKAL.datensaetze.find((d) => d.land === land && d.bereich === "staat");
  const wurzeln = (dim) => ds.dims[dim].knoten.filter((k) => !k.eltern && k.id !== "C01").map((k) => [dim + ":" + k.id, 1]);
  Z.pl.m = wurzeln("ein");
  let m = R.massnahmen(), jahr = m.P.ein.jahr;
  pruefe(`${land} ${jahr} Einnahmen +1 %`, m.mio, ds.summen[jahr].einnahmen / 100, Math.max(1, ds.summen[jahr].einnahmen * 1e-5));
  Z.pl.m = wurzeln("cofog").concat([["cofog:C01", 1]]);
  m = R.massnahmen(); jahr = m.P.cofog.jahr;
  const c01 = m.P.cofog.karte.get("C01").wert;
  // Bezug ist die Aufgabengliederung selbst: Sie weicht bei einigen Ländern vom Ausgabentotal ab (anderer Datenstand, im Prüfprotokoll)
  const n0 = window.FISKAL.jahre.indexOf(jahr), f = ds.fakten.find((x) => x.dims.includes("cofog") && x.dims.includes("staat") && x.jahre.includes(jahr));
  const total = f.zeilen.reduce((a, z) => a + (z[z.length - 1][n0] || 0), 0);
  pruefe(`${land} ${jahr} Ausgaben ohne C01 +1 %`, -m.mio, (total - c01) / 100, 1e-6);
  // Unterposition neben ihrer Oberposition zählt nicht doppelt
  Z.pl.m = [["ein:STEUERN", 1], ["ein:D211", 1]];
  m = R.massnahmen();
  pruefe(`${land} keine Doppelzählung`, m.mio, m.P.ein.karte.get("STEUERN").wert / 100, 1e-6);
}
// Folgekosten: unabhängig aus den Rohwerten nachgerechnet
for (const l of window.FISKAL.laender.map((x) => x.id).concat("EU")) {
  const a = F.arbeit[l], p = a.person, n0 = a.lose.zahl, bj = Object.keys(a.bip).pop(), bip = a.bip[bj];
  // Haushalt des Staates je Person: Einnahmen mit Arbeit minus (Einnahmen ohne Arbeit minus Leistung)
  const mw = a.mwst[1] / 100, mit = p.kosten - p.netto + p.netto * mw, ohneA = p.leistung * mw - p.leistung;
  pruefe(`${l} Kosten je Person`, K.jePerson(l).gesamt, mit - ohneA, 1e-6);
  pruefe(`${l} Kosten heute`, K.heute(l).mio, (n0 * (mit - ohneA)) / 1000, 1e-6);
  const h = { al: 2, aw: 25, ap: 40, lo: 100 }, s = K.szenario(l, h), M = a.erwerb[1] * 0.02 * 0.75, f = 100 / 67;
  const u = a.unternehmen ? a.unternehmen[1] / 100 : 0;
  pruefe(`${l} Szenario`, s.mio, (M * f * (p.kosten * 0.4 * u - (mit - ohneA))) / 1000, 1e-6);
  pruefe(`${l} Wertschöpfung`, s.wert[0] + s.wert[1], -(M * 0.6 * (p.kosten * f + (bip * 1000) / a.erwerb[1])) / 1000, 1e-6);
  const null0 = K.szenario(l, { al: 0, aw: 0, ap: 0, lo: 67 });
  pruefe(`${l} ohne Stellenverlust keine Wirkung`, null0.mio, 0, 1e-9);
  const U = K.umwelt(l);
  pruefe(`${l} Klimaschäden`, U.klima.mio[0], F.umwelt.thg[l][1] * K.co2(F.umwelt.thg[l][0], 1), 1e-6);
}
pruefe("Klimakosten 2024 zwischen den Stützjahren", K.co2(2024, 1), 310 + (35 * 4) / 5, 1e-9);
for (const { id: land } of window.FISKAL.laender) {
  const Z = { land, pl: window.FF.planung.pruefe({ ue: true, al: 3 }) };
  R.setze(Z);
  const b = R.basis(), folge = window.FF.folgekosten.fuerPfad(Z);
  if (!b) continue;
  // Das Szenario wirkt wie eine Maßnahme gleicher Höhe, geteilt durch das kleinere BIP; Prognosejahre bis zum laufenden bleiben
  const x = R.rechne(b, 0, true, null, folge), y = R.rechne(b, folge.bip, true), z0 = R.rechne(b, 0, true);
  x.forEach((q, i) => { if (q[1] != null) pruefe(`${land} ${q[0]} Pfad mit Szenario`, q[1], q[0] > D.prognoseAb ? y[i][1] / (1 - folge.verlust / 100) : z0[i][1], 1e-9); });
}
console.log(`${n} Prüfungen, ${probleme.length} Probleme; ohne vollständige Schuldenprognose: ${ohne.join(", ") || "keine"}`);
if (probleme.length) { console.log(probleme.slice(0, 40).join("\n")); process.exit(1); }
