/* Gesamtkette nachrechnen: jede Verknüpfung mit Betrag, jede Summe, keine erfundenen Zuordnungen.
   Aufruf: node tools/check-kette.js */
const path = require("path");
const app = path.join(__dirname, "..", "app");
global.window = global;
require(path.join(app, "daten", "fiskaldaten.js"));
window.FF = { t: (s) => s, daten: window.FISKAL, sprache: { aktuell: () => "de" } };
require(path.join(app, "daten", "kette.js"));
require(path.join(app, "js", "modell.js"));
require(path.join(app, "js", "kettenmodell.js"));
const FF = window.FF, probleme = [];
let n = 0;
const pruefe = (was, a, b, tol) => { n++; if (a == null || b == null || Math.abs(a - b) > tol) probleme.push(`${was}: ${a} / ${b}`); };
for (const land of ["AT", "DE"]) for (const jahr of window.FF_KETTE.jahre) for (const art of ["cofog", "esvg"]) {
  const m = FF.kettenmodell.baue(land, jahr, art), K = (x) => m.knoten.get(x), wo = `${land} ${jahr} ${art}`;
  const summeNach = (ziel) => m.kanten.filter((e) => e.nach === ziel && e.von.startsWith("w:") && !K(e.von).eltern).reduce((a, e) => a + (e.betrag || 0), 0);
  // Bereiche der obersten Gliederung ergeben die Aggregate
  for (const z of ["bip:B1G", "e:D1", "e:B2A3G"]) pruefe(`${wo} Bereiche → ${z}`, summeNach(z), K(z).wert, 12);
  pruefe(`${wo} Entstehung`, K("bip:B1G").wert + K("bip:D21").wert - K("bip:D31").wert, K("bip:B1GQ").wert, 3);
  pruefe(`${wo} Verteilung`, K("e:D1").wert + K("e:B2A3G").wert + K("e:D2X3").wert, K("bip:B1GQ").wert, 3);
  const eink = m.kanten.filter((e) => e.von === "e:B2A3G" && e.nach.startsWith("s:")).reduce((a, e) => a + e.betrag, 0);
  pruefe(`${wo} Überschuss nach Sektoren`, eink, K("e:B2A3G").wert, K("e:B2A3G").wert * 0.005 + 5);
  // Summe der Teile (wo vollständig veröffentlicht)
  for (const k of m.knoten.values()) {
    if (!k.kinder.length || k.wert == null || k.stufe === "bip" || k.stufe === "bereich") continue;
    const teile = k.kinder.map((c) => K(c).wert);
    if (teile.some((v) => v == null)) continue;
    pruefe(`${wo} Teile ${k.key}`, teile.reduce((a, v) => a + v, 0), k.wert, Math.max(3, k.wert * 0.002));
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
console.log(`AT 2024: ${m.knoten.size} Positionen, ${m.kanten.length} Verknüpfungen; Prüfungen: ${n}, Probleme: ${probleme.length}`);
for (const p of probleme.slice(0, 20)) console.log("  " + p);
process.exitCode = probleme.length ? 1 : 0;
