/* Gesamtkette nachrechnen: jede Verknüpfung mit Betrag, jede Summe, keine erfundenen Zuordnungen.
   Aufruf: node tools/check-kette.js */
const fs = require("fs"), path = require("path");
const app = path.join(__dirname, "..", "app");
global.window = global;
require("./load-data.js");
Object.assign(window.FF, { t: (s) => s, daten: window.FISKAL, sprache: { aktuell: () => "de" } });
require(path.join(app, "daten", "kette.js"));
for (const f of fs.readdirSync(path.join(app, "daten", "kette"))) require(path.join(app, "daten", "kette", f));
require(path.join(app, "js", "modell.js"));
require(path.join(app, "js", "kettenmodell.js"));
const FF = window.FF, probleme = [];
let n = 0, ohne = 0;
const pruefe = (was, a, b, tol) => { n++; if (a == null || b == null || Math.abs(a - b) > tol) probleme.push(`${was}: ${a} / ${b}`); };
const laender = Object.keys(window.FF_KETTE.laender);
if (laender.length !== window.FISKAL.laender.length) probleme.push(`nur ${laender.length} Länder`);
for (const land of laender) for (const jahr of window.FF_KETTE.jahre) for (const art of ["cofog", "esvg"]) {
  const m = FF.kettenmodell.baue(land, jahr, art), K = (x) => m.knoten.get(x), wo = `${land} ${jahr} ${art}`;
  const summeNach = (ziel) => m.kanten.filter((e) => e.nach === ziel && e.von.startsWith("w:") && !K(e.von).eltern).reduce((a, e) => a + (e.betrag || 0), 0);
  // Bereiche der obersten Gliederung ergeben die Aggregate
  // Ausgewiesene Unterschiede zwischen Eurostat-Tabellen (daten/kette_pruefung.csv) gehen mit ihrem Betrag in den Vergleich ein
  const A = m.abweichung, alleBereiche = (p) => m.kanten.filter((e) => e.nach === p && !K(e.von).eltern && e.von.startsWith("w:")).every((e) => e.betrag != null);
  if (K("bip:B1GQ").wert == null) { ohne++; continue; }
  for (const [z, a] of [["bip:B1G", "B1G"], ["e:D1", "D1"], ["e:B2A3G", "B2A3G"]]) {
    if (alleBereiche(z)) pruefe(`${wo} Bereiche → ${z}`, summeNach(z) - (A[a] || 0), K(z).wert, 12); else ohne++;
  }
  pruefe(`${wo} Entstehung`, K("bip:B1G").wert + K("bip:D21").wert - K("bip:D31").wert - (A.DIFF || 0), K("bip:B1GQ").wert, 3);
  pruefe(`${wo} Verteilung`, K("e:D1").wert + K("e:B2A3G").wert + K("e:D2X3").wert - (A.DIFF || 0), K("bip:B1GQ").wert, 3);
  const eink = m.kanten.filter((e) => e.von === "e:B2A3G" && e.nach.startsWith("s:")).reduce((a, e) => a + e.betrag, 0);
  if (m.ohneSektoren || K("s:B2A3G").wert == null) ohne++;
  else pruefe(`${wo} Überschuss nach Sektoren`, eink - (land === "IE" ? 0 : A.SEKTOR || 0), K("e:B2A3G").wert, K("e:B2A3G").wert * 0.005 + 5);
  // Summe der Teile (wo vollständig veröffentlicht)
  for (const k of m.knoten.values()) {
    if (!k.kinder.length || k.wert == null || k.stufe === "bip" || k.stufe === "bereich") continue;
    const teile = k.kinder.map((c) => K(c).wert);
    if (teile.some((v) => v == null)) continue;
    // Irland: Die Summe der Sektoren enthält die statistische Differenz
    pruefe(`${wo} Teile ${k.key}`, teile.reduce((a, v) => a + v, 0) - (k.key === "s:B2A3G" ? A.DIFF || 0 : 0), k.wert, Math.max(3, k.wert * 0.002));
  }
  for (const e of m.kanten) {
    if (!FF.kettenmodell.ARTEN[e.art]) probleme.push(`${wo} unbekannte Art ${e.art}`);
    // Ohne Zuordnung darf an keiner Verbindung ein Betrag stehen
    if ((e.art === "fehlt" || e.art === "indirekt" || e.art === "definition") && e.betrag != null) probleme.push(`${wo} Betrag ohne Beleg ${e.von} → ${e.nach}`);
    // Ein Teilbetrag ist nie größer als beide Enden
    if (e.betrag != null && e.betrag > 0) {
      const max = Math.max(K(e.von).wert || 0, K(e.nach).wert || 0);
      n++; if (e.betrag > max * 1.002 + 3) probleme.push(`${wo} Betrag über den Positionen ${e.von} → ${e.nach}: ${e.betrag} > ${max}`);
    }
    // Keine Zuordnung von Einnahmen zu Ausgaben
    if (e.von.startsWith("r:") && /^[fu]:/.test(e.nach) && e.art !== "fehlt") probleme.push(`${wo} Einnahme einer Ausgabe zugeordnet ${e.von} → ${e.nach}`);
  }
}
const m = FF.kettenmodell.baue("AT", "2024", "cofog");
console.log(`AT 2024: ${m.knoten.size} Positionen, ${m.kanten.length} Verknüpfungen; ${laender.length} Länder, Prüfungen: ${n}, nicht prüfbar (nicht veröffentlicht): ${ohne}, Probleme: ${probleme.length}`);
for (const p of probleme.slice(0, 20)) console.log("  " + p);
process.exitCode = probleme.length ? 1 : 0;
