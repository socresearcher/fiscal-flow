/* Preise und Kaufkraft: Umrechnung nominal → real, Thema „Preise“ und Szenario „Preisschock“ in der Planung.
   Daten: daten/preise.js (daten/preise.py; AMECO, Eurostat, Weekly Oil Bulletin) und die Preisreihen in daten/indikatoren.js.
   Real heißt: Betrag des Jahres × Index des Basisjahrs / Index des Jahres. Ohne Index gibt es keinen realen Wert, sondern eine Lücke.

   Preisschock (eigene Rechnung, statisch, gleiche Mengen, alles in % des BIP):
     E   = Σ Bereiche (Strom/Gas · ps + Mineralöl · po)          Mehrkosten der Unternehmen (Verwendungstabelle)
     π₁  = Gewicht Wohnenergie · ps + Gewicht Treibstoffe · po    direkt an der Zapfsäule und auf der Energierechnung (HVPI-Warenkorb)
     π   = π₁ + w · (E + c·π·Lᵤ) / V                              w Weitergabe, c Lohnausgleich, Lᵤ Löhne der Unternehmen, V letzte Verwendung
         ⇒ π = (π₁ + w·E/V) / (1 − w·c·Lᵤ/V)
     Staat: Mehrwertsteuer · π, Sozialbeiträge · c·π, Lohnsteuer · y, Gewinnsteuern · Gewinnänderung · u; Energiesteuern je Menge: 0
            Löhne · c·π, Geldleistungen · i·π, Vorleistungen und Sachleistungen · (π − π₁) und eigene Energie, Zinsen auf fällige Schuld
            Produktionswirkung b · Semielastizität (EU-Kommission)
     Nominales BIP: c·π·L + Gewinnänderung + Mehrwertsteuer + b. Der Energieaufschlag gilt als Zahlung an das Ausland. */
