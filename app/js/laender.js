/* Ländervergleich: Haushalte, Abgaben und Sozialausgaben nebeneinander, mit EU-27 und OECD-Durchschnitt, und die langen
   Reihen im Zeitverlauf. Daten: daten/laendervergleich.js, nachgeladen beim ersten Öffnen.
   Eine Position hat je Land genau eine Quelle; Eurostat, OECD und AMECO grenzen verschieden ab und stehen deshalb in
   getrennten Themen. % des BIP und Beträge je Kopf werden hier aus den Beträgen gerechnet. */
(function (FF) {
  "use strict";
  const t = FF.t;
  const D = () => window.FF_LV;
  const en = () => FF.sprache.aktuell() === "en";
  const da = (v) => v != null && isFinite(v);
  function h(tag, klasse, text, eltern) {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  }
  function svg(tag, attr, eltern, text) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  }
  const THEMEN = [["haushalt", "Haushalt"], ["abgaben", "Steuern und Abgaben"], ["zwecke", "Ausgaben nach Zweck"], ["arten", "Ausgaben nach Art"], ["sozial", "Sozialschutz"],
    ["oecd_abgaben", "Abgaben seit 1965 (OECD)"], ["oecd_sozial", "Soziales seit 1980 (OECD)"], ["lage", "Wirtschaft seit 1960"]];
  const MASSE = [["bip", "% des BIP"], ["kopf", "€ je Kopf"], ["kks", "€ je Kopf, kaufkraftbereinigt"], ["mrd", "Mrd. €"]];
  const EBENE = { D211: 1, D214A: 1, D214D: 1, D214F: 1, D214G: 1, D29: 1, D29A: 2, D29C: 2, D59A: 1, D91A: 1, D51A: 1, D51B: 1, D611: 1, D613: 1 };
  const nurProzent = (k) => /^(oecd_|lage)/.test(D().groessen[k].g); // in der Quelle nur als Anteil oder Rate veröffentlicht
  const nameVon = (k) => D().groessen[k][en() ? "en" : "de"];
  const farbklasse = ["r1", "r2", "r3", "r4"];
  let Z, aendern, ziel;
  const offen = new Set(); // aufgeklappte Aufgabenbereiche
  const weg = new Set();   // in den langen Reihen ausgeblendete Teile

  function pruefe(roh) {
    const z = Object.assign({ j: null, k: "TE", m: "bip", l: null }, roh);
    z.j = /^(19|20)\d\d$/.test(z.j) ? +z.j : null;
    if (typeof z.k !== "string" || !/^[A-Z0-9_]{2,9}$/.test(z.k) || (D() && !D().groessen[z.k])) z.k = "TE";
    if (!MASSE.some(([m]) => m === z.m)) z.m = "bip";
    z.l = Array.isArray(z.l) ? [...new Set(z.l.filter((l) => /^[A-Z]{2}$/.test(l)))].slice(0, 3) : null;
    return z;
  }
  const eigene = () => window.FISKAL.laender.map((l) => l.id);
  function land(l) {
    if (l === "EU") return t("EU-27");
    if (l === "OECD") return t("OECD-Durchschnitt");
    const x = window.FISKAL.laender.find((y) => y.id === l);
    if (x) return x.name;
    try { return new Intl.DisplayNames([en() ? "en" : "de"], { type: "region" }).of(l); } catch (e) { return l; }
  }
  /* Vergleichsländer; ohne eigene Wahl Deutschland (für Deutschland: Österreich) */
  const partner = () => (Z.lv.l || [Z.land === "DE" ? "AT" : "DE"]).filter((l) => l !== Z.land);
  const spalten = () => [Z.land, ...partner(), "EU", "OECD"];

  const aus = (r, j) => { const v = r && j >= r[0] ? r[1 + j - r[0]] : null; return da(v) ? v : null; };
  const roh = (k, l, j) => aus(D().werte[k] && D().werte[k][l], j);
  /** Wert in der gewählten Größe; null, wenn eine der nötigen Angaben fehlt */
  function wert(k, l, j, m) {
    if (nurProzent(k)) return roh(k, l, j);
    if (l === "OECD") return m === "bip" ? aus(D().oecd[k], j) : null; // die OECD veröffentlicht den Durchschnitt nur in % des BIP
    if (m === "bip" && D().quoten[k]) return aus(D().quoten[k][l], j);
    const v = roh(k, l, j);
    if (v == null || m === "mrd") return v;
    const teiler = aus((m === "bip" ? D().bip : D().bev)[l], j);
    if (!teiler) return null;
    if (m === "bip") return (v / teiler) * 100;
    if (m === "kopf") return (v / teiler) * 1000;
    const p = aus(D().pli[l], j);
    return p ? ((v / teiler) * 1000) / (p / 100) : null;
  }
  const mass = (k) => (nurProzent(k) ? "bip" : Z.lv.m);
  const euro = (v) => (v < 0 ? "−" : "") + (en() ? "€" : "") + new Intl.NumberFormat(en() ? "en-GB" : "de-DE", { maximumFractionDigits: 0 }).format(Math.abs(v)) + (en() ? "" : " €");
  const form = (m) => (v) => (!da(v) ? "–" : m === "bip" ? FF.fmt.prozent(v) : m === "mrd" ? FF.fmt.wert(v, "mrd") : euro(v));
  function einheit(k, m) {
    const g = D().groessen[k];
    if (g.g === "lage") return { W_SCHULD: t("% des BIP"), W_ALQ: t("% der Erwerbspersonen") }[k] || t("% gegenüber dem Vorjahr");
    return t(MASSE.find((x) => x[0] === m)[1]);
  }
  const hatReihe = (k, l) => (l === "OECD" ? !!(D().werte[k].OECD || D().oecd[k]) : !!D().werte[k][l]);
  const letztes = (k) => Math.max(...Object.values(D().werte[k]).map((r) => r[0] + r.length - 2));
  const erstes = (k) => Math.min(...Object.values(D().werte[k]).map((r) => r[0]));
  /** Bezugsjahr: gewählt oder das neueste, für das alle gezeigten Länder und die EU einen Wert haben */
  function bezugsjahr(k) {
    if (Z.lv.j) return Z.lv.j;
    const m = mass(k), l = spalten().filter((x) => x !== "OECD" && hatReihe(k, x));
    for (let j = letztes(k); j >= erstes(k); j--) if (l.length && l.every((x) => wert(k, x, j, m) != null)) return j;
    for (let j = letztes(k); j >= erstes(k); j--) if (wert(k, Z.land, j, m) != null) return j;
    return letztes(k);
  }
  const KZ = { p: "vorläufig", e: "geschätzt", b: "Bruch in der Zeitreihe", d: "abweichende Definition" };
  function kennzeichen(k, l, j) {
    const z = D().zeichen[k] && D().zeichen[k][l], m = z && new RegExp("\\b" + j + "([pebd]+)").exec(z);
    return m ? [...m[1]].map((c) => t(KZ[c])).join(", ") : "";
  }
  const kinder = (k) => Object.keys(D().groessen).filter((x) => D().groessen[x].e === k);

  /* ───────── Tabelle: Länder nebeneinander ───────── */
  function karte(titel, klasse) {
    const k = h("section", "karte" + (klasse ? " " + klasse : ""), null, ziel);
    h("h2", null, titel, k);
    return k;
  }
  function tabelle() {
    const g = D().groessen[Z.lv.k].g, liste = [];
    // Unter einem Aufgabenbereich stehen seine Gruppen erst nach dem Aufklappen
    const klappbar = g === "zwecke";
    for (const k of Object.keys(D().groessen)) {
      const x = D().groessen[k];
      if (x.g !== g) continue;
      if (!klappbar && k[0] === "R" && x.e && x.e !== "RT") continue;
      if (x.e && klappbar) continue;
      liste.push([k, EBENE[k] || (x.e ? 1 : 0)]);
      if (klappbar ? offen.has(k) : k[0] === "R" && x.e) for (const c of kinder(k)) liste.push([c, klappbar ? 1 : 2]);
    }
    // Ohne einen einzigen OECD-Wert (andere Abgrenzung, andere Einheit) entfällt die Spalte; der Hinweis darunter sagt, wo er steht
    const mitOecd = liste.some(([k]) => { const j = bezugsjahr(k), m = mass(k); return [j, j - 1, j - 2].some((q) => wert(k, "OECD", q, m) != null); });
    const sp = spalten().filter((l) => l !== "OECD" || mitOecd);
    const kasten = karte(t(THEMEN.find((x) => x[0] === g)[1]) + (nurProzent(Z.lv.k) ? "" : " (" + einheit(Z.lv.k, Z.lv.m) + ")"));
    h("p", "um-hinweis", t("Eine Position antippen: Rangliste und Verlauf darunter zeigen sie für alle Länder."), kasten);
    const huelle = h("div", "tabelle-huelle", null, kasten), tab = h("table", "daten pl-tab lv-tab pl-karten", null, huelle);
    const kopf = h("tr", null, null, h("thead", null, null, tab));
    const titel = [t("Position"), t("Jahr"), ...sp.map(land)];
    titel.forEach((x, i) => { h("th", i ? "zahl" : null, x, kopf).scope = "col"; });
    const koerper = h("tbody", null, null, tab);
    let kz = false;
    for (const [k, ebene] of liste) {
      const j = bezugsjahr(k), m = mass(k), f = form(m);
      const tr = h("tr", k === Z.lv.k ? "gewaehlt" : null, null, koerper);
      const th = h("th", "lv-e" + ebene, null, tr);
      th.scope = "row";
      if (klappbar && kinder(k).length) {
        const b = h("button", "lv-auf", null, th), auf = offen.has(k);
        b.type = "button";
        b.id = "lv-auf-" + k;
        b.setAttribute("aria-expanded", String(auf));
        b.title = t(auf ? "Zuklappen" : "Aufklappen") + ": " + nameVon(k);
        b.setAttribute("aria-label", b.title);
        b.appendChild(FF.icon(auf ? "chevron-down" : "chevron-right"));
        b.addEventListener("click", () => { if (auf) offen.delete(k); else offen.add(k); aendern(); });
      }
      const b = h("button", "pl-land", nameVon(k) + (D().groessen[k].g === "lage" ? " (" + einheit(k, m) + ")" : ""), th);
      b.type = "button";
      b.id = "lv-k-" + k;
      b.setAttribute("aria-pressed", String(k === Z.lv.k));
      b.addEventListener("click", () => { Z.lv.k = k; aendern(); });
      h("td", "zahl", String(j), tr).dataset.l = titel[1];
      sp.forEach((l, i) => {
        let v = wert(k, l, j, m), anderes = null;
        // Der OECD-Durchschnitt erscheint später: dann der letzte aus den zwei Jahren davor, mit seinem Jahr
        if (v == null && l === "OECD" && !Z.lv.j) for (let q = j - 1; q >= j - 2 && v == null; q--) { v = wert(k, l, q, m); anderes = q; }
        const c = v != null && l !== "OECD" ? kennzeichen(k, l, j) : "";
        const td = h("td", "zahl", f(v) + (c ? " *" : "") + (v != null && anderes ? " (" + anderes + ")" : ""), tr);
        td.dataset.l = titel[i + 2];
        if (c) { td.title = c; kz = true; }
      });
    }
    const hinweise = [];
    if (kz) hinweise.push(t("* vorläufig, geschätzt, Zeitreihenbruch oder abweichende Definition."));
    if (!Z.lv.j) hinweise.push(t("Jahr: das neueste, für das alle gezeigten Länder und die EU Werte haben. Ist der OECD-Durchschnitt älter, steht sein Jahr dabei."));
    if (!nurProzent(Z.lv.k)) hinweise.push(Z.lv.m === "bip" ? t("Der OECD-Durchschnitt steht nur, wo die OECD dieselbe Abgrenzung veröffentlicht; für Steuern und Sozialleistungen siehe die beiden OECD-Themen.") : t("Den OECD-Durchschnitt gibt es nur in % des BIP."));
    if (!nurProzent(Z.lv.k) && Z.lv.m === "mrd") hinweise.push(t("Mrd. € zeigen die Größe, nicht das Gewicht im Land: EU-27 ist die Summe aller 27 Staaten."));
    if (/^oecd_/.test(g)) hinweise.push(t("Der Durchschnitt zählt jedes Land gleich; in früheren Jahren meldeten weniger Länder. Wer eine Position nicht angibt, fehlt dort im Durchschnitt, deshalb ergeben die Teile nicht genau die Summe."));
    if (g === "oecd_sozial") hinweise.push(t("Nach 2021 liegt für die meisten Länder nur die Gesamtsumme vor."));
    if (g === "lage") hinweise.push(t("Schulden vor 1995 hat die Kommission mit früheren Definitionen verkettet, deutsche Werte vor 1991 mit westdeutschen Reihen."));
    h("p", "um-hinweis", hinweise.join(" "), kasten);
  }

  /* ───────── Rangliste ───────── */
  function rangliste(box) {
    const k = Z.lv.k, j = bezugsjahr(k), m = mass(k), f = form(m), p = partner();
    const kasten = h("section", "karte", null, box);
    h("h2", null, nameVon(k) + ", " + j, kasten);
    h("p", "um-hinweis", einheit(k, m) + (nurProzent(k) || m === "mrd" ? "" : " · " + t("rechts: Betrag in Mrd. €")) + " · " + t("sortiert nach der Höhe, ohne Wertung"), kasten);
    // Die Summe der EU ist mit einzelnen Ländern nur in Verhältnisgrößen vergleichbar
    const alle = [...new Set([...eigene(), ...Object.keys(D().werte[k]), "OECD"])].filter((l) => !(l === "EU" && m === "mrd"));
    const zeilen = alle.map((l) => ({ l, w: wert(k, l, j, m) })).filter((r) => r.w != null).sort((a, b) => b.w - a.w);
    if (!zeilen.length) { h("p", "leer-box", t("Für {jahr} ist dazu nichts veröffentlicht. Ein anderes Jahr wählen.", { jahr: j }), kasten); return; }
    const min = Math.min(0, ...zeilen.map((r) => r.w)), max = Math.max(0, ...zeilen.map((r) => r.w)), spanne = max - min || 1;
    const liste = h("div", "um-liste lv-rang", null, kasten);
    liste._titel = nameVon(k) + ", " + j + " (" + einheit(k, m) + ")";
    let rang = 0;
    for (const r of zeilen) {
      const schnitt = r.l === "EU" || r.l === "OECD", pi = p.indexOf(r.l);
      const e = h("div", "um-zeile " + (r.l === Z.land ? "r1" : pi >= 0 ? farbklasse[pi + 1] : r.l === "EU" ? "r5" : r.l === "OECD" ? "r6" : "andere"), null, liste);
      h("span", "lv-nr", schnitt ? "" : String(++rang), e);
      const waehlbar = eigene().includes(r.l) && r.l !== Z.land;
      const n = h(waehlbar ? "button" : "span", "um-name" + (waehlbar ? " pl-land" : ""), land(r.l), e);
      if (waehlbar) { n.type = "button"; n.title = t("Zu {land} wechseln", { land: land(r.l) }); n.addEventListener("click", () => { Z.land = r.l; aendern(); }); } else n.title = n.textContent;
      const bahn = h("span", "um-bahn", null, e), b = h("span", "um-balken", null, bahn);
      b.style.marginLeft = ((Math.min(0, r.w) - min) / spanne) * 100 + "%";
      b.style.width = Math.max(0.5, (Math.abs(r.w) / spanne) * 100) + "%";
      const c = schnitt ? "" : kennzeichen(k, r.l, j);
      const w = h("span", "um-wert", f(r.w) + (c ? " *" : ""), e);
      if (c) w.title = c;
      if (!nurProzent(k) && m !== "mrd") h("span", "um-diff", r.l === "OECD" ? "" : form("mrd")(roh(k, r.l, j)), e);
    }
    if (nurProzent(k) || m === "mrd") liste.classList.add("ohne-betrag");
    const fehlt = eigene().filter((l) => !zeilen.some((r) => r.l === l));
    if (fehlt.length) h("p", "um-hinweis", t("Ohne Wert für {jahr}: {laender}.", { jahr: j, laender: fehlt.map(land).join(", ") }), kasten);
  }

  /* ───────── Verlauf ───────── */
  function verlauf(box) {
    const k = Z.lv.k, m = mass(k), p = partner();
    const kasten = h("section", "karte", null, box), titel = nameVon(k) + " (" + einheit(k, m) + ")";
    h("h2", null, t("Verlauf"), kasten);
    h("h3", null, titel, kasten);
    const reihen = spalten().filter((l) => hatReihe(k, l) && !(l === "EU" && m === "mrd")).map((l) => {
      const r = l === "OECD" && !D().werte[k].OECD ? D().oecd[k] : D().werte[k][l], pi = p.indexOf(l);
      const punkte = [];
      for (let j = r[0]; j < r[0] + r.length - 1; j++) punkte.push([j, wert(k, l, j, m)]);
      return { name: land(l), art: l === Z.land ? "r1" : pi >= 0 ? farbklasse[pi + 1] : l === "EU" ? "r5" : "r6", punkte };
    }).filter((r) => r.punkte.some((x) => x[1] != null));
    // Mrd. € zeichnet die Achse in Mrd., die Werte liegen in Mio. vor
    const teiler = m === "mrd" ? 1000 : 1;
    const gezeichnet = teiler === 1 ? reihen : reihen.map((r) => ({ name: r.name, art: r.art, punkte: r.punkte.map(([j, v]) => [j, v == null ? null : v / teiler]) }));
    FF.planung.linien(kasten, gezeichnet, { titel, form: (v) => form(m)(v * teiler), breite: kasten.clientWidth });
    const js = [...new Set(reihen.flatMap((r) => r.punkte.map((x) => x[0])))].sort((a, b) => b - a);
    werteTabelle(kasten, [t("Jahr"), ...reihen.map((r) => r.name)], js.map((j) => [j, ...reihen.map((r) => { const x = r.punkte.find((q) => q[0] === j); return form(m)(x && x[1]); })]));
  }
  function werteTabelle(box, kopf, zeilen) {
    const mehr = h("details", "um-mehr", null, box);
    h("summary", null, t("Werte als Tabelle"), mehr);
    mehr.addEventListener("toggle", () => {
      if (!mehr.open || mehr.querySelector("table")) return;
      const tab = h("table", "daten pl-tab", null, h("div", "tabelle-huelle", null, mehr)), k = h("tr", null, null, h("thead", null, null, tab)), koerper = h("tbody", null, null, tab);
      kopf.forEach((x, i) => { h("th", i ? "zahl" : null, x, k).scope = "col"; });
      for (const z of zeilen) { const tr = h("tr", null, null, koerper); z.forEach((x, i) => { const c = h(i ? "td" : "th", i ? "zahl" : "jahr", String(x), tr); if (!i) c.scope = "row"; }); }
    });
  }

  /* ───────── Quellen ───────── */
  const QUELLEN = {
    gov_10a_main: "Haupttabelle des Staatssektors", gov_10a_taxag: "Steuern und Sozialbeiträge", gov_10a_exp: "Staatsausgaben nach Aufgabenbereichen", gov_10dd_edpt1: "Maastricht-Schuldenstand",
    spr_exp_func: "Sozialleistungen nach Funktionen", nama_10_gdp: "Bruttoinlandsprodukt", nama_10_pe: "Bevölkerung", prc_ppp_ind_1: "Preisniveaus",
  };
  const OECD_QUELLEN = [["OECD Revenue Statistics", "https://www.oecd.org/en/data/datasets/global-revenue-statistics-database.html"], ["OECD Social Expenditure Database (SOCX)", "https://www.oecd.org/en/data/datasets/social-expenditure-database-socx.html"],
    ["OECD Government at a Glance", "https://www.oecd.org/en/publications/government-at-a-glance_22214399.html"], ["AMECO", "https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en"]];
  const datum = (x) => new Date(x + "T12:00:00").toLocaleDateString(en() ? "en-GB" : "de-AT");
  const oecdVermerk = () => t("Bearbeitung von Daten der OECD; Auswahl und Darstellung stammen nicht von der OECD und geben nicht deren Ansicht wieder.");
  function verweis(eltern, text, url) {
    const a = h("a", null, text, eltern);
    a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
  }
  function quellen() {
    const k = karte(t("Datenstand und Methode"), "um-quellen");
    h("p", null, t("Abgerufen am {datum}. Für alle Länder gilt dieselbe Quelle, auch für Österreich und Deutschland: Eurostat nach ESVG 2010 und ESSOSS. Kleine Abweichungen von den Flussdiagrammen, die nationale Tabellen nutzen, sind deshalb möglich.", { datum: datum(D().stand) }), k);
    h("p", "um-hinweis", t("% des BIP, Beträge je Kopf und kaufkraftbereinigte Beträge sind aus den Beträgen in Euro gerechnet (Bevölkerung der Volkswirtschaftlichen Gesamtrechnung, Preisniveau des BIP mit EU-27 = 100); nur die Schuldenquote ist amtlich übernommen. Fehlende Werte bleiben leer und werden nicht geschätzt."), k);
    h("p", "um-hinweis", t("Eurostat und OECD grenzen Steuern und Sozialausgaben verschieden ab. Zahlen aus verschiedenen Themen dieser Seite nicht gegeneinander stellen.") + " " + oecdVermerk(), k);
    const liste = h("ul", null, null, k);
    for (const [c, name] of Object.entries(QUELLEN)) {
      const li = h("li", null, null, liste);
      verweis(li, "Eurostat: " + t(name) + " (" + c + ")", "https://ec.europa.eu/eurostat/databrowser/view/" + c + "/default/table?lang=" + (en() ? "en" : "de"));
      if (D().staende[c]) h("span", null, " · " + t("Stand {datum}", { datum: datum(D().staende[c]) }), li);
    }
    for (const [name, url] of OECD_QUELLEN) verweis(h("li", null, null, liste), name, url);
  }

  /* ───────── Aufbau ───────── */
  function auswahl(box, titel, id, optionen, w, beiWahl) {
    const f = h("label", "um-feld", null, box);
    h("span", null, titel, f);
    const s = h("select", null, null, f);
    s.id = id;
    for (const o of optionen) {
      if (!o.gruppe) { h("option", null, o[1], s).value = o[0]; continue; }
      const g = h("optgroup", null, null, s);
      g.label = o.gruppe;
      for (const [v, text] of o.liste) h("option", null, text, g).value = v;
    }
    s.value = w;
    s.addEventListener("change", () => beiWahl(s.value));
    return s;
  }
  function felder() {
    const wahl = h("div", "um-wahl"), G = D().groessen, k = Z.lv.k;
    const js = [];
    for (let j = letztes(k); j >= erstes(k); j--) js.push([j, String(j)]);
    if (Z.lv.j && !js.some((x) => x[0] === Z.lv.j)) js.push([Z.lv.j, String(Z.lv.j)]);
    auswahl(wahl, t("Jahr"), "lv-jahr", [["", t("neuestes ({jahr})", { jahr: Z.lv.j ? "…" : bezugsjahr(k) })], ...js], Z.lv.j || "", (v) => { Z.lv.j = v ? +v : null; aendern(); });
    const vor = (x) => (EBENE[x] || (G[x].e && !/^(S_|X)/.test(x) && G[x].e !== "RT") ? "\u2003".repeat(EBENE[x] || 1) : "");
    auswahl(wahl, t("Position"), "lv-position", THEMEN.map(([g, name]) => ({ gruppe: t(name), liste: Object.keys(G).filter((x) => G[x].g === g).map((x) => [x, vor(x) + nameVon(x)]) })), k, (v) => { Z.lv.k = v; aendern(); });
    const m = auswahl(wahl, t("Einheit"), "lv-mass", nurProzent(k) ? [["bip", einheit(k, "bip")]] : MASSE.map(([v, text]) => [v, t(text)]), mass(k), (v) => { Z.lv.m = v; aendern(); });
    m.disabled = nurProzent(k);
    if (m.disabled) m.title = t("Diese Quelle veröffentlicht nur diese Einheit.");
    const sortiert = (l) => l.map((x) => [x, land(x)]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell()));
    const p = partner(), nurOecd = [...new Set(Object.keys(D().werte.RT).concat(Object.keys(D().werte.XT)))].filter((l) => l !== "OECD" && !eigene().includes(l));
    for (let i = 0; i < 3; i++) {
      if (i > p.length) break; // das nächste freie Feld genügt
      const frei = (l) => l.filter((x) => x !== Z.land && (x === p[i] || !p.includes(x)));
      auswahl(wahl, i ? t("und mit") : t("Vergleichen mit"), "lv-mit-" + i, [["", "–"], { gruppe: t("Europa"), liste: sortiert(frei(eigene())) }, { gruppe: t("nur OECD- und AMECO-Daten"), liste: sortiert(frei(nurOecd)) }], p[i] || "", (v) => {
        const neu = p.slice();
        if (v) neu[i] = v; else neu.splice(i, 1);
        Z.lv.l = neu;
        aendern();
      });
    }
    if (FF.band) FF.band.felder(wahl); else ziel.appendChild(wahl);
  }
  function themen() {
    const g = D().groessen[Z.lv.k].g, box = h("div", "seg pl-themen", null, ziel);
    box.setAttribute("role", "radiogroup");
    box.setAttribute("aria-label", t("Thema"));
    const waehle = (x) => { Z.lv.k = Object.keys(D().groessen).find((k) => D().groessen[k].g === x); aendern(); };
    for (const [x, name] of THEMEN) {
      const b = h("button", "seg-b", t(name), box);
      b.type = "button";
      b.id = "lv-t-" + x;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(x === g));
      b.tabIndex = x === g ? 0 : -1;
      b.addEventListener("click", () => waehle(x));
    }
    box.addEventListener("keydown", (ev) => {
      const r = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key], i = THEMEN.findIndex(([x]) => x === g);
      if (!r) return;
      ev.preventDefault();
      const n = document.getElementById("lv-t-" + THEMEN[(i + r + THEMEN.length) % THEMEN.length][0]);
      n.focus(); n.click();
    });
    const an = box.querySelector('[aria-checked="true"]');
    box.scrollLeft = an.offsetLeft - box.offsetLeft - 40;
  }
  function zeichne(box, zustand, beiAenderung) {
    ziel = box; Z = zustand; aendern = beiAenderung;
    const fokus = document.activeElement ? document.activeElement.id : null;
    ziel.replaceChildren();
    if (!D()) {
      const hinweis = h("p", "leer-box", t("Vergleichsdaten werden geladen …"), ziel);
      FF.laden.vergleich((gut) => {
        if (Z.ansicht !== "laender") return;
        if (gut) { Z.lv = pruefe(Z.lv); aendern(); } else hinweis.textContent = t("Die Vergleichsdaten konnten nicht geladen werden. Seite neu laden.");
      });
      return;
    }
    Z.lv = pruefe(Z.lv);
    felder();
    themen();
    tabelle();
    const paar = h("div", "lv-paar", null, ziel);
    rangliste(h("div", null, null, paar));
    verlauf(h("div", null, null, paar));
    quellen();
    const e = fokus && /^lv-/.test(fokus) && document.getElementById(fokus);
    if (e) e.focus({ preventScroll: true });
  }

  /* ───────── Lange Reihen im Zeitverlauf ───────── */
  const LANG = {
    staat: { gesamt: "RT", teile: ["RT1000", "RT2000", "RT3000", "RT4000", "RT5000", "RT6000"], titel: "Weiter zurück: Steuern und Sozialbeiträge seit 1965",
      text: "In % des BIP, nach der Gliederung der OECD. Sie weicht von der Abgrenzung oben ab, die Reihen lassen sich nicht aneinanderhängen." },
    sozial: { gesamt: "XT", teile: ["XTP11", "XTP21", "XTP31", "XTP41", "XTP51", "XTP60", "XTP71", "XTP82", "XTP91"], titel: "Weiter zurück: öffentliche Sozialausgaben seit 1980",
      text: "In % des BIP, nach der Gliederung der OECD. Sie weicht von der Abgrenzung oben ab, die Reihen lassen sich nicht aneinanderhängen." },
  };
  function langfrist(box, zustand, beiAenderung) {
    box.replaceChildren();
    if (!D()) {
      h("p", "leer-box", t("Lange Reihen werden geladen …"), box);
      FF.laden.vergleich((gut) => {
        if (zustand.ansicht !== "zeit") return;
        if (gut) beiAenderung(); else box.firstChild.textContent = t("Die Vergleichsdaten konnten nicht geladen werden. Seite neu laden.");
      });
      return;
    }
    Z = zustand;
    const oeffnen = (eltern, k) => {
      const b = h("button", "btn", t("Mit anderen Ländern vergleichen"), eltern);
      b.type = "button";
      b.addEventListener("click", () => { Z.lv = Object.assign(pruefe(Z.lv), { k, j: null }); Z.ansicht = "laender"; beiAenderung(); });
    };
    const L = LANG[Z.bereich];
    if (L) {
      const k = h("section", "karte", null, box);
      h("h2", null, t(L.titel), k);
      if (!D().werte[L.gesamt][Z.land]) h("p", "leer-box", t("Die OECD veröffentlicht diese Reihe für {land} nicht.", { land: land(Z.land) }), k);
      else {
        h("p", "klein", t(L.text), k);
        saeulen(k, L, beiAenderung);
        h("p", "um-hinweis", t("Quelle: {quelle}, {code}.", { quelle: "OECD", code: Z.bereich === "staat" ? "Revenue Statistics" : "SOCX" }) + " " + t("Abgerufen am {datum}.", { datum: datum(D().stand) }) + " " + oecdVermerk(), k);
        oeffnen(k, L.gesamt);
      }
    }
    // Schulden und Konjunktur reichen für Österreich bis 1960 bzw. 1970 zurück
    const linien = Z.bereich === "sozial" ? ["W_ALQ"] : Z.bereich === "staat" ? ["W_SCHULD"] : ["W_BIP", "W_VPI", "W_ALQ"];
    const k = h("section", "karte", null, box), arten = ["r1", "r2", "r4"];
    h("h2", null, Z.bereich === "staat" ? t("Weiter zurück: Staatsschulden") : Z.bereich === "sozial" ? t("Weiter zurück: Arbeitslosenquote") : t("Weiter zurück: Wachstum, Inflation und Arbeitslosigkeit"), k);
    const reihen = linien.filter((x) => D().werte[x][Z.land]).map((x, i) => { const r = D().werte[x][Z.land]; return { name: nameVon(x), art: arten[i], punkte: r.slice(1).map((v, n) => [r[0] + n, v]) }; });
    FF.planung.linien(k, reihen, { titel: t("{land}, in Prozent", { land: land(Z.land) }), form: form("bip"), breite: k.clientWidth });
    h("p", "um-hinweis", t("Quelle: {quelle}, {code}.", { quelle: "AMECO", code: linien.map((x) => D().groessen[x].c).join(", ") }) + " " + t("Abgerufen am {datum}.", { datum: datum(D().stand) })
      + (Z.bereich === "staat" ? " " + t("Schulden vor 1995 hat die Kommission mit früheren Definitionen verkettet, deutsche Werte vor 1991 mit westdeutschen Reihen.") : ""), k);
    oeffnen(k, linien[0]);
  }
  /** Gestapelte Säulen je Jahr; Jahre nur mit Gesamtwert sind grau, Jahre ohne Wert leer und beschriftet */
  function saeulen(box, L, neu) {
    const l = Z.land, r = D().werte[L.gesamt][l], von = r[0], bis = von + r.length - 2, stil = getComputedStyle(document.documentElement);
    const farbe = (i) => stil.getPropertyValue(i < 8 ? "--k" + (i + 1) : "--text-2").trim(), sichtbar = L.teile.filter((k) => !weg.has(k));
    const alles = sichtbar.length === L.teile.length;
    const B = Math.max(280, Math.min(1100, (box.clientWidth || 600) - 32)), H = B < 500 ? 230 : 290, li = 34, un = 22, ob = 8;
    const schnitt = (j) => (alles ? roh(L.gesamt, "OECD", j) : null);
    const js = [];
    for (let j = von; j <= bis; j++) js.push(j);
    const summe = (j) => sichtbar.reduce((s, k) => s + (roh(k, l, j) || 0), 0), hatTeile = (j) => L.teile.some((k) => roh(k, l, j) != null);
    const max = Math.max(1, ...js.map((j) => Math.max(hatTeile(j) ? summe(j) : alles ? roh(L.gesamt, l, j) || 0 : 0, schnitt(j) || 0)));
    const schritt = max > 30 ? 10 : max > 12 ? 5 : max > 5 ? 2 : 1, oben = Math.ceil(max / schritt) * schritt;
    const b = (B - li - 4) / js.length, y = (v) => ob + (1 - v / oben) * (H - ob - un), x = (j) => li + (j - von) * b;
    const titel = land(l) + ": " + t(L.titel) + " (" + t("% des BIP") + ")";
    const s = svg("svg", { viewBox: `0 0 ${B} ${H}`, class: "um-svg", role: "img", "aria-label": titel }, box);
    for (let v = 0; v <= oben; v += schritt) {
      svg("line", { x1: li, x2: B - 4, y1: y(v), y2: y(v), class: "um-raster" }, s);
      svg("text", { x: li - 6, y: y(v) + 4, "text-anchor": "end" }, s, v);
    }
    const f = form("bip");
    let nurGesamt = false;
    for (const j of js) {
      const g = svg("g", {}, s), text = [String(j)];
      let u = 0;
      if (hatTeile(j)) L.teile.forEach((k, i) => {
        const v = roh(k, l, j);
        if (weg.has(k) || !v) return;
        // Teile unter null (Rückzahlungen) lassen sich nicht stapeln; der Text nennt sie
        if (v > 0) { svg("rect", { x: x(j) + 0.5, width: Math.max(1, b - 1), y: y(u + v), height: y(u) - y(u + v), fill: farbe(i), class: "lv-teil" }, g); u += v; }
        text.push(nameVon(k) + ": " + f(v));
      });
      else if (alles && roh(L.gesamt, l, j) != null) { nurGesamt = true; svg("rect", { x: x(j) + 0.5, width: Math.max(1, b - 1), y: y(roh(L.gesamt, l, j)), height: y(0) - y(roh(L.gesamt, l, j)), class: "lv-nurgesamt" }, g); }
      if (roh(L.gesamt, l, j) == null && !hatTeile(j)) text.push(t("keine Daten"));
      else text.push(t("Insgesamt") + ": " + f(roh(L.gesamt, l, j)));
      if (schnitt(j) != null) text.push(land("OECD") + ": " + f(schnitt(j)));
      svg("rect", { x: x(j), width: b, y: ob, height: H - ob - un, class: "lv-flaeche" }, g);
      svg("title", {}, g, text.join("\n"));
    }
    const alle = b < 9 ? 10 : 5;
    for (const j of js) if (j % alle === 0) svg("text", { x: x(j) + b / 2, y: H - 6, "text-anchor": "middle" }, s, j);
    const linie = js.filter((j) => schnitt(j) != null);
    if (linie.length) svg("path", { d: linie.map((j, i) => (i ? "L" : "M") + (x(j) + b / 2).toFixed(1) + " " + y(schnitt(j)).toFixed(1)).join(""), class: "lv-schnitt" }, s);
    const luecken = js.filter((j) => roh(L.gesamt, l, j) == null);
    s._bild = { titel, reihen: L.teile.map((k) => ({ name: nameVon(k), punkte: js.map((j) => [j, roh(k, l, j)]) })).concat({ name: t("Insgesamt"), punkte: js.map((j) => [j, roh(L.gesamt, l, j)]) }, { name: land("OECD"), punkte: js.map((j) => [j, roh(L.gesamt, "OECD", j)]) }),
      legende: L.teile.map((k, i) => ({ k, name: nameVon(k), farbe: farbe(i), flaeche: true })).filter((e) => !weg.has(e.k)) };
    const leg = h("div", "legende", null, box);
    L.teile.forEach((k, i) => FF.sankey.legendenEintrag(leg, { farbe: farbe(i), text: nameVon(k), aus: weg.has(k), beiAuge: () => { if (weg.has(k)) weg.delete(k); else weg.add(k); neu(); } }));
    if (linie.length) h("span", "um-leg lv-leg-schnitt", land("OECD"), leg);
    if (nurGesamt) h("p", "um-hinweis", t("Graue Säulen: Für diese Jahre ist nur die Gesamtsumme veröffentlicht."), box);
    if (luecken.length) h("p", "um-hinweis", t("{land} {jahr}: keine Daten", { land: land(l), jahr: FF.fmt.spannen(luecken) }), box);
    const zeigen = L.teile.concat(L.gesamt);
    werteTabelle(box, [t("Jahr"), ...zeigen.map((k) => (k === L.gesamt ? t("Insgesamt") : nameVon(k))), land("OECD")], js.slice().reverse().map((j) => [j, ...zeigen.map((k) => f(roh(k, l, j))), f(roh(L.gesamt, "OECD", j))]));
  }

  /** Position des Flussdiagramms → Kennung im Vergleich; null, wenn es dort keine entsprechende gibt */
  const GLEICH = {
    ein: Object.assign({ D51A_C1: "D51A", D51B_C2: "D51B" }, Object.fromEntries("D2 D211 D214A D214D D214F D214G D29 D29A D29C D5 D59A D91 D91A D61 D611 D613".split(" ").map((x) => [x, x]))),
    ausart: { D1: "D1", P2: "P2", D62: "D62", D632: "D632", D3: "D3", D41P: "D41", P51G: "P51G" },
    funktion: { krankheit: "S_SICK", invaliditaet: "S_DIS", alter: "S_OLD", hinterbliebene: "S_SRV", familie: "S_FAM", arbeitslosigkeit: "S_UNE", wohnen: "S_HOU", ausgrenzung: "S_EXCL" },
  };
  function fuer(dim, id) {
    const m = dim === "cofog" && /^C(\d\d)(?:\.(\d))?$/.exec(id);
    return m ? "GF" + m[1] + (m[2] ? "0" + m[2] : "") : (GLEICH[dim] && GLEICH[dim][id]) || null;
  }
  FF.laender = { zeichne, pruefe, langfrist, fuer, TEXTE: [THEMEN, MASSE].flatMap((x) => x.map((y) => y[1])).concat(Object.values(QUELLEN), Object.values(KZ), Object.values(LANG).flatMap((x) => [x.titel, x.text])), rechnen: { wert, setze: (z) => { Z = z; } } };
})(window.FF = window.FF || {});
