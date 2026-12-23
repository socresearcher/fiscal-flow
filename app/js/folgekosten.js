/* Planung, Thema „Folgekosten“: Alterung, Umweltschäden, Arbeitslosigkeit. Daten: daten/folgekosten.js (daten/folgekosten.py).
   Alterung      amtliche Projektion der EU-Kommission (Ageing Report 2024), nichts gerechnet außer Differenzen
   Umwelt        Schaden = Emission × Kostensatz je Tonne; Bezug ist das BIP des Emissionsjahres in den Preisen des Kostensatzes
   Arbeit        je Person und Jahr (Musterfall Eurostat/OECD: alleinstehend, 67 % des Durchschnittslohns)
                   Abgaben  A = Arbeitskosten − Netto       Leistung L = Netto − Brutto · (1 − Arbeitslosigkeitsfalle)
                   Mehrwertsteuer V = (Netto − L) · Mehrwertsteuer/Konsum
                 Szenario mit M zusätzlichen Arbeitslosen, Lohnfaktor f, Anteil p der weiter erbrachten Produktion
                   Haushalt = −M·f·(A + L + V) + M·f·p·Arbeitskosten·u       u Steuern der Unternehmen / Betriebsüberschuss
                   Wertschöpfung = −M·(1 − p)·[f·Arbeitskosten … BIP je Erwerbstätigen]
   Statisch: keine weiteren Rückwirkungen auf Löhne, Preise oder Nachfrage. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const F = () => window.FF_FK;
  const da = (v) => v != null && isFinite(v);
  const MUSTERLOHN = 67;
  const BEREICHE = ["alterung", "umwelt", "arbeit"];
  const HEBEL = { al: [0, 25, 0.1], aw: [0, 100, 5], ap: [0, 100, 5], lo: [40, 150, 1], mi: [0, 100, 5] };
  const ZEHNTEL = 0.1; // eigene Annahme der KI-Voreinstellung: jeder zehnte Arbeitsplatz

  function pruefe(p) {
    if (!BEREICHE.includes(p.f)) p.f = "alterung";
    for (const k of Object.keys(HEBEL)) p[k] = p[k] == null || p[k] === "" || !isFinite(+p[k]) ? null : Math.min(HEBEL[k][1], Math.max(HEBEL[k][0], +p[k]));
    p.ue = p.ue === true || p.ue === "1";
    return p;
  }

  /* ───────── Rechnen ───────── */
  const ind = (k, l, j) => { const D = window.FF_IND, r = (D.werte[k] || {})[l]; return r ? r[D.jahre.indexOf(+j)] : null; };
  /** Kosten der Alterung (Pensionen, Gesundheit, Pflege, Bildung) in % des BIP; null ohne Projektion */
  const alter = (l, j, teil) => { const w = F() && F().alter.werte[l]; return w ? w[teil || "gesamt"][j - F().alter.jahre[0]] : null; };
  /** BIP des Jahres j in Preisen des Jahres p, Mio. € */
  function bipReal(l, j, p) {
    const A = F().arbeit[l] || {}, r = A.bip_real || {}, b = (A.bip || {})[p], a = r[j], c = r[p];
    return da(b) && da(a) && da(c) ? (b * a) / c : null;
  }
  /** Kostensatz je Tonne CO₂; zwischen den Stützjahren linear, wie es das Umweltbundesamt vorgibt */
  function co2(j, spalte) {
    const k = F().umwelt.klima, i = k.findIndex((z) => z[0] >= j);
    if (i <= 0) return k[0][spalte];
    const a = k[i - 1], b = k[i];
    return a[spalte] + ((b[spalte] - a[spalte]) * (j - a[0])) / (b[0] - a[0]);
  }
  const summe = (x) => x.reduce((a, b) => a + b, 0);
  function umwelt(l) {
    const U = F().umwelt, thg = U.thg[l], aus = {};
    if (thg) {
      const [j, mt] = thg, b = bipReal(l, j, 2025);
      aus.klima = { jahr: j, mt, satz: [co2(j, 1), co2(j, 2)] };
      aus.klima.mio = aus.klima.satz.map((s) => mt * s);
      aus.klima.bip = b ? aus.klima.mio.map((m) => (m / b) * 100) : null;
    }
    const EU = window.FISKAL.laender.map((x) => x.id).filter((x) => !["NO", "IS", "CH"].includes(x)), quelle = l === "EU" ? EU : [l];
    if (quelle.every((x) => U.luft[x])) {
      const jahr = Math.min(...quelle.map((x) => U.luft[x].jahr));
      const stoffe = Object.keys(U.luft[quelle[0]].stoffe).map((s) => {
        const w = quelle.map((x) => U.luft[x].stoffe[s]);
        return { id: s, t: summe(w.map((x) => x[0])), satz: l === "EU" ? null : [w[0][1], w[0][2]], mio: [1, 2].map((i) => summe(w.map((x) => (x[0] * x[i]) / 1e6))) };
      });
      const mio = [0, 1].map((i) => summe(stoffe.map((s) => s.mio[i]))), b = bipReal(l, jahr, 2021);
      // Für Zypern, Island und Malta liegt die zweite Bewertung unter der ersten: Spanne nach Größe ordnen
      aus.luft = { jahr, stoffe, mio, bip: b ? mio.map((m) => (m / b) * 100) : null };
    }
    const w = U.wetter[l];
    if (w && w.jahr.length) aus.wetter = w;
    return aus;
  }
  /** Beträge je arbeitsloser Person und Jahr in €, Lohnfaktor f */
  function jePerson(l, f = 1) {
    const a = F().arbeit[l];
    if (!a || !a.person || !a.mwst) return null;
    const p = a.person, abgaben = (p.kosten - p.netto) * f, leistung = p.leistung * f, mwst = ((p.netto - p.leistung) * f * a.mwst[1]) / 100;
    return { jahr: p.jahr, abgaben, leistung, mwst, gesamt: abgaben + leistung + mwst, kosten: p.kosten * f };
  }
  const bipNominal = (l) => { const b = F().arbeit[l].bip, j = Object.keys(b).pop(); return { jahr: +j, mio: b[j] }; };
  /** Kosten der heutigen Arbeitslosigkeit */
  function heute(l) {
    const a = F().arbeit[l], p = jePerson(l);
    if (!p || !a.lose || !a.erwerb) return null;
    const n = a.lose.zahl, b = bipNominal(l); // Tausend Personen × € = Tausend €; /1000 = Mio. €
    const wert = [(n * p.kosten) / 1000, (n * b.mio) / a.erwerb[1]].sort((x, y) => x - y);
    return { jahr: a.lose.jahr, zahl: n, person: p, mio: (n * p.gesamt) / 1000, bip: ((n * p.gesamt) / 1000 / b.mio) * 100, wert, wertBip: wert.map((x) => (x / b.mio) * 100) };
  }
  /** stärkster Anstieg der Arbeitslosenquote binnen fünf Jahren; frühere (1992–2020) und heutige Reihe getrennt, dazwischen liegt ein Zeitreihenbruch */
  function anstieg(l) {
    const D = window.FF_IND, neu = ((D.werte.arbeitslos || {})[l] || []).map((w, i) => [D.jahre[i], w]).filter((x) => da(x[1])), alt = F().quote[l] || [];
    let best = null;
    for (const r of [alt, neu]) for (const [j, a] of r) for (const [k, b] of r) if (k > j && k <= j + 5 && (!best || b - a > best.pp + 1e-9)) best = { von: j, bis: k, pp: rund(b - a), ab: a };
    // Punkte der Quote (je Erwerbsperson) → Anteil der Stellen (je Erwerbstätigen)
    return best && best.pp > 0 ? Object.assign(best, { stellen: rund(best.pp / (1 - best.ab / 100)), seit: Math.min(...alt.concat(neu).map((x) => x[0])) }) : null;
  }
  /** Anteil der Beschäftigten in Berufsgruppen, in denen jeder einzelne Beruf exponiert ist (Untergrenze) */
  function exponiert(l) {
    const b = F().berufe[l];
    return b ? (summe(F().iloAlle.map((c) => b.werte[c] || 0)) / b.gesamt) * 100 : null;
  }
  const rund = (v) => Math.round(v * 10) / 10;
  function voreinstellungen(l) {
    const aus = [{ id: "flaute", al: 1, aw: 0, ap: 0, lo: MUSTERLOHN }], r = anstieg(l), x = exponiert(l);
    if (r) aus.push({ id: "rezession", al: r.stellen, aw: 0, ap: 0, lo: MUSTERLOHN });
    if (x != null) aus.push({ id: "ki", al: rund(x * ZEHNTEL), aw: 50, ap: 100, lo: 100 });
    return aus;
  }
  const hebel = (Z) => { const v = voreinstellungen(Z.land)[0], h = {}; for (const k of ["al", "aw", "ap", "lo"]) h[k] = Z.pl[k] == null ? v[k] : Z.pl[k]; return h; };
  function szenario(l, h) {
    const a = F().arbeit[l], p = jePerson(l, h.lo / MUSTERLOHN);
    if (!p || !a.erwerb) return null;
    const weg = (a.erwerb[1] * h.al) / 100, lose = weg * (1 - h.aw / 100), b = bipNominal(l), u = a.unternehmen ? a.unternehmen[1] / 100 : 0, bleibt = h.ap / 100;
    const mio = (x) => (lose * x) / 1000;
    const teile = { leistung: -mio(p.leistung), abgaben: -mio(p.abgaben), mwst: -mio(p.mwst), gewinn: mio(p.kosten * bleibt * u) };
    const saldo = summe(Object.values(teile)), wert = [-mio(p.kosten) * (1 - bleibt), (-lose * b.mio * (1 - bleibt)) / a.erwerb[1]].sort((x, y) => y - x);
    const A = F().alter.arbeit[l], last = A && A.last ? A.last[b.jahr - F().alter.jahre[0]] : null;
    return { weg, lose, person: p, teile, mio: saldo, bip: (saldo / b.mio) * 100, wert, wertBip: wert.map((x) => (x / b.mio) * 100), bipJahr: b.jahr,
      // für den Schuldenpfad gilt die kleinere Schätzung: der Lohn als Maß der verlorenen Leistung
      verlust: (mio(p.kosten) * (1 - bleibt) / b.mio) * 100, last: last == null ? null : [last, last / (1 - lose / a.erwerb[1])] };
  }
  /** Beitrag zum Schuldenpfad, wenn übernommen: Wirkung auf den Saldo und dauerhafter BIP-Verlust, beide in % des BIP */
  function fuerPfad(Z) {
    if (!F() || !Z.pl.ue) return null;
    const s = szenario(Z.land, hebel(Z));
    return s ? { bip: s.bip, verlust: s.verlust } : null;
  }

  /* ───────── Anzeige ───────── */
  const STOFFE = { PM2_5: "Feinstaub (PM2,5)", NOX: "Stickoxide", SOX: "Schwefeloxide", NH3: "Ammoniak", NMVOC: "Flüchtige organische Verbindungen" };
  const BERUFE = { 24: "Fachkräfte für Betriebswirtschaft und Verwaltung", 25: "Akademische IT-Fachkräfte", 33: "Kaufmännische und Verwaltungsfachkräfte", 35: "IT-Technikerinnen und -Techniker",
    41: "Allgemeine Büro- und Sekretariatskräfte", 42: "Bürokräfte mit Kundenkontakt", 43: "Bürokräfte in Rechnungswesen, Statistik und Logistik", 44: "Sonstige Bürokräfte", 52: "Verkaufskräfte" };
  const VARIANTEN = { risiko: "Gesundheit und Pflege teurer (Risikoszenario)", leben: "Lebenserwartung +2 Jahre", zuwanderung_mehr: "Zuwanderung +33 %", zuwanderung_weniger: "Zuwanderung −33 %", geburten: "Geburten −20 %",
    aeltere: "Beschäftigung Älterer +10 Punkte", tfp_mehr: "Produktivität +0,2 Punkte je Jahr", tfp_weniger: "Produktivität −0,2 Punkte je Jahr" };
  const TEILE = { pension: "Pensionen", gesund: "Gesundheit", pflege: "Pflege", bildung: "Bildung" };

  function zeichne(W, Z, aendern) {
    const { h, karte, tabelle, linien, zahl, proz, geld, punkte, mitZeichen, land, link } = W, l = Z.land, v = Z.pl.v;
    if (!F()) { karte(null, t("Die Daten zu den Folgekosten konnten nicht geladen werden. Seite neu laden.")); return; }
    const spanne = (w, f) => { const [a, b] = [...w].sort((x, y) => Math.abs(x) - Math.abs(y)); const x = f(a), y = f(b), m = x.match(/^([−+]?€?[\d.,]+)(\D+)$/); // gleiche Einheit nur einmal nennen
      return x === y ? x : t("{a} bis {b}", { a: m && y.endsWith(m[2]) ? m[1] : x, b: y }); };
    const euro = (x) => (W.en() ? "€" : "") + zahl(x, 0) + (W.en() ? "" : " €");
    const tausend = (x) => (x >= 1000 ? t("{n} Mio.", { n: zahl(x / 1000, 2) }) : zahl(Math.round(x * 10) * 100, 0));
    const kachel = (box, titel, w, zusatz, art) => { const x = h("div", "kz", null, box); h("span", "kz-t", titel, x); h("span", "kz-w", w, x); for (const z of [].concat(zusatz || [])) h("span", "kz-d" + (art ? " " + art : ""), z, x); };
    const U = umwelt(l), H = heute(l), jetzt = Math.min(2025, window.FF_IND.prognoseAb - 1);

    // Überblick und Auswahl in einem
    const k0 = karte(t("Folgekosten in {land}", { land: land(l) }), t("Drei Arten von Kosten, die in keinem Haushaltsplan als eine Zahl stehen. Sie sind verschieden abgegrenzt und dürfen nicht zusammengezählt werden. Eine Karte antippen, um die Einzelheiten zu sehen."));
    const gitter = h("div", "pl-gitter pl-dreier", null, k0);
    const a50 = alter(l, 2050), a25 = alter(l, jetzt);
    const auswahl = [
      ["alterung", t("Alterung: zusätzliche Kosten bis 2050"), a50 == null ? "–" : punkte(a50 - a25), a50 == null ? t("nicht veröffentlicht") : t("des BIP gegenüber {jahr}, Projektion der EU-Kommission", { jahr: jetzt })],
      ["umwelt", t("Umwelt: Klimaschäden der Emissionen eines Jahres"), U.klima && U.klima.bip ? spanne(U.klima.bip, proz) : "–", t("% des BIP, Schäden weltweit")],
      ["arbeit", t("Arbeitslosigkeit: Kosten für den Staat je Jahr"), H ? proz(H.bip) : "–", H ? t("% des BIP, {n} Arbeitslose ({jahr})", { n: tausend(H.zahl), jahr: H.jahr }) : t("nicht veröffentlicht")]];
    for (const [id, titel, w, zusatz] of auswahl) {
      const b = h("button", "kz pl-kz", null, gitter);
      b.type = "button"; b.id = "pl-f-" + id;
      b.setAttribute("aria-pressed", String(id === Z.pl.f));
      h("span", "kz-t", titel, b); h("span", "kz-w", w, b); h("span", "kz-d", zusatz, b);
      b.addEventListener("click", () => { Z.pl.f = id; aendern(); });
    }
    if (Z.pl.f === "umwelt") umweltTeil(); else if (Z.pl.f === "arbeit") arbeitTeil(); else alterungTeil();
    return;

    function alterungTeil() {
      const A = F().alter, w = A.werte[l], wv = A.werte[v];
      const k = karte(t("Öffentliche Kosten der Alterung bis 2070"), w ? t("Pensionen, Gesundheit, Pflege und Bildung in % des BIP. Amtliche Projektion der EU-Kommission und der Mitgliedstaaten (Ageing Report 2024) bei unveränderter Rechtslage, keine Vorhersage.") : null);
      if (!w) { h("p", "leer-box", t("{land}: keine Projektion veröffentlicht. Der Ageing Report umfasst die EU-Staaten und Norwegen.", { land: land(l) }), k); return; }
      const p = (r) => A.jahre.map((j, i) => [j, r[i]]);
      linien(k, [{ name: land(l), art: "r1 pfad", punkte: p(w.gesamt) }].concat(v !== l && wv ? [{ name: land(v), art: "r2 pfad", punkte: p(wv.gesamt) }] : []), { titel: t("Öffentliche Kosten der Alterung bis 2070"), form: (x) => proz(x) });
      const js = [jetzt, 2030, 2040, 2050, 2070], i = (j) => j - A.jahre[0], b = bipNominal(l).mio;
      const zeile = (n, r, klasse) => { const d = r[i(2050)] - r[i(jetzt)]; return { klasse, zellen: [n].concat(js.map((j) => proz(r[i(j)])), { text: punkte(d), klasse: W.runde(d) > 0 ? "schlecht" : W.runde(d) < 0 ? "gut" : "" }, mitZeichen(geld)((d * b) / 100)) }; };
      tabelle(k, [t("Bereich")].concat(js.map(String), t("Änderung bis 2050"), t("gemessen am BIP von {jahr}", { jahr: bipNominal(l).jahr })), Object.keys(TEILE).map((x) => zeile(t(TEILE[x]), w[x])).concat(zeile(t("Summe"), w.gesamt, "summe")), "pl-tab pl-karten");
      h("p", "um-hinweis", t("Bruttoausgaben des Staates. Arbeitslosengeld ist nicht enthalten. Die Projektion beruht auf dem Rechtsstand von Ende 2023 und der Bevölkerungsvorausschätzung EUROPOP2023; spätere Reformen fehlen."), k);
      const kv = karte(t("Wie sicher ist das? Abweichende Annahmen"), t("Gesamtkosten der Alterung in % des BIP, wenn sich eine Annahme ändert. Die Differenz bezieht sich auf die Hauptvariante."));
      const vi = (j) => A.variantenJahre.indexOf(j), haupt = (j) => w.gesamt[i(j)], zelle = (r, j) => { const d = r[vi(j)] - haupt(j); return { text: proz(r[vi(j)]) + " (" + mitZeichen((x) => zahl(x))(d) + ")", klasse: W.runde(d) > 0 ? "schlecht" : W.runde(d) < 0 ? "gut" : "" }; };
      tabelle(kv, [t("Annahme"), "2050", "2070"], [{ zellen: [t("Hauptvariante"), proz(haupt(2050)), proz(haupt(2070))] }].concat(Object.keys(VARIANTEN).filter((x) => (A.varianten[x] || {})[l]).map((x) => ({ zellen: [t(VARIANTEN[x]), zelle(A.varianten[x][l], 2050), zelle(A.varianten[x][l], 2070)] }))));
      const ar = A.arbeit[l];
      if (ar && ar.last) {
        const ka = karte(t("Wer trägt die Kosten? Beschäftigte und ältere Menschen"), t("Dieselbe Projektion: Zahl der Beschäftigten von 20 bis 74 Jahren und nicht erwerbstätige Menschen ab 65 je 100 Beschäftigte."));
        tabelle(ka, [t("Jahr"), t("Beschäftigte (Mio.)"), t("Ab 65 ohne Arbeit je 100 Beschäftigte")].concat(v !== l && (A.arbeit[v] || {}).last ? [land(v)] : []), js.map((j) => ({ jahr: true, zellen: [String(j), zahl(ar.beschaeftigte[i(j)], 2), zahl(ar.last[i(j)])].concat(v !== l && (A.arbeit[v] || {}).last ? [zahl(A.arbeit[v].last[i(j)])] : []) })));
      }
    }

    function umweltTeil() {
      const k = karte(t("Was die Emissionen eines Jahres an Schäden verursachen"), t("Emissionen mal Schaden je Tonne. Es sind Kosten für die Gesellschaft, keine Ausgaben im Staatshaushalt; deshalb gehen sie nicht in den Schuldenpfad ein."));
      const g = h("div", "pl-gitter", null, k), mi = Z.pl.mi == null ? 0 : Z.pl.mi;
      if (U.klima) kachel(g, t("Klimaschäden ({jahr})", { jahr: U.klima.jahr }), spanne(U.klima.mio, geld), [U.klima.bip ? t("{wert} des BIP", { wert: spanne(U.klima.bip, proz) }) : null, t("weltweit, auch für künftige Generationen")].filter(Boolean));
      if (U.luft) kachel(g, t("Schäden durch Luftschadstoffe ({jahr})", { jahr: U.luft.jahr }), spanne(U.luft.mio, geld), [U.luft.bip ? t("{wert} des BIP", { wert: spanne(U.luft.bip, proz) }) : null, t("vor allem Gesundheit, in ganz Europa")].filter(Boolean));
      if (U.wetter && U.wetter.mittel) kachel(g, t("Schäden durch Wetterextreme je Jahr"), geld(U.wetter.mittel[1]), [t("Mittel der 30 Jahre bis {jahr}", { jahr: U.wetter.mittel[0] }), t("im Land selbst")]);
      const uj = [...window.FF_IND.jahre].reverse().find((j) => da(ind("umweltsteuern", l, j)));
      if (uj) kachel(g, t("Zum Vergleich: Umweltsteuern ({jahr})", { jahr: uj }), proz(ind("umweltsteuern", l, uj)), t("% des BIP"));
      if (U.klima || U.luft) {
        const feld = h("div", "um-regler-gitter", null, k), aus = h("p", "pl-satz", null, k);
        const satz = () => {
          const x = (Z.pl.mi == null ? 0 : Z.pl.mi) / 100;
          aus.textContent = x ? t("{p} weniger Emissionen vermeiden je Jahr {teile}.", { p: proz(x * 100, 0), teile: [U.klima && t("{wert} an Klimaschäden", { wert: spanne(U.klima.mio.map((m) => m * x), geld) }), U.luft && t("{wert} an Schäden durch Luftschadstoffe", { wert: spanne(U.luft.mio.map((m) => m * x), geld) })].filter(Boolean).join(t(" und ")) }) : t("Regler bewegen, um die vermiedenen Schäden zu sehen.");
        };
        W.regler(feld, "mi", t("Emissionen senken um"), mi, (x) => proz(x, 0), t("eigene Annahme, für alle Stoffe gleich"), satz, HEBEL.mi);
        satz();
      }
      if (U.luft || U.klima) {
        const f = (w) => spanne(w, geld), zeilen = [];
        if (U.klima) zeilen.push({ zellen: [t("Treibhausgase (ohne Landnutzung)"), t("{n} Mio. t CO₂e", { n: zahl(U.klima.mt) }), spanne(U.klima.satz, euro), f(U.klima.mio)] });
        if (U.luft) for (const s of U.luft.stoffe) zeilen.push({ zellen: [t(STOFFE[s.id]), t("{n} Tsd. t", { n: zahl(s.t / 1000) }), s.satz ? spanne(s.satz, euro) : t("je Land verschieden"), f(s.mio)] });
        h("h3", null, t("Rechnung je Stoff"), k);
        tabelle(k, [t("Stoff"), t("Emission"), t("Schaden je Tonne"), t("Schaden je Jahr")], zeilen, "pl-tab pl-karten");
      }
      h("p", "um-hinweis", t("Spannen: Beim Klima bewertet der niedrige Satz Schäden künftiger Generationen geringer (1 % Zeitpräferenz), der hohe gleich (0 %); Umweltbundesamt, Methodenkonvention 4.0, Preise von 2025. Der Satz ist für alle Länder gleich, weil der Ort der Emission für das Klima keine Rolle spielt. Bei Luftschadstoffen zählt einmal der Verlust an Lebensjahren, einmal die Zahl der Todesfälle; Europäische Umweltagentur, Sätze je Land für 2019, Preise von 2021."), k);
      if (["CY", "IS", "MT"].includes(l)) h("p", "um-hinweis", t("Für {land} sind die veröffentlichten Kostensätze der Luftschadstoffe auffällig: Die Bewertung nach Todesfällen liegt bei einzelnen Stoffen unter der nach Lebensjahren. Die Werte stehen hier unverändert und sind mit Vorsicht zu lesen.", { land: land(l) }), k);
      h("p", "um-hinweis", t("Nicht enthalten: Lärm, Böden, Wasser, Artenvielfalt und importierte Güter. Die tatsächlichen Umweltkosten liegen deshalb höher."), k);
      if (U.wetter) {
        const kw = karte(t("Schäden durch Wetter- und Klimaextreme im Land"), t("Wirtschaftliche Verluste je Jahr in Mio. € zu konstanten Preisen (Eurostat, Europäische Umweltagentur). Das sind erlittene Schäden aus allen Ursachen, nicht die Folgen der eigenen Emissionen."));
        linien(kw, [{ name: t("Verluste je Jahr"), art: "r1", punkte: U.wetter.jahr }], { titel: t("Schäden durch Wetter- und Klimaextreme im Land"), form: geld, null0: true, marken: U.wetter.mittel ? [[U.wetter.mittel[1], t("Mittel über 30 Jahre")]] : [] });
      }
    }

    function arbeitTeil() {
      const a = F().arbeit[l];
      const k = karte(t("Was Arbeitslosigkeit heute kostet"), H ? t("Jede arbeitslose Person zählt doppelt: Der Staat zahlt Leistungen und verliert zugleich Abgaben. Dazu fehlt der Wirtschaft ihre Arbeit.") : null);
      if (!H) { h("p", "leer-box", t("Für {land} fehlen die nötigen Werte.", { land: land(l) }), k); return; }
      const g = h("div", "pl-gitter", null, k), P = H.person;
      kachel(g, t("Arbeitslose ({jahr})", { jahr: H.jahr }), tausend(H.zahl), a.lose.reserve.SLACK ? t("samt Unterbeschäftigten und stiller Reserve {n}", { n: tausend(a.lose.reserve.SLACK) }) : null);
      kachel(g, t("Kosten für den Staat je Jahr"), geld(H.mio), t("{wert} des BIP", { wert: proz(H.bip) }));
      kachel(g, t("Fehlende Wertschöpfung je Jahr"), spanne(H.wert, geld), t("{wert} des BIP", { wert: spanne(H.wertBip, proz) }));
      if (a.leistung) kachel(g, t("Amtliche Ausgaben für Arbeitslosigkeit ({jahr})", { jahr: a.leistung[0] }), geld(a.leistung[1]), t("COFOG 10.5, nur die Ausgabenseite"));
      h("h3", null, t("Je arbeitsloser Person und Jahr"), k);
      const vv = v !== l ? jePerson(v) : null, z = (n, x, klasse) => ({ klasse, zellen: [n, euro(P[x])].concat(vv ? [euro(vv[x])] : []) });
      tabelle(k, [t("Posten"), land(l) + " (" + P.jahr + ")"].concat(vv ? [land(v) + " (" + vv.jahr + ")"] : []), [z(t("Ausgabe: Leistung bei Arbeitslosigkeit"), "leistung"), z(t("Fehlende Lohnsteuer und Sozialbeiträge"), "abgaben"), z(t("Fehlende Mehrwertsteuer"), "mwst"), z(t("Kosten für den Staat"), "gesamt", "summe")]);
      h("p", "um-hinweis", t("Musterfall von Eurostat und OECD: alleinstehend, vorher 67 % des Durchschnittslohns, zu Beginn der Arbeitslosigkeit. Er steht hier für alle Arbeitslosen. Wer lange arbeitslos ist oder keinen Anspruch hat, kostet weniger; für sie eingezahlte Sozialbeiträge fehlen. Die Zahl ist eine Größenordnung. Null Arbeitslosigkeit ist nicht erreichbar, weil Stellenwechsel Zeit brauchen."), k);
      if (l === "DE") {
        const q = h("p", "um-hinweis", t("Abgleich: Das Institut für Arbeitsmarkt- und Berufsforschung nennt für 2024 rund 33.000 € je Person in der Arbeitslosenversicherung und 27.000 € in der Grundsicherung, zusammen 76,6 Mrd. €. Es zählt 2,79 Mio. registrierte Arbeitslose, Eurostat zählt nach internationaler Definition deutlich weniger.") + " ", k);
        link(q, "IAB-Forum", "https://iab-forum.de/auch-2024-steigen-die-kosten-der-arbeitslosigkeit-deutlich/");
      }
      h("p", "um-hinweis", t("Fehlende Wertschöpfung: von den Arbeitskosten des Musterfalls bis zum durchschnittlichen BIP je erwerbstätiger Person."), k);

      const ks = karte(t("Szenario: Konjunkturschwäche, Rezession oder KI"), t("Eigene Annahmen, keine Prognose. Voreinstellung wählen, dann an den Reglern ändern. Die Werte gelten je Jahr, solange der Zustand anhält."), "pl-szenario");
      const vor = voreinstellungen(l), jetztH = hebel(Z), R = anstieg(l), X = exponiert(l);
      const namen = { flaute: t("Konjunkturschwäche"), rezession: t("Rezession"), ki: t("KI ersetzt Büroarbeit") };
      const seg = h("div", "seg pl-themen", null, ks);
      seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", t("Voreinstellung"));
      const gleich = (x) => ["al", "aw", "ap", "lo"].every((q) => Math.abs(x[q] - jetztH[q]) < 1e-9);
      for (const x of vor) {
        const b = h("button", "seg-b", namen[x.id], seg);
        b.type = "button"; b.id = "pl-v-" + x.id; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(gleich(x)));
        b.addEventListener("click", () => { for (const q of ["al", "aw", "ap", "lo"]) Z.pl[q] = x.id === "flaute" ? null : x[q]; aendern(); });
      }
      const erkl = { flaute: t("Ein Prozent der Stellen fällt weg, niemand findet im selben Jahr eine neue."),
        rezession: R ? t("Wie beim stärksten Anstieg der Arbeitslosenquote binnen fünf Jahren seit {seit}: {von} bis {bis}, {pp}. Das entspricht {al} aller Stellen.", { seit: R.seit, von: R.von, bis: R.bis, pp: punkte(R.pp), al: proz(R.stellen) }) : "",
        ki: X != null ? t("Rechenbeispiel: {anteil} arbeiten in Berufsgruppen, in denen jeder einzelne Beruf durch generative KI betroffen ist. Jeder zehnte dieser Arbeitsplätze fällt weg, die Hälfte der Betroffenen findet neue Arbeit, die Produktion bleibt durch KI erhalten.", { anteil: proz(X) }) : "" };
      const akt = vor.find(gleich);
      h("p", "um-hinweis", akt ? erkl[akt.id] : t("Eigene Einstellung."), ks);
      const feld = h("div", "um-regler-gitter", null, ks), box = h("div", null, null, null);
      const neu = () => ergebnis(box);
      W.regler(feld, "al", t("Stellen, die wegfallen"), jetztH.al, (x) => proz(x), t("% aller Erwerbstätigen"), neu, HEBEL.al);
      W.regler(feld, "aw", t("Davon finden neue Arbeit"), jetztH.aw, (x) => proz(x, 0), t("zum gleichen Lohn"), neu, HEBEL.aw);
      W.regler(feld, "ap", t("Produktion bleibt erhalten zu"), jetztH.ap, (x) => proz(x, 0), t("etwa durch KI; der eingesparte Lohn wird dann Gewinn"), neu, HEBEL.ap);
      W.regler(feld, "lo", t("Lohn der Betroffenen"), jetztH.lo, (x) => proz(x, 0), t("% des Durchschnittslohns, Abgaben im gleichen Verhältnis"), neu, HEBEL.lo);
      const leiste = h("div", "pl-leiste", null, ks), hk = h("label", "pl-haken", null, leiste), c = h("input", null, null, hk);
      c.type = "checkbox"; c.id = "pl-ue"; c.checked = Z.pl.ue;
      h("span", null, t("Dauerhaft in den Schuldenpfad übernehmen (Haushalt und Maßnahmen)"), hk);
      c.addEventListener("change", () => { Z.pl.ue = c.checked; aendern(); });
      const zum = h("button", "btn", t("Schuldenpfad öffnen"), leiste);
      zum.type = "button"; zum.addEventListener("click", () => { Z.pl.t = "haushalt"; aendern(); });
      ks.appendChild(box); neu();
      if (F().berufe[l]) berufe();
    }

    function ergebnis(box) {
      const e = hebel(Z), s = szenario(l, e), a = F().arbeit[l], art = (x) => (x > 1e-9 ? "gut" : x < -1e-9 ? "schlecht" : ""), vz = mitZeichen(geld);
      box.replaceChildren();
      const g = h("div", "pl-gitter", null, box);
      kachel(g, t("Zusätzliche Arbeitslose"), tausend(s.lose), t("{n} Stellen fallen weg", { n: tausend(s.weg) }));
      kachel(g, t("Wirkung auf den Haushalt je Jahr"), vz(s.mio), t("{wert} des BIP", { wert: mitZeichen((x) => proz(x, 2))(s.bip) }), art(s.mio));
      kachel(g, t("Verlorene Wertschöpfung je Jahr"), e.ap < 100 ? spanne(s.wert, geld) : t("keine"), e.ap < 100 ? t("{wert} des BIP", { wert: spanne(s.wertBip, proz) }) : t("angenommen: Produktion bleibt voll erhalten"));
      if (s.last) kachel(g, t("Ab 65 ohne Arbeit je 100 Beschäftigte"), zahl(s.last[1]), t("ohne Szenario: {wert}", { wert: zahl(s.last[0]) }));
      const zeile = (n, x, klasse) => ({ klasse, zellen: [n, { text: vz(x), klasse: art(x) }, { text: W.punkte2((x / bipNominal(l).mio) * 100), klasse: art(x) }] });
      tabelle(box, [t("Wirkung auf den Haushalt"), t("Betrag je Jahr"), t("% des BIP")], [zeile(t("Mehr Leistungen bei Arbeitslosigkeit"), s.teile.leistung), zeile(t("Weniger Lohnsteuer und Sozialbeiträge"), s.teile.abgaben), zeile(t("Weniger Mehrwertsteuer"), s.teile.mwst)]
        .concat(a.unternehmen ? [zeile(t("Mehr Steuern auf höhere Gewinne"), s.teile.gewinn)] : [], [zeile(t("Summe"), s.mio, "summe")]));
      const saetze = [];
      if (e.ap > 0 && a.unternehmen) saetze.push(t("Unternehmen zahlen auf ihren Betriebsüberschuss {u} Steuern ({jahr}), auf Arbeit entfallen im Musterfall {k} Abgaben. Ersetzt Technik Arbeit, verliert der Staat deshalb Einnahmen, auch wenn die Produktion gleich bleibt.", { u: proz(a.unternehmen[1]), jahr: a.unternehmen[0], k: proz(a.person.keil) }));
      if (e.ap > 0 && !a.unternehmen) saetze.push(t("Für {land} fehlt der Vergleichswert zur Besteuerung der Gewinne; die Mehreinnahmen daraus sind nicht enthalten.", { land: land(l) }));
      if (e.ap < 100 && a.semi && s.lose > 0) saetze.push(t("Abgleich: Nach der Faustregel der EU-Kommission verschlechtert ein BIP-Rückgang um 1 % den Saldo um {e} des BIP. Für den hier gerechneten Rückgang wären das {wert}. Die Regel umfasst alle Steuern, die Rechnung oben nur jene, die direkt an der Beschäftigung hängen.", { e: proz(a.semi, 2), wert: spanne(s.wertBip.map((x) => x * a.semi), (x) => proz(x, 2)) }));
      saetze.push(t("Gerechnet ohne weitere Rückwirkungen: Löhne, Preise, Nachfrage, neue Berufe und Kosten für Umschulung sind nicht enthalten. Weniger Konsum setzt voraus, dass das verlorene Einkommen voll ausgegeben worden wäre."));
      for (const x of saetze) h("p", "um-hinweis", x, box);
    }

    function berufe() {
      const B = F().berufe[l], I = F().ilo, liste = Object.keys(BERUFE).filter((c) => da(B.werte[c])).sort((x, y) => I[y].exponiert / I[y].n - I[x].exponiert / I[x].n || B.werte[y] - B.werte[x]);
      const k = karte(t("Berufe, die generative KI am stärksten betrifft ({jahr})", { jahr: B.jahr }), t("Berufsgruppen, in denen mindestens die Hälfte der Berufe exponiert ist. Exponiert heißt: Ein Teil der Aufgaben ließe sich mit heutiger generativer KI erledigen. Das ist keine Vorhersage von Stellenabbau."));
      tabelle(k, [t("Berufsgruppe"), t("Beschäftigte"), t("Anteil"), t("Exponierte Berufe"), t("Mittlerer Wert (0 bis 1)")], liste.map((c) => ({ zellen: [t(BERUFE[c]), tausend(B.werte[c]), proz((B.werte[c] / B.gesamt) * 100), t("{a} von {b}", { a: I[c].exponiert, b: I[c].n }), zahl(I[c].mittel, 2)] })), "pl-tab pl-karten");
      h("p", "um-hinweis", t("Quellen: Internationale Arbeitsorganisation, Working Paper 140 (2025), eigene Zusammenfassung zu zweistelligen Berufsgruppen; Eurostat, Beschäftigte von 15 bis 64 Jahren. Die Zusammenfassung ist eine Bearbeitung eines Werks der IAO; die IAO hat sie weder geprüft noch gebilligt."), k);
    }
  }

  const QUELLEN = {
    alterung: [["European Commission: 2024 Ageing Report", "https://economy-finance.ec.europa.eu/publications/2024-ageing-report-economic-and-budgetary-projections-eu-member-states-2022-2070_en"]],
    umwelt: [["Umweltbundesamt: Handbuch Umweltkosten, Methodenkonvention 4.0", "https://www.umweltbundesamt.de/publikationen/handbuch-umweltkosten"],
      ["European Environment Agency: costs of industrial air pollution, technical note", "https://www.eea.europa.eu/en/analysis/publications/the-costs-to-health-and-the-environment-from-industrial-air-pollution-in-europe-2024-update"], "env_air_gge", "env_air_emis", "cli_iad_loss", "env_ac_tax"],
    arbeit: [["European Commission: Discussion Paper 98 (semi-elasticities)", "https://economy-finance.ec.europa.eu/publications/semi-elasticities-underlying-cyclically-adjusted-budget-balance-update-and-further-analysis_en"],
      ["International Labour Organization: Working Paper 140", "https://doi.org/10.54394/HETP0387"], "earn_nt_unemtrp", "earn_nt_net", "lfsi_sla_a", "une_rt_a", "une_rt_a_h", "gov_10a_exp", "nama_10_a10_e", "gov_10a_taxag", "nasa_10_nf_tr", "lfsa_egai2d"],
  };
  FF.folgekosten = { TEXTE: [STOFFE, BERUFE, VARIANTEN, TEILE].flatMap(Object.values), pruefe, zeichne, alter, fuerPfad, QUELLEN, HEBEL, rechnen: { umwelt, heute, jePerson, szenario, voreinstellungen, exponiert, anstieg, co2, bipReal } };
})(window.FF = window.FF || {});
