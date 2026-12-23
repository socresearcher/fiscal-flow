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
require(path.join(app, "daten", "preise.js"));
require(path.join(app, "js", "preise.js"));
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
// Preise: reale Werte und Preisschock, unabhängig nachgerechnet
const PR = window.FF_PREISE, S = window.FF.preise.rechnen, abweichend = [];
for (const { id: land } of window.FISKAL.laender) {
  const ds = window.FISKAL.datensaetze.find((d) => d.land === land && d.bereich === "staat"), J = window.FISKAL.jahre;
  for (const art of ["bip", "hvpi"]) {
    const real = window.FF.preise.real(ds, art);
    pruefe(`${land} real = nominal im Basisjahr (${art})`, real.bip.werte[PR.basis], ds.bip.werte[PR.basis], 1e-6);
    // Quoten dürfen sich durch die Preisbereinigung nicht ändern, und jede Tabellenzeile trägt denselben Faktor wie die Summe
    for (const j of J) if (real.bip.werte[j] && real.summen[j]) {
      pruefe(`${land} ${j} Quote real = nominal (${art})`, real.summen[j].ausgaben / real.bip.werte[j], ds.summen[j].ausgaben / ds.bip.werte[j], 1e-12);
      const i = J.indexOf(j), summe = (d) => d.fakten[0].zeilen.reduce((a, z) => a + (z[z.length - 1][i] || 0), 0), a = summe(ds);
      if (a && real.fakten[0].jahre.includes(j)) pruefe(`${land} ${j} Zeilen (${art})`, summe(real) / a, real.bip.werte[j] / ds.bip.werte[j], 1e-9);
    }
  }
  // Reales Wachstum aus nominalem BIP der App und Deflator gegen die amtliche Rate; Abweichungen sind Revisionen zwischen den Ausgaben
  const r = window.FF.preise.real(ds, "bip").bip.werte;
  for (let j = 1996; j <= PR.basis; j++) { const w = D.werte.wachstum[land][D.jahre.indexOf(j)]; if (r[j] && r[j - 1] && w != null) { n++; const x = (r[j] / r[j - 1] - 1) * 100 - w; if (Math.abs(x) > 0.3) abweichend.push(`${land} ${j} ${x.toFixed(1)}`); } }
  // Sozialleistungen: AMECO gegen die Flussdaten
  const h = { ps: 30, po: 50, pw: 70, pc: 60, pi: 80, pz: 1.5, pb: -1 }, s = S.schock(land, h), P = s.P, N = PR.nutzung[land], g = PR.gewicht[land];
  pruefe(`${land} Sozialleistungen AMECO = Flussdaten`, PR.sozial[land][PR.jahre.indexOf(P.jahr * 1)] * 1000 / P.bip * 100, P.geld, 0.35);
  if (P.D5 == null && P.D61 == null && PR.steuern[land] && PR.steuern[land][P.jahr]) {
    const q = PR.steuern[land][P.jahr];
    pruefe(`${land} Einzelsteuern gov_10a_taxag = Flussdaten`, P.lohnsteuer + P.gewinnsteuer + P.beitraege, q.D51A_C1 + q.D51B_C2 + q.D611 + q.D613, 0.1);
  }
  // Preisgleichung durch Wiederholen statt mit der geschlossenen Formel
  let E = 0; if (N) for (const x of Object.values(N.bereiche)) E += x[0] * 0.3 + x[1] * 0.5;
  const direkt = g.wohnen * 0.3 + g.oel * 0.5; let pi = direkt;
  if (N) for (let k = 0; k < 200; k++) pi = direkt + (0.7 * (E + (0.6 * pi / 100) * s.Lu)) / N.verwendung * 100;
  pruefe(`${land} Teuerung`, s.p, pi, 1e-9);
  // Kein Geld verschwindet: Mehrkosten der Betriebe = Weitergabe an die Endnachfrage + entgangener Gewinn
  if (N) pruefe(`${land} Mehrkosten verteilt`, E + (0.6 * pi / 100) * s.Lu, (s.p2 * N.verwendung) / 100 - s.gewinn, 1e-9);
  const semi = F.arbeit[land].semi, u = F.arbeit[land].unternehmen, lohn = 0.6 * pi;
  const ein = P.mwst * pi / 100 + P.beitraege * lohn / 100 + P.lohnsteuer * (lohn * s.L + 0.8 * pi * P.geld) / (s.L + P.geld) / 100 + (u ? s.gewinn * u[1] / 100 : 0);
  const aus = (N ? P.kauf * (N.staat[0] * 0.3 + N.staat[1] * 0.5) / 100 : 0) + (P.kauf + P.sach) * (pi - direkt) / 100 + P.loehne * lohn / 100 + P.geld * 0.8 * pi / 100;
  pruefe(`${land} Haushalt ohne Zinsen`, s.ohneZins, ein - aus + (semi ? -semi : 0), 1e-9);
  const null0 = S.schock(land, { ps: 0, po: 0, pw: 100, pc: 100, pi: 100, pz: 0, pb: 0 });
  pruefe(`${land} ohne Schock keine Wirkung`, Math.abs(null0.saldo) + Math.abs(null0.p) + Math.abs(null0.bip), 0, 1e-12);
  // Faktoren im Flussdiagramm ergeben denselben Saldo wie die Rechnung (ohne Produktion, die dort keine Position hat)
  const karte = { ein: window.FF.planung.positionen("ein", land, P.jahr).karte, ausart: window.FF.planung.positionen("ausart", land, P.jahr).karte };
  const imBild = S.faktoren(s).reduce((a, [dim, id, f]) => { const k = karte[dim].get(id); return a + (k && k.da ? (dim === "ein" ? 1 : -1) * k.wert * (f - 1) : 0); }, 0);
  pruefe(`${land} Flussdiagramm = Rechnung`, (imBild / P.bip) * 100, s.saldo - (s.produktion || 0), 1e-9);
  // Pfad: Zinsaufschlag und BIP-Niveau gegen eine eigene Schleife
  const Z = { land, pl: window.FF.planung.pruefe({ up: true, ps: 30, po: 50, pw: 70, pc: 60, pi: 80, pz: 1.5, pb: -1 }) };
  R.setze(Z);
  const b = R.basis(), fo = R.folgen(Z);
  if (!b) continue;
  const pfad = R.rechne(b, 0, false, null, fo), teil = PR.faellig[land] ? PR.faellig[land][1] / 100 : 0;
  let d = null, ab = 0;
  for (const [j, wert] of pfad) {
    const zins = j < 2027 ? 0 : 1.5 * Math.min(1, teil * (j - 2026)), i = D.jahre.indexOf(j);
    if (j <= b.jahr) {
      const zj = D.werte.zinssatz[land][i], gj = b.wachstum(j);
      if (j >= 2027) ab = ab * (1 + zj / 100) / (1 + gj / 100) - fo.bip + d * zins / 100 / (1 + gj / 100);
      d = D.werte.schuld[land][i] + ab;
    } else d = d * (1 + (b.z + zins) / 100) / (1 + b.g / 100) - b.s - fo.bip;
    pruefe(`${land} ${j} Pfad mit Preisschock`, wert, j < 2027 ? d : d / (1 + s.bip / 100), 1e-9);
  }
}
if (abweichend.length) console.log(`${abweichend.length} Abweichungen über 0,3 Punkte beim realen Wachstum (Revisionen, kein Fehler): ${abweichend.join(", ")}`);
console.log(`${n} Prüfungen, ${probleme.length} Probleme; ohne vollständige Schuldenprognose: ${ohne.join(", ") || "keine"}`);
if (probleme.length) { console.log(probleme.slice(0, 40).join("\n")); process.exit(1); }
