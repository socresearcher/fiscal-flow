/* Zahlenformatierung in der gewählten Sprache.
   Deutsch: 1.234,5 · 12,3 % · 5,1 Mrd. €   Englisch: 1,234.5 · 12.3% · €5.1 bn */
(function (FF) {
  "use strict";
  const satz = (gebiet) => {
    const nf = (min, max) => new Intl.NumberFormat(gebiet, { minimumFractionDigits: min, maximumFractionDigits: max });
    return { f0: nf(0, 0), f1: nf(1, 1), f2: nf(2, 2), f3: nf(0, 3) };
  };
  const FORMATE = { de: satz("de-DE"), en: satz("en-GB") };
  const F = () => FORMATE[FF.sprache.aktuell()];
  const en = () => FF.sprache.aktuell() === "en";
  const minus = (t) => t.replace(/^-/, "−");
  /* Vorzeichen steht immer vor dem Währungszeichen: −€5.1 bn bzw. −5,1 Mrd. € */
  const geld = (text, einheit) => {
    const neg = text.startsWith("-");
    const zahl = neg ? text.slice(1) : text;
    return (neg ? "−" : "") + (en() ? `€${zahl} ${einheit === "mrd" ? "bn" : "m"}` : `${zahl} ${einheit === "mrd" ? "Mrd." : "Mio."} €`);
  };
  const proz = (text) => minus(text) + (en() ? "%" : " %");

  FF.fmt = {
    /** Wert in Mio. € → Text in der gewählten Einheit */
    wert(mio, einheit, basis) {
      if (mio == null || isNaN(mio)) return "–";
      if (einheit === "anteil" || einheit === "bip") {
        if (!basis) return "–";
        const p = (mio / basis) * 100;
        return proz((Math.abs(p) < 0.1 && p !== 0 ? F().f2 : F().f1).format(p));
      }
      const mrd = mio / 1000;
      if (Math.abs(mrd) >= 100) return geld(F().f0.format(mrd), "mrd");
      if (Math.abs(mrd) >= 0.1) return geld(F().f1.format(mrd), "mrd");
      return geld(F().f0.format(mio), "mio");
    },
    mio(mio) { return mio == null ? "–" : geld(F().f1.format(mio), "mio"); },
    prozent(p, vorzeichen) {
      if (p == null || !isFinite(p)) return "–";
      return (vorzeichen && p > 0 ? "+" : "") + proz(F().f1.format(p));
    },
    prozentGanz: (p) => proz(F().f0.format(p)),
    aenderung(neu, alt) {
      if (neu == null || alt == null || alt === 0) return null;
      return ((neu - alt) / Math.abs(alt)) * 100;
    },
    /** Jahre als Spannen: 1995–2010, 2012 */
    spannen(jahre) {
      const out = [];
      for (const j of [...jahre].map(Number).sort((a, b) => a - b)) {
        const l = out[out.length - 1];
        if (l && l[1] === j - 1) l[1] = j; else out.push([j, j]);
      }
      return out.map(([a, b]) => (a === b ? String(a) : a + "–" + b)).join(", ");
    },
    zahl1: (v) => minus(F().f1.format(v)),
    /** Zahlen des Prüfprotokolls stehen als Text mit Dezimalpunkt im Datenpaket */
    protokoll(t) { const v = Number(t); return t === "" || t == null || isNaN(v) ? String(t == null ? "" : t) : minus(F().f3.format(v)); },
  };
})(window.FF = window.FF || {});
