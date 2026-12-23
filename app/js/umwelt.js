/* Ansicht „Klima“: Treibhausgase neben Bevölkerung, BIP und Energie, die IPAT-Identität I = P × A × T und eigene
   Transformationspfade. Daten: daten/umwelt.js (daten/umwelt.py, Eurostat). Amtliche Werte, amtliche
   Bevölkerungsvorausschätzung und eigene Annahmen bleiben überall unterscheidbar; die Pfade sind Rechnungen, keine
   Prognosen. Rechenweg:
     I = P × A × T          I = Treibhausgase der Inländer, P = Bevölkerung, A = reales BIP (oder Konsum) je Kopf,
                            T = I je Euro A·P
     Zerlegung (LMDI)       ΔI = L·ln(P1/P0) + L·ln(A1/A0) + L·ln(T1/T0), L = (I1 − I0)/ln(I1/I0); ohne Restglied
     Pfad                   P_t = P_Basis × Vorausschätzung_t/Vorausschätzung_Basis × (1+p)^n, A und T mit Jahresraten */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const NS = "http://www.w3.org/2000/svg";
  let ziel, Z, aendern;
  const U = () => window.FISKAL_UMWELT;

  const h = (tag, klasse, text, eltern) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const svg = (tag, attr, eltern, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const en = () => FF.sprache.aktuell() === "en";
  const zahl = (v, stellen = 1) => (v == null || !isFinite(v) ? "–"
    : new Intl.NumberFormat(en() ? "en-GB" : "de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).format(v).replace(/^-/, "−"));
  const plus = (v, stellen) => (v > 0 ? "+" : "") + zahl(v, stellen);
  const proz = (v, stellen = 1) => (v == null || !isFinite(v) ? "–" : zahl(v, stellen) + (en() ? "%" : " %"));
  const plusProz = (v, stellen) => (v > 0 ? "+" : "") + proz(v, stellen);
  const mt = (tausend) => (tausend && Math.abs(tausend) < 99.5 ? zahl(tausend, Math.abs(tausend) < 9.95 ? 1 : 0) + " " + t("Tsd. t")
    : zahl(tausend / 1000, Math.abs(tausend) >= 100000 ? 0 : Math.abs(tausend) < 995 ? 2 : 1) + " " + t("Mio. t"));

  /* ───────── Zustand ───────── */
  const GASE = ["GHG", "CO2", "CH4_CO2E", "N2O_CO2E"];
  const GRENZEN = { p: [-1, 1, 0.1], a: [-2, 4, 0.1], t: [-12, 2, 0.1], zj: [2030, 2050, 1], red: [0, 95, 5] };
  /** Gespeicherten oder aus der Adresse gelesenen Zustand prüfen; p/a/t: null = Fortschreibung */
  function pruefe(roh) {
    const u = Object.assign({ j: null, g: "GHG", m: "bip", p: null, a: null, t: null, zj: 2040, red: 55 }, roh);
    u.j = /^20\d\d$/.test(u.j) ? String(u.j) : null;
    if (!GASE.includes(u.g)) u.g = "GHG";
    if (u.m !== "konsum") u.m = "bip";
    for (const k of ["p", "a", "t"]) u[k] = u[k] == null || u[k] === "" || !isFinite(+u[k]) ? null : Math.min(GRENZEN[k][1], Math.max(GRENZEN[k][0], +u[k]));
    for (const [k, vor] of [["zj", 2040], ["red", 55]]) u[k] = isFinite(+u[k]) ? Math.round(Math.min(GRENZEN[k][1], Math.max(GRENZEN[k][0], +u[k]))) : vor;
    return u;
  }
  const L = (land) => U().laender[land];
  /** Gewähltes Jahr; sonst das neueste Jahr der Emissionsrechnung. Reihen, die früher enden, nennen ihr eigenes Jahr. */
  function jahr() {
    const { jahre } = L(Z.land);
    return jahre.includes(Z.um.j) ? Z.um.j : jahre[jahre.length - 1];
  }

  /* ───────── Rechnen ───────── */
  /** P, A, T, I eines Landes in einem beobachteten Jahr (I in 1000 t, A in € je Kopf, T in g je €) */
  function ipat(land, j) {
    const d = L(land), i = d.jahre.indexOf(j);
    const I = d.gase.GHG[i], P = d.bev[i], Y = (Z.um.m === "konsum" ? d.konsum_real : d.bip_real)[i];
    return { I, P, Y, A: (Y * 1e6) / P, T: (I * 1000) / Y };
  }
  const rate = (neu, alt, jahre) => (Math.pow(neu / alt, 1 / jahre) - 1) * 100;
  /** Durchschnittliche Jahresraten seit dem ersten Datenjahr – die Voreinstellung der Stellschrauben */
  function trend(land) {
    const js = L(land).jahre, von = js[0], bis = js[js.length - 1], a = ipat(land, von), b = ipat(land, bis);
    return { a: rate(b.A, a.A, bis - von), t: rate(b.T, a.T, bis - von), von, bis };
  }
  /** Pfad vom letzten Datenjahr bis 2050 */
  function pfad(land) {
    const d = L(land), js = d.jahre, basis = js[js.length - 1], x = ipat(land, basis), tr = trend(land);
    const ga = Z.um.a == null ? tr.a : Z.um.a, gt = Z.um.t == null ? tr.t : Z.um.t, gp = Z.um.p || 0;
    // Endet die Emissionsrechnung vor der Vorausschätzung, gilt bis zu deren erstem Jahr die beobachtete Bevölkerung
    const erstes = +U().projektionJahre[0], anker = Math.max(+basis, erstes), fest = anker > +basis ? d.bev_danach[anker] : x.P;
    const prj = (j) => d.projektion[U().projektionJahre.indexOf(String(j))];
    const bev = (j) => (j === +basis ? x.P : j < anker ? d.bev_danach[j] : fest * (prj(j) / prj(anker)));
    const punkte = [];
    for (let j = +basis; j <= 2050; j++) {
      const n = j - basis;
      const P = bev(j) * Math.pow(1 + gp / 100, n);
      const A = x.A * Math.pow(1 + ga / 100, n);
      const T = x.T * Math.pow(1 + gt / 100, n);
      punkte.push({ j, P, A, T, Y: (P * A) / 1e6, I: (P * A * T) / 1e9 }); // g → 1000 t
    }
    return { punkte, ga, gt, gp, basis: +basis, x, tr };
  }
  const amJahr = (p, j) => p.punkte.find((q) => q.j === j);

  /* ───────── Kennzahlen ───────── */
  function kachel(box, titel, wert, zusatz) {
    const k = h("div", "kz", null, box);
    h("div", "kz-t", titel, k);
    h("div", "kz-w", wert, k);
    if (zusatz) h("div", "kz-d", zusatz, k);
    return k;
  }
  /** Simulierter Wert unter dem amtlichen; gut = die Änderung wirkt in die gewünschte Richtung */
  function sim(k, neu, alt, gutWennHoeher, form) {
    const d = neu - alt, z = h("div", "kz-sim" + (Math.abs(d) < 1e-9 || gutWennHoeher == null ? "" : d > 0 === gutWennHoeher ? " gut" : " schlecht"), null, k);
    h("span", "kz-sim-l", t("Sim. {jahr}", { jahr: Z.um.zj }), z);
    h("b", null, form(neu), z);
    h("span", null, (d > 0 ? "+" : d < 0 ? "−" : "±") + form(Math.abs(d)), z);
  }
  function kennzahlen(box, land) {
    const d = L(land), j = jahr(), i = d.jahre.indexOf(j), x = ipat(land, j), p = pfad(land), s = amJahr(p, Z.um.zj);
    const gruppe = h("div", "kennzahlen um-kz", null, box);
    const k = h("div", "kz-gruppe mit-sim", null, gruppe);
    const vor = (liste, art) => (d.kennzeichen[art][i] === "p" ? " (" + t("vorläufig") + ")" : "");
    sim(kachel(k, t("Treibhausgase (CO₂e)"), mt(x.I)), s.I, x.I, false, mt);
    const jeKopf = (v) => zahl(v) + " t", geld = (v) => FF.fmt.wert(v, "mrd"), intensitaet = (v) => zahl(v, 0) + " g/€";
    sim(kachel(k, t("je Kopf"), jeKopf((x.I * 1000) / x.P)), (s.I * 1000) / s.P, (x.I * 1000) / x.P, false, jeKopf);
    const konsum = Z.um.m === "konsum";
    sim(kachel(k, konsum ? t("Konsum der Haushalte, real") : t("BIP, real (Preise 2020)") + (d.kennzeichen.bip[i] === "p" ? " (" + t("vorläufig") + ")" : ""), geld(x.Y)), s.Y, x.Y, true, geld);
    sim(kachel(k, t("Emissionsintensität"), intensitaet(x.T)), s.T, x.T, false, intensitaet);
    // Fehlt das gewählte Jahr am Ende einer Reihe, steht der letzte veröffentlichte Wert mit seinem Jahr da
    const fj = [...d.fussabdruckJahre].reverse().find((q) => q <= j), f = d.fussabdruckJahre.indexOf(fj);
    kachel(k, t("Fußabdruck je Kopf (Verbrauch)"), f < 0 ? "–" : zahl((d.fussabdruck[f] * 1000) / ipat(land, fj).P) + " t",
      fj === j ? null : f >= 0 ? t("Wert für {alt}; {jahr} noch nicht veröffentlicht", { alt: fj, jahr: j }) : t("für dieses Land nicht veröffentlicht"));
    let e = i;
    while (e >= 0 && d.erneuerbare[e] == null) e--;
    kachel(k, t("Erneuerbare Energie"), proz(d.erneuerbare[e]), e < 0 ? t("für {jahr} nicht veröffentlicht", { jahr: j }) : t("Anteil am Endenergieverbrauch") + (e === i ? "" : " (" + d.jahre[e] + ")"));
  }

  /* ───────── IPAT ───────── */
  function ipatKarte(box, land) {
    const j = jahr(), js = L(land).jahre, von = js[0], a = ipat(land, von), b = ipat(land, j);
    const karte = h("section", "karte um-ipat", null, box);
    h("h2", null, "IPAT: I = P × A × T", karte);
    const gleichung = h("div", "um-formel", null, karte);
    const teil = (zeichen, name, wert) => { const e = h("span", "um-faktor", null, gleichung); h("b", null, zeichen, e); h("span", "um-wert", wert, e); h("span", "um-name", name, e); };
    teil("I", t("Emissionen"), mt(b.I));
    h("span", "um-op", "=", gleichung);
    teil("P", t("Bevölkerung"), zahl(b.P / 1e6, 2) + " " + t("Mio."));
    h("span", "um-op", "×", gleichung);
    teil("A", Z.um.m === "konsum" ? t("Konsum je Kopf") : t("BIP je Kopf"), en() ? "€" + zahl(b.A, 0) : zahl(b.A, 0) + " €");
    h("span", "um-op", "×", gleichung);
    teil("T", t("Emissionen je Euro"), zahl(b.T, 0) + " g/€");
    if (j === von) return;
    const dI = b.I - a.I, mitte = dI === 0 ? b.I : dI / Math.log(b.I / a.I);
    const beitraege = [[t("Bevölkerung"), mitte * Math.log(b.P / a.P), b.P / a.P], [t("Wohlstand (A)"), mitte * Math.log(b.A / a.A), b.A / a.A], [t("Technologie und Struktur (T)"), mitte * Math.log(b.T / a.T), b.T / a.T]];
    h("h3", null, t("Woher kommt die Änderung {von}–{bis}? {wert}", { von, bis: j, wert: (dI > 0 ? "+" : "−") + mt(Math.abs(dI)) }), karte);
    const max = Math.max(...beitraege.map((x) => Math.abs(x[1])));
    const liste = h("div", "um-beitraege", null, karte);
    for (const [name, wert, faktor] of beitraege) {
      const z = h("div", "um-beitrag " + (wert > 0 ? "mehr" : "weniger"), null, liste);
      h("span", "um-name", name + " " + plusProz((faktor - 1) * 100), z);
      const bahn = h("span", "um-bahn", null, z), balken = h("span", "um-balken", null, bahn);
      balken.style.width = (max ? (Math.abs(wert) / max) * 50 : 0) + "%";
      h("span", "um-wert", (wert > 0 ? "+" : "−") + mt(Math.abs(wert)), z);
    }
    h("p", "um-hinweis", t("Zerlegung nach der logarithmischen Mittelwertmethode (LMDI): Die drei Beiträge ergeben zusammen genau die Änderung. Sie zeigen Rechenanteile, keine Ursachen."), karte);
  }

  /* ───────── Balkenlisten ───────── */
  function balken(box, zeilen, form) {
    const max = Math.max(...zeilen.map((z) => Math.abs(z.wert || 0)));
    const liste = h("div", "um-liste", null, box);
    for (const z of zeilen) {
      const e = h("div", "um-zeile" + (z.art ? " " + z.art : ""), null, liste);
      h("span", "um-name", z.name, e).title = z.name;
      const bahn = h("span", "um-bahn", null, e), b = h("span", "um-balken", null, bahn);
      b.style.width = (max && z.wert > 0 ? Math.max(0.5, (z.wert / max) * 100) : 0) + "%";
      h("span", "um-wert", form(z.wert), e);
      h("span", "um-diff" + (z.diff == null ? "" : z.diff > 0 ? " mehr" : " weniger"), z.diff == null ? "" : plusProz(z.diff, 0), e);
    }
    return liste;
  }
  function bereiche(box, land) {
    const d = L(land), j = jahr(), js = d.jahre, i = js.indexOf(j), g = Z.um.g;
    const karte = h("section", "karte", null, box);
    h("h2", null, t("Nach Wirtschaftsbereichen und Haushalten ({jahr})", { jahr: j }), karte);
    h("p", "um-hinweis", t("Emissionsrechnung nach dem Inländerkonzept, passend zum BIP: auch Schiffe und Flugzeuge heimischer Unternehmen im Ausland zählen mit. Rechts: Änderung seit {jahr}.", { jahr: js[0] }), karte);
    const haushalt = { HH_HEAT: t("Haushalte: Heizen und Kühlen"), HH_TRA: t("Haushalte: Verkehr"), HH_OTH: t("Haushalte: Sonstiges") };
    const zeilen = Object.keys(U().bereiche).map((c) => {
      const r = d.bereiche[c][g];
      return { name: haushalt[c] || U().bereiche[c][en() ? "en" : "de"], wert: r[i], diff: r[0] > 0 && j !== js[0] ? (r[i] / r[0] - 1) * 100 : null, art: haushalt[c] ? "haushalt" : "" };
    }).filter((z) => z.wert > 0).sort((a, b) => b.wert - a.wert);
    balken(karte, zeilen.slice(0, 8), mt);
    if (zeilen.length > 8) {
      const mehr = h("details", "um-mehr", null, karte);
      h("summary", null, t("Weitere {n} Bereiche", { n: zeilen.length - 8 }), mehr);
      balken(mehr, zeilen.slice(8), mt);
    }
  }
  function inventar(box, land) {
    const d = L(land), js = d.inventarJahre, j = js.includes(jahr()) ? jahr() : js[js.length - 1], i = js.indexOf(j);
    const karte = h("section", "karte", null, box);
    h("h2", null, t("Nach Quellen im Inland ({jahr})", { jahr: j }), karte);
    h("p", "um-hinweis", t("Treibhausgasinventar nach dem Inlandskonzept, ohne Landnutzung. Rechts: Änderung seit 1990."), karte);
    const namen = [["CRF1A1", t("Energiewirtschaft")], ["CRF1A2", t("Verbrennung in Industrie und Bau")], ["CRF1A3", t("Verkehr")], ["CRF1A4", t("Gebäude und Kleinverbrauch")],
      ["CRF1A5", t("Sonstige Verbrennung")], ["CRF1B", t("Flüchtige Emissionen aus Brennstoffen")], ["CRF2", t("Industrieprozesse")], ["CRF3", t("Landwirtschaft")], ["CRF5", t("Abfall")]];
    const inv = (c, n) => d.inventar[c][n] || 0;
    const zeilen = namen.map(([c, name]) => ({ name, wert: inv(c, i) * 1000, diff: inv(c, 0) > 0 && inv(c, i) > 0 ? (inv(c, i) / inv(c, 0) - 1) * 100 : null })).filter((z) => z.wert > 0).sort((a, b) => b.wert - a.wert);
    const rest = inv("REST", i) * 1000;
    if (rest >= 1) zeilen.push({ name: t("Indirektes CO₂ und nicht zugeordnet"), wert: rest, diff: null, art: "rest" });
    balken(karte, zeilen, mt);
    if (rest >= 1) h("p", "um-hinweis", t("„Indirektes CO₂ und nicht zugeordnet“: Differenz zwischen dem amtlichen Gesamtwert und den einzeln ausgewiesenen Quellen."), karte);
    if (d.energieLuecke[j]) h("p", "um-hinweis", t("Lücke in der Quelle: Eurostat weist für {jahr} {wert} aus der Energie nicht einzeln aus. Einzelne Energiequellen sind deshalb zu niedrig, ihre Änderung ist nicht aussagekräftig.", { jahr: j, wert: mt(d.energieLuecke[j] * 1000) }), karte);
    h("p", "um-hinweis", t("Landnutzung und Wald (gesondert): {wert}. Positiv bedeutet eine Quelle, negativ eine Senke.", { wert: mt(inv("CRF4", i) * 1000) }), karte);
  }
  function herkunft(box, land) {
    const d = L(land), js = d.fussabdruckJahre, j = js.includes(jahr()) ? jahr() : js[js.length - 1], i = js.indexOf(j);
    const karte = h("section", "karte", null, box);
    h("h2", null, t("Handel: Emissionen hinter dem Verbrauch"), karte);
    if (!js.length) { h("p", null, t("Eurostat veröffentlicht für dieses Land keinen Fußabdruck."), karte); return; }
    const ges = d.fussabdruck[i], inland = d.fussabdruck_inland[i];
    h("p", null, t("{jahr}: {gesamt} für Verbrauch und Investitionen, davon {anteil} außerhalb des Landes entstanden.", { jahr: j, gesamt: mt(ges), anteil: proz((1 - inland / ges) * 100, 0) }), karte);
    const neu = js[js.length - 1];
    h("h3", null, t("Größte Herkunftsländer ({jahr})", { jahr: neu }), karte);
    const namen = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames([en() ? "en" : "de"], { type: "region" }) : null;
    const name = (c) => { try { return namen.of(c === "EL" ? "GR" : c === "UK" ? "GB" : c); } catch (e) { return U().herkunftNamen[c]; } };
    balken(karte, d.herkunft.map(([c, v]) => ({ name: name(c), wert: v })), mt);
    h("p", "um-hinweis", t("Schätzung von Eurostat aus den FIGARO-Verflechtungstabellen; keine gemessene Größe."), karte);
  }

  /* ───────── Zeitreihe mit Pfad ───────── */
  function verlauf(box, land) {
    const d = L(land), p = pfad(land);
    const reihen = [
      { name: t("Inländerkonzept"), art: "r1", werte: d.jahre.map((j, i) => [+j, d.gase.GHG[i] / 1000]) },
      { name: t("Inlandskonzept (ohne Landnutzung)"), art: "r2", werte: d.inventarJahre.map((j, i) => [+j, d.inventar.TOTXMEMO[i] - (d.inventar.CRF4[i] || 0)]) },
      { name: t("Verbrauchskonzept (Fußabdruck)"), art: "r3", werte: d.fussabdruckJahre.map((j, i) => [+j, d.fussabdruck[i] / 1000]) },
      { name: t("Eigener Pfad (Inländer)"), art: "r1 pfad", werte: p.punkte.map((q) => [q.j, q.I / 1000]) },
    ].filter((r) => r.werte.length);
    // Amtliche Marken nur dort, wo Bezugsjahr und Abgrenzung des Gesetzes zur gezeichneten Inventarreihe passen
    const amt = d.ziele, netto = (i) => d.inventar.TOTXMEMO[i], brutto = (i) => netto(i) - (d.inventar.CRF4[i] || 0);
    if (amt.netto) reihen.splice(2, 0, { name: t("Inlandskonzept (mit Landnutzung)"), art: "r4", werte: d.inventarJahre.map((j, i) => [+j, netto(i)]) });
    const marken = d.inventarJahre[0] === "1990" ? amt.marken.map(([j, m]) => ({ j, m, wert: (amt.netto ? netto(0) : brutto(0)) * (1 - m / 100) })) : [];
    const karte = h("section", "karte um-verlauf", null, box);
    h("h2", null, t("Verlauf und Pfad bis 2050 (Mio. t CO₂e)"), karte);
    const legende = h("div", "um-legende", null, karte);
    for (const r of reihen) h("span", "um-leg " + r.art, r.name, legende);
    if (marken.length) h("span", "um-leg amtlich", t("Gesetzliches Ziel ({reihe})", { reihe: amt.netto ? t("mit Landnutzung") : t("ohne Landnutzung") }), legende);
    const B = Math.max(280, Math.min(1100, (box.clientWidth || 600) - 32)), H = B < 500 ? 220 : 280, li = 40, re = 8, o = 8, u = 22;
    const max = Math.max(...reihen.flatMap((r) => r.werte.map((w) => w[1])));
    const stufe = Math.pow(10, Math.floor(Math.log10(max))), schritt = max / stufe > 5 ? stufe * 2 : max / stufe > 2 ? stufe : stufe / 2;
    const oben = Math.ceil(max / schritt) * schritt;
    const x = (j) => li + ((j - 1990) / 60) * (B - li - re), y = (v) => o + (1 - v / oben) * (H - o - u);
    const s = svg("svg", { viewBox: `0 0 ${B} ${H}`, class: "um-svg", role: "img", "aria-label": t("Treibhausgase seit 1990 und eigener Pfad bis 2050") }, karte);
    for (let v = 0; v <= oben + 1e-9; v += schritt) {
      svg("line", { x1: li, x2: B - re, y1: y(v), y2: y(v), class: "um-raster" }, s);
      svg("text", { x: li - 6, y: y(v) + 4, "text-anchor": "end" }, s, zahl(v, schritt < 1 ? 1 : 0));
    }
    for (let j = 1990; j <= 2050; j += B < 500 ? 20 : 10) svg("text", { x: x(j), y: H - 6, "text-anchor": j === 2050 ? "end" : j === 1990 ? "start" : "middle" }, s, j);
    svg("line", { x1: x(p.basis), x2: x(p.basis), y1: o, y2: H - u, class: "um-heute" }, s);
    // Ziel: Minderung gegenüber dem ersten Jahr der Emissionsrechnung
    const zielwert = (d.gase.GHG[0] / 1000) * (1 - Z.um.red / 100);
    const marke = svg("circle", { cx: x(Z.um.zj), cy: y(zielwert), r: 5, class: "um-ziel" }, s);
    svg("text", { x: x(Z.um.zj), y: y(zielwert) + 19 > H - u - 4 || marken.some((z) => Math.abs(z.j - Z.um.zj) < 6 && z.wert < zielwert) ? y(zielwert) - 11 : y(zielwert) + 19, "text-anchor": Z.um.zj > 2045 ? "end" : "middle" }, s, t("Ziel"));
    svg("title", {}, marke, t("Ziel {jahr}: {wert}", { jahr: Z.um.zj, wert: zahl(zielwert) + " " + t("Mio. t") }));
    for (const r of reihen) {
      svg("path", { d: r.werte.map(([j, v], i) => (i ? "L" : "M") + x(j).toFixed(1) + " " + y(v).toFixed(1)).join(""), class: "um-linie " + r.art }, s);
      for (const [j, v] of r.werte) svg("title", {}, svg("circle", { cx: x(j), cy: y(v), r: 4, class: "um-punkt" }, s), `${r.name} ${j}: ${zahl(v)} ${t("Mio. t")}`);
    }
    for (const z of marken) {
      const zx = x(z.j), zy = y(z.wert), g = svg("g", { class: "um-amtlich" }, s);
      svg("path", { d: `M${zx} ${zy - 6}L${zx + 6} ${zy}L${zx} ${zy + 6}L${zx - 6} ${zy}Z` }, g);
      svg("text", { x: zx, y: zy - 10 }, g, "−" + z.m + (en() ? "%" : " %"));
      svg("title", {}, g, t("Gesetzliches Ziel {jahr}: {p} % unter 1990, das sind {wert}", { jahr: z.j, p: z.m, wert: zahl(z.wert) + " " + t("Mio. t") }));
    }
    s._bild = { titel: t("Verlauf und Pfad bis 2050 (Mio. t CO₂e)"), reihen: reihen.map((r) => ({ name: r.name, punkte: r.werte })), get legende() { return FF.export.legende(s, reihen); } };
    if (amt.texte.length) {
      h("h3", null, t("Amtliche Klimaziele"), karte);
      const liste = h("ul", "um-ziele", null, karte);
      for (const z of amt.texte) {
        const li = h("li", null, en() ? z.en : z.de, liste);
        const wo = h("div", null, null, li);
        for (const [name, url] of z.quellen) { const a = h("a", null, en() ? name.replace("Verordnung (EU)", "Regulation (EU)").replace("in der Fassung von", "as amended by").replace("Anhang", "Annex").replace("Artikel", "Article") : name, wo); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; }
      }
      h("p", "um-hinweis", t("Wortlaut geprüft am {datum}. Weitere nationale Ziele sind nicht erfasst. Der Kreis „Ziel“ im Diagramm ist deine eigene Annahme.", { datum: new Date(U().zieleGeprueft + "T12:00:00").toLocaleDateString(en() ? "en-GB" : "de-AT") }), karte);
    }
    const tabelle = h("details", "um-mehr", null, karte);
    h("summary", null, t("Werte als Tabelle"), tabelle);
    const huelle = h("div", "tabelle-huelle", null, tabelle), tab = h("table", "daten pl-karten", null, huelle), kopf = h("tr", null, null, h("thead", null, null, tab));
    h("th", null, t("Jahr"), kopf).scope = "col";
    for (const r of reihen) h("th", "zahl", r.name, kopf).scope = "col";
    const koerper = h("tbody", null, null, tab);
    const jahre = [...new Set(reihen.flatMap((r) => r.werte.map((w) => w[0])))].sort((a, b) => b - a);
    for (const j of jahre) {
      const z = h("tr", null, null, koerper);
      h("th", "jahr", String(j), z).scope = "row";
      for (const r of reihen) { const w = r.werte.find((v) => v[0] === j); h("td", "zahl" + (w ? "" : " leer"), w ? zahl(w[1]) : "–", z).dataset.l = r.name; }
    }
  }

  /* ───────── Stellschrauben ───────── */
  function regler(box, feld, titel, wert, form, eigen) {
    const [min, max, schritt] = GRENZEN[feld];
    const f = h("label", "um-regler", null, box);
    const kopf = h("span", "um-regler-kopf", null, f);
    h("span", null, titel, kopf);
    const aus = h("output", null, form(wert), kopf);
    const r = h("input", null, null, f);
    r.type = "range";
    r.id = "um-" + feld;
    r.min = min; r.max = max; r.step = schritt; r.value = wert;
    r.addEventListener("input", () => { Z.um[feld] = +r.value; aus.textContent = form(+r.value); ergebnisse(); });
    r.addEventListener("change", () => aendern());
    if (eigen) h("small", null, eigen, f);
  }
  function stellschrauben(box, land) {
    const karte = h("section", "karte um-stell", null, box);
    h("h2", null, t("Stellschrauben für den Pfad"), karte);
    const gitter = h("div", "um-regler-gitter", null, karte);
    const tr = trend(land), mittel = (k) => Math.round(tr[k] * 10) / 10;
    const fort = (k) => t("Fortschreibung {von}–{bis}: {wert}", { von: tr.von, bis: tr.bis, wert: plusProz(tr[k]) });
    const proJahr = (v) => plusProz(v) + " " + t("je Jahr");
    // Reihenfolge wie in der Formel: P, A, T
    regler(gitter, "p", t("Bevölkerung: P, Abweichung von der Vorausschätzung"), Z.um.p || 0, proJahr, t("Grundlage: Eurostat EUROPOP2025, Basisszenario"));
    regler(gitter, "a", t("Wohlstand: A je Kopf"), Z.um.a == null ? mittel("a") : Z.um.a, proJahr, fort("a"));
    regler(gitter, "t", t("Technologie und Struktur: T"), Z.um.t == null ? mittel("t") : Z.um.t, proJahr, fort("t"));
    const ziele = h("div", "um-regler-gitter", null, karte);
    regler(ziele, "zj", t("Zieljahr"), Z.um.zj, (v) => String(v));
    regler(ziele, "red", t("Ziel: Minderung gegenüber {jahr}", { jahr: L(land).jahre[0] }), Z.um.red, (v) => proz(v, 0), t("Eigene Annahme, kein gesetzliches Ziel"));
    const zurueck = h("button", "btn", t("Auf Fortschreibung zurücksetzen"), karte);
    zurueck.type = "button";
    zurueck.disabled = Z.um.a == null && Z.um.t == null && !Z.um.p;
    zurueck.addEventListener("click", () => { Z.um.a = Z.um.t = Z.um.p = null; aendern(); });
  }
  function pfadErgebnis(box, land) {
    const d = L(land), p = pfad(land), s = amJahr(p, Z.um.zj);
    const zielwert = d.gase.GHG[0] * (1 - Z.um.red / 100), n = Z.um.zj - p.basis;
    const noetig = rate(zielwert / ((s.P * s.A) / 1e6), p.x.T / 1000, n);
    const karte = h("section", "karte um-ergebnis", null, box);
    h("h2", null, t("Ergebnis des Pfads bis {jahr}", { jahr: Z.um.zj }), karte);
    const erreicht = s.I <= zielwert;
    h("p", "um-urteil " + (erreicht ? "gut" : "schlecht"), erreicht
      ? t("Ziel erreicht: {wert} bei höchstens {ziel}.", { wert: mt(s.I), ziel: mt(zielwert) })
      : t("Ziel verfehlt: {wert} statt höchstens {ziel}.", { wert: mt(s.I), ziel: mt(zielwert) }), karte);
    h("p", null, t("Dafür müsste T im Schnitt um {noetig} je Jahr sinken; angenommen sind {ist}.", { noetig: proz(-noetig), ist: proz(-p.gt) }), karte);
    const summe = p.punkte.filter((q) => q.j > p.basis && q.j <= Z.um.zj).reduce((x, q) => x + q.I, 0);
    h("p", null, t("Summe der Emissionen {von}–{bis} auf diesem Pfad: {wert}.", { von: p.basis + 1, bis: Z.um.zj, wert: mt(summe) }), karte);
  }

  /* ───────── Quellen und Begriffe ───────── */
  function quellen(box) {
    const karte = h("section", "karte um-quellen", null, box);
    h("h2", null, t("Datenstand und Quellen"), karte);
    h("p", null, t("Abgerufen am {datum}. Beobachtete Werte sind amtliche Daten von Eurostat; der Fußabdruck ist eine amtliche Schätzung; die Bevölkerung ab heute eine amtliche Vorausschätzung; alles mit „Sim.“ beruht auf deinen Annahmen.", { datum: new Date(U().stand + "T12:00:00").toLocaleDateString(en() ? "en-GB" : "de-AT") }), karte);
    const liste = h("ul", null, null, karte);
    const titel = {
      env_ac_ainah_r2: t("Luftemissionsrechnung nach Wirtschaftsbereichen"), env_air_gge: t("Treibhausgasinventar"), env_ac_ghgfp: t("Treibhausgas-Fußabdruck"),
      nama_10_gdp: t("BIP und Konsum"), demo_gind: t("Bevölkerung"), proj_25np: t("Bevölkerungsvorausschätzung"), nrg_ind_ei: t("Energieintensität"), nrg_ind_ren: t("Erneuerbare Energie"),
    };
    for (const q of U().quellen) {
      const li = h("li", null, null, liste), a = h("a", null, titel[q.code] + " (" + q.code + ")", li);
      a.href = q.url; a.target = "_blank"; a.rel = "noopener noreferrer";
      h("span", null, " · " + t("Stand {datum}", { datum: q.aktualisiert }), li);
    }
    h("p", "um-hinweis", t("Ohne CO₂ aus Biomasse. Die drei Emissionskonzepte zählen Verschiedenes und dürfen nicht addiert werden. Für 2025 sind einzelne Werte von Eurostat als ergänzt oder vorläufig gekennzeichnet."), karte);
  }

  /* ───────── Aufbau ───────── */
  /** Alles, was von den Stellschrauben abhängt: neu zeichnen, ohne die Regler anzufassen */
  function ergebnisse() {
    for (const box of ziel.querySelectorAll("[data-teil]")) {
      const land = box.dataset.land, teil = box.dataset.teil;
      box.replaceChildren();
      if (teil === "kz") kennzahlen(box, land);
      else if (teil === "pfad") { pfadErgebnis(box, land); verlauf(box, land); }
    }
  }
  function auswahl(box, titel, id, optionen, wert, beiWahl) {
    const f = h("label", "um-feld", null, box);
    h("span", null, titel, f);
    const s = h("select", null, null, f);
    s.id = id;
    for (const [v, text] of optionen) { const o = h("option", null, text, s); o.value = v; }
    s.value = wert;
    s.addEventListener("change", () => beiWahl(s.value));
  }
  function zeichne(box, zustand, beiAenderung) {
    ziel = box; Z = zustand; aendern = beiAenderung;
    const fokus = document.activeElement && ziel.contains(document.activeElement) ? document.activeElement.id : null;
    const offen = [...ziel.querySelectorAll("details")].map((d) => d.open);
    ziel.replaceChildren();
    if (!U()) { h("p", "leer-box", t("Die Umweltdaten konnten nicht geladen werden. Seite neu laden."), ziel); return; }
    if (!L(Z.land)) {
      // Daten des Landes nachladen, dann neu zeichnen – sofern noch dasselbe Land gezeigt wird
      const land = Z.land, hinweis = h("p", "leer-box", t("Klimadaten werden geladen …"), ziel);
      FF.laden.klima(land, (gut) => {
        if (Z.land !== land || Z.ansicht !== "umwelt") return;
        if (gut) zeichne(box, zustand, beiAenderung);
        else hinweis.textContent = t("Die Umweltdaten konnten nicht geladen werden. Seite neu laden.");
      });
      return;
    }
    const wahl = h("div", "um-wahl", null, ziel);
    auswahl(wahl, t("Jahr"), "um-jahr", [...L(Z.land).jahre].reverse().map((j) => [j, j]), jahr(), (v) => { Z.um.j = v; aendern(); });
    auswahl(wahl, t("Gas (Bereiche)"), "um-gas", [["GHG", t("Alle Treibhausgase")], ["CO2", "CO₂"], ["CH4_CO2E", t("Methan (CH₄)")], ["N2O_CO2E", t("Lachgas (N₂O)")]], Z.um.g, (v) => { Z.um.g = v; aendern(); });
    auswahl(wahl, t("Wohlstandsmaß A"), "um-mass", [["bip", t("BIP je Kopf")], ["konsum", t("Konsum je Kopf")]], Z.um.m, (v) => { Z.um.m = v; Z.um.a = Z.um.t = null; aendern(); });
    if (FF.band) FF.band.felder(wahl);
    const spalten = (klasse, fuellen) => fuellen(h("div", "um-spalte", null, h("div", "um-spalten " + klasse, null, ziel)), Z.land);
    const teil = (s, l, art) => { const d = h("div", null, null, s); d.dataset.land = l; d.dataset.teil = art; };
    spalten("", (s, l) => teil(s, l, "kz"));
    spalten("", ipatKarte);
    stellschrauben(ziel, Z.land);
    spalten("", (s, l) => teil(s, l, "pfad"));
    spalten("", bereiche);
    spalten("", inventar);
    spalten("", herkunft);
    quellen(ziel);
    ergebnisse();
    [...ziel.querySelectorAll("details")].forEach((d, i) => { d.open = !!offen[i]; });
    if (fokus) { const e = document.getElementById(fokus); if (e) e.focus({ preventScroll: true }); }
  }
  FF.umwelt = { zeichne, pruefe };
})(window.FF = window.FF || {});
