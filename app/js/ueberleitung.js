/* Ansicht „Überleitungen“: Rechnungen zwischen den Bereichen als Tabelle mit Wasserfallbalken.
   Daten: FISKAL.ueberleitungen (bauen.py), je Land mit den Datensätzen geladen; Jahre ohne vollständige Werte sind null. Jede Rechnung ist eine Liste von Schritten mit
   art = start | teil | plus | minus | summe | ergebnis | rest | info. */
(function (FF) {
  "use strict";
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const alle = () => FF.daten.ueberleitungen || [];

  /* Überleitungen, in denen eine Position vorkommt */
  function fuer(dsId, dim, id) {
    return alle().filter((u) => u.verweise.some((v) => v.ds === dsId && v.dim === dim && v.knoten === id));
  }

  /* Von–bis jedes Balkens. Teile stapeln sich ab null innerhalb des Werts darüber. */
  function balken(schritte, ji) {
    let lauf = 0, teil = 0;
    return schritte.map((s) => {
      const v = s.werte[ji];
      if (v == null) return null;
      if (s.art === "teil") { const a = teil; teil += v; return [a, teil]; }
      teil = 0;
      if (s.art === "plus") { const a = lauf; lauf += v; return [a, lauf]; }
      if (s.art === "minus") { const a = lauf; lauf -= v; return [lauf, a]; }
      if (s.art !== "info") lauf = v;
      return [0, v];
    });
  }
  const da = (u, ji) => ji != null && u.schritte.some((s) => s.werte[ji] != null);
  /* Zeilen ohne Betrag in den gezeigten Jahren weglassen; ein nicht veröffentlichter Abzug bleibt stehen */
  function sichtbar(u, jahre) {
    const klein = (v) => v != null && Math.abs(v) < 0.05;
    return u.schritte.filter((s) => !["teil", "plus", "minus"].includes(s.art) || jahre.some((k) => s.werte[k] == null ? s.art === "minus" : !klein(s.werte[k])));
  }
  function grenzen(u, jahre, teiler) {
    let lo = 0, hi = 0;
    for (const ji of jahre) {
      for (const b of balken(u.schritte, ji)) {
        if (!b) continue;
        lo = Math.min(lo, b[0] / teiler(ji), b[1] / teiler(ji));
        hi = Math.max(hi, b[0] / teiler(ji), b[1] / teiler(ji));
      }
    }
    return [lo, hi || 1];
  }

  const KLASSE = { start: "u-summe", summe: "u-summe", ergebnis: "u-summe", rest: "u-summe", teil: "u-teil", plus: "u-plus", minus: "u-minus", info: "u-teil" };

  function rechnung(ziel, u, opt, bereich) {
    const { ji, vgl, einheit } = opt;
    const J = FF.daten.jahre;
    const teiler = einheit === "bip" ? u.bip[ji] : 1;
    const block = h("div", "ueb-land", null, ziel);
    const mitVgl = vgl != null && vgl !== ji, schritte = sichtbar(u, mitVgl ? [ji, vgl] : [ji]);
    const t = h("table", "daten ueb", null, block);
    h("caption", "unsichtbar", `${u.titel} – ${opt.landName(u.land)} ${J[ji]}`, t);
    const kopf = h("tr", null, null, h("thead", null, null, t));
    h("th", null, FF.t("Schritt"), kopf).scope = "col";
    h("td", "ueb-b", null, kopf).setAttribute("aria-hidden", "true");
    h("th", "zahl", J[ji], kopf).scope = "col";
    if (mitVgl) h("th", "zahl", J[vgl], kopf).scope = "col";
    const tb = h("tbody", null, null, t);
    const [lo, hi] = bereich;
    const pos = (v) => ((v - lo) / (hi - lo)) * 100;
    const bs = balken(schritte, ji);
    const wert = (s, k) => FF.fmt.wert(s.werte[k], einheit, einheit === "bip" ? u.bip[k] : null);
    schritte.forEach((s, i) => {
      const tr = h("tr", "ueb-" + s.art, null, tb);
      const th = h("th", null, null, tr);
      th.scope = "row";
      h("span", null, s.name, th);
      if (s.hinweis) h("span", "klein ueb-h", s.hinweis, th);
      if (s.art === "minus" && s.werte[ji] <= -0.05) h("span", "klein ueb-h", FF.t("Eurostat weist hier einen negativen Betrag aus; er erhöht die Einnahme des Staates."), th);
      const td = h("td", "ueb-b", null, tr);
      td.setAttribute("aria-hidden", "true");
      const spur = h("div", "spur", null, td);
      if (bs[i]) {
        const a = pos(bs[i][0] / teiler), b = pos(bs[i][1] / teiler);
        const m = h("i", KLASSE[s.art] || "u-teil", null, spur);
        m.style.left = Math.min(a, b) + "%";
        m.style.width = Math.max(0.4, Math.abs(b - a)) + "%";
      }
      if (lo < 0) h("b", null, null, spur).style.left = pos(0) + "%";
      h("td", "zahl ueb-w", s.werte[ji] == null ? FF.t("nicht veröffentlicht") : wert(s, ji), tr);
      if (mitVgl) h("td", "zahl ueb-v", s.werte[vgl] == null ? "–" : wert(s, vgl), tr).dataset.jahr = J[vgl];
    });
    // Differenz zwischen gerechnetem und amtlichem Endwert offen nennen (Rundung der Quellen)
    const ende = u.schritte.findIndex((s) => s.art === "ergebnis");
    if (ende > 0) {
      let lauf = 0;
      for (const s of u.schritte.slice(0, ende)) {
        const v = s.werte[ji] || 0;
        if (s.art === "start" || s.art === "summe") lauf = v;
        else if (s.art === "plus") lauf += v;
        else if (s.art === "minus") lauf -= v;
      }
      const d = (u.schritte[ende].werte[ji] || 0) - lauf;
      if (Math.abs(d) >= 0.05) h("p", "klein", FF.t("Rundung der Quelle: {w}", { w: FF.fmt.mio(d) }), block);
    }
  }

  /* opt: { land, landName, ji, vgl, einheit, beiVerweis(v) } */
  function zeichne(ziel, opt) {
    const offen = new Set([...ziel.querySelectorAll("details[open]")].map((d) => d.dataset.id));
    ziel.replaceChildren();
    const kopf = h("section", "karte ueb-kopf", null, ziel);
    h("h2", null, FF.t("Überleitungen"), kopf);
    h("p", null, FF.t("Dieselbe Größe ist in den drei Bereichen verschieden abgegrenzt. Diese Rechnungen führen von einem Wert zum anderen – nur mit amtlichen Werten, ohne Schätzung. Wo sich etwas nicht zuordnen lässt, steht ein Rest oder ein Vergleich statt einer Rechnung."), kopf);
    const leg = h("div", "legende", null, kopf);
    for (const [cls, text] of [["u-summe", "Gesamtwert"], ["u-teil", "Teil des Werts darüber"], ["u-plus", "kommt hinzu"], ["u-minus", "geht ab"]]) {
      const s = h("span", "leg", null, leg);
      h("i", "leg-m " + cls, null, s);
      s.appendChild(document.createTextNode(FF.t(text)));
    }
    const bip = opt.einheit === "bip";
    const liste = alle().filter((u) => u.land === opt.land);
    if (!liste.some((u) => u.id === "d5")) h("p", "hinweis", FF.t("Eurostat führt für dieses Land keine Sektorkonten. Die Rechnungen zu Produktionsabgaben, Einkommensteuern und Sozialbeiträgen sind deshalb nicht möglich."), kopf);
    for (const u0 of liste) {
      const id = u0.id;
      const karte = h("section", "karte ueb-karte", null, ziel);
      karte.id = "ueb-" + id;
      karte.tabIndex = -1;
      const titel = h("div", "ueb-titel", null, karte);
      h("h2", null, u0.titel, titel);
      const rest = u0.schritte.some((s) => s.art === "rest"), voll = da(u0, opt.ji);
      // Die letzte Zeile vor dem Ergebnis weist aus, wo zwei amtliche Tabellen nicht übereinstimmen
      const ende = u0.schritte.findIndex((s) => s.art === "ergebnis"), offenerRest = ende > 0 && Math.abs(u0.schritte[ende - 1].werte[opt.ji] || 0) >= 0.05 && u0.schritte[ende - 1].art === "plus";
      h("span", "etikett", FF.t(!voll ? "für dieses Jahr nicht möglich" : u0.vergleich ? "Vergleich, keine Rechnung" : rest ? "nicht genau zuordenbar" : offenerRest ? "mit Unterschied der Tabellen" : "geht genau auf"), titel);
      h("p", null, u0.text, karte);
      const reihe = h("div", "ueb-reihe", null, karte);
      if (voll) rechnung(reihe, u0, opt, grenzen(u0, [opt.ji], (ji) => (bip ? u0.bip[ji] : 1)));
      else h("p", "hinweis", (u0.luecken && u0.luecken[FF.daten.jahre[opt.ji]]) || FF.t("Eurostat führt für dieses Jahr nicht alle nötigen Werte."), reihe);
      if (u0.gruende) {
        h("h3", null, FF.t("Warum sich die Werte unterscheiden"), karte);
        const ul = h("ul", "einfach", null, karte);
        for (const g of new Set(u0.gruende)) h("li", null, g, ul);
      }
      h("h3", null, FF.t("Im Diagramm ansehen"), karte);
      const leiste = h("div", "aktionen", null, karte);
      for (const v of u0.verweise) {
        const ds = FF.daten.datensaetze.find((d) => d.id === v.ds);
        // Ziel nur anbieten, wenn das Land diese Gliederung hat
        if (!ds || (v.kette && !ds.ketten.some((k) => k.id === v.kette)) || (v.dim && !ds.dims[v.dim])) continue;
        const D = v.dim ? FF.modell.vorbereiten(ds).dims[v.dim] : null;
        const k = D && v.knoten ? D.map.get(v.knoten) : null;
        if (v.knoten && !k) continue;
        const b = h("button", "btn umbruch", null, leiste);
        b.type = "button";
        b.appendChild(FF.icon("flows"));
        h("span", null, ds.titel.split(" (")[0] + (k ? ": " + k.name : ""), b);
        b.addEventListener("click", () => opt.beiVerweis(v));
      }
      const det = h("details", "begriffe", null, karte);
      det.dataset.id = id;
      det.open = offen.has(id);
      h("summary", null, FF.t("Herkunft der Werte"), det);
      const ul = h("ul", "quellen", null, det);
      for (const q of new Set(sichtbar(u0, [opt.ji]).map((s) => s.quelle).filter(Boolean))) FF.panel.quelleEintrag(q, ul);
    }
  }

  FF.ueberleitung = { zeichne, fuer, balken };
})(window.FF = window.FF || {});