(function (FF) {
  "use strict";
  const D = () => window.FF_PREISE;
  const t = (s, w) => FF.t(s, w);
  const da = (v) => v != null && isFinite(v);

  /* ───────── Nominal → real ───────── */
  /** Faktor auf Beträge eines Jahres; art: "bip" (BIP-Deflator) oder "hvpi" (Verbraucherpreise). null = kein Index */
  function faktor(land, jahr, art) {
    const r = D().index[art][land], x = r && r[D().jahre.indexOf(+jahr)];
    return x ? 1 / x : null;
  }
  const fertig = new WeakMap(); // Datensatz → { Preisart|Sprache: umgerechneter Datensatz }
  /** Derselbe Datensatz zu Preisen des Basisjahrs; Aufbau und Kennungen bleiben, nur die Beträge ändern sich */
  function real(ds, art) {
    const key = art + "|" + FF.sprache.aktuell(), je = fertig.get(ds) || {};
    fertig.set(ds, je);
    if (je[key]) return je[key];
    const J = FF.daten.jahre, f = J.map((j) => faktor(ds.land, j, art));
    const mal = (v, i) => (v == null || f[i] == null ? null : v * f[i]);
    const jeJahr = (o, wie) => Object.fromEntries(Object.entries(o).filter(([j]) => f[J.indexOf(j)] != null).map(([j, v]) => [j, wie(v, J.indexOf(j))]));
    je[key] = Object.assign({}, ds, {
      _v: null,
      fakten: ds.fakten.map((x) => Object.assign({}, x, { jahre: x.jahre.filter((j) => f[J.indexOf(j)] != null), zeilen: x.zeilen.map((z) => z.slice(0, -1).concat([z[z.length - 1].map(mal)])) })),
      summen: jeJahr(ds.summen, (s, i) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, mal(v, i)]))),
      bip: Object.assign({}, ds.bip, { werte: jeJahr(ds.bip.werte, mal) }),
    });
    return je[key];
  }
  const kurz = () => t("zu Preisen von {jahr}", { jahr: D().basis });
  /* Länder mit eigener Währung: Beträge stehen in Euro, der Index enthält darum auch den Wechselkurs */
  const EURO = ["AT", "BE", "BG", "CY", "DE", "EE", "EL", "ES", "FI", "FR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];
  function hinweis(art, land) {
    return t(art === "bip" ? "Reale Werte zu Preisen von {jahr}, bereinigt mit dem BIP-Deflator (AMECO): So viel Wirtschaftsleistung steht hinter dem Betrag."
      : "Reale Werte zu Preisen von {jahr}, bereinigt mit den Verbraucherpreisen (HVPI, AMECO und Eurostat): So viel könnten Haushalte dafür kaufen.", { jahr: D().basis })
      + (EURO.includes(land) ? "" : " " + t("Die Bereinigung gleicht auch Änderungen des Wechselkurses zum Euro aus."));
  }

  /* ───────── Szenario „Preisschock“ ───────── */
  const HEBEL = { ps: [-50, 150, 1], po: [-50, 150, 1], pw: [0, 100, 5], pc: [0, 150, 5], pi: [0, 150, 5], pz: [-2, 4, 0.1], pb: [-5, 2, 0.1] };
  const VORGABE = { ps: 20, po: 20, pw: 100, pc: 0, pi: 0, pz: 0, pb: 0 };
  const MENGEN = ["bip", "loehne", "sozial", "einnahmen", "ausgaben"];
  const ENERGIEN = ["strom_haushalt", "gas_haushalt", "strom_betrieb", "gas_betrieb"];
  function pruefe(p) {
    if (!MENGEN.includes(p.n)) p.n = "bip";
    if (!ENERGIEN.includes(p.e)) p.e = "strom_haushalt";
    for (const k of Object.keys(HEBEL)) p[k] = p[k] == null || p[k] === "" || !isFinite(+p[k]) ? null : Math.min(HEBEL[k][1], Math.max(HEBEL[k][0], +p[k]));
    p.up = p.up === true || p.up === "1";
    return p;
  }
  const rund = (v) => Math.round(v * 10) / 10;
  const hebel = (pl) => { const h = {}; for (const k of Object.keys(HEBEL)) h[k] = pl[k] == null ? VORGABE[k] : pl[k]; return h; };
  /** Voreinstellungen für die Energiepreise; die übrigen Regler bleiben, wie sie sind */
  function voreinstellungen(l) {
    const s = D().schub[l], aus = [{ id: "plus", ps: 20, po: 20, pz: 0 }];
    if (s) aus.push({ id: "schub", ps: rund(s.wohnen), po: rund(s.oel), pz: 0, jahr: s.jahr });
    return aus.concat([{ id: "minus", ps: -20, po: -20, pz: 0 }, { id: "zins", ps: 0, po: 0, pz: 1 }]);
  }
  const FRISTEN = [{ id: "sofort", pc: 0, pi: 0 }, { id: "spaeter", pc: 100, pi: 100 }];

  /** Haushaltspositionen des Landes, % des BIP, im jüngsten Jahr mit Einnahmen und Ausgaben nach Arten */
  const merke = new Map();
  function haushalt(l) {
    if (!merke.has(l) || !merke.get(l)) merke.set(l, lies(l));
    return merke.get(l);
  }
  function lies(l) {
    const hat = (p, ids) => !!p && ids.every((x) => p.karte.get(x) && p.karte.get(x).da);
    for (const j of [...FF.daten.jahre].reverse().slice(0, 6)) {
      const ein = FF.planung.positionen("ein", l, j), aus = FF.planung.positionen("ausart", l, j);
      if (!hat(ein, ["D211", "D5", "D61"]) || !hat(aus, ["D1", "P2", "D62", "D41P"])) continue;
      // Einzelsteuern, die in den Flussdaten fehlen, kommen aus derselben Statistik (gov_10a_taxag) in der Abgrenzung S.13
      const w = (p, id) => { const k = p.karte.get(id); return k && k.da ? (k.wert / p.bip) * 100 : 0; }, neben = (D().steuern[l] || {})[j];
      const direkt = hat(ein, ["D51A_C1", "D51B_C2"]), beitrag = hat(ein, ["D611", "D613"]);
      if ((!direkt || !beitrag) && !neben) continue;
      const e = (id, da0) => (da0 ? w(ein, id) : neben[id]);
      return { jahr: j, bip: ein.bip, mwst: w(ein, "D211"), lohnsteuer: e("D51A_C1", direkt), gewinnsteuer: e("D51B_C2", direkt), beitraege: e("D611", beitrag) + e("D613", beitrag),
        // Oberpositionen im Flussdiagramm, wenn die Einzelsteuer dort fehlt
        D5: direkt ? null : w(ein, "D5"), D61: beitrag ? null : w(ein, "D61"),
        loehne: w(aus, "D1"), kauf: w(aus, "P2"), sach: w(aus, "D632"), geld: w(aus, "D62"), zinsen: w(aus, "D41P") };
    }
    return null;
  }
  const fk = (l) => ((window.FF_FK || {}).arbeit || {})[l] || {};
  function schock(l, h) {
    const P = haushalt(l), g = D().gewicht[l], N = D().nutzung[l] || null, L = D().entgelt[l][1];
    if (!P || !g) return null;
    const w = h.pw / 100, c = h.pc / 100, i = h.pi / 100;
    const bereiche = N ? Object.entries(N.bereiche).map(([id, [el, oel, bws]]) => ({ id, strom: (el * h.ps) / 100, oel: (oel * h.po) / 100, bws })) : [];
    const E = bereiche.reduce((s, x) => s + x.strom + x.oel, 0), V = N ? N.verwendung : null, Lu = L - P.loehne;
    const p1 = (g.wohnen * h.ps + g.oel * h.po) / 100;                       // Prozent
    const p = N ? (p1 + (w * E * 100) / V) / (1 - (w * c * Lu) / V) : p1;    // Prozent
    const lohn = c * p, p2 = p - p1, gewinn = N ? -(1 - w) * (E + (lohn * Lu) / 100) : 0;
    // Ohne Verwendungstabelle fehlt die Weitergabe; höhere Löhne schmälern dann rechnerisch nichts und werden als Lücke genannt
    const y = (lohn * L + i * p * P.geld) / (L + P.geld), u = fk(l).unternehmen ? fk(l).unternehmen[1] / 100 : null, semi = fk(l).semi;
    const faellig = D().faellig[l], schuld = FF.planung.wert("schuld", l, P.jahr), zins1 = faellig && da(schuld) ? (schuld * faellig[1] * h.pz) / 1e4 : null;
    const ein = { mwst: (P.mwst * p) / 100, lohnsteuer: (P.lohnsteuer * y) / 100, beitraege: (P.beitraege * lohn) / 100, gewinnsteuer: u == null ? null : gewinn * u, energie: 0 };
    const eigen = N ? (P.kauf * (N.staat[0] * h.ps + N.staat[1] * h.po)) / 1e4 : null;
    const aus = { rechnung: eigen, einkauf: ((P.kauf + P.sach) * p2) / 100, loehne: (P.loehne * lohn) / 100, geld: (P.geld * i * p) / 100, zinsen: zins1 };
    const mal = da(semi) ? semi * h.pb : h.pb ? null : 0, sum = (o) => Object.values(o).reduce((s, x) => s + (x || 0), 0);
    const saldo = sum(ein) - sum(aus) + (mal || 0);
    return { P, N, L, Lu, g, bereiche, E, p1, p2, p, lohn, gewinn, y, ein, aus, produktion: mal, saldo, ohneZins: saldo + (zins1 || 0), faellig, schuld,
      real: ((1 + lohn / 100) / (1 + p / 100) - 1) * 100, realGeld: ((1 + (i * p) / 100) / (1 + p / 100) - 1) * 100,
      bip: (lohn * L) / 100 + gewinn + ein.mwst + h.pb };
  }
  /** Mehrkosten für Strom, Gas und Wärme je Einkommensfünftel, % der Konsumausgaben und € je Haushalt */
  function fuenftel(l, h) {
    const b = D().budget[l], k = (window.FF_IND.klassen.konsum || {})[l];
    return b ? { jahr: b.jahr, anteil: b.werte, mehr: b.werte.map((x) => (x * h.ps) / 100), euro: k ? b.werte.map((x, i) => (x * h.ps * k.werte[i]) / 1e4) : null, konsumJahr: k && k.jahr } : null;
  }
  /** Beitrag zum Schuldenpfad: Saldo ohne Zinsen, Niveau des nominalen BIP und Zins, der mit den fälligen Teilen der Schuld ankommt */
  function fuerPfad(Z) {
    if (!D() || !Z.pl.up) return null;
    const h = hebel(Z.pl), s = schock(Z.land, h);
    if (!s) return null;
    const start = window.FF_IND.prognoseAb + 1, teil = s.faellig ? s.faellig[1] / 100 : 0;
    return { bip: s.ohneZins, verlust: -s.bip, zins: (j) => (j < start ? 0 : h.pz * Math.min(1, teil * (j - start + 1))), zinsZiel: s.faellig ? h.pz : 0 };
  }
  /** Faktoren für das Flussdiagramm „Staat“, Gliederung nach Ausgabenarten; was dort keine Position hat, bleibt draußen */
  function faktoren(s) {
    const P = s.P, f = (basis, d) => (basis && d ? 1 + d / basis : 1);
    return [["ein", "D211", f(P.mwst, s.ein.mwst)]].concat(
      P.D5 == null ? [["ein", "D51A_C1", f(P.lohnsteuer, s.ein.lohnsteuer)], ["ein", "D51B_C2", f(P.gewinnsteuer, s.ein.gewinnsteuer)]] : [["ein", "D5", f(P.D5, s.ein.lohnsteuer + (s.ein.gewinnsteuer || 0))]],
      P.D61 == null ? [["ein", "D611", 1 + s.lohn / 100], ["ein", "D613", 1 + s.lohn / 100]] : [["ein", "D61", f(P.D61, s.ein.beitraege)]],
      [["ausart", "D1", f(P.loehne, s.aus.loehne)], ["ausart", "P2", f(P.kauf, (s.aus.rechnung || 0) + (P.kauf * s.p2) / 100)], ["ausart", "D632", 1 + s.p2 / 100], ["ausart", "D62", f(P.geld, s.aus.geld)], ["ausart", "D41P", f(P.zinsen, s.aus.zinsen)]]);
  }

  /* ───────── Anzeige ───────── */
  const NAMEN = { bip: "Wirtschaftsleistung (BIP)", loehne: "Arbeitnehmerentgelt je Beschäftigten", sozial: "Monetäre Sozialleistungen des Staates", einnahmen: "Staatseinnahmen", ausgaben: "Staatsausgaben" };
  const ENERGIE = { strom_haushalt: "Strom, Haushalte", gas_haushalt: "Gas, Haushalte", strom_betrieb: "Strom, Betriebe", gas_betrieb: "Gas, Betriebe" };
  const TEILE = { gesamt: "Insgesamt", energie: "Energie", strom: "Strom", gas: "Gas", sprit: "Treibstoffe", nahrung: "Nahrung, Alkohol und Tabak", dienste: "Dienstleistungen", kern: "Ohne Energie und Nahrung (Kerninflation)" };
  const BEREICHE = { LAND: "Land- und Forstwirtschaft", C: "Industrie", BE: "Bergbau, Wasser und Entsorgung", F: "Bau", GI: "Handel, Verkehr und Gastgewerbe", J: "Information und Kommunikation", K: "Finanzen und Versicherungen", L: "Immobilien", MN: "Unternehmensnahe Dienste", RU: "Kultur und sonstige Dienste" };
  const ART = { daten: "amtliche Daten", modell: "Modellrechnung", annahme: "eigene Annahme" };
  const preisart = (n) => (n === "loehne" || n === "sozial" ? "hvpi" : "bip");

  /** nominale Reihe [[Jahr, Wert]]; Mio. €, Löhne in € je Kopf */
  function nominal(W, n, l) {
    const js = D().jahre, bip = (j) => W.wert("bip_mrd", l, j);
    if (n === "loehne") return js.map((j, i) => [j, da(D().lohn[l][i]) ? D().lohn[l][i] * 1000 : null]);
    if (n === "sozial") return js.map((j, i) => [j, da(D().sozial[l][i]) ? D().sozial[l][i] * 1000 : null]);
    return js.map((j) => { const b = bip(j), q = n === "bip" ? 100 : W.wert(n, l, j); return [j, da(b) && da(q) ? b * q * 10 : null]; });
  }
  const realReihe = (r, l, art) => r.map(([j, v]) => { const f = faktor(l, j, art); return [j, da(v) && f ? v * f : null]; });

  function zeichne(W, Z, aendern) {
    const { h, karte, tabelle, linien, zahl, proz, geld, punkte, punkte2, mitZeichen, land } = W, l = Z.land, v = Z.pl.v, en = W.en();
    if (!D()) { karte(null, t("Die Preisdaten konnten nicht geladen werden. Seite neu laden.")); return; }
    const euro = (x, st = 0) => (da(x) ? (x < 0 ? "−" : "") + (en ? "€" : "") + zahl(Math.abs(x), st) + (en ? "" : " €") : "–");
    const monatText = (m) => new Date(m + "-15T12:00:00").toLocaleDateString(en ? "en-GB" : "de-AT", { month: "long", year: "numeric" });
    const kachel = (box, titel, w, zusatz, art) => { const x = h("div", "kz", null, box); h("span", "kz-t", titel, x); h("span", "kz-w", w, x); if (zusatz) h("span", "kz-d" + (art ? " " + art : ""), zusatz, x); };
    const vzP = (x) => mitZeichen((y) => proz(y))(rund(x) || 0);
    szenario();
    W.kennzahlen(["preise"], t("Preise in {land}", { land: land(l) }));
    monate();
    vergleichReal();
    energie();
    return;

    function monate() {
      const M = D().monate, r = D().monat[l], rv = D().monat[v], n = M.length - 1;
      let i = n;
      while (i >= 0 && !da(r.gesamt[i])) i--;
      if (i < 0) return;
      const k = karte(t("Preisanstieg im {monat}", { monat: monatText(M[i]) }), t("Harmonisierter Verbraucherpreisindex, Änderung gegenüber dem Vorjahresmonat."));
      const f = (x) => (da(x) ? proz(x) : "–");
      tabelle(k, [t("Bereich"), land(l)].concat(v !== l ? [land(v)] : [], [land(l) + ", " + t("ein Jahr davor")]), Object.keys(TEILE).filter((x) => da(r[x][i])).map((x) => ({ zellen: [t(TEILE[x]), f(r[x][i])].concat(v !== l ? [f(rv[x][i])] : [], [f(r[x][i - 12])]) })));
    }

    function vergleichReal() {
      const js = D().jahre, B = D().basis, ab = 2019, ende = js[js.length - 1], bei = (r, j) => r[js.indexOf(j)][1], ch = (r, a, b) => (da(bei(r, a)) && da(bei(r, b)) ? (bei(r, b) / bei(r, a) - 1) * 100 : null);
      const k = karte(t("Nominal und real: Was ist mehr geworden, was nur teurer?"), t("Real heißt zu Preisen von {jahr}. Löhne und Sozialleistungen sind mit den Verbraucherpreisen bereinigt (Kaufkraft), alles andere mit dem BIP-Deflator. Eine Zeile antippen, um den Verlauf zu sehen. Werte ab {ab} sind Prognosen der EU-Kommission.", { jahr: B, ab: D().prognoseAb }), "pl-real");
      const f = (x) => (da(x) ? { text: vzP(x), klasse: "" } : "–");
      tabelle(k, [t("Größe"), String(B), t("nominal seit {jahr}", { jahr: ab }), t("real seit {jahr}", { jahr: ab }), t("real {a} bis {b}, Prognose", { a: B, b: ende })], MENGEN.map((n) => {
        const r = nominal(W, n, l), q = realReihe(r, l, preisart(n)), b = h("button", "pl-land", t(NAMEN[n]));
        b.type = "button"; b.id = "pl-n-" + n; b.setAttribute("aria-pressed", String(n === Z.pl.n));
        b.addEventListener("click", () => { Z.pl.n = n; aendern(); });
        return { klasse: n === Z.pl.n ? "gewaehlt" : null, zellen: [{ knoten: b }, n === "loehne" ? euro(bei(r, B)) : geld(bei(r, B)), f(ch(r, ab, B)), f(ch(q, ab, B)), f(ch(q, B, ende))] };
      }), "pl-tab pl-karten");
      const n = Z.pl.n, r = nominal(W, n, l), q = realReihe(r, l, preisart(n)), form = n === "loehne" ? euro : geld, titel = t(NAMEN[n]) + " (" + (n === "loehne" ? "€" : t("Mrd. €")) + ")";
      const skala = n === "loehne" ? 1 : 1 / 1000, s = (x) => x.map(([j, w]) => [j, da(w) ? w * skala : null]);
      h("h3", null, titel, k);
      linien(k, W.mitPrognose(t("nominal"), "r2", s(r)).concat(W.mitPrognose(t("real, zu Preisen von {jahr}", { jahr: B }), "r1", s(q))), { titel, form: (x) => form(x / skala), ab: D().prognoseAb });
      h("p", "um-hinweis", t("Quelle: AMECO, Europäische Kommission. Vor der Euro-Einführung und in Ländern mit eigener Währung enthalten Euro-Beträge auch Wechselkursänderungen; die Bereinigung gleicht sie aus.") + (n === "sozial" ? " " + t("Mehr Leistungen insgesamt können auch heißen, dass mehr Menschen sie beziehen, etwa Pensionen.") : ""), k);
    }

    function energie() {
      const H = D().halbjahre, x = (i) => +H[i].slice(0, 4) + (H[i].endsWith("2") ? 0.5 : 0), text = (z) => t("{h}. Halbjahr {jahr}", { h: z % 1 ? 2 : 1, jahr: Math.floor(z) }), cent = (w) => (da(w) ? zahl(w) + " ct" : "–");
      const k = karte(t("Energiepreise: Strom, Gas und Treibstoffe"), t("Tatsächlich gezahlte Preise laut Eurostat, Cent je Kilowattstunde. Haushalte mit allen Steuern, Betriebe ohne Mehrwertsteuer; jeweils eine mittlere Verbrauchsklasse."));
      const letzte = (r) => { for (let i = r.length - 1; i >= 0; i--) if (da(r[i])) return i; return -1; };
      const zeilen = ENERGIEN.map((e) => {
        const r = D().energie[e][l], rv = D().energie[e][v], b = h("button", "pl-land", t(ENERGIE[e]));
        b.type = "button"; b.id = "pl-e-" + e; b.setAttribute("aria-pressed", String(e === Z.pl.e));
        b.addEventListener("click", () => { Z.pl.e = e; aendern(); });
        const i = r ? letzte(r) : -1, i0 = H.indexOf("2019-S" + (i >= 0 ? H[i].slice(-1) : 1)), d = i > i0 && r && da(r[i0]) ? (r[i] / r[i0] - 1) * 100 : null;
        return { klasse: e === Z.pl.e ? "gewaehlt" : null, zellen: [{ knoten: b }, i >= 0 ? cent(r[i]) : t("nicht veröffentlicht"), i >= 0 ? text(x(i)) : "–", d == null ? "–" : vzP(d)].concat(v !== l ? [rv && i >= 0 ? cent(rv[i]) : "–"] : []) };
      });
      tabelle(k, [t("Energie"), land(l), t("Zeitraum"), t("seit 2019")].concat(v !== l ? [land(v)] : []), zeilen, "pl-tab pl-karten");
      const reihe = (z, art) => { const r = D().energie[Z.pl.e][z]; return r ? [{ name: land(z), art, punkte: r.map((w, i) => [x(i), w]) }] : []; };
      const reihen = reihe(l, "r1").concat(v !== l ? reihe(v, "r2") : []), titel = t(ENERGIE[Z.pl.e]) + " (" + t("Cent je kWh") + ")";
      h("h3", null, titel, k);
      linien(k, reihen, { titel, form: cent, jahr: text, null0: true });
      const S = D().sprit[l], SV = D().sprit[v], J = D().spritJahre;
      h("h3", null, t("Treibstoffe an der Tankstelle"), k);
      if (!S) { h("p", "um-hinweis", t("Für {land} führt das Weekly Oil Bulletin keine Preise.", { land: land(l) }), k); return; }
      const je = (o, s, j) => (o && o[s] ? o[s][J.indexOf(j)] : null), letztesJ = D().basis;
      tabelle(k, [t("Sorte"), "2019", "2022", String(letztesJ), t("zuletzt"), t("davon Steuern")].concat(v !== l && SV ? [land(v) + ", " + t("zuletzt")] : []), [["euro95", t("Super 95")], ["diesel", t("Diesel")]].map(([s, n]) => ({ zellen: [n, euro(je(S, s, 2019), 2), euro(je(S, s, 2022), 2), euro(je(S, s, letztesJ), 2), euro(S[s + "_neu"][1], 2), proz((1 - S[s + "_netto_neu"][1] / S[s + "_neu"][1]) * 100, 0)].concat(v !== l && SV ? [euro(SV[s + "_neu"][1], 2)] : []) })), "pl-tab pl-karten");
      h("p", "um-hinweis", t("Euro je Liter, Jahresmittel der wöchentlichen Preise; zuletzt: {datum}. Quelle: Weekly Oil Bulletin, Europäische Kommission.", { datum: new Date(S.diesel_neu[0] + "T12:00:00").toLocaleDateString(en ? "en-GB" : "de-AT") }), k);
    }

    function szenario() {
      const k = karte(t("Szenario: Was ein Preisschock auslöst"), t("Von der Energierechnung über Löhne und Betriebe bis zum Staatshaushalt. Die Ausgangswerte sind amtlich, die Regler eigene Annahmen, das Ergebnis eine Modellrechnung und keine Prognose."), "pl-szenario");
      const e = hebel(Z.pl), S0 = schock(l, e);
      if (!S0) { h("p", "leer-box", t("Für {land} fehlen die nötigen Werte.", { land: land(l) }), k); return; }
      const wahl = (titel, liste, namen, felder, vor) => {
        const seg = h("div", "seg pl-themen", null, k);
        seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", titel);
        for (const x of liste) {
          const b = h("button", "seg-b", namen[x.id], seg);
          b.type = "button"; b.id = "pl-p-" + x.id; b.setAttribute("role", "radio");
          b.setAttribute("aria-checked", String(felder.every((q) => Math.abs(x[q] - e[q]) < 1e-9)));
          b.addEventListener("click", () => { for (const q of felder) Z.pl[q] = x[q] === VORGABE[q] ? null : x[q]; aendern(); });
        }
      };
      const schub = D().schub[l], vor = voreinstellungen(l);
      wahl(t("Voreinstellung"), vor, { plus: t("Energie +20 %"), schub: schub ? t("Energie wie {jahr}", { jahr: schub.jahr }) : "", minus: t("Energie −20 %"), zins: t("Zinsen +1 Punkt") }, ["ps", "po", "pz"]);
      wahl(t("Zeitpunkt"), FRISTEN, { sofort: t("Erstes Jahr"), spaeter: t("Nach Lohnanpassung") }, ["pc", "pi"]);
      if (e.pc === e.pi && [0, 100].includes(e.pc)) h("p", "um-hinweis", e.pc ? t("Löhne, Pensionen und Leistungen haben die Teuerung voll ausgeglichen.") : t("Löhne, Pensionen und Leistungen sind noch unverändert."), k);
      if (schub && e.ps === rund(schub.wohnen) && e.po === rund(schub.oel)) h("p", "um-hinweis", t("Wie {jahr}, im Jahr mit dem stärksten Anstieg der Energiepreise in {land}: Wohnenergie {a}, Treibstoffe {b} (HVPI).", { jahr: schub.jahr, land: land(l), a: vzP(schub.wohnen), b: vzP(schub.oel) }), k);
      const feld = h("div", "um-regler-gitter", null, k), box = h("div", null, null, null), neu = () => ergebnis(box), pz0 = (x) => mitZeichen((y) => proz(y, 0))(x);
      W.regler(feld, "ps", t("Strom, Gas und Wärme"), e.ps, pz0, t("Preisänderung für Haushalte, Betriebe und Staat"), neu, HEBEL.ps);
      W.regler(feld, "po", t("Treibstoffe und Heizöl"), e.po, pz0, t("Preisänderung für Haushalte, Betriebe und Staat"), neu, HEBEL.po);
      W.regler(feld, "pz", t("Zinsen auf neue Staatsschulden"), e.pz, (x) => punkte(x), t("wirkt nur auf Schulden, die fällig werden"), neu, HEBEL.pz);
      const mehr = h("details", "um-mehr", null, k);
      h("summary", null, t("Weitere Annahmen: Weitergabe, Löhne, Leistungen, Produktion"), mehr);
      const feld2 = h("div", "um-regler-gitter", null, mehr);
      W.regler(feld2, "pw", t("Betriebe geben Mehrkosten weiter"), e.pw, (x) => proz(x, 0), t("der Rest schmälert den Gewinn"), neu, HEBEL.pw);
      W.regler(feld2, "pc", t("Löhne gleichen die Teuerung aus zu"), e.pc, (x) => proz(x, 0), t("auch im öffentlichen Dienst"), neu, HEBEL.pc);
      W.regler(feld2, "pi", t("Pensionen und Leistungen steigen mit"), e.pi, (x) => proz(x, 0), t("Anteil der Teuerung, der ausgeglichen wird"), neu, HEBEL.pi);
      W.regler(feld2, "pb", t("Reale Wirtschaftsleistung"), e.pb, (x) => mitZeichen((y) => proz(y))(x), t("Wirkung auf den Haushalt nach der Faustregel der EU-Kommission"), neu, HEBEL.pb);
      h("p", "um-hinweis", t("Orientierung für die Produktion: Liegen Öl- und Gaspreise an den Börsen rund 25 % höher, senkt das nach den Modellen der EZB das Wachstum im Euroraum von 2027 bis 2029 um zusammen 0,7 Punkte und erhöht die Inflation um zusammen 1,5 Punkte (Dezember 2026). Börsenpreise schwanken stärker als die Preise auf der Rechnung."), mehr);
      const leiste = h("div", "pl-leiste", null, k), hk = h("label", "pl-haken", null, leiste), c = h("input", null, null, hk);
      c.type = "checkbox"; c.id = "pl-up"; c.checked = Z.pl.up;
      h("span", null, t("Dauerhaft in den Schuldenpfad übernehmen (Haushalt und Maßnahmen)"), hk);
      c.addEventListener("change", () => { Z.pl.up = c.checked; aendern(); });
      const knopf = (text, tun) => { const b = h("button", "btn", text, leiste); b.type = "button"; b.addEventListener("click", tun); return b; };
      knopf(t("Schuldenpfad öffnen"), () => { Z.pl.t = "haushalt"; aendern(); });
      knopf(t("Im Flussdiagramm zeigen"), () => {
        for (const [dim, id, f] of faktoren(schock(l, hebel(Z.pl)))) FF.sim.setze(l + "-staat", dim, [id], f);
        Object.assign(Z, { ansicht: "fluss", bereich: "staat", kombi: null, jahr: S0.P.jahr, jahrAuto: false });
        Z.kette.staat = "esvg";
        aendern();
      }).title = t("Setzt die berechneten Änderungen als Simulation auf die Positionen des Staatshaushalts, ohne die Folgen der Produktion");
      k.appendChild(box); neu();
    }

    function ergebnis(box) {
      const e = hebel(Z.pl), s = schock(l, e), P = s.P, mio = (x) => (x / 100) * P.bip, art = (x) => (x > 5e-4 ? "gut" : x < -5e-4 ? "schlecht" : ""), vz = (x) => mitZeichen(geld)(Math.abs(x) < 0.5 ? 0 : x);
      box.replaceChildren();
      const g = h("div", "pl-gitter", null, box);
      kachel(g, t("Verbraucherpreise"), vzP(s.p), t("davon direkt über Energie {wert}", { wert: vzP(s.p1) }), art(-s.p));
      kachel(g, t("Kaufkraft der Löhne"), vzP(s.real), t("Löhne {wert}", { wert: vzP(s.lohn) }), art(s.real));
      kachel(g, t("Mehrkosten der Betriebe"), s.N ? vz(mio(s.E)) : "–", s.N ? t("{wert} des BIP", { wert: mitZeichen((x) => proz(x, 2))(s.E) }) : t("nicht veröffentlicht"), art(-s.E));
      kachel(g, t("Wirkung auf den Haushalt je Jahr"), vz(mio(s.saldo)), t("{wert} des BIP", { wert: mitZeichen((x) => proz(x, 2))(s.saldo) }), art(s.saldo));

      const J = window.FF_IND.jahre, schub = D().schub[l];
      if (schub && e.ps === rund(schub.wohnen) && e.po === rund(schub.oel)) h("p", "pl-satz", t("Zum Vergleich: Die Verbraucherpreise stiegen {jahr} tatsächlich um {wert}. Die Rechnung enthält nur die Energie, nicht Lebensmittel, Lieferengpässe oder Nachfrage.", { jahr: schub.jahr, wert: proz(window.FF_IND.werte.inflation[l][J.indexOf(schub.jahr)]) }), box);
      h("h3", null, t("Wirkungskette"), box);
      const schritt = (n, wie, w, a) => ({ zellen: [n, { text: wie, klasse: "text" }, w, { text: t(ART[a]), klasse: "text" }] });
      tabelle(box, [t("Schritt"), t("Zusammenhang"), t("Ergebnis"), t("Art")], [
        schritt(t("Energie im Warenkorb"), t("Strom, Gas, Wärme {a} und Treibstoffe, Heizöl {b} der Konsumausgaben ({jahr})", { a: proz(s.g.wohnen), b: proz(s.g.oel), jahr: s.g.jahr }), proz(s.g.wohnen + s.g.oel), "daten"),
        schritt(t("Direkte Teuerung"), t("Gewicht mal Preisänderung"), vzP(s.p1), "modell"),
      ].concat(s.N ? [schritt(t("Weitergabe der Betriebe"), t("Mehrkosten zu {p} weitergegeben, verteilt auf alle Endprodukte samt Exporten", { p: proz(e.pw, 0) }), vzP(s.p2), "modell")] : [], [
        schritt(t("Löhne"), t("gleichen {p} der Teuerung aus", { p: proz(e.pc, 0) }), vzP(s.lohn), "annahme"),
        schritt(t("Pensionen und Leistungen"), t("gleichen {p} der Teuerung aus", { p: proz(e.pi, 0) }), vzP((e.pi / 100) * s.p), "annahme"),
      ], s.N ? [schritt(t("Gewinne der Betriebe"), t("nicht weitergegebene Kosten"), vz(mio(s.gewinn)), "modell")] : [], [
        schritt(t("Reale Wirtschaftsleistung"), t("am Regler gesetzt, nicht aus dem Preisanstieg berechnet"), mitZeichen((x) => proz(x))(e.pb), "annahme"),
        schritt(t("Nominales BIP"), t("Löhne, Gewinne, Mehrwertsteuer und Produktion; bestimmt mit, wie schwer die Schulden wiegen"), mitZeichen((x) => proz(x, 2))(s.bip), "modell"),
      ]), "pl-tab pl-karten pl-kette");

      h("h3", null, t("Staatshaushalt"), box);
      const zeile = (n, x, klasse) => (x == null ? { zellen: [n, t("nicht veröffentlicht"), "–"] } : { klasse, zellen: [n, { text: vz(mio(x)), klasse: art(x) }, { text: punkte2(Math.abs(x) < 0.005 ? 0 : x), klasse: art(x) }] });
      tabelle(box, [t("Wirkung auf den Saldo"), t("Betrag je Jahr"), t("% des BIP")], [zeile(t("Mehrwertsteuer auf höhere Preise"), s.ein.mwst), zeile(t("Lohnsteuer"), s.ein.lohnsteuer), zeile(t("Sozialbeiträge"), s.ein.beitraege), zeile(t("Steuern auf Gewinne"), s.ein.gewinnsteuer),
        zeile(t("Energiesteuern (je Menge erhoben)"), s.ein.energie), zeile(t("Eigene Energierechnung des Staates"), da(s.aus.rechnung) ? -s.aus.rechnung : null), zeile(t("Teurere Einkäufe und Sachleistungen"), -s.aus.einkauf), zeile(t("Löhne im öffentlichen Dienst"), -s.aus.loehne),
        zeile(t("Pensionen und Geldleistungen"), -s.aus.geld), zeile(t("Zinsen auf fällige Schulden, erstes Jahr"), da(s.aus.zinsen) ? -s.aus.zinsen : null), zeile(t("Folgen der Produktion für Steuern und Leistungen"), s.produktion), zeile(t("Summe"), s.saldo, "summe")]);
      h("p", "um-hinweis", t("Grundlage: Staatshaushalt {jahr}, das jüngste Jahr mit allen nötigen Angaben.", { jahr: P.jahr }), box);
      const F = fuenftel(l, e);
      h("h3", null, t("Haushalte nach Einkommen"), box);
      if (F) {
        tabelle(box, [t("Einkommensfünftel"), t("Anteil der Wohnenergie am Konsum"), t("Mehrkosten, % des Konsums")].concat(F.euro ? [t("Mehrkosten je Haushalt und Jahr")] : []), W.fuenftel().map((n, i) => ({ zellen: [n, proz(F.anteil[i]), { text: mitZeichen((x) => proz(x, 2))(F.mehr[i]), klasse: art(-F.mehr[i]) }].concat(F.euro ? [{ text: mitZeichen(euro)(Math.round(F.euro[i]) || 0), klasse: art(-F.euro[i]) }] : []) })), "pl-tab pl-karten");
        h("p", "um-hinweis", t("Nur Strom, Gas, Heizung; Anteile aus der Konsumerhebung {jahr}, bei gleichem Verbrauch. Für Treibstoffe veröffentlicht Eurostat keine Anteile nach Einkommen.", { jahr: F.jahr }), box);
      } else h("p", "um-hinweis", t("Für {land} veröffentlicht Eurostat keine Energieausgaben nach Einkommen.", { land: land(l) }), box);

      h("h3", null, t("Betriebe nach Wirtschaftsbereich"), box);
      if (s.N) {
        const mitBws = s.bereiche.map((x) => Object.assign({ mehr: x.strom + x.oel, last: x.bws ? ((x.strom + x.oel) / x.bws) * 100 : null }, x)).sort((a, b) => Math.abs(b.last || 0) - Math.abs(a.last || 0));
        tabelle(box, [t("Bereich"), t("Strom, Gas, Wärme"), t("Mineralöl"), t("Mehrkosten, % der Wertschöpfung")], mitBws.map((x) => ({ zellen: [t(BEREICHE[x.id]), vz(mio(x.strom)), vz(mio(x.oel)), da(x.last) ? { text: mitZeichen((y) => proz(y))(x.last), klasse: art(-x.last) } : "–"] })), "pl-tab pl-karten");
        h("p", "um-hinweis", t("Einkauf von Energie laut Aufkommens- und Verwendungstabelle {jahr}, bei gleichem Verbrauch. Energieversorger und Raffinerien fehlen, weil sie Energie weiterverkaufen.", { jahr: s.N.jahr }) + (s.N.fehlt ? " " + t("Einzelne Branchen sind geheim gehalten oder nicht gemeldet und fehlen: {liste}.", { liste: s.N.fehlt.join(", ") }) : ""), box);
      } else h("p", "um-hinweis", t("Für {land} fehlt eine vollständige Verwendungstabelle. Mehrkosten der Betriebe, ihre Weitergabe und die Energierechnung des Staates sind deshalb nicht enthalten; die Teuerung ist eine Untergrenze.", { land: land(l) }), box);
      h("p", "um-hinweis", t("Grenzen der Rechnung: gleiche Verbrauchsmengen, keine Preisbremsen oder Hilfspakete, keine kalte Progression. Der Energieaufschlag gilt als Zahlung an das Ausland; Zusatzgewinne heimischer Energieversorger und deren Steuern fehlen. Der Regler für die Produktion wirkt unabhängig von den Preisen, damit nichts doppelt zählt."), box);
    }
  }
  const QUELLEN = [["European Commission: Weekly Oil Bulletin", "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en"],
    ["ECB: Eurosystem staff macroeconomic projections, December 2026", "https://www.ecb.europa.eu/press/projections/html/ecb.projections202612_eurosystemstaff~871a29237f.en.html"],
    ["European Commission: Discussion Paper 98 (semi-elasticities)", "https://economy-finance.ec.europa.eu/publications/semi-elasticities-underlying-cyclically-adjusted-budget-balance-update-and-further-analysis_en"],
    "prc_hicp_minr", "prc_hicp_iw", "nrg_pc_202", "nrg_pc_203", "nrg_pc_204", "nrg_pc_205", "hbs_str_t223", "naio_10_cp16", "nama_10_gdp", "gov_10dd_rmd", "gov_10dd_edpt1", "gov_10a_taxag"];

  FF.preise = { faktor, real, kurz, hinweis, pruefe, zeichne, fuerPfad, QUELLEN, HEBEL, TEXTE: [NAMEN, ENERGIE, TEILE, BEREICHE, ART].flatMap(Object.values), rechnen: { schock, haushalt, fuenftel, faktoren, voreinstellungen, hebel } };
})(window.FF = window.FF || {});
