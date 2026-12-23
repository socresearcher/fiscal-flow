/* Detailansicht (Knoten, Fluss), Tooltip und Quellen-/Prüfansicht. Alle Texte per textContent. */
(function (FF) {
  "use strict";
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const knopf = (text, titel, aktion, eltern, cls, ic) => {
    const b = h("button", "btn" + (cls ? " " + cls : ""), null, eltern);
    b.type = "button";
    if (ic) b.appendChild(FF.icon(ic));
    h("span", null, text, b);
    if (titel) b.title = titel; // sichtbarer Text bleibt der zugängliche Name
    b.addEventListener("click", aktion);
    return b;
  };

  /* Jede Tabelle in einen waagerecht rollenden Behälter, damit schmale Fenster nicht überlaufen */
  function huellen(ziel) {
    for (const t of ziel.querySelectorAll("table.daten")) {
      if (t.parentElement.classList.contains("tabelle-huelle")) continue;
      const w = document.createElement("div");
      w.className = "tabelle-huelle";
      w.tabIndex = 0;
      w.setAttribute("role", "region");
      w.setAttribute("aria-label", FF.t("Tabelle"));
      t.replaceWith(w);
      w.appendChild(t);
    }
  }

  /* ───── Tooltip ───── */
  function tooltip() {
    const t = h("div", "tooltip", null, document.body);
    t.setAttribute("role", "tooltip");
    t.hidden = true;
    return {
      zeige(teile, x, y) {
        t.replaceChildren();
        for (const p of teile) {
          if (p.wert != null) {
            const w = h("div", "tt-w", null, t);
            if (p.symbol) w.appendChild(FF.icon(p.symbol));
            w.appendChild(document.createTextNode(p.wert));
          }
          if (p.titel != null) h("div", "tt-t", p.titel, t);
          if (p.zeile != null) h("div", "tt-z", p.zeile, t);
          if (p.hinweis) h("div", "tt-h", p.hinweis, t);
        }
        t.hidden = false;
        const r = t.getBoundingClientRect();
        let lx = x + 14, ly = y + 14;
        if (lx + r.width > window.innerWidth - 6) lx = x - r.width - 14;
        if (ly + r.height > window.innerHeight - 6) ly = y - r.height - 14;
        t.style.left = Math.max(6, lx) + "px";
        t.style.top = Math.max(6, ly) + "px";
      },
      weg() { t.hidden = true; },
    };
  }

  function quelleEintrag(id, eltern) {
    const q = FF.daten.quellen[id];
    if (!q) return;
    const li = h("li", "quelle", null, eltern);
    const a = h("a", null, q.titel, li);
    a.href = FF.sprache.url(q.url);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (q.stand) h("div", "klein", q.stand, li);
    if (q.hinweis) h("div", "klein", q.hinweis, li);
  }

  /* Klappt den ganzen Detailbereich ein, wie der Knopf „Details“ im Band; nur, wo er eine feste Spalte ist */
  function einklappKnopf(zeile) {
    const b = h("button", "btn icon panel-ein", null, zeile);
    b.type = "button";
    b.title = FF.t("Detailbereich ausblenden (D)");
    b.setAttribute("aria-label", b.title);
    b.appendChild(FF.icon("chevron-right"));
    b.addEventListener("click", () => document.getElementById("b-details").click());
  }
  /* Kopfzeile mit Schließen-Knopf */
  function kopfZeile(ziel, ctx, landText, titel, symbol) {
    const kopf = h("div", "panel-kopf", null, ziel);
    const zeile = h("div", "panel-kopfzeile", null, kopf);
    h("div", "panel-land", landText, zeile);
    if (ctx.schliessen) {
      const b = h("button", "btn icon panel-zu", null, zeile);
      b.type = "button";
      b.title = FF.t("Details schließen (Esc)");
      b.setAttribute("aria-label", FF.t("Details schließen"));
      b.appendChild(FF.icon("x"));
      b.addEventListener("click", ctx.schliessen);
    }
    einklappKnopf(zeile);
    const h2 = h("h2", "panel-titel", null, kopf);
    if (symbol) h2.appendChild(FF.icon(symbol));
    h2.appendChild(document.createTextNode(titel));
    return kopf;
  }

  /* ───── Begriffe ───── */
  function begriff(id) { return (FF.daten.begriffe || []).find((b) => b.id === id) || null; }
  /* Begriff eines Knotens; im Sozialschutz (nationale Gliederungen ohne ESVG-Code) die Statistik selbst */
  function begriffFuer(ds, t) {
    if (t && t.begriff) return begriff(t.begriff);
    return ds.bereich === "sozial" ? begriff(ds.land === "DE" ? "Sozialbudget" : "ESSOSS") : null;
  }
  const begriffTitel = (b) => (b.kennung && b.kennung !== b.name ? b.kennung + " – " : "") + b.name;
  function bedeutung(ziel, ds, k, D) {
    const t = D ? D.map.get(k.id) : null;
    const b = k.art === "saldo" && ds.bereich === "staat" ? begriff("B.9") : begriffFuer(ds, t);
    if (!b) return;
    const det = h("details", "bedeutung", null, ziel);
    det.open = true;
    h("summary", null, FF.t("Was bedeutet das?"), det);
    h("p", "bed-t", begriffTitel(b), det);
    h("p", null, b.text, det);
    if (t && t.begriffTeil) h("p", "klein", FF.t("Diese Position ist ein Teil davon."), det);
  }
  /* Aufklappbare Erklärliste unter einer Tabelle: nur Begriffe, die in ihr vorkommen */
  function begriffListe(ziel, knoten, dsListe) {
    const ids = new Map();
    for (const t of knoten) if (t.begriff && !ids.has(t.begriff)) ids.set(t.begriff, begriff(t.begriff));
    for (const ds of dsListe) if (ds.bereich === "sozial") { const b = begriffFuer(ds, null); ids.set(b.id, b); }
    const liste = [...ids.values()].filter(Boolean);
    if (!liste.length) return;
    const det = h("details", "begriffe", null, ziel);
    h("summary", null, FF.t("Begriffe in dieser Tabelle ({n})", { n: liste.length }), det);
    begriffDl(det, liste);
  }
  function begriffDl(ziel, liste) {
    const dl = h("dl", "begriff-liste", null, ziel);
    for (const b of liste) {
      h("dt", null, begriffTitel(b), dl);
      h("dd", null, b.text, dl);
    }
    return dl;
  }

  /* Kleine Linie über alle Jahre mit Wert; Lücken unterbrechen sie, das gewählte Jahr ist markiert */
  function linie(ziel, punkte, jahr, form) {
    const NS = "http://www.w3.org/2000/svg", B = 300, H = 84, U = 16;
    const el = (tag, attr, e) => { const x = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attr)) x.setAttribute(k, v); if (e) e.appendChild(x); return x; };
    const gut = punkte.filter((p) => p[1] != null);
    if (gut.length < 2) return;
    const a = +gut[0][0], z = +gut[gut.length - 1][0], max = Math.max(...gut.map((p) => p[1]), 0), min = Math.min(...gut.map((p) => p[1]), 0);
    const x = (j) => 4 + ((+j - a) / (z - a)) * (B - 8), y = (v) => 14 + (1 - (v - min) / (max - min || 1)) * (H - U - 18);
    const svg = el("svg", { viewBox: `0 0 ${B} ${H}`, class: "mini-linie", role: "img", "aria-label": `${gut[0][0]}: ${form(gut[0][1])} – ${z}: ${form(gut[gut.length - 1][1])}` }, ziel);
    el("line", { x1: 4, x2: B - 4, y1: y(0), y2: y(0), class: "null" }, svg);
    let d = "", letztes = null;
    for (const [j, v] of gut) { d += (letztes === +j - 1 ? "L" : "M") + x(j).toFixed(1) + " " + y(v).toFixed(1); letztes = +j; }
    el("path", { d, class: "kurve" }, svg);
    const akt = gut.find((p) => p[0] === jahr);
    if (akt) el("circle", { cx: x(akt[0]), cy: y(akt[1]), r: 3.5, class: "punkt" }, svg);
    for (const [t, px, anker] of [[gut[0][0], 4, "start"], [String(z), B - 4, "end"]]) el("text", { x: px, y: H - 3, "text-anchor": anker }, svg).textContent = t;
    el("text", { x: 4, y: 10, "text-anchor": "start" }, svg).textContent = form(gut[0][1]);
    el("text", { x: B - 4, y: 10, "text-anchor": "end" }, svg).textContent = form(gut[gut.length - 1][1]);
  }

  /* ───── Knotendetails ───── */
  function knoten(ziel, ctx) {
    const { ds, graph, k, einheit, aktionen, istGruppe, versteckbar } = ctx;
    const J = FF.daten.jahre;
    ziel.replaceChildren();
    const kopf = kopfZeile(ziel, ctx, `${ds.land} · ${ds.titel} · ${ds.dims[k.dim] ? ds.dims[k.dim].name : ""}`, k.name, FF.symbol(ds, k.dim, k.mitglieder ? null : k.id));
    const V = FF.modell.vorbereiten(ds);
    const D = V.dims[k.dim];
    if (D && D.map.has(k.id)) {
      const pf = D.pfad(k.id);
      if (pf.length > 1) h("div", "pfad", pf.slice(0, -1).map((x) => D.map.get(x).name).join(" › "), kopf);
      const t = D.map.get(k.id);
      if (t.code) h("div", "klein", FF.t("Code: {code}", { code: t.code }), kopf);
      const deutsch = FF.sprache.deutsch(ds.dims[k.dim].knoten.find((x) => x.id === k.id));
      if (deutsch) h("div", "klein original", `Deutsch: ${deutsch}`, kopf).lang = "de";
    }
    // Über einen Fluss geöffnet: ihn nennen; Werte und Regler darunter gelten für die Position
    const l = ctx.fluss;
    if (l) {
      h("p", "fluss-hinweis", FF.t("Gewählter Fluss: {von} → {nach}: {wert}", { von: l.qk.name, nach: l.zk.name, wert: FF.fmt.wert(l.werte[graph.ji], "mrd") }), ziel);
      if (l.art === "kontext") h("p", "hinweis", FF.t("Kontext: Diese Tabelle lässt sich nicht nach dem Fokus aufteilen."), ziel);
      if (l.art === "ebene") h("p", "hinweis", FF.t("Zusammenfassung innerhalb derselben Gliederung (kein Zahlungsstrom)."), ziel);
    }
    if (k.hinweis) h("p", "hinweis", k.hinweis, ziel);
    if (k.art === "zwischen") h("p", "hinweis", FF.t("Zwischenebene: Die angrenzende Tabelle gliedert hier nicht feiner, oder Zwischenebenen sind eingeschaltet. Der Knoten fasst seine sichtbaren Unterpositionen zusammen."), ziel);
    if (k.art === "auto") h("p", "hinweis", FF.t("Automatisch gebündelt, weil jede Position unter der eingestellten Schwelle liegt."), ziel);
    if (k.intern) h("p", "hinweis", FF.t("Interne Zahlung zwischen Systemen: nicht additiv zu den übrigen Werten."), ziel);
    if (k.kontext) h("p", "hinweis", FF.t("Kontext: Diese Werte lassen sich nicht nach dem gewählten Fokus aufteilen und zeigen den gesamten Fluss."), ziel);
    if (k.art === "saldo") h("p", "hinweis", FF.t("Saldo, kein Zahlungsstrom: Differenz zwischen Einnahmen und Ausgaben der angeschlossenen Positionen. Im Diagramm schraffiert und unten abgesetzt."), ziel);
    if (ctx.sim) FF.sim.regler(ziel, ctx.sim);
    else if (k.art === "saldo") h("p", "hinweis", FF.t("Der Saldo lässt sich nicht direkt ändern: Er ergibt sich aus den Änderungen an Einnahmen und Ausgaben."), ziel);
    bedeutung(ziel, ds, k, D);

    // Aktionen
    const leiste = h("div", "aktionen", null, ziel);
    if (k.art !== "saldo") {
      if (k.kannAuf) knopf(FF.t("Aufklappen"), FF.t("Unterpositionen anzeigen"), () => aktionen.umschalten(k), leiste, "primaer", "plus-circle");
      else if (k.offen || k.art === "zwischen") knopf(FF.t("Zuklappen"), FF.t("Unterpositionen zusammenfassen"), () => aktionen.umschalten(k), leiste, null, "minus-circle");
      if (istGruppe) knopf(FF.t("Auftrennen"), FF.t("Gruppe wieder in ihre Positionen auftrennen"), () => aktionen.auftrennen(k), leiste, null, "split");
      if (D && (D.map.has(k.id) || istGruppe)) {
        const fokusAn = graph.fokus && graph.fokus.dim === k.dim && graph.fokus.id === k.id;
        knopf(FF.t(fokusAn ? "Fokus aufheben" : "Fokus"), FF.t(fokusAn ? "Wieder alle Flüsse zeigen" : "Nur Flüsse zeigen, die durch diesen Knoten laufen"), () => aktionen.fokus(fokusAn ? null : k), leiste, fokusAn ? "an" : "", "fokus");
      }
      if (versteckbar) knopf(FF.t("Ausblenden"), FF.t("Diesen Knoten und seine Flüsse ausblenden"), () => aktionen.ausblenden(k), leiste, null, "eye-off");
      if (k.art !== "zwischen") knopf(FF.t(ctx.inAuswahl ? "Vorgemerkt" : "Vormerken"), FF.t(ctx.inAuswahl ? "Nicht mehr zum Zusammenführen vormerken" : "Zum Zusammenführen mit anderen Positionen derselben Stufe vormerken (auch mit Strg-Klick)"), () => aktionen.auswahl(k), leiste, ctx.inAuswahl ? "an" : "", "merge");
    }

    const gleich = FF.laender.fuer(k.dim, k.id);
    if (gleich && aktionen.laender) knopf(FF.t("Länder vergleichen"), FF.t("Diese Position im Ländervergleich mit EU und OECD zeigen"), () => aktionen.laender(gleich), leiste, null, "vergleich");

    // Zusammenhang mit anderen Bereichen
    const bruecken = FF.ueberleitung.fuer(ds.simId || ds.id, k.dim, k.id);
    if (bruecken.length && aktionen.ueberleitung) {
      const kasten = h("div", "verbindung", null, ziel);
      h("p", null, FF.t("Diese Größe steht auch in einem anderen Bereich, dort mit anderer Abgrenzung. Die Überleitung zeigt, wie die Werte zusammenhängen."), kasten);
      for (const b of bruecken) knopf(b.titel, FF.t("Überleitung öffnen"), () => aktionen.ueberleitung(b.id), kasten, "umbruch", "bruecke");
    }

    // Werte
    const alleJ = J.map((_, i) => i).filter((i) => k.werte[i] != null);
    if (alleJ.length > 6) linie(ziel, alleJ.map((i) => [J[i], einheit === "bip" ? (ds.bip.werte[J[i]] ? (k.werte[i] / ds.bip.werte[J[i]]) * 100 : null) : k.werte[i] / 1000]), J[graph.ji],
      einheit === "bip" ? (v) => FF.fmt.prozent(v) : (v) => FF.fmt.wert(v * 1000, "mrd"));
    const werteTabelle = (wohin, jahre) => {
      const t = h("table", "daten kompakt", null, wohin);
      const cap = h("caption", null, FF.t("Werte"), t);
      cap.className = "unsichtbar";
      const th = h("tr", null, null, h("thead", null, null, t));
      for (const s of ["Jahr", "Wert", "Mio. €", "Δ Vorjahr", "Anteil"]) { const c = h("th", s === "Jahr" ? null : "zahl", FF.t(s), th); c.scope = "col"; }
      const tb = h("tbody", null, null, t);
      for (const ji of jahre) {
        const j = J[ji], v = k.werte[ji], sum = graph.stufenSumme[k.dim] ? graph.stufenSumme[k.dim][ji] : null;
        const tr = h("tr", ji === graph.ji ? "aktuell" : null, null, tb);
        const c = h("th", "jahr", j, tr);
        c.scope = "row";
        const basis = einheit === "bip" ? ds.bip.werte[j] : einheit === "anteil" ? sum : null;
        h("td", "zahl", FF.fmt.wert(v, einheit, basis), tr);
        h("td", "zahl", v == null ? "–" : FF.fmt.zahl1(v), tr);
        const p = ji > 0 ? FF.fmt.aenderung(v, k.werte[ji - 1]) : null;
        h("td", "zahl", p == null ? "–" : FF.fmt.prozent(p, true), tr);
        h("td", "zahl", v == null || !sum || k.art === "zwischen" ? "–" : FF.fmt.prozent((v / sum) * 100), tr);
      }
    };
    const nahe = alleJ.filter((i) => i > graph.ji - 3 && i < graph.ji + 3).slice(-5);
    werteTabelle(ziel, nahe);
    if (alleJ.length > nahe.length) {
      const det = h("details", "begriffe", null, ziel);
      h("summary", null, FF.t("Alle Jahre ({spanne})", { spanne: FF.fmt.spannen(alleJ.map((i) => J[i])) }), det);
      werteTabelle(det, [...alleJ].reverse());
    }
    h("p", "klein", FF.t("Datenstand: {liste}", { liste: nahe.map((i) => J[i] + " " + (ds.jahrStatus[J[i]] || "–")).join(" · ") }), ziel);

    // Bestandteile
    if (D && D.map.has(k.id) && D.kinder.has(k.id)) {
      const z = FF.modell.zusammensetzung(ds, graph, k.dim, k.id, ctx.intern, FF.sim.fuer(ds.simId || ds.id));
      if (z && z.kinder.length) {
        h("h3", null, FF.t("Bestandteile {jahr}", { jahr: J[graph.ji] }), ziel);
        const liste = h("ul", "bestandteile", null, ziel);
        const sum = z.kinder.reduce((s, c) => s + (c.werte[graph.ji] || 0), 0);
        for (const c of z.kinder) {
          const v = c.werte[graph.ji];
          const li = h("li", null, null, liste);
          const zeile = h("div", "bt-zeile", null, li);
          h("span", "bt-n", c.name, zeile);
          h("span", "bt-w", FF.fmt.wert(v, "mrd"), zeile);
          const bal = h("div", "bt-balken", null, li);
          const f = h("i", null, null, bal);
          f.style.width = (sum && v ? Math.max(0.5, (v / sum) * 100) : 0) + "%";
        }
        h("p", "klein", FF.t("Die Summe der Bestandteile kann wegen Rundung der Quelle geringfügig abweichen."), ziel);
      }
    }
    // Gruppen
    if (istGruppe && k.mitglieder) {
      h("h3", null, FF.t("Zusammengeführt aus"), ziel);
      const ul = h("ul", "einfach", null, ziel);
      for (const m of k.mitglieder) h("li", null, D.map.get(m) ? D.map.get(m).name : m, ul);
    }
    // Quellen
    h("h3", null, FF.t("Quellen"), ziel);
    const ul = h("ul", "quellen", null, ziel);
    const ids = new Set();
    for (const p of graph.paare) if (p.a === k.dim || p.b === k.dim) for (const q of p.quellen) ids.add(q);
    if (k.art === "saldo") for (const q of ds.quellenListe) ids.add(q);
    for (const q of ids) quelleEintrag(q, ul);
    for (const p of graph.paare) if ((p.a === k.dim || p.b === k.dim) && p.hinweis) h("p", "klein", `${ds.dims[p.a].kurz} → ${ds.dims[p.b].kurz}: ${p.hinweis}`, ziel);
    huellen(ziel);
  }

  /* ───── Flussdetails ───── */

  /* ───── Startinhalt des Panels ───── */
  function start(ziel, graphen) {
    ziel.replaceChildren();
    const kopf = h("div", "panel-kopfzeile", null, ziel);
    h("h2", "panel-titel", FF.t("Details"), kopf);
    einklappKnopf(kopf);
    h("p", null, FF.t("Eine Position oder einen Fluss anklicken: Bedeutung, Werte aller Jahre, Bestandteile und Quellen erscheinen hier."), ziel);
    const ul = h("ul", "tipps-ic", null, ziel);
    for (const [ic, t] of [
      ["plus-circle", "Der Kreis neben einer Position klappt Unterpositionen auf oder zu."],
      ["regler", "In den Details einer Position lässt sich ihr Betrag ändern: eine Simulation, die bis zum Schließen der Sitzung bleibt."],
      ["fokus", "„Fokus“ zeigt nur die Flüsse durch eine Position."],
      ["merge", "Mit Strg-Klick mehrere Positionen vormerken und zusammenführen."],
      ["search", "Taste / öffnet die Suche nach Positionen."],
      ["undo", "Strg + Z macht jeden Schritt rückgängig."],
    ]) { const li = h("li", null, null, ul); li.appendChild(FF.icon(ic)); h("span", null, FF.t(t), li); }
    for (const g of graphen) {
      if (!g || g.fehler) continue;
      h("h3", null, FF.t("{land}: Datengrundlage dieser Ansicht", { land: g.ds.land }), ziel);
      const ul2 = h("ul", "einfach", null, ziel);
      // Quellen je Herausgeber zusammenfassen, mit Tabellenkennung, falls der Titel eine nennt (z. B. „Eurostat (nama_10_gdp, nama_10_a10)“)
      const quellText = (liste) => {
        const m = new Map();
        for (const q of liste) {
          const t = FF.daten.quellen[q].titel;
          const wer = t.split(":")[0];
          const tab = (t.match(/\(([a-z]+_[a-z0-9_]+)\)/) || [])[1];
          if (!m.has(wer)) m.set(wer, []);
          if (tab && !m.get(wer).includes(tab)) m.get(wer).push(tab);
        }
        return [...m].map(([wer, tabs]) => (tabs.length ? `${wer} (${tabs.join(", ")})` : wer)).join(", ");
      };
      for (const p of g.paare) h("li", "klein", `${g.ds.dims[p.a].kurz} → ${g.ds.dims[p.b].kurz}: ${quellText(p.quellen)}` + (p.hinweis ? ` – ${p.hinweis}` : ""), ul2);
    }
  }

  /* ───── Quellen und Prüfprotokoll ───── */
  function quellenSeite(ziel, dsListe) {
    ziel.replaceChildren();
    const P = FF.daten;
    const sek = h("section", "karte", null, ziel);
    h("h2", null, FF.t("Grundsätze"), sek);
    const ul = h("ul", "einfach", null, sek);
    for (const g of P.grundsaetze) h("li", null, g, ul);
    h("p", "klein", FF.t("Version {version}, Daten vom {datum}. {n} automatische Gegenproben, davon {a} mit Abweichung.", { version: P.version, datum: P.erstellt, n: P.pruefungen.anzahl, a: P.pruefungen.abweichungen }), sek);

    for (const ds of dsListe) {
      const s = h("section", "karte", null, ziel);
      h("h2", null, `${ds.land}: ${ds.titel}`, s);
      const tj = h("table", "daten kompakt pl-karten", null, s);
      const tr0 = h("tr", null, null, h("thead", null, null, tj));
      // Summenspalten aus den Daten (ohne Saldo; das BIP steht immer in der letzten Spalte)
      const arten = Object.keys(ds.summenNamen).filter((a) => a !== "saldo" && a !== "bip");
      const spalten = [FF.t("Jahr"), FF.t("Datenstand")].concat(arten.map((a) => ds.summenNamen[a]), [FF.t("BIP")]);
      spalten.forEach((x, i) => { h("th", i < 2 ? null : "zahl", x, tr0).scope = "col"; });
      const tb = h("tbody", null, null, tj);
      for (const j of P.jahre.filter((x) => ds.jahrStatus[x] || ds.summen[x]).reverse()) {
        const tr = h("tr", null, null, tb);
        h("th", "jahr", j, tr).scope = "row";
        h("td", null, ds.jahrStatus[j] || "–", tr);
        for (const a of arten) h("td", "zahl", ds.summen[j] && ds.summen[j][a] != null ? FF.fmt.wert(ds.summen[j][a], "mrd") : FF.t("nicht veröffentlicht"), tr);
        h("td", "zahl", FF.fmt.wert(ds.bip.werte[j], "mrd"), tr);
        [...tr.children].forEach((c, i) => { if (i) c.dataset.l = spalten[i]; }); // Spaltenname für die Kartenansicht am Smartphone
      }
      if (ds.hinweise && ds.hinweise.length) {
        h("h3", null, FF.t("Hinweise und Lücken"), s);
        const ul2 = h("ul", "einfach", null, s);
        for (const x of ds.hinweise) h("li", null, x, ul2);
      }
      h("h3", null, FF.t("Tabellen und Jahre"), s);
      const tf = h("table", "daten kompakt", null, s);
      const trf = h("tr", null, null, h("thead", null, null, tf));
      for (const x of ["Verbindung", "Jahre", "Zeilen", "Quelle"]) h("th", null, FF.t(x), trf).scope = "col";
      const tbf = h("tbody", null, null, tf);
      for (const f of ds.fakten) {
        const tr = h("tr", null, null, tbf);
        h("th", null, f.dims.map((d) => ds.dims[d].kurz).join(" × "), tr).scope = "row";
        h("td", null, FF.fmt.spannen(f.jahre), tr);
        h("td", "zahl", String(f.zeilen.length), tr);
        h("td", "klein", (f.hinweis ? f.hinweis + " " : "") + "(" + f.quellen.join(", ") + ")", tr);
      }
      h("h3", null, FF.t("Quellen"), s);
      const ulq = h("ul", "quellen", null, s);
      for (const q of ds.quellenListe) quelleEintrag(q, ulq);
      if (ds.bip && ds.bip.quelle && !ds.quellenListe.includes(ds.bip.quelle)) quelleEintrag(ds.bip.quelle, ulq);

      const pr = P.pruefungen.liste.filter((p) => p[0] === ds.id);
      const det = h("details", "pruef", null, s);
      h("summary", null, FF.t("Prüfprotokoll ({n} Einträge, {a} Abweichungen)", { n: pr.length, a: pr.filter((p) => p.art === "abweichung").length }), det);
      det.addEventListener("toggle", () => { if (det.open && !det.querySelector("table")) protokoll(det, pr); });
    }
    huellen(ziel);
  }
  /* Prüfprotokoll erst beim Aufklappen aufbauen: Es umfasst je Datensatz bis zu zweitausend Zeilen */
  function protokoll(det, pr) {
      const huelle = h("div", "tabelle-huelle", null, det);
      huelle.tabIndex = 0;
      const tp = h("table", "daten kompakt", null, huelle);
      const trp = h("tr", null, null, h("thead", null, null, tp));
      for (const x of ["Prüfung", "Soll", "Ist", "Differenz", "Ergebnis"]) h("th", x === "Prüfung" || x === "Ergebnis" ? null : "zahl", FF.t(x), trp).scope = "col";
      const tbp = h("tbody", null, null, tp);
      for (const p of pr) {
        const tr = h("tr", p.art === "ok" ? null : "auffaellig", null, tbp);
        h("th", null, p[1], tr).scope = "row";
        for (const i of [2, 3, 4]) h("td", "zahl", FF.fmt.protokoll(p[i]), tr);
        h("td", null, p[5], tr);
      }
  }

  FF.panel = { tooltip, knoten, start, quellenSeite, begriff, begriffFuer, begriffTitel, begriffListe, begriffDl, quelleEintrag };
})(window.FF = window.FF || {});
