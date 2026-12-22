/* Ansicht „Szenarien“: Stellschrauben und ihre Wirkung auf den Staatshaushalt, Umweltsteuern und CO2,
   Kosten des Nicht-Handelns. Basiswerte aus FISKAL (amtlich), Annahmen aus FISKAL_SZ (daten/szenarien.py).
   Rechnung: statisch, erste Runde, Basisjahr FISKAL_SZ.basisjahr. Geldwerte in Mio. €. */
(function (FF) {
  "use strict";
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const t = (...a) => FF.t(...a);
  const SZ = () => window.FISKAL_SZ;
  const x = (paar) => paar[FF.sprache.aktuell()] || paar.de; // zweisprachige Texte des Datenpakets

  /* Prozentregler auf amtliche Positionen */
  const PROZENT = [
    { id: "est", seite: "ein", codes: ["D51A_C1"], name: () => t("Lohn- und Einkommensteuer") },
    { id: "kst", seite: "ein", codes: ["D51B_C2"], name: () => t("Körperschaftsteuer") },
    { id: "mwst", seite: "ein", codes: ["D211"], name: () => t("Mehrwertsteuer") },
    { id: "verbr", seite: "ein", codes: ["D214A"], name: () => t("Verbrauchsteuern (u. a. Energie, Tabak)") },
    { id: "sv", seite: "ein", codes: ["D611", "D613CE"], name: () => t("Sozialbeiträge (Arbeitgeber und Beschäftigte)") },
    { id: "gesund", seite: "aus", cofog: "C07", name: () => t("Gesundheit") },
    { id: "bildung", seite: "aus", cofog: "C09", name: () => t("Bildung") },
    { id: "sozial", seite: "aus", cofog: "C10", name: () => t("Soziale Sicherung (inkl. Pensionen und Renten)") },
    { id: "verteid", seite: "aus", cofog: "C02", name: () => t("Verteidigung") },
  ];
  const INVEST_MAX = { AT: 10, DE: 100 };
  const GRUPPEN = [["vermoegen", () => t("Vermögen und Erbschaften")], ["klima", () => t("Klimaschädliche Förderungen abbauen")],
    ["steuern", () => t("Weitere Steuern")], ["pension", () => t("Pensionen")]];

  /* Alle Regler eines Landes: [Kennung, Minimum, Maximum, Standard, Schritt] */
  function regler(land) {
    const L = SZ().laender[land];
    const liste = PROZENT.map((p) => [p.id, -30, 30, 0, 1]);
    liste.push(["verm", 0, L.vermoegen.max, 0, 0.1], ["invest", 0, INVEST_MAX[land], 0, 0.5],
      ["co2", 0, 200, L.co2.preis, 5], ["co2menge", -50, 0, 0, 5], ["co2rueck", 0, 100, 0, 10]);
    for (const m of L.massnahmen) liste.push([m.id, 0, 1, 0, 1]);
    if (L.alter) liste.push(["alter", 0, 2080, 0, 10]);
    return liste;
  }
  /* Gespeicherte oder verlinkte Werte prüfen: nur bekannte Regler, im Bereich, ungleich Standard */
  function pruefe(roh) {
    const out = {};
    for (const land of ["AT", "DE"]) {
      const werte = roh && typeof roh === "object" ? roh[land] : null;
      if (!werte) continue;
      for (const [id, min, max, std] of regler(land)) {
        let v = +werte[id];
        if (werte[id] == null || !isFinite(v)) continue;
        v = Math.min(max, Math.max(min, v));
        if (id === "alter" && !(String(v) in SZ().laender[land].alter.jahre)) continue;
        if (v !== std) (out[land] = out[land] || {})[id] = v;
      }
    }
    return out;
  }
  /* „at.co2:100;de.est:-5“ ↔ { AT: {co2: 100}, DE: {est: -5} } */
  const alsText = (sz) => ["AT", "DE"].flatMap((l) => Object.entries((sz && sz[l]) || {}).map(([k, v]) => l.toLowerCase() + "." + k + ":" + v)).join(";");
  function ausText(text) {
    const out = {};
    for (const teil of String(text).split(";")) {
      const m = teil.match(/^(at|de)\.([a-z0-9]+):(-?[0-9.]+)$/);
      if (m) (out[m[1].toUpperCase()] = out[m[1].toUpperCase()] || {})[m[2]] = +m[3];
    }
    return out;
  }

  /* Prozentregler als Faktoren auf die Positionen des Staatsdatensatzes, für das Flussdiagramm.
     Die übrigen Stellschrauben haben keine eigene Position und werden bewusst nicht verteilt. */
  function faktoren(werte) {
    const out = {};
    for (const p of PROZENT) {
      const v = werte && werte[p.id];
      if (!v) continue;
      for (const id of p.codes || [p.cofog]) out[(p.codes ? "ein:" : "cofog:") + id] = 1 + v / 100;
    }
    return out;
  }

  /* ───────── Basiswerte ───────── */
  const datensatz = (land) => FF.daten.datensaetze.find((d) => d.land === land && d.bereich === "staat");
  const datenJahre = () => FF.daten.jahre.map(String);
  const summe = (ds, fakt, passt, i) => ds.fakten.find((f) => f.id === fakt).zeilen.reduce((s, z) => s + (passt(z) ? z[2][i] || 0 : 0), 0);
  function basisVon(land) {
    const ds = datensatz(land), j = SZ().basisjahr, i = datenJahre().indexOf(j);
    const b = { ein: ds.summen[j].einnahmen, aus: ds.summen[j].ausgaben, saldo: ds.summen[j].saldo, bip: ds.bip.werte[j], pos: {} };
    for (const p of PROZENT) {
      b.pos[p.id] = p.codes ? summe(ds, "ein_staat", (z) => p.codes.includes(z[0]), i)
        : summe(ds, "staat_cofog", (z) => z[1] === p.cofog || z[1].startsWith(p.cofog + "."), i);
    }
    return b;
  }

  /* ───────── Rechnung ───────── */
  /* Beträge als [unten, oben]; ein = Mehreinnahmen, aus = Mehrausgaben, rest = Saldowirkung ohne Zuordnung */
  function rechne(land, werte, basis) {
    const L = SZ().laender[land];
    const w = (id, std = 0) => (werte[id] == null ? std : werte[id]);
    const sum = { ein: [0, 0], aus: [0, 0], rest: [0, 0] };
    const posten = [];
    const dazu = (name, seite, lo, hi) => {
      if (!lo && !hi) return;
      sum[seite][0] += lo;
      sum[seite][1] += hi;
      posten.push({ name, wirkung: seite === "aus" ? [-hi, -lo] : [lo, hi] });
    };
    for (const p of PROZENT) {
      const d = (basis.pos[p.id] * w(p.id)) / 100;
      dazu(p.name(), p.seite, d, d);
    }
    dazu(t("Vermögensteuer"), "ein", w("verm") * 1000, w("verm") * 1000);
    dazu(t("Zusätzliche Investitionen in die Wende"), "aus", w("invest") * 1000, w("invest") * 1000);
    const co2 = L.co2;
    const mehr = co2.menge * (1 + w("co2menge") / 100) * w("co2", co2.preis) - co2.menge * co2.preis;
    dazu(t("CO₂-Preis Verkehr und Gebäude"), "ein", mehr, mehr);
    if (mehr > 0) dazu(t("Rückverteilung der CO₂-Mehreinnahmen"), "aus", (mehr * w("co2rueck")) / 100, (mehr * w("co2rueck")) / 100);
    for (const m of L.massnahmen) {
      if (!w(m.id)) continue;
      const [lo, hi] = [m.wert[0] * 1000, m.wert[1] * 1000];
      if (m.art === "ausgaben") dazu(x(m.name), "aus", -hi, -lo);
      else dazu(x(m.name), "ein", lo, hi);
    }
    if (L.alter && w("alter")) {
      const d = (L.alter.jahre[String(w("alter"))] / 100) * basis.bip;
      dazu(x(L.alter.name), "rest", d, d);
    }
    posten.sort((a, b) => Math.abs(b.wirkung[0] + b.wirkung[1]) - Math.abs(a.wirkung[0] + a.wirkung[1]));
    const ein = [basis.ein + sum.ein[0], basis.ein + sum.ein[1]];
    const aus = [basis.aus + sum.aus[0], basis.aus + sum.aus[1]];
    const saldo = [basis.saldo + sum.ein[0] - sum.aus[1] + sum.rest[0], basis.saldo + sum.ein[1] - sum.aus[0] + sum.rest[1]];
    return { ein, aus, rest: sum.rest, saldo, posten };
  }

  /* Wirkung der Stellschrauben ohne eigene Position im Diagramm, als Änderung [unten, oben] gegenüber dem Basisjahr */
  function ohnePosition(land, werte) {
    const rest = Object.assign({}, werte);
    for (const p of PROZENT) delete rest[p.id];
    if (!Object.keys(rest).length) return null;
    const basis = basisVon(land), r = rechne(land, rest, basis);
    const ab = (paar, b) => [paar[0] - b, paar[1] - b];
    return { jahr: SZ().basisjahr, einnahmen: ab(r.ein, basis.ein), ausgaben: ab(r.aus, basis.aus), saldo: ab(r.saldo, basis.saldo) };
  }

  /* ───────── Texte für Zahlen ───────── */
  const geld = (mio) => FF.fmt.wert(Math.round(mio), "mrd");
  const plus = (mio) => (Math.abs(mio) < 0.5 ? "±0" : (mio > 0 ? "+" : "") + geld(mio));
  const spanne = ([lo, hi], f) => (Math.abs(hi - lo) < 0.5 ? f(lo) : t("{von} bis {bis}", { von: f(lo), bis: f(hi) }));
  const zahl = (v, stellen = 1) => new Intl.NumberFormat(FF.sprache.aktuell() === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: stellen }).format(v).replace(/^-/, "−");
  const prozent = (v) => FF.fmt.prozent(v);

  function quellenLink(ids, eltern) {
    const s = h("span", "sz-q", null, eltern);
    s.append(t("Quelle") + ": ");
    [].concat(ids).forEach((id, i) => {
      const q = SZ().quellen[id];
      s.append(i ? " " : "");
      const a = h("a", null, x(q.name), s);
      a.href = FF.sprache.url(q.url);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    });
  }

  /* ───────── Bausteine ───────── */
  function schieber(eltern, { id, name, min, max, step, wert, anzeige, beiEingabe, beiEnde }) {
    const zeile = h("div", "sz-regler", null, eltern);
    const kopf = h("div", "sz-regler-kopf", null, zeile);
    const lab = h("label", null, name, kopf);
    const aus = h("output", null, null, kopf);
    const inp = h("input", null, null, zeile);
    inp.type = "range";
    inp.id = lab.htmlFor = id;
    Object.assign(inp, { min, max, step });
    inp.value = wert;
    const zeige = () => {
      const text = anzeige(+inp.value);
      aus.textContent = text;
      inp.setAttribute("aria-valuetext", text);
    };
    zeige();
    inp.addEventListener("input", () => { beiEingabe(+inp.value); zeige(); });
    inp.addEventListener("change", beiEnde);
    return { zeile, setze: (v) => { inp.value = v; beiEingabe(+inp.value); zeige(); beiEnde(); } };
  }

  function gruppe(eltern, titel, offen) {
    const d = h("details", "sz-gruppe", null, eltern);
    d.open = offen;
    h("summary", null, titel, d);
    return h("div", "sz-gruppe-inhalt", null, d);
  }

  /* Welche Gruppen offen sind, bleibt beim Neuaufbau erhalten */
  const offeneGruppen = new Map();
  function merkbar(eltern, schluessel, titel, standard) {
    const inhalt = gruppe(eltern, titel, offeneGruppen.has(schluessel) ? offeneGruppen.get(schluessel) : standard);
    const d = inhalt.parentNode;
    d.addEventListener("toggle", () => offeneGruppen.set(schluessel, d.open));
    return inhalt;
  }

  function landBlock(ziel, land, opt) {
    const L = SZ().laender[land], basis = basisVon(land), werte = Object.assign({}, opt.werte[land]);
    const name = t(land === "AT" ? "Österreich" : "Deutschland");
    const block = h("section", "sz-land", null, ziel);
    block.setAttribute("aria-label", name);
    h("h2", null, name, block);
    const mini = h("p", "sz-mini", null, block);
    const spalten = h("div", "sz-spalten", null, block);
    const links = h("div", "sz-hebel", null, spalten);
    const rechts = h("div", "sz-ergebnis karte", null, spalten);

    const zeigeErgebnis = () => {
      const r = rechne(land, werte, basis);
      const quote = (s) => (s / basis.bip) * 100;
      mini.textContent = t("Saldo im Szenario: {saldo} ({quote} des BIP)", { saldo: spanne(r.saldo, geld), quote: spanne(r.saldo.map(quote), prozent) });
      rechts.replaceChildren();
      h("h3", null, t("Staatshaushalt {jahr}", { jahr: SZ().basisjahr }), rechts);
      const tab = h("table", "sz-tab", null, rechts);
      const kopf = h("tr", null, null, h("thead", null, null, tab));
      for (const s of ["", t("Amtlich"), t("Szenario"), t("Änderung")]) h("th", null, s, kopf).scope = "col";
      const rumpf = h("tbody", null, null, tab);
      const zeile = (titel, alt, neu, f, df) => {
        const tr = h("tr", null, null, rumpf);
        h("th", null, titel, tr).scope = "row";
        h("td", null, f(alt), tr);
        h("td", "sz-neu", spanne(neu, f), tr);
        h("td", null, spanne([neu[0] - alt, neu[1] - alt], df), tr);
      };
      zeile(t("Einnahmen"), basis.ein, r.ein, geld, plus);
      zeile(t("Ausgaben"), basis.aus, r.aus, geld, plus);
      zeile(t("Saldo"), basis.saldo, r.saldo, geld, plus);
      zeile(t("Saldo in % des BIP"), quote(basis.saldo), r.saldo.map(quote), prozent,
        (v) => (Math.abs(v) < 0.05 ? "±0" : (v > 0 ? "+" : "") + zahl(v) + " " + t("Punkte")));

      const ref = -0.03 * basis.bip;
      h("p", "sz-ref " + (r.saldo[0] >= ref ? "gut" : "schlecht"),
        r.saldo[0] >= ref ? t("Defizit innerhalb des EU-Referenzwerts von 3 % des BIP.")
          : r.saldo[1] >= ref ? t("Ob der EU-Referenzwert von 3 % des BIP eingehalten wird, hängt von der Spanne ab.")
            : t("Defizit über dem EU-Referenzwert von 3 % des BIP: Dafür fehlen {betrag}.", { betrag: geld(ref - r.saldo[1]) }), rechts);
      if (Math.abs(r.rest[1]) >= 0.5) h("p", "klein", t("Im Saldo, aber weder Einnahmen noch Ausgaben zugeordnet: {betrag}.", { betrag: spanne(r.rest, plus) }), rechts);

      h("h4", null, t("Wirkung der einzelnen Änderungen auf den Saldo"), rechts);
      if (!r.posten.length) h("p", "klein", t("Noch nichts verändert."), rechts);
      else {
        const ul = h("ul", "sz-posten", null, rechts);
        const groesste = Math.max(...r.posten.map((p) => Math.abs(p.wirkung[1])), 1);
        for (const p of r.posten) {
          const li = h("li", null, null, ul);
          h("span", null, p.name, li);
          h("strong", null, spanne(p.wirkung, plus), li);
          const balken = h("progress", p.wirkung[1] >= 0 ? "gut" : "schlecht", null, li);
          balken.max = groesste;
          balken.value = Math.abs(p.wirkung[1]);
          balken.setAttribute("aria-hidden", "true");
        }
      }
    };

    const setze = (id, v, std) => {
      if (v === std) delete werte[id]; else werte[id] = v;
      zeigeErgebnis();
    };
    const fertig = () => opt.beiAenderung(land, Object.assign({}, werte));
    const uid = (id) => "sz-" + land + "-" + id;
    const prozentRegler = (inhalt, p) => {
      const amtlich = basis.pos[p.id];
      const r = schieber(inhalt, {
        id: uid(p.id), name: p.name(), min: -30, max: 30, step: 1, wert: werte[p.id] || 0,
        anzeige: (v) => (v === 0 ? geld(amtlich) : t("{neu} ({p} %)", { neu: geld(amtlich * (1 + v / 100)), p: (v > 0 ? "+" : "") + zahl(v, 0) })),
        beiEingabe: (v) => setze(p.id, v, 0), beiEnde: fertig,
      });
      h("p", "klein sz-basis", t("Ausgangswert {jahr}: {betrag} ({quote} des BIP). Regler: {von} bis {bis}.",
        { jahr: SZ().basisjahr, betrag: geld(amtlich), quote: prozent((amtlich / basis.bip) * 100), von: geld(amtlich * 0.7), bis: geld(amtlich * 1.3) }), r.zeile);
      return r;
    };
    const euroRegler = (inhalt, id, titel, max, step) => schieber(inhalt, {
      id: uid(id), name: titel, min: 0, max, step, wert: werte[id] || 0,
      anzeige: (v) => t("{betrag} je Jahr", { betrag: geld(v * 1000) }),
      beiEingabe: (v) => setze(id, v, 0), beiEnde: fertig,
    });
    const haken = (inhalt, m) => {
      const lab = h("label", "sz-haken", null, inhalt);
      const box = h("input", null, null, lab);
      box.type = "checkbox";
      box.checked = !!werte[m.id];
      const text = h("span", null, null, lab);
      h("span", null, x(m.name), text);
      h("strong", null, spanne([m.wert[0] * 1000, m.wert[1] * 1000], plus), text);
      if (m.hinweis) h("span", "klein", x(m.hinweis), text);
      box.addEventListener("change", () => { setze(m.id, box.checked ? 1 : 0, 0); fertig(); });
    };

    /* CO2 */
    const co2 = merkbar(links, land + "-co2", t("CO₂-Preis Verkehr und Gebäude"), !opt.kompakt);
    h("p", "klein", t("Basis {jahr}: {preis} € je Tonne auf rund {menge} Mio. Tonnen.", { jahr: SZ().basisjahr, preis: L.co2.preis, menge: zahl(L.co2.menge, 0) }) + " " + x(L.co2.hinweis), co2);
    schieber(co2, { id: uid("co2"), name: t("Preis je Tonne CO₂"), min: 0, max: 200, step: 5, wert: werte.co2 == null ? L.co2.preis : werte.co2,
      anzeige: (v) => zahl(v, 0) + " €", beiEingabe: (v) => setze("co2", v, L.co2.preis), beiEnde: fertig });
    schieber(co2, { id: uid("co2menge"), name: t("Eigene Annahme: Rückgang der Emissionsmenge"), min: -50, max: 0, step: 5, wert: werte.co2menge || 0,
      anzeige: (v) => zahl(v, 0) + " %", beiEingabe: (v) => setze("co2menge", v, 0), beiEnde: fertig });
    schieber(co2, { id: uid("co2rueck"), name: t("Mehreinnahmen an Haushalte zurückgeben"), min: 0, max: 100, step: 10, wert: werte.co2rueck || 0,
      anzeige: (v) => zahl(v, 0) + " %", beiEingabe: (v) => setze("co2rueck", v, 0), beiEnde: fertig });
    quellenLink(L.co2.quelle, co2);

    /* Steuern und Beiträge */
    const st = merkbar(links, land + "-steuern", t("Steuern und Beiträge"), true);
    for (const p of PROZENT) if (p.seite === "ein") prozentRegler(st, p);

    /* Vermögen */
    const vm = merkbar(links, land + "-vermoegen", t("Vermögen und Erbschaften"), !opt.kompakt);
    h("p", "klein", t("Zusätzliches Aufkommen gegenüber heute: 0 bedeutet geltendes Recht."), vm);
    const s = euroRegler(vm, "verm", t("Aufkommen einer Vermögensteuer"), L.vermoegen.max, 0.1);
    const chips = h("div", "sz-vorlagen", null, vm);
    for (const v of L.vermoegen.vorlagen) {
      const b = h("button", "btn", t("{betrag}: {name}", { betrag: geld(v.wert * 1000), name: x(v.name) }), chips);
      b.type = "button";
      b.addEventListener("click", () => s.setze(v.wert));
    }
    h("p", "klein", x(L.vermoegen.hinweis), vm);
    quellenLink([...new Set(L.vermoegen.vorlagen.map((v) => v.quelle))], vm);
    for (const m of L.massnahmen) if (m.gruppe === "vermoegen") haken(vm, m);

    /* Klimaschädliche Förderungen, weitere Steuern, Pensionen */
    for (const [g, titel] of GRUPPEN.slice(1)) {
      const liste = L.massnahmen.filter((m) => m.gruppe === g);
      const extra = g === "pension" && L.alter;
      if (!liste.length && !extra) continue;
      const inhalt = merkbar(links, land + "-" + g, titel(), !opt.kompakt && g !== "steuern");
      for (const m of liste) haken(inhalt, m);
      if (g === "pension" && L.alter) {
        const lab = h("label", "feld", null, inhalt);
        h("span", null, x(L.alter.name), lab);
        const sel = h("select", null, null, lab);
        h("option", null, t("nicht umsetzen"), sel).value = "0";
        for (const [jahr, punkte] of Object.entries(L.alter.jahre)) {
          h("option", null, t("Wirkung im Jahr {jahr}: {betrag}", { jahr, betrag: plus((punkte / 100) * basis.bip) }), sel).value = jahr;
        }
        sel.value = String(werte.alter || 0);
        sel.addEventListener("change", () => { setze("alter", +sel.value, 0); fertig(); });
        h("p", "klein", x(L.alter.hinweis), inhalt);
        quellenLink(L.alter.quelle, inhalt);
      }
      if (liste.length) quellenLink([...new Set(liste.flatMap((m) => m.quelle))], inhalt);
    }

    /* Ausgaben */
    const ag = merkbar(links, land + "-ausgaben", t("Ausgaben"), false);
    euroRegler(ag, "invest", t("Zusätzliche Investitionen in die Wende"), INVEST_MAX[land], 0.5);
    for (const p of PROZENT) if (p.seite === "aus") prozentRegler(ag, p);

    zeigeErgebnis();
  }

  /* ───────── Umweltsteuern und CO2 ───────── */
  function umwelt(ziel, laender) {
    const karte = h("section", "karte", null, ziel);
    h("h2", null, t("Umweltsteuern, CO₂-Preise und Emissionen"), karte);
    h("p", "klein", t("Umweltsteuern sind in den Staatseinnahmen enthalten; sie kommen nicht hinzu."), karte);
    const reihe = h("div", "sz-reihe", null, karte);
    for (const land of laender) {
      const L = SZ().laender[land], ds = datensatz(land), jahre = SZ().jahre;
      const spalte = h("div", null, null, reihe);
      h("h3", null, t(land === "AT" ? "Österreich" : "Deutschland"), spalte);
      const tab = h("table", "sz-tab", null, spalte);
      const kopf = h("tr", null, null, h("thead", null, null, tab));
      h("th", null, "", kopf);
      for (const j of jahre) h("th", null, j, kopf).scope = "col";
      const rumpf = h("tbody", null, null, tab);
      const zeile = (titel, werte) => {
        const tr = h("tr", null, null, rumpf);
        h("th", null, titel, tr).scope = "row";
        for (const w of werte) h("td", null, w, tr);
      };
      const euro = (liste) => liste.map((v) => (v == null ? "–" : geld(v)));
      zeile(t("Energiesteuern"), euro(L.umwelt.NRG));
      zeile(t("Verkehrssteuern"), euro(L.umwelt.TRA));
      zeile(t("Umweltverschmutzung und Ressourcen"), euro(L.umwelt.POL_RES));
      zeile(t("Umweltsteuern zusammen"), euro(L.umwelt.ENV));
      const jeJahr = (f) => jahre.map((j, k) => (datenJahre().includes(j) ? f(j, k, datenJahre().indexOf(j)) : "–"));
      zeile(t("Anteil an Steuern und Sozialbeiträgen"), jeJahr((j, k, i) =>
        prozent((L.umwelt.ENV[k] / summe(ds, "ein_staat", (z) => /^D(2|5|6|9[1])/.test(z[0]), i)) * 100)));
      zeile(t("in % des BIP"), jeJahr((j, k) => prozent((L.umwelt.ENV[k] / ds.bip.werte[j]) * 100)));
      const mt = (liste) => liste.map((v) => zahl(v) + " Mt");
      zeile(t("Treibhausgase gesamt"), mt(L.thg.TOTX4_MEMO));
      zeile(t("davon Verkehr"), mt(L.thg.CRF1A3));
      zeile(t("davon Gebäude und Kleinverbraucher"), mt(L.thg.CRF1A4));

      const c = L.co2;
      const ul = h("ul", "sz-fakten", null, spalte);
      for (const j of Object.keys(c.einnahmen)) {
        h("li", null, t("CO₂-Preis Verkehr und Gebäude {jahr}: {preis} € je Tonne, Einnahmen {betrag}", { jahr: j, preis: c.preise[j], betrag: geld(c.einnahmen[j]) }), ul);
      }
      if (c.ets1) for (const j of Object.keys(c.ets1)) h("li", null, t("Versteigerungen im EU-Emissionshandel (Industrie, Energie) {jahr}: {betrag}", { jahr: j, betrag: geld(c.ets1[j]) }), ul);
      quellenLink(["env", "gge", ...c.quelle], spalte);
    }
  }

  function nichtstun(ziel, laender) {
    const karte = h("section", "karte", null, ziel);
    h("h2", null, t("Was Nicht-Handeln kostet"), karte);
    h("p", "klein", t("Ergebnisse einzelner Studien mit unterschiedlichen Abgrenzungen und Preisständen. Sie überschneiden sich, werden nicht addiert und sind nicht Teil der Rechnung oben."), karte);
    const reihe = h("div", "sz-reihe", null, karte);
    for (const land of laender) {
      const L = SZ().laender[land];
      const spalte = h("div", null, null, reihe);
      h("h3", null, t(land === "AT" ? "Österreich" : "Deutschland"), spalte);
      const dl = h("dl", "sz-kosten", null, spalte);
      for (const k of L.nichtstun) {
        const d = h("div", null, null, dl);
        h("dt", null, x(k.name), d);
        h("dd", null, x(k.wert), d);
      }
      quellenLink([...new Set(L.nichtstun.map((k) => k.quelle))], spalte);
    }
  }

  /* opt = { land: "AT"|"DE"|"AT-DE", werte: Z.sz, beiAenderung(land, werte), beiZuruecksetzen() } */
  function zeichne(ziel, opt) {
    ziel.replaceChildren();
    const laender = opt.land === "AT-DE" ? ["AT", "DE"] : [opt.land];
    if (opt.kompakt) { seitenleiste(ziel, laender, opt); return; }
    const kopf = h("div", "sz-kopf", null, ziel);
    h("p", null, t("Stellschrauben drehen und sehen, was sie im Staatshaushalt {jahr} ausgemacht hätten. Gerechnet wird statisch: ohne Ausweichverhalten und Folgen für die Wirtschaft. Das ist eine Überschlagsrechnung, keine Prognose.", { jahr: SZ().basisjahr }), kopf);
    const zurueck = h("button", "btn", t("Stellschrauben zurücksetzen"), kopf);
    zurueck.type = "button";
    zurueck.disabled = !laender.some((l) => opt.werte[l]);
    zurueck.addEventListener("click", opt.beiZuruecksetzen);
    const felder = h("div", "sz-laender" + (laender.length > 1 ? " zwei" : ""), null, ziel);
    for (const l of laender) {
      landBlock(felder, l, Object.assign({}, opt, {
        beiAenderung: (land, werte) => { opt.beiAenderung(land, werte); zurueck.disabled = !laender.some((n) => opt.werte[n]); },
      }));
    }
    umwelt(ziel, laender);
    nichtstun(ziel, laender);
  }

  function seitenleiste(ziel, laender, opt) {
    const kopf = h("div", "sz-kopf", null, ziel);
    h("h2", null, t("Szenarien"), kopf);
    const zurueck = h("button", "btn", t("Zurücksetzen"), kopf);
    zurueck.type = "button";
    zurueck.disabled = !laender.some((l) => opt.werte[l]);
    zurueck.addEventListener("click", opt.beiZuruecksetzen);
    const zu = h("button", "btn", t("Schließen"), kopf);
    zu.type = "button";
    zu.addEventListener("click", opt.beiSchliessen);
    h("p", "klein", t("Die Prozentregler verändern die Positionen im Diagramm. Vermögensteuer, CO₂, Investitionen, Einzelmaßnahmen und Pensionsalter haben keine eigene Position: Sie wirken nur im Ergebnis hier. Gerechnet wird statisch auf dem Stand {jahr}.", { jahr: SZ().basisjahr }), ziel);
    if (opt.nachArten) h("p", "klein welt-warnung", t("Das Diagramm zeigt Ausgabenarten: Die Ausgabenregler wirken darin nur in der Gliederung nach Aufgabenbereichen."), ziel);
    for (const l of laender) {
      landBlock(ziel, l, Object.assign({}, opt, {
        beiAenderung: (land, werte) => { opt.beiAenderung(land, werte); zurueck.disabled = !laender.some((n) => opt.werte[n]); },
      }));
    }
  }

  FF.szenarien = { zeichne, pruefe, rechne, basisVon, alsText, ausText, faktoren, ohnePosition };
})(window.FF = window.FF || {});
