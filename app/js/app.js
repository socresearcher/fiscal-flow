/* Anwendung: Zustand (URL und localStorage), Steuerleiste, Zusammenspiel der Module.
   Oberflächentexte stehen deutsch im Code und laufen durch FF.t (sprache.js). */
(function (FF) {
  "use strict";
  FF.daten = window.FISKAL;
  const P = FF.daten;
  const J = P.jahre;
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const t = FF.t;
  const SPEICHER = "fiscalflow.state.v1", SPEICHER_ALT = "fiskalfluss.zustand.v1";
  // [Kennung, voller Name, kurzer Name, Symbol]; die Namen übersetzt erst die Steuerleiste
  const BEREICHE = [["wirtschaft", "Wirtschaftsleistung (BIP) und Abgaben", "Wirtschaft", "fabrik"], ["staat", "Gesamtstaat", "Staat", "landmark"],
    ["sozial", "Sozialschutz", null, "umbrella"]];
  const ANSICHTEN = [["fluss", "Flüsse", null, "flows"], ["zeit", "Zeitverlauf", null, "chart"], ["planung", "Planung: Prognosen, Maßnahmen und Kennzahlen", "Planung", "waage"],
    ["laender", "Ländervergleich: Haushalte, Abgaben und Sozialausgaben", "Vergleich", "vergleich"],
    ["ueberleitung", "Überleitungen: wie die Bereiche zusammenhängen", "Überleitungen", "bruecke"],
    ["szenarien", "Szenarien: Stellschrauben und ihre Wirkung", "Szenarien", "regler"],
    ["welt", "Weltvergleich: Länder auf der Karte", "Karte", "globus"],
    ["kette", "Gesamtkette: vom Wirtschaftsbereich bis zur Staatsausgabe", "Kette", "flows"], ["umwelt", "Klima: Emissionen, Wirtschaft und Transformationspfade", "Klima", "globus"], ["quellen", "Quellen und Prüfung", "Quellen", "book"]];
  const uebersetzt = (liste) => liste.map(([v, titel, text, ic]) => [v, t(titel), text ? t(text) : null, ic]);
  // Ländernamen stehen im Datenpaket und wechseln dort mit der Sprache
  const landName = (l) => (P.laender.find((x) => x.id === l) || { name: l }).name;
  const laenderListe = () => P.laender.map((x) => [x.id, x.name]).sort((a, b) => a[1].localeCompare(b[1], FF.sprache.aktuell()));

  /* ───────── Zustand ───────── */
  const STANDARD = () => ({
    land: "AT", bereich: "staat", kette: { wirtschaft: "entstehung", staat: "cofog", sozial: "gesamtfluss" }, jahr: J[J.length - 1], jahrAuto: true, vgl: null,
    einheit: "mrd", preise: null, faerbung: "kategorie", zwischen: true, intern: false, schwelle: 0, festerMassstab: true,
    ansicht: "fluss", zoom: 1, tabelle: false, zeitDim: {}, von: J[0], bis: J[J.length - 1],
    thema: null, simFarbe: "kategorie", sprache: "en", sicht: {}, details: true, legende: true, sz: {}, kombi: null, welt: null, gk: null, um: null, pl: null, lv: null, szp: false,
  });
  let Z = STANDARD();

  /* Welches Land gleich gebraucht wird: Seine Daten müssen vor dem Prüfen des Zustands geladen sein */
  function landVorab() {
    const alt = FF.adresse.alterLink(), a = alt || FF.adresse.lies(FF.adresse.aktuelle());
    const land = a && a.genau ? a.land : null; // Startseite: Österreich
    return P.laender.some((l) => l.id === land) ? land : "AT";
  }
  function lade() {
    const alt = FF.adresse.alterLink();
    if (alt) { Z = pruefeZustand(alt); return; }
    let gemerkt = null;
    try { gemerkt = JSON.parse(localStorage.getItem(SPEICHER) || localStorage.getItem(SPEICHER_ALT) || "null"); } catch (e) { gemerkt = null; }
    Z = ausAdresse(FF.adresse.lies(FF.adresse.aktuelle()), pruefeZustand(gemerkt));
    // Am Smartphone einmalig: früher gemerkte, unveränderte Standardsichten zugunsten der zugeklappten verwerfen
    if (SCHMAL && !Z.handy) {
      for (const [id, s] of Object.entries(Z.sicht)) {
        const ds = FF.verbund.finde(id);
        if (ds && Object.entries(ds.dims).every(([d, v]) => String(s.offen[d] || []) === String(v.offen || []))
          && !s.fokus && !s.aus.length && !Object.values(s.versteckt).flat().length && !Object.values(s.gruppen).flat().length) delete Z.sicht[id];
      }
      Z.handy = true;
    }
  }
  const adresse = (z) => FF.adresse.aus(z, STANDARD(), (id) => standardSicht(FF.verbund.finde(id)));
  /* Ein Link zeigt überall dasselbe: Was er nicht nennt, hat den Standardwert. Nur persönliche Einstellungen (Design, Zoom,
     Details, Legende) bleiben. Beim Neuladen der eigenen Ansicht gilt der gemerkte Zustand samt der anderen Bereiche. */
  function ausAdresse(a, gemerkt) {
    // Startseite (ohne Bereich in der Adresse, auch nur „/de“ oder „/en“): Flussdiagramm, Österreich, neuestes Jahr
    if (!a || !a.genau) return Object.assign(jahreFrisch(gemerkt, STANDARD()), a ? { sprache: a.sprache } : {}, { ansicht: "fluss", land: "AT" });
    const neu = pruefeZustand(Object.assign({}, a, { thema: gemerkt.thema, simFarbe: gemerkt.simFarbe, zoom: gemerkt.zoom, details: gemerkt.details, legende: gemerkt.legende }));
    // Das gemerkte Land ist vielleicht noch nicht geladen; vergleichbar ist nur dasselbe Land
    return neu.land === gemerkt.land && adresse(neu) === adresse(gemerkt) ? jahreFrisch(gemerkt, neu) : neu;
  }
  /* Gemerkte Jahre veralten: Frühere Fassungen kannten nur 2023–2025, und wer einmal 2024 gewählt hat, bekäme es für immer.
     Beim Öffnen gelten deshalb nur die Jahre, die die Adresse nennt; sonst überall die neuesten Daten und die ganze Reihe. */
  function jahreFrisch(z, quelle) {
    for (const k of ["jahr", "jahrAuto", "vgl", "von", "bis"]) z[k] = quelle[k];
    z.welt = Object.assign({}, z.welt, { j: (quelle.welt && quelle.welt.j) || "neu" });
    z.um = Object.assign({}, z.um, { j: (quelle.um && quelle.um.j) || null });
    z.pl = Object.assign({}, z.pl, { j: (quelle.pl && quelle.pl.j) || null, y: (quelle.pl && quelle.pl.y) || null });
    return z;
  }
  /* Gespeicherten Zustand mit Standardwerten zusammenführen und gegen die Daten prüfen */
  function pruefeZustand(roh) {
    const s = STANDARD();
    // Auch ohne gespeicherten Zustand (Erstbesuch) durchlaufen: Sonst fehlen die Vorgaben für Karte und Kette
    if (!roh || typeof roh !== "object") roh = {};
    const z = Object.assign(s, roh);
    delete z.genau;
    z.kette = Object.assign(STANDARD().kette, roh.kette || {});
    if (!P.laender.some((l) => l.id === z.land)) z.land = "AT"; // unbekannt, auch frühere Stände mit „AT-DE“
    if (!BEREICHE.some((b) => b[0] === z.bereich)) z.bereich = "staat";
    if (!ANSICHTEN.some((a) => a[0] === z.ansicht)) z.ansicht = "fluss";
    if (!["de", "en"].includes(z.sprache)) z.sprache = "en";
    if (!["hell", "dunkel"].includes(z.thema)) z.thema = null;
    if (z.simFarbe !== "effekt") z.simFarbe = "kategorie";
    if (!J.includes(z.jahr)) z.jahrAuto = true;
    z.jahrAuto = z.jahrAuto !== false;
    if (z.jahrAuto || !J.includes(z.jahr)) z.jahr = J[J.length - 1];
    if (z.vgl != null && !J.includes(z.vgl)) z.vgl = null;
    if (!J.includes(z.von)) z.von = J[0];
    if (!J.includes(z.bis)) z.bis = J[J.length - 1];
    if (!["mrd", "anteil", "bip"].includes(z.einheit)) z.einheit = "mrd";
    if (z.einheit !== "mrd" || !["bip", "hvpi"].includes(z.preise)) z.preise = null;
    if (!["richtung", "kategorie", "veraenderung"].includes(z.faerbung)) z.faerbung = "richtung";
    z.zoom = Math.min(4, Math.max(0.25, +z.zoom || 1));
    z.schwelle = [0, 0.005, 0.01, 0.02, 0.05].includes(+z.schwelle) ? +z.schwelle : 0;
    for (const k of ["zwischen", "intern", "festerMassstab", "tabelle", "details", "legende"]) z[k] = !!z[k];
    const w = Object.assign({ k: "bip_kopf_kkp", j: "neu", p: "globus", l: null, d: null, h: true }, z.welt);
    if (typeof w.k !== "string") w.k = "bip_kopf_kkp";
    if (!/^(20\d\d|neu)$/.test(w.j)) w.j = "neu";
    if (!["karte", "globus"].includes(w.p)) w.p = "globus";
    w.l = Array.isArray(w.l) ? w.l.filter((x) => /^[A-Z0-9]{2,4}$/.test(x)).slice(0, 4) : null;
    if (w.l && w.l.join() === "AUT") w.l = null; // frühere Voreinstellung: folgt jetzt dem gewählten Land
    if (w.d != null && w.d !== "" && !/^[A-Z0-9]{2,4}$/.test(w.d)) w.d = null;
    w.h = w.h !== false;
    w.g = w.g === true;
    w.n = [100, 500].includes(+w.n) ? +w.n : 0;
    z.welt = w;
    const gk = Object.assign({ k: null, a: "cofog" }, z.gk);
    if (!["cofog", "esvg"].includes(gk.a)) gk.a = "cofog";
    if (typeof gk.k !== "string" || !/^[a-z]+:[A-Za-z0-9_:-]+$/.test(gk.k)) gk.k = null;
    z.gk = gk;
    z.um = FF.umwelt.pruefe(z.um);
    z.pl = FF.planung.pruefe(z.pl);
    z.lv = FF.laender.pruefe(z.lv);
    if (typeof z.zeitDim !== "object" || !z.zeitDim) z.zeitDim = {};
    if (typeof z.sicht !== "object" || !z.sicht) z.sicht = {};
    for (const id of Object.keys(z.sicht)) {
      const ds = FF.verbund.finde(id);
      if (ds) z.sicht[id] = pruefeSicht(ds, z.sicht[id]);
      else if (FF.laden.hat(id.slice(0, 2)) || !P.laender.some((l) => l.id === id.slice(0, 2))) delete z.sicht[id]; // sonst: Land noch nicht geladen, sicht() prüft später
    }
    // Mehrere Bereiche gemeinsam: nur je Land; der erste Teil bestimmt Gliederung und Adresse
    z.kombi = FF.verbund.pruefe(z.kombi);
    if (z.kombi) z.bereich = z.kombi.includes("staat") ? "staat" : z.kombi[0];
    z.sz = FF.szenarien.pruefe(z.sz);
    z.szp = z.szp === true;
    return z;
  }
  /* Am Smartphone beginnt jede Gliederung zugeklappt: Nur dann passt das Diagramm auf den Bildschirm */
  const SCHMAL = matchMedia("(max-width: 700px)").matches;
  function standardSicht(ds) {
    const offen = {};
    for (const [d, v] of Object.entries(ds.dims)) offen[d] = SCHMAL ? [] : (v.offen || []).slice();
    return { offen, versteckt: {}, gruppen: {}, aus: [], fokus: null };
  }
  function pruefeSicht(ds, s) {
    const n = standardSicht(ds);
    if (!s || typeof s !== "object") return n;
    const V = FF.modell.vorbereiten(ds);
    const ids = (d, liste) => (Array.isArray(liste) ? liste.filter((x) => V.dims[d] && V.dims[d].map.has(x)) : []);
    for (const d of Object.keys(ds.dims)) {
      if (s.offen && Array.isArray(s.offen[d])) n.offen[d] = ids(d, s.offen[d]);
      if (s.gruppen && Array.isArray(s.gruppen[d])) {
        n.gruppen[d] = s.gruppen[d].filter((g) => g && typeof g.id === "string" && Array.isArray(g.m))
          .map((g) => ({ id: g.id, name: String(g.name || t("Gruppe")), m: ids(d, g.m) })).filter((g) => g.m.length >= 2);
      }
      if (s.versteckt && Array.isArray(s.versteckt[d])) {
        const gIds = (n.gruppen[d] || []).map((g) => g.id);
        n.versteckt[d] = s.versteckt[d].filter((x) => V.dims[d].map.has(x) || gIds.includes(x));
      }
    }
    n.aus = Array.isArray(s.aus) ? s.aus.filter((d) => ds.dims[d]) : [];
    if (s.fokus && ds.dims[s.fokus.dim]) n.fokus = { dim: s.fokus.dim, id: String(s.fokus.id) };
    return n;
  }
  /* Vergleichbare Form einer Sicht: Reihenfolge egal, leere Listen weggelassen */
  function normalSicht(ds, s) {
    const karte = (m, f) => Object.keys(ds.dims).filter((d) => m[d] && m[d].length).map((d) => [d, f(m[d])]);
    return [karte(s.offen, (x) => [...x].sort()), karte(s.versteckt, (x) => [...x].sort()), karte(s.gruppen, (x) => x.map((g) => g.id)), [...s.aus].sort(), s.fokus];
  }
  const geprueft = new WeakSet();
  function sicht(ds) {
    if (Z.sicht[ds.id] && !geprueft.has(Z.sicht[ds.id])) geprueft.add(Z.sicht[ds.id] = pruefeSicht(ds, Z.sicht[ds.id]));
    if (!Z.sicht[ds.id]) Z.sicht[ds.id] = standardSicht(ds);
    return Z.sicht[ds.id];
  }
  let landGeladen = "AT";
  let speicherTimer = null;
  function speichere() {
    clearTimeout(speicherTimer);
    if (endet) return;
    speicherTimer = setTimeout(() => {
      const text = JSON.stringify(Z);
      try { localStorage.setItem(SPEICHER, text); } catch (e) { /* privat oder voll */ }
      adresseSetzen();
    }, 150);
  }
  function adresseSetzen() {
    try { history.replaceState(history.state, "", FF.adresse.voll(adresse(Z))); } catch (e) { /* file:// in manchen Browsern */ }
  }

  /* ───────── Zurück: vorherige Ansicht oder Unterseite ─────────
     Jeder Wechsel der Ansicht (bei der Planung auch des Themas) ist ein Schritt im Verlauf des Browsers. Zurück ändert nur
     den Ort; Land, Jahr und Einstellungen bleiben. Änderungen nimmt „Rückgängig“ zurück, siehe unten. */
  const ortVon = (z) => [z.ansicht, z.pl ? z.pl.t : null, z.pl ? z.pl.f : null];
  const ortText = (z) => (z.ansicht !== "planung" ? z.ansicht : ["planung", z.pl.t, z.pl.t === "folgekosten" ? z.pl.f : ""].join("/"));
  function setzeOrt(z, o) {
    if (ANSICHTEN.some((a) => a[0] === o[0])) z.ansicht = o[0];
    if (o[1]) z.pl = Object.assign({}, z.pl, { t: o[1], f: o[2] });
    return z;
  }
  let hier = null;
  const schritt = () => (history.state && history.state.n) || 0;
  function ortMerken() {
    const text = ortText(Z), stand = { n: schritt() + (hier === null || hier === text ? 0 : 1), ort: ortVon(Z) };
    try {
      if (hier === null || hier === text) history.replaceState(stand, "");
      else {
        try { history.pushState(stand, "", FF.adresse.voll(adresse(Z))); } catch (e) { history.pushState(stand, ""); }
      }
    } catch (e) { /* ohne Verlauf (eingebettet) bleibt der Knopf gesperrt */ }
    hier = text;
    $("b-zurueck").disabled = schritt() <= 0;
  }
  window.addEventListener("popstate", (ev) => {
    if (!ev.state || !ev.state.ort) return; // von Hand geänderte Adresse: siehe hashchange
    Z = pruefeZustand(setzeOrt(Object.assign({}, Z), ev.state.ort));
    hier = ortText(Z);
    adresseSetzen();
    detail = null;
    alles(false);
    FF.rahmen.roller().scrollTo(0, 0);
  });

  /* ───────── Zurücksetzen und Neustart ───────── */
  /* Die gezeigte Ansicht im Ausgangszustand; Land, Bereich, Design, Sprache und andere Ansichten bleiben */
  function ausgangslage() {
    const s = pruefeZustand({}), z = Object.assign({}, Z), nimm = (...felder) => { for (const f of felder) z[f] = s[f]; };
    if (["fluss", "zeit", "ueberleitung", "kette"].includes(Z.ansicht)) nimm("jahr", "jahrAuto", "vgl", "einheit", "preise");
    if (Z.ansicht === "fluss" || Z.ansicht === "zeit") {
      z.kette = Object.assign({}, Z.kette, verbunden() ? s.kette : { [Z.bereich]: s.kette[Z.bereich] });
      z.sicht = Object.assign({}, Z.sicht);
      for (const ds of aktiveDs()) z.sicht[ds.id] = standardSicht(ds);
    }
    if (Z.ansicht === "fluss") nimm("faerbung", "zwischen", "intern", "schwelle", "festerMassstab", "tabelle");
    if (Z.ansicht === "zeit") { nimm("von", "bis"); z.zeitDim = Object.assign({}, Z.zeitDim); delete z.zeitDim[Z.bereich]; }
    if (Z.ansicht === "kette") nimm("gk");
    if (Z.ansicht === "umwelt") nimm("um");
    if (Z.ansicht === "welt") nimm("welt");
    if (Z.ansicht === "laender") nimm("lv");
    if (Z.ansicht === "planung") z.pl = FF.planung.pruefe({ t: Z.pl.t, f: Z.pl.f });
    if (Z.ansicht === "szenarien") { z.sz = Object.assign({}, Z.sz); delete z.sz[Z.land]; }
    return z;
  }
  function weichtAb() {
    const z = ausgangslage(), ohne = (x) => { const c = Object.assign({}, x); delete c.sicht; return kern(c); };
    return ohne(z) !== ohne(Z) || (Z.ansicht === "fluss" && aktiveDs().some((ds) => FF.sankey.verschoben(ds.id)))
      || aktiveDs().some((ds) => JSON.stringify(normalSicht(ds, z.sicht[ds.id] || standardSicht(ds))) !== JSON.stringify(normalSicht(ds, sicht(ds))));
  }
  function zuruecksetzen() {
    for (const ds of aktiveDs()) if (FF.sankey.verschoben(ds.id)) FF.sankey.ordne(ds.id);
    FF.sankey.kameraZurueck();
    Z = ausgangslage();
    auswahl.clear();
    detail = null;
    alles();
    melde(t("Ansicht zurückgesetzt"), true);
  }
  /* Neustart lädt alles neu und beginnt mit der Startansicht. „ganz“ vergisst auch Design, Sprache und Fensteraufteilung.
     Der Stand davor bleibt für diesen einen Neustart greifbar (sessionStorage), damit ein Fehlklick nichts kostet. */
  const VORHER = "fiscalflow.vorher";
  let endet = false;
  function neustart(ganz) {
    endet = true;
    clearTimeout(speicherTimer);
    const rest = {};
    if (!ganz) for (const k of ["thema", "simFarbe", "sprache", "details", "legende"]) rest[k] = Z[k];
    try {
      sessionStorage.setItem(VORHER, JSON.stringify({ z: Z, sim: sessionStorage.getItem("fiscalflow.sim.v1") }));
      sessionStorage.removeItem("fiscalflow.sim.v1");
      localStorage.removeItem(SPEICHER_ALT);
      if (ganz) localStorage.removeItem(SPEICHER); else localStorage.setItem(SPEICHER, JSON.stringify(rest));
    } catch (e) { /* gesperrter Speicher: Der Neustart beginnt trotzdem von vorn */ }
    try { history.replaceState(null, "", FF.adresse.voll(ganz ? "en" : Z.sprache)); } catch (e) { /* file:// */ }
    location.reload();
  }
  function nachNeustart() {
    let alt = null;
    try { alt = JSON.parse(sessionStorage.getItem(VORHER) || "null"); sessionStorage.removeItem(VORHER); } catch (e) { alt = null; }
    if (!alt || !alt.z) return;
    melde(t("App neu gestartet: {land}, {jahr}.", { land: landName(Z.land), jahr: Z.jahr }), false, { text: t("Vorherigen Stand holen"), ic: "undo", fn: () => {
      if (alt.sim) FF.sim.lade(alt.sim);
      Z = pruefeZustand(alt.z);
      alles(false);
    } });
  }

  /* ───────── Datensätze und Ketten ───────── */
  const dsVon = (land, bereich) => P.datensaetze.find((d) => d.land === land && d.bereich === bereich);
  const NUR_AT_DE = ["szenarien"];
  const mitNationalenQuellen = () => Z.land === "AT" || Z.land === "DE";
  const verbunden = () => !!Z.kombi && Z.ansicht === "fluss";
  function aktiveDs() {
    return (verbunden() ? FF.verbund.teile(Z.land, Z.kombi) : [dsVon(Z.land, Z.bereich)]).map(inPreisen);
  }
  /* Real: dieselben Datensätze zu Preisen eines Jahres. Nur Flüsse und Verlauf; Quellen und Überleitungen bleiben nominal. */
  const realGilt = () => !!Z.preise && Z.einheit === "mrd" && (Z.ansicht === "fluss" || Z.ansicht === "zeit");
  const inPreisen = (ds) => (realGilt() ? FF.preise.real(ds, Z.preise) : ds);
  /* Datensätze, für die Gliederung, Ebenen und Suche gemeinsam gelten: verbunden nur der erste Teil */
  const leitDs = () => (verbunden() ? aktiveDs().slice(0, 1) : aktiveDs());
  const ketteFuer = (ds) => (ds.ketten.some((k) => k.id === Z.kette[ds.bereich]) ? Z.kette[ds.bereich] : ds.ketten[0].id);
  const simVon = (ds) => ds.simId || ds.id; // verbunden: dieselben Änderungen wie in der Staatsansicht
  function kettenListe() {
    const ds = leitDs();
    return ds[0].ketten.filter((k) => ds.every((d) => d.ketten.some((x) => x.id === k.id)));
  }
  function ketteId() {
    const liste = kettenListe();
    let id = Z.kette[Z.bereich];
    if (!liste.some((k) => k.id === id)) id = liste[0].id;
    return id;
  }
  function modellZustand(ds, amtlich) {
    const s = sicht(ds);
    return { offen: s.offen, versteckt: s.versteckt, gruppen: s.gruppen, aus: s.aus, fokus: s.fokus, zwischen: Z.zwischen, intern: Z.intern, schwelle: Z.schwelle,
      sim: amtlich ? null : simMit(ds) };
  }
  /* Szenarien neben dem Diagramm: ihre Prozentregler wirken zusätzlich zu den eigenen Änderungen je Position */
  const szenarioFaktoren = (ds) => (Z.szp && Z.ansicht === "fluss" && mitNationalenQuellen() && /-staat$/.test(simVon(ds)) ? FF.szenarien.faktoren(Z.sz[ds.land]) : {});
  function simMit(ds) {
    const eigene = FF.sim.fuer(simVon(ds)), dazu = Object.entries(szenarioFaktoren(ds));
    if (!dazu.length) return eigene;
    const alle = Object.assign({}, eigene);
    for (const [k, f] of dazu) alle[k] = (alle[k] || 1) * f;
    return alle;
  }

  /* ───────── Steuerleiste ───────── */
  /* Segmentschalter: wird nur neu aufgebaut, wenn sich die Optionen ändern – sonst bleibt der Fokus erhalten */
  function segment(ziel, optionen, wert, beiWahl, kurz) {
    const sig = optionen.map((o) => o.join("~")).join("|");
    ziel._wahl = beiWahl;
    if (ziel.dataset.sig !== sig) {
      ziel.dataset.sig = sig;
      ziel.replaceChildren();
      for (const [v, titel, text, ic] of optionen) {
        const b = h("button", "seg-b", null, ziel);
        b.type = "button";
        b.dataset.v = v;
        b.setAttribute("role", "radio");
        if (ic) b.appendChild(FF.icon(ic));
        h("span", "seg-t", text || titel, b);
        if (text && text !== titel) { b.title = titel; b.setAttribute("aria-label", titel); }
        b.addEventListener("click", () => ziel._wahl(v));
        b.addEventListener("keydown", (ev) => {
          const i = optionen.findIndex((o) => o[0] === v);
          let n = null;
          if (ev.key === "ArrowRight" || ev.key === "ArrowDown") n = optionen[(i + 1) % optionen.length];
          if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") n = optionen[(i - 1 + optionen.length) % optionen.length];
          if (ev.key === "Home") n = optionen[0];
          if (ev.key === "End") n = optionen[optionen.length - 1];
          if (n && b.getAttribute("role") === "checkbox") { ev.preventDefault(); ziel.querySelector(`[data-v="${n[0]}"]`).focus(); return; }
          if (n) { ev.preventDefault(); ziel._wahl(n[0]); const x = ziel.querySelector(`[data-v="${n[0]}"]`); if (x) x.focus(); }
        });
      }
    }
    for (const b of ziel.children) {
      const an = b.dataset.v === wert;
      b.setAttribute("aria-checked", String(an));
      b.tabIndex = an ? 0 : -1;
    }
    if (kurz) ziel.classList.add("kurz");
  }
  function waehleBereich(v) {
    if (verbunden()) {
      const neu = Z.kombi.includes(v) ? Z.kombi.filter((x) => x !== v) : FF.verbund.pruefe(Z.kombi.concat([v]));
      Z.kombi = FF.verbund.pruefe(neu);
      Z.bereich = Z.kombi ? (Z.kombi.includes("staat") ? "staat" : Z.kombi[0]) : neu[0];
    } else { Z.bereich = v; Z.kombi = null; }
    auswahl.clear();
    detail = null;
    alles();
  }
  function umschaltenKombi() {
    Z.kombi = Z.kombi ? null : FF.verbund.BEREICHE.slice();
    if (Z.kombi) Z.bereich = "staat";
    Z.tabelle = false;
    auswahl.clear();
    detail = null;
    alles();
  }
  function optionen(sel, liste, wert) {
    sel.replaceChildren();
    for (const [v, t] of liste) {
      const o = h("option", null, t, sel);
      o.value = v;
      if (v === wert) o.selected = true;
    }
  }
  /* Jahre, für die die gezeigte Gliederung Werte hat: je Stufenpaar irgendeine Tabelle, über alle Paare zugleich.
     „irgend“ genügt für die Auswahl, „alle“ (Voreinstellung) verlangt jedes Paar vollständig. */
  function jahreMitDaten(ketteId) {
    if (Z.ansicht === "ueberleitung") return J.filter((_, i) => (P.ueberleitungen || []).some((u) => u.land === Z.land && u.schritte.some((s) => s.werte[i] != null)));
    const je = aktiveDs().map((ds) => {
      if (Z.ansicht !== "fluss") return J.filter((j) => ds.fakten.some((f) => f.jahre.includes(j)));
      const k = ds.ketten.find((x) => x.id === (ketteId || ketteFuer(ds))) || ds.ketten[0];
      const paare = k.dims.slice(1).map((d, i) => [k.dims[i], d]);
      const jahre = paare.map(([a, b]) => ds.fakten.filter((f) => f.dims.includes(a) && f.dims.includes(b)))
        .filter((fs) => fs.length).map((fs) => J.filter((j) => fs.some((f) => f.jahre.includes(j))));
      return J.filter((j) => jahre.every((x) => x.includes(j)));
    });
    return J.filter((j) => je.some((x) => x.includes(j)));
  }
  /* Ansichten über mehrere Bereiche: Jahre, in denen möglichst alle Teile Werte haben (Sozialschutz und Aufgabenbereiche erscheinen später) */
  function volleJahre(mit) {
    const teile = Z.ansicht === "ueberleitung" ? (P.ueberleitungen || []).filter((u) => u.land === Z.land).map((u) => (j) => u.schritte.some((s) => s.werte[J.indexOf(j)] != null))
      : Z.ansicht === "kette" ? [["staat", "cofog"], ["sozial", null]].map(([b, dim]) => { const ds = dsVon(Z.land, b); return (j) => ds.fakten.some((f) => (!dim || f.dims.includes(dim)) && f.jahre.includes(j)); })
        : [];
    // Unter den jüngsten Jahren das mit den meisten Teilen; ältere Lücken sollen die Ansicht nicht weit zurückwerfen
    const n = (j) => teile.filter((x) => x(j)).length, nah = mit.slice(-4), beste = Math.max(...nah.map(n));
    return nah.filter((j) => n(j) === beste);
  }
  /* Ohne eigene Wahl gilt das neueste Jahr, das alle gezeigten Teile vollständig haben; eine Wahl ohne Daten wird ersetzt */
  function jahrPruefen() {
    let mit = jahreMitDaten();
    if (!Z.jahrAuto && !mit.includes(Z.jahr)) {
      // Ältere Jahre gibt es oft nur in einer gröberen Gliederung: dorthin wechseln und es sagen
      const k = Z.ansicht === "fluss" && !verbunden() ? kettenListe().find((x) => jahreMitDaten(x.id).includes(Z.jahr)) : null;
      if (k) {
        Z.kette[Z.bereich] = k.id;
        mit = jahreMitDaten();
        melde(t("{jahr} gibt es nur in der Gliederung „{name}“.", { jahr: Z.jahr, name: k.name }), true);
      }
    }
    if (mit.length && (Z.jahrAuto || !mit.includes(Z.jahr))) Z.jahr = volleJahre(mit).pop();
    if (Z.vgl === Z.jahr || (Z.vgl && !mit.includes(Z.vgl))) Z.vgl = null;
  }
  /* Alle Jahre, die sich zeigen lassen – notfalls in einer anderen Gliederung */
  function jahreWaehlbar() {
    if (Z.ansicht !== "fluss" || verbunden()) return jahreMitDaten();
    const alleJ = new Set(kettenListe().flatMap((k) => jahreMitDaten(k.id)));
    return J.filter((j) => alleJ.has(j));
  }
  function setzeJahr(j) { Z.jahr = j; Z.jahrAuto = false; alles(true); }
  /* Eine Länderwahl für alle Ansichten. Die Karte kennt weitere Länder; sie stehen dort in einer zweiten Gruppe. */
  function landWahl() {
    const w = $("w-land"), fremd = Z.ansicht === "welt" ? FF.welt.nurKarte() : [];
    optionen(w, laenderListe(), Z.land);
    if (!fremd.length) return;
    const g = h("optgroup"), k = h("optgroup");
    g.label = t("in allen Ansichten");
    k.label = t("nur auf der Karte");
    g.append(...w.children);
    for (const [iso, name] of fremd) h("option", null, name, k).value = NUR_KARTE + iso;
    w.append(g, k);
    const d = Z.welt.d;
    w.value = d && !FF.welt.land(d) ? NUR_KARTE + d : Z.land;
  }
  const NUR_KARTE = "karte:";
  function waehleLand(wahl) {
    if (wahl.startsWith(NUR_KARTE)) Z.welt.d = wahl.slice(NUR_KARTE.length);
    else {
      Z.land = wahl;
      // Auf der Karte öffnet eine Wahl die Angaben zum Land; sonst folgt sie, falls dort schon ein Land offen ist
      if (Z.ansicht === "welt" || Z.welt.d) Z.welt.d = FF.welt.iso(wahl);
    }
    auswahl.clear();
    detail = null;
    alles();
  }
  function steuerleiste() {
    landWahl();
    for (const id of ["s-bereich"]) {
      segment($(id), uebersetzt(BEREICHE), Z.bereich, waehleBereich);
      for (const b of $(id).children) {
        const an = verbunden() ? Z.kombi.includes(b.dataset.v) : b.dataset.v === Z.bereich;
        b.setAttribute("role", verbunden() ? "checkbox" : "radio");
        b.setAttribute("aria-checked", String(an));
        if (verbunden()) b.tabIndex = 0;
      }
      $(id).setAttribute("role", verbunden() ? "group" : "radiogroup");
    }
    for (const b of [$("b-kombi")]) {
      b.hidden = Z.ansicht !== "fluss";
      b.setAttribute("aria-pressed", String(!!Z.kombi));
      const titel = t(Z.kombi ? "Wieder nur einen Bereich zeigen" : "Bereiche verbinden: mehrere gemeinsam zeigen");
      b.title = titel;
      b.setAttribute("aria-label", titel);
    }
    segment($("s-ansicht"), uebersetzt(ANSICHTEN), Z.ansicht, (v) => { Z.ansicht = v; alles(); });
    // Schmale Fenster: Die Ansichtsleiste rollt seitlich; der gewählte Reiter bleibt sichtbar
    requestAnimationFrame(() => {
      const leiste = $("s-ansicht"), an = leiste.querySelector('[aria-checked="true"]');
      if (!an || leiste.scrollWidth <= leiste.clientWidth) return;
      const l = leiste.getBoundingClientRect(), a = an.getBoundingClientRect();
      if (a.right > l.right) leiste.scrollLeft += a.right - l.right + 4;
      else if (a.left < l.left) leiste.scrollLeft -= l.left - a.left + 4;
    });
    const mit = jahreMitDaten(), waehlbar = jahreWaehlbar();
    const wj = $("w-jahr"), stelle = waehlbar.indexOf(Z.jahr);
    wj.replaceChildren();
    const gruppe = (liste, name) => {
      if (!liste.length) return;
      const g = name ? h("optgroup", null, null, wj) : wj;
      if (name) g.label = name;
      for (const j of [...liste].reverse()) { const o = h("option", null, j, g); o.value = j; o.selected = j === Z.jahr; }
    };
    const andere = waehlbar.filter((j) => !mit.includes(j));
    gruppe(mit, andere.length ? t("diese Gliederung") : null);
    gruppe(andere, t("gröbere Gliederung"));
    $("b-jahr-zurueck").disabled = stelle <= 0;
    $("b-jahr-vor").disabled = stelle < 0 || stelle >= waehlbar.length - 1;
    optionen($("w-kette"), kettenListe().map((k) => [k.id, k.name]), ketteId());
    optionen($("w-vgl"), [["", t("keines")]].concat(mit.filter((j) => j !== Z.jahr).reverse().map((j) => [j, j])), Z.vgl || "");
    // Überleitungen verbinden alle Bereiche: Bereich, Gliederung und „% der Summe“ haben dort keine Bedeutung
    const ueb = Z.ansicht === "ueberleitung";
    for (const b of $("s-bereich").children) b.disabled = ueb;
    $("s-bereich").title = ueb ? t("Überleitungen verbinden alle drei Bereiche") : "";
    // Szenarien rechnen den Staatshaushalt eines festen Basisjahrs
    const sz = Z.ansicht === "szenarien";
    if (sz) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Szenarien rechnen den Staatshaushalt");
    }
    // Der Weltvergleich hat eigene Auswahlfelder
    const welt = Z.ansicht === "welt";
    if (welt) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Der Weltvergleich hat eigene Auswahlfelder");
    }
    // Die Gesamtkette umfasst alle Bereiche eines Landes
    const gesamt = Z.ansicht === "kette";
    if (gesamt) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Die Kette umfasst alle Bereiche");
    }
    // Die Klimaansicht hat eigene Auswahlfelder; nur das Land gilt von oben
    const klima = Z.ansicht === "umwelt", planung = Z.ansicht === "planung";
    if (planung) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Die Planung umfasst alle Bereiche");
    }
    if (klima) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Die Klimaansicht hat eigene Auswahlfelder");
    }
    const laender = Z.ansicht === "laender";
    if (laender) {
      for (const b of $("s-bereich").children) b.disabled = true;
      $("s-bereich").title = t("Der Vergleich umfasst alle Bereiche");
    }
    const eigeneFelder = laender || Z.ansicht === "quellen" || sz || welt || gesamt || klima || planung;
    $("f-kette").hidden = ueb || eigeneFelder;
    for (const id of ["f-jahr", "f-vgl", "f-einheit"]) $(id).hidden = eigeneFelder;
    // Nur zeigen, was in dieser Ansicht wirkt: vollständig ausgegraute Auswahlen kosten sonst Platz
    $("s-bereich").hidden = [...$("s-bereich").children].every((b) => b.disabled);
    $("b-kombi").hidden = $("s-bereich").hidden;
    $("w-einheit").querySelector('[value="anteil"]').disabled = ueb;
    for (const o of $("w-einheit").querySelectorAll('[value^="mrd:"]')) o.disabled = ueb;
    $("w-einheit").value = ueb ? uebEinheit() : Z.einheit + (Z.preise ? ":" + Z.preise : "");
    $("w-faerbung").value = Z.faerbung;
    $("f-faerbung").hidden = Z.ansicht !== "fluss";
    $("b-tabelle").setAttribute("aria-pressed", String(Z.tabelle));
    zoomAnzeige();
    themaKnopf();
    verlaufKnoepfe();
    schalterKnoepfe();
  }
  /* Details und Legende: unabhängig voneinander ein- und ausblendbar */
  function schalterKnoepfe() {
    document.body.classList.toggle("ohne-details", !Z.details);
    document.body.classList.toggle("ohne-legende", !Z.legende);
    const d = $("b-details");
    d.setAttribute("aria-pressed", String(Z.details));
    d.title = Z.details ? t("Detailbereich ausblenden (D)") : t("Detailbereich einblenden (D)") + (detail ? " – " + t("eine Auswahl ist vorhanden") : "");
    d.classList.toggle("hat-inhalt", !Z.details && !!detail);
    const l = $("b-legende");
    l.setAttribute("aria-pressed", String(Z.legende));
    l.title = t(Z.legende ? "Legende ausblenden (L)" : "Legende einblenden (L)");
  }
  function umschaltenDetails(an) {
    Z.details = an == null ? !Z.details : an;
    schalterKnoepfe();
    zeigeDetail(false);
    if (vollbild) neuZeichnen();
    speichere();
  }
  function umschaltenLegende() {
    Z.legende = !Z.legende;
    schalterKnoepfe();
    if (vollbild) neuZeichnen();
    speichere();
  }
  function neuZeichnen() {
    if (Z.ansicht !== "fluss") return;
    for (const hh of document.querySelectorAll("#diagramme .huelle")) hh._geom = null;
    zeichneAlle(false);
  }

  /* ───────── Vollbild ───────── */
  let vollbild = false;
  function setzeVollbild(an) {
    if (an === vollbild) return;
    vollbild = an;
    tooltip.weg();
    document.body.classList.toggle("vollbild", an);
    const b = $("b-vollbild");
    b.setAttribute("aria-pressed", String(an));
    b.replaceChildren(FF.icon(an ? "vollbild-aus" : "vollbild"), h("span", null, t(an ? "Beenden" : "Vollbild")));
    b.title = t(an ? "Vollbild beenden (Esc oder F)" : "Vollbild öffnen (F)");
    b.setAttribute("aria-label", t(an ? "Vollbild beenden" : "Vollbild"));
    // Echtes Vollbild des Browsers, wo erlaubt. In eingebetteten Vorschauen ist es oft gesperrt –
    // die Darstellung füllt dann trotzdem das ganze Fenster.
    try {
      const d = document;
      if (an && !d.fullscreenElement && d.fullscreenEnabled && d.documentElement.requestFullscreen) {
        const p = d.documentElement.requestFullscreen({ navigationUI: "hide" });
        if (p && p.catch) p.catch(() => {});
      }
      if (!an && d.fullscreenElement && d.exitFullscreen) { const p = d.exitFullscreen(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) { /* nicht unterstützt */ }
    document.body.classList.remove("pos-offen");
    vollbildKlassen();
    FF.band.ordneAktionen(an);
    FF.rahmen.schalter();
    requestAnimationFrame(() => { if (Z.ansicht === "fluss") { neuZeichnen(); zeigeDetail(false); } else window.dispatchEvent(new Event("resize")); b.focus({ preventScroll: true }); });
  }
  /* Im Vollbild liegt die Diagrammfläche unter der Navigationsleiste */
  function vollbildKlassen() {
    document.body.classList.toggle("vb-fluss", Z.ansicht === "fluss");
    if (!vollbild) wahlZeigen(false);
    if (!vollbild) return;
    const nav = document.querySelector(".ansichten");
    document.documentElement.style.setProperty("--vb-nav", nav.offsetHeight + "px");
    // Mit Menüband bleibt alles darüber stehen: Das Diagramm beginnt unter der Ansichtsleiste
    document.documentElement.style.setProperty("--vb-oben", (document.body.classList.contains("band-an") ? document.querySelector(".band") : nav).getBoundingClientRect().bottom.toFixed(2) + "px");
  }
  /* Im Vollbild liegt die Auswahl (Land, Bereich, Jahr …) hinter einem Knopf, damit das Diagramm den Platz bekommt */
  function wahlZeigen(offen) {
    document.body.classList.toggle("auswahl-offen", offen);
    $("b-auswahl").setAttribute("aria-expanded", String(offen));
  }
  function istDunkel() {
    return Z.thema ? Z.thema === "dunkel" : matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function themaKnopf() {
    const b = $("b-thema");
    const dunkel = istDunkel();
    const text = t(dunkel ? "Helles Design einschalten" : "Dunkles Design einschalten");
    b.setAttribute("aria-checked", String(dunkel));
    b.title = text;
    b.setAttribute("aria-label", text);
    document.querySelector('meta[name="color-scheme"]').content = dunkel ? "dark" : "light";
  }

  /* ───────── Rückgängig / Wiederholen ───────── */
  const verlauf = { liste: [], i: -1, still: false };
  const kern = (z) => { const c = Object.assign({}, z); delete c.thema; delete c.simFarbe; delete c.sprache; delete c.zoom; delete c.details; delete c.legende;
    // Der Ort gehört zu „Zurück“, ein selbst gewähltes Jahr zählt, das automatisch neueste nicht
    delete c.ansicht;
    if (c.pl) { c.pl = Object.assign({}, c.pl); delete c.pl.t; delete c.pl.f; }
    if (c.jahrAuto) delete c.jahr;
    return JSON.stringify(c); };
  function merke() {
    if (verlauf.still) return;
    const s = kern(Z);
    if (verlauf.i >= 0 && verlauf.liste[verlauf.i].s === s) return;
    verlauf.liste = verlauf.liste.slice(0, verlauf.i + 1);
    verlauf.liste.push({ s, ort: ortVon(Z) });
    if (verlauf.liste.length > 80) verlauf.liste.shift();
    verlauf.i = verlauf.liste.length - 1;
    verlaufKnoepfe();
  }
  function springe(d) {
    const n = verlauf.i + d;
    if (n < 0 || n >= verlauf.liste.length) return false;
    // Dorthin, wo die Änderung sichtbar ist, auch wenn inzwischen eine andere Ansicht offen ist
    const ort = verlauf.liste[Math.max(n, verlauf.i)].ort;
    verlauf.i = n;
    const thema = Z.thema, sprache = Z.sprache, zoom = Z.zoom, details = Z.details, legende = Z.legende;
    Z = pruefeZustand(setzeOrt(JSON.parse(verlauf.liste[n].s), ort));
    Z.thema = thema; Z.sprache = sprache; Z.zoom = zoom; Z.details = details; Z.legende = legende;
    auswahl.clear();
    detail = null;
    verlauf.still = true;
    alles(true);
    verlauf.still = false;
    return true;
  }
  function verlaufKnoepfe() {
    $("b-rueck").disabled = verlauf.i <= 0;
    $("b-vor").disabled = verlauf.i >= verlauf.liste.length - 1;
  }

  /* ───────── Rückmeldungen ───────── */
  let meldungTimer = null;
  function melde(text, rueck, aktion) {
    const m = $("meldung");
    m.replaceChildren();
    h("span", null, text, m);
    if (aktion) {
      const b = h("button", "btn klein-btn", null, m);
      b.type = "button";
      if (aktion.ic) b.appendChild(FF.icon(aktion.ic));
      b.appendChild(document.createTextNode(aktion.text));
      b.addEventListener("click", () => { aktion.fn(); m.classList.remove("an"); });
    } else if (rueck) {
      const b = h("button", "btn klein-btn", null, m);
      b.type = "button";
      b.append(FF.icon("undo"), document.createTextNode(t("Rückgängig")));
      b.addEventListener("click", () => { springe(-1); m.classList.remove("an"); });
    }
    m.classList.add("an");
    clearTimeout(meldungTimer);
    meldungTimer = setTimeout(() => m.classList.remove("an"), rueck || aktion ? 5200 : 2400);
  }

  /* ───────── Ebenen und Filter ───────── */
  function ebenenPanel() {
    const ziel = $("ebenen");
    ziel.replaceChildren();
    const ds = aktiveDs()[0];
    const kette = ds.ketten.find((k) => k.id === ketteId());
    const V = FF.modell.vorbereiten(ds);
    const s = sicht(ds);
    const box = h("div", "ebenen-stufen", null, ziel);
    h("div", "ebenen-titel", t("Gliederungstiefe je Stufe"), box);
    const raster = h("div", "stufen-raster", null, box);
    raster.setAttribute("role", "group");
    raster.setAttribute("aria-label", t("Gliederungstiefe je Stufe"));
    kette.dims.forEach((d, i) => {
      const D = V.dims[d];
      const kurz = ds.dims[d].kurz;
      const { max, voll, tiefe } = tiefen(ds, d);
      const zeile = h("div", "stufe", null, raster);
      h("span", "stufe-n", kurz, zeile).title = ds.dims[d].name;
      const grp = h("span", "stufe-k", null, zeile);
      if (max) {
        const knopf = (ic, titel, aus, ziel2) => {
          const b = h("button", "btn icon", null, grp);
          b.type = "button";
          b.appendChild(FF.icon(ic));
          b.title = titel;
          b.setAttribute("aria-label", titel);
          b.disabled = aus;
          b.addEventListener("click", () => setzeTiefe(d, ziel2));
        };
        knopf("minus", t("{stufe}: eine Ebene weniger", { stufe: kurz }), tiefe <= 0, tiefe > voll ? voll : voll - 1);
        const w = h("span", "stufe-w", t("{a} von {n}", { a: tiefe > voll ? `${voll + 1}–${tiefe + 1}` : voll + 1, n: max + 1 }), grp);
        w.title = tiefe > voll ? t("Teilweise aufgeklappt: Ebene {a} überall, einzelne Positionen bis Ebene {b}", { a: voll + 1, b: tiefe + 1 }) : t("Ebene {a} von {n}", { a: voll + 1, n: max + 1 });
        knopf("plus", t("{stufe}: eine Ebene mehr", { stufe: kurz }), voll >= max, voll + 1);
      } else h("span", "stufe-einzel", t("eine Ebene"), grp);
      if (i > 0 && i < kette.dims.length - 1) {
        const an = !s.aus.includes(d);
        const rest = kette.dims.filter((x) => x === d || !s.aus.includes(x));
        const ix = rest.indexOf(d);
        const moeglich = leitDs().every((x) => FF.modell.hatPaar(x, rest[ix - 1], rest[ix + 1], Z.jahr));
        const lab = h("label", "schalter", null, zeile);
        const cb = h("input", null, null, lab);
        cb.type = "checkbox";
        cb.checked = an;
        cb.disabled = an && !moeglich;
        cb.addEventListener("change", () => {
          for (const x of leitDs()) {
            const sx = sicht(x);
            sx.aus = cb.checked ? sx.aus.filter((y) => y !== d) : sx.aus.concat([d]);
          }
          alles();
        });
        h("span", null, t("anzeigen"), lab);
        cb.setAttribute("aria-label", t("Stufe „{stufe}“ anzeigen", { stufe: kurz }));
        lab.title = cb.disabled ? t("Nicht ausblendbar: Für die angrenzenden Stufen gibt es keine gemeinsame Tabelle.") : t("Stufe „{stufe}“ ein- oder ausblenden", { stufe: ds.dims[d].name });
        lab.classList.toggle("aus", cb.disabled);
      }
    });
    const opt = h("div", "ebenen-optionen", null, ziel);
    const schalter = (key, text, titel) => {
      const lab = h("label", "schalter", null, opt);
      const cb = h("input", null, null, lab);
      cb.type = "checkbox";
      cb.checked = Z[key];
      cb.addEventListener("change", () => { Z[key] = cb.checked; alles(); });
      h("span", null, t(text), lab);
      if (titel) lab.title = t(titel);
    };
    schalter("zwischen", "Zwischenebenen zeigen", "Aufgeklappte Knoten bleiben als Sammelknoten stehen");
    schalter("intern", "Interne Zahlungen zeigen", "Zahlungen zwischen Systemen (nicht additiv)");
    schalter("festerMassstab", "Fester Maßstab über die Jahre", "Balkenhöhen bleiben zwischen den Jahren vergleichbar");
    const lab = h("label", "feld", null, opt);
    h("span", null, t("Kleine Positionen bündeln"), lab);
    const sel = h("select", null, null, lab);
    optionen(sel, [["0", t("nein")]].concat([["0.005", FF.fmt.prozent(0.5)], ["0.01", FF.fmt.prozentGanz(1)], ["0.02", FF.fmt.prozentGanz(2)], ["0.05", FF.fmt.prozentGanz(5)]].map(([v, p]) => [v, t("unter {p}", { p })])), String(Z.schwelle));
    sel.addEventListener("change", () => { Z.schwelle = +sel.value; alles(); });
  }
  /* Wie tief eine Stufe aufgeklappt ist: voll = überall, tiefe = tiefste Ebene, die irgendwo offen ist */
  function tiefen(ds, d) {
    const D = FF.modell.vorbereiten(ds).dims[d];
    if (!D) return null;
    const offenListe = sicht(ds).offen[d] || [];
    const aufklappbar = [...D.map.values()].filter((k) => D.kinder.has(k.id));
    const max = Math.max(0, ...aufklappbar.map((k) => k.tiefe + 1));
    const offen = new Set(offenListe);
    let voll = 0;
    while (voll < max && aufklappbar.filter((k) => k.tiefe === voll).every((k) => offen.has(k.id))) voll++;
    return { max, voll, tiefe: Math.max(0, ...offenListe.map((id) => D.map.get(id).tiefe + 1)) };
  }
  function setzeTiefe(d, t) {
    for (const ds of leitDs()) {
      const D = FF.modell.vorbereiten(ds).dims[d];
      if (!D) continue;
      sicht(ds).offen[d] = [...D.map.values()].filter((k) => D.kinder.has(k.id) && k.tiefe < t).map((k) => k.id);
    }
    alles();
  }

  /* ───────── Zustandschips (Fokus, ausgeblendet, Gruppen) ───────── */
  function zustandChips() {
    const ziel = $("zustand");
    ziel.replaceChildren();
    for (const ds of aktiveDs()) {
      const s = sicht(ds);
      const V = FF.modell.vorbereiten(ds);
      const chip = (text, titel, aktion, cls) => {
        const b = h("button", "chip" + (cls ? " " + cls : ""), null, ziel);
        b.type = "button";
        b.title = titel;
        b.setAttribute("aria-label", titel);
        h("span", null, text, b);
        b.appendChild(FF.icon("x", "x"));
        b.addEventListener("click", aktion);
      };
      const name = (d, id) => {
        const k = V.dims[d] && V.dims[d].map.get(id);
        if (k) return k.name;
        const g = (s.gruppen[d] || []).find((x) => x.id === id);
        return g ? g.name : id;
      };
      if (s.fokus) chip(t("Fokus: {name}", { name: name(s.fokus.dim, s.fokus.id) }), t("Fokus aufheben"), () => { sicht(ds).fokus = null; alles(); }, "an");
      for (const [d, ids] of Object.entries(s.versteckt)) for (const id of ids) {
        chip(t("ausgeblendet: {name}", { name: name(d, id) }), t("Wieder einblenden"), () => { const sx = sicht(ds); if (sx.versteckt[d]) sx.versteckt[d] = sx.versteckt[d].filter((y) => y !== id); alles(); });
      }
      for (const [d, gs] of Object.entries(s.gruppen)) for (const g of gs) {
        chip(t("Gruppe: {name}", { name: g.name }), t("Gruppe auftrennen"), () => { auftrennen(ds, d, g.id); });
      }
    }
    ziel.hidden = !ziel.children.length;
  }
  /* ───────── Auswahl und Zusammenführen ───────── */
  const auswahl = new Map(); // key "dsid|knotenKey" → {ds, k}
  function auswahlLeiste() {
    const ziel = $("auswahl");
    ziel.replaceChildren();
    if (!auswahl.size) { ziel.hidden = true; return; }
    ziel.hidden = false;
    const liste = [...auswahl.values()];
    const dims = new Set(liste.map((x) => x.ds.id + "|" + x.k.dim));
    h("span", null, t("{n} vorgemerkt: {namen}", { n: liste.length, namen: liste.map((x) => x.k.name).join(", ") }), ziel);
    const ok = dims.size === 1 && liste.length >= 2;
    const b = h("button", "btn primaer", t("Zusammenführen"), ziel);
    b.type = "button";
    b.disabled = !ok;
    b.title = t(ok ? "Vorgemerkte Knoten zu einer Gruppe zusammenführen" : "Mindestens zwei Knoten derselben Stufe und desselben Landes vormerken");
    b.setAttribute("aria-label", b.title);
    b.addEventListener("click", zusammenfuehren);
    b.prepend(FF.icon("merge"));
    const c = h("button", "btn", t("Auswahl leeren"), ziel);
    c.prepend(FF.icon("x"));
    c.type = "button";
    c.addEventListener("click", () => { auswahl.clear(); alles(); });
  }
  function zusammenfuehren() {
    const liste = [...auswahl.values()];
    const ds = liste[0].ds, d = liste[0].k.dim;
    const s = sicht(ds);
    const gruppen = s.gruppen[d] || (s.gruppen[d] = []);
    const m = [];
    for (const { k } of liste) {
      if (k.art === "gruppe") {
        const g = gruppen.find((x) => x.id === k.id);
        if (g) { m.push(...g.m); gruppen.splice(gruppen.indexOf(g), 1); }
      } else if (k.art === "auto") m.push(...k.mitglieder);
      else m.push(k.id);
    }
    // Mitglieder aus anderen Gruppen lösen
    for (const g of gruppen) g.m = g.m.filter((x) => !m.includes(x));
    s.gruppen[d] = gruppen.filter((g) => g.m.length >= 2);
    const namen = liste.map((x) => x.k.name.replace(/\s*\([^)]*\)\s*$/, ""));
    const name = namen.length <= 2 ? namen.join(" + ") : t("{name} + {n} weitere", { name: namen[0], n: namen.length - 1 });
    const id = "g" + Date.now().toString(36);
    s.gruppen[d].push({ id, name, m: [...new Set(m)] });
    auswahl.clear();
    detail = null;
    alles();
    melde(t("Zusammengeführt: {name}", { name }), true);
  }
  function auftrennen(ds, d, gid) {
    const s = sicht(ds);
    s.gruppen[d] = (s.gruppen[d] || []).filter((g) => g.id !== gid);
    if (s.versteckt[d]) s.versteckt[d] = s.versteckt[d].filter((x) => x !== gid);
    if (s.fokus && s.fokus.id === gid) s.fokus = null;
    detail = null;
    alles();
  }

  /* ───────── Aktionen auf Knoten ───────── */
  function umschalten(ds, k) {
    if (k.art === "gruppe") { auftrennen(ds, k.dim, k.id); return; }
    if (k.art === "saldo" || k.art === "auto") return;
    const D = FF.modell.vorbereiten(ds).dims[k.dim];
    if (D && D.map.has(k.id)) {
      const s = sicht(ds);
      const offen = new Set(s.offen[k.dim] || []);
      if (offen.has(k.id)) {
        // zuklappen samt Nachfahren
        for (const id of [...offen]) if (D.pfad(id).includes(k.id)) offen.delete(id);
      } else if (D.kinder.has(k.id)) offen.add(k.id);
      s.offen[k.dim] = [...offen];
    }
    alles();
  }
  function setzeFokus(ds, k) {
    sicht(ds).fokus = k ? { dim: k.dim, id: k.id } : null;
    alles();
  }
  /* Ausgeblendetes bleibt in Positionsliste und Legende an seinem Platz. Den Platz gibt der Graph ohne Ausblendungen vor. */
  let vollMerk = new Map();
  function vollGraph(ds) {
    const kid = verbunden() ? ketteFuer(ds) : ketteId(), z = Object.assign(modellZustand(ds), { versteckt: {} });
    if (!Object.values(sicht(ds).versteckt).flat().length) return graphen.find((g) => g.ds === ds) || null;
    const key = JSON.stringify([ds.id, kid, Z.jahr, z]);
    if (!vollMerk.has(key)) vollMerk = new Map([...vollMerk].slice(-3)).set(key, FF.modell.baue(ds, kid, Z.jahr, z));
    return vollMerk.get(key);
  }
  /* Einträge der Ausblendliste, die diese Position verdecken: sie selbst, eine Oberposition oder ihre Gruppe */
  function verdeckt(ds, d, id) {
    const s = sicht(ds), D = FF.modell.vorbereiten(ds).dims[d], pf = D && D.map.has(id) ? D.pfad(id) : [id];
    const gruppen = (s.gruppen[d] || []).filter((g) => g.id === id || g.m.some((m) => pf.includes(m))).map((g) => g.id);
    return (s.versteckt[d] || []).filter((x) => pf.includes(x) || gruppen.includes(x));
  }
  const teileVon = (k) => (k.art === "auto" ? k.mitglieder : [k.id]);
  const istAus = (ds, k) => teileVon(k).every((id) => verdeckt(ds, k.dim, id).length > 0);
  /** Wieder einblenden. War eine Oberposition ausgeblendet, bleiben ihre übrigen Teile ausgeblendet. */
  function einblenden(ds, k) {
    const s = sicht(ds), d = k.dim, D = FF.modell.vorbereiten(ds).dims[d], g = vollGraph(ds);
    const treffer = new Set(teileVon(k).flatMap((id) => verdeckt(ds, d, id)));
    const eigene = new Set(teileVon(k));
    const rest = [...treffer].filter((x) => !eigene.has(x)).flatMap((x) => (g ? g.knoten : []).filter((n) => n.dim === d && n.key !== k.key && n.art !== "zwischen" && D.map.has(n.id) && n.id !== x && D.pfad(n.id).includes(x)).map((n) => n.id));
    s.versteckt[d] = [...new Set((s.versteckt[d] || []).filter((x) => !treffer.has(x)).concat(rest))];
    detail = null;
    alles();
  }
  /** Ganze Kategorien der Legende (oberste Ebene) aus- oder einblenden */
  function kategorieUmschalten(ds, d, ids, aus) {
    const s = sicht(ds), D = FF.modell.vorbereiten(ds).dims[d];
    const drin = (x) => D.map.has(x) && ids.includes(D.pfad(x)[0]);
    const gruppen = new Set((s.gruppen[d] || []).filter((g) => g.m.some(drin)).map((g) => g.id));
    s.versteckt[d] = (s.versteckt[d] || []).filter((x) => !drin(x) && !gruppen.has(x)).concat(aus ? ids : []);
    detail = null;
    alles();
  }
  /** Zustand einer Kategorie: ausgeblendet, wenn keine ihrer Positionen mehr zu sehen ist */
  function kategorieAus(ds, d, id) {
    const g = vollGraph(ds), D = FF.modell.vorbereiten(ds).dims[d];
    if (verdeckt(ds, d, id).length) return true;
    const teile = (g ? g.knoten : []).filter((k) => k.dim === d && D.map.has(k.id) && k.art !== "zwischen" && D.pfad(k.id)[0] === id);
    return teile.length > 0 && teile.every((k) => istAus(ds, k));
  }
  const kategorieAusReihen = (ds, d, id) => verdeckt(ds, d, id).length > 0;
  function ausblenden(ds, k) {
    const s = sicht(ds);
    s.versteckt[k.dim] = [...new Set((s.versteckt[k.dim] || []).concat(teileVon(k)))];
    detail = null;
    alles();
    melde(t("Ausgeblendet: {name}", { name: k.name }), true);
  }

  function auswahlUmschalten(ds, k) {
    const key = ds.id + "|" + k.key;
    if (auswahl.has(key)) auswahl.delete(key);
    else if (k.art !== "saldo" && k.art !== "zwischen") auswahl.set(key, { ds, k });
    auswahlLeiste();
    zeichneAlle(false);
    if (detail && detail.k) zeigeDetail();
  }

  /* ───────── Darstellung ───────── */
  let graphen = [];
  let spiel = null; // Jahre, die gerade abgespielt werden
  let detail = null; // {dsId, typ:"knoten"|"fluss", key}
  const tooltip = FF.panel.tooltip();

  function baueGraphen() {
    const kid = ketteId();
    graphen = aktiveDs().map((ds) => FF.modell.baue(ds, verbunden() ? ketteFuer(ds) : kid, Z.jahr, modellZustand(ds)));
  }

  /* Statusleiste und Positionsbaum (js/rahmen.js) */
  function rahmenStand() {
    const g = Z.ansicht === "fluss" ? graphen.find((x) => x && !x.fehler) : null;
    const ji = J.indexOf(Z.jahr);
    FF.rahmen.stand({
      texte: [landName(Z.land), Z.jahr, g && g.kette.name, g && t("{n} Positionen", { n: g.knoten.length })],
      graph: g,
      wert: (k) => (k.werte && k.werte[ji] != null ? FF.fmt.wert(k.werte[ji], "mrd") : ""),
      waehle: (k) => waehlePosition(g, k),
      dim: (d) => FF.modell.vorbereiten(g.ds).dims[d] && Object.assign({ name: g.ds.dims[d].name }, FF.modell.vorbereiten(g.ds).dims[d]),
      umschalten: (k) => umschalten(g.ds, k),
      tiefe: (d) => tiefen(g.ds, d),
      setzeTiefe,
      ausblenden: (k) => ausblenden(g.ds, k),
      voll: g && vollGraph(g.ds), istAus: (k) => istAus(g.ds, k), einblenden: (k) => einblenden(g.ds, k)
    });
  }

  function hoeheFuer(gs) {
    let n = 4;
    for (const g of gs) {
      if (!g || g.fehler) continue;
      const proSpalte = new Map();
      for (const k of g.knoten) proSpalte.set(k.col, (proSpalte.get(k.col) || 0) + 1);
      n = Math.max(n, ...proSpalte.values());
    }
    const klein = window.innerWidth < 700;
    const bedarf = 80 + n * (klein ? 22 : 26);
    if (vollbild) {
      // Im Vollbild die verfügbare Höhe ausfüllen; mehr Positionen als Platz → senkrecht rollen
      const flaeche = $("diagramme");
      const frei = flaeche.clientHeight - 8 - 30 - 6;
      return Math.round(Math.min(3200, Math.max(bedarf, frei, klein ? 280 : 360)));
    }
    return Math.round(Math.min(3200, Math.max(klein ? 400 : 540, bedarf)));
  }

  function waehlePosition(g, k, l, ev) {
    if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey)) { auswahlUmschalten(g.ds, k); return; }
    detail = { dsId: g.ds.id, typ: "knoten", key: k.key, fluss: l ? l.key : null };
    zeigeDetail(true);
    if (Z.szp) melde(t("Ausgewählt: {name}. Die Details sind durch die Szenarien verdeckt.", { name: k.name }), false, { text: t("Details zeigen"), ic: "seitenleiste", fn: () => { setzeSzenarien(false); umschaltenDetails(true); } });
    else if (!Z.details) melde(t("Ausgewählt: {name}. Der Detailbereich ist ausgeblendet.", { name: k.name }), false, { text: t("Einblenden"), ic: "seitenleiste", fn: () => umschaltenDetails(true) });
  }
  /* Abwahl über Legende oder Hintergrund */
  FF.sankey.beiAbwahl = () => {
    if (!detail) return;
    detail = null;
    zeigeDetail();
    hervorheben(null);
  };
  function zeichneAlle(animiert) {
    const ziel = $("diagramme");
    const gs = graphen;
    ziel._breite = ziel.clientWidth;
    const vorhanden = [...ziel.children];
    const H = verbunden() ? null : hoeheFuer(gs);
    const ji = J.indexOf(Z.jahr);
    const vgl = Z.vgl ? J.indexOf(Z.vgl) : null;
    // Fester Maßstab: beim Abspielen über alle gezeigten Jahre, sonst über den Kernzeitraum bzw. Jahr und Vergleichsjahr
    // (mit Werten von 1995 im selben Maßstab wäre jedes ältere Diagramm nur ein Strich)
    const kern = P.kern.map((j) => J.indexOf(j)), spielJahre = spiel ? spiel.map((j) => J.indexOf(j)) : null;
    const massstabJahre = Z.festerMassstab ? spielJahre || (kern.includes(ji) && (vgl == null || kern.includes(vgl)) ? kern : [ji].concat(vgl == null ? [] : [vgl])) : null;
    let kyListe = gs.map(() => null);
    if (verbunden() && gs.length > 1 && gs.every((g) => !g.fehler)) {
      // Verbundene Bereiche: ein Maßstab, damit gleiche Höhe gleichen Betrag heißt
      const breite = Math.max(320, (ziel.clientWidth || 800) - 20);
      const k = Math.min(...gs.map((g) => FF.layout.berechne(g, { breite, hoehe: hoeheFuer([g]), ji, massstabJahre, knotenBreite: 12 }).ky));
      kyListe = gs.map(() => k);
    }
    gs.forEach((g, i) => {
      let karte = vorhanden[i];
      if (!karte || karte.dataset.ds !== g.ds.id) {
        karte = h("section", "diagramm-karte");
        karte.dataset.ds = g.ds.id;
        if (vorhanden[i]) ziel.replaceChild(karte, vorhanden[i]); else ziel.appendChild(karte);
        h("h2", "diagramm-titel", null, karte);
        const huelle = h("div", "huelle", null, karte);
        huelle.tabIndex = -1;
        h("div", "zf", null, huelle);
        gesten(huelle);
      }
      karte.querySelector(".diagramm-titel").textContent = `${landName(g.ds.land)} · ${g.ds.titel} · ${Z.jahr}` + (g.ds.jahrStatus[Z.jahr] ? ` (${g.ds.jahrStatus[Z.jahr]})` : "") + (realGilt() ? " · " + FF.preise.kurz() : "");
      const huelle = karte.querySelector(".huelle");
      naht(karte, g, ji);
      if (g.fehler) {
        huelle._geom = null;
        fehlerAnzeige(huelle.querySelector(".zf"), g);
        return;
      }
      if (Z.tabelle) {
        huelle._geom = null;
        flussTabelle(huelle.querySelector(".zf"), g);
        return;
      }
      const auswahlKeys = new Set([...auswahl.values()].filter((x) => x.ds === g.ds).map((x) => x.k.key));
      FF.sankey.zeichne(huelle, g, {
        ji, vgl, faerbung: Z.faerbung, einheit: Z.einheit, hoehe: H || hoeheFuer([g]), zoom: Z.zoom, ky: kyListe[i], massstabJahre,
        // Verbunden stehen mehr Spalten nebeneinander: nicht stauchen, sondern waagrecht rollen
        minSpalte: g.ds.simId ? (window.innerWidth < 700 ? 200 : 140) : null,
        animiert, auswahl: auswahlKeys, tooltip,
        effekt: simEffekt(g), effektFarben: Z.simFarbe === "effekt",
        beiVerschieben: () => { $("b-zuruecksetzen").disabled = false; },
        nachZug: () => zeichneAlle(false),
        aktiv: detail && detail.dsId === g.ds.id ? detail.fluss || detail.key : null,
        beiAuf: (k) => umschalten(g.ds, k),
        basis: (k, i = g.ji) => (Z.einheit === "bip" ? g.ds.bip.werte[J[i]] : Z.einheit === "anteil" ? spaltenSumme(g, k, i) : null),
        beiKlick: (k, ev) => waehlePosition(g, k, null, ev),
        beiDoppel: (k) => umschalten(g.ds, k),
        // Ein Fluss öffnet dieselbe Detail- und Bearbeitungsansicht wie die Position, zu der er gehört
        beiLinkKlick: (l, ev) => waehlePosition(g, FF.sankey.endKnoten(g, l), l, ev),
      });
    });
    while (ziel.children.length > gs.length) ziel.lastChild.remove();
    const leg = $("legende");
    const augen = (g) => ({ faerbung: Z.faerbung, ji, vgl, voll: vollGraph(g.ds), kategorieAus: (d, id) => kategorieAus(g.ds, d, id), beiAuge: (d, ids, aus) => kategorieUmschalten(g.ds, d, ids, aus) });
    if (verbunden()) {
      leg.replaceChildren();
      for (const g of gs.filter((x) => !x.fehler)) FF.sankey.legende(h("div", "leg-teil", null, leg), g, augen(g));
    } else { const g = gs.find((x) => !x.fehler); FF.sankey.legende(leg, g, g ? augen(g) : {}); }
  }
  /* Über jedem Teil der verbundenen Ansicht: was an der Schnittstelle belegt ist und was nicht */
  function naht(karte, g, ji) {
    let box = karte.querySelector(".naht");
    const offen = !!(box && box.open);
    if (box) box.remove();
    karte.querySelector(".gliederung-teil")?.remove();
    karte.querySelector(".art-hinweis")?.remove();
    const titel = karte.querySelector(".diagramm-titel");
    // Ausgabenarten und Aufgabenbereiche sind leicht zu verwechseln: sagen, was man sieht, und den Weg zurück anbieten
    if (g.ds.bereich === "staat" && ketteFuer(g.ds) === "esvg") {
      const hinweis = h("div", "art-hinweis");
      h("p", "klein", t("Ausgabenarten (ESVG 2010): wofür der Staat wirtschaftlich zahlt, etwa Arbeitnehmerentgelt oder Vermögenseinkommen (vor allem Zinsen). Bildung, Verteidigung und öffentliche Sicherheit zeigt die Gliederung nach Aufgabenbereichen."), hinweis);
      const b = h("button", "btn umbruch", t("Nach Aufgabenbereichen zeigen"), hinweis);
      b.type = "button";
      b.addEventListener("click", () => { Z.kette.staat = "cofog"; detail = null; auswahl.clear(); alles(); });
      karte.insertBefore(hinweis, titel);
    }
    if (!verbunden()) return;
    const zahlen = (kopf, zeilen) => {
      const tab = h("table", "daten kompakt", null, h("div", "tabelle-huelle", null, box));
      const tr = h("tr", null, null, h("thead", null, null, tab));
      kopf.forEach((x, i) => h("th", i ? "zahl" : null, x, tr).scope = "col");
      const tb = h("tbody", null, null, tab);
      for (const z of zeilen) {
        const r = h("tr", null, null, tb);
        h("th", null, z[0], r).scope = "row";
        for (const v of z.slice(1)) h("td", "zahl", v == null ? t("nicht veröffentlicht") : FF.fmt.wert(v, "mrd"), r);
      }
    };
    const knopf = (text, ic, fn) => {
      const b = h("button", "btn umbruch", null, box);
      b.type = "button";
      b.appendChild(FF.icon(ic));
      h("span", null, text, b);
      b.addEventListener("click", fn);
    };
    const anfang = (art, text) => {
      box = h("details", "naht " + art);
      box.open = offen;
      h("summary", null, text, box);
      karte.insertBefore(box, titel);
    };
    if (g.ds.simId) {
      anfang("belegt", t("Wirtschaft → Staat: durchgängig belegt für D.2, D.5 und D.61"));
      const p = FF.verbund.pruefung(g.ds.land, ji);
      h("p", "klein", t("Die zweite Spalte zeigt, was die Sektoren je Abgabe zahlen. Was der Staat davon erhält, führt in seine Einnahmen, gegliedert wie in der Staatsansicht; der Rest geht an andere Empfänger. Welcher Sektor welchen Teil an den Staat zahlt, veröffentlichen die Quellen nicht. Andere Einnahmen des Staates haben keinen zahlenden Sektor und beginnen erst bei der Einnahmeart."), box);
      zahlen([t("Abgabe"), t("gezahlt"), t("an den Staat"), t("an andere"), t("Rundungsdifferenz")], p.map((x) => [x.name, x.gezahlt, x.staat, x.andere, null]));
      // Differenzen sind wenige Millionen: in Mio. € zeigen, nicht in Mrd. wegrunden
      [...box.querySelectorAll("tbody tr")].forEach((r, i) => { r.lastChild.textContent = FF.fmt.mio(p[i].gezahlt - p[i].staat - p[i].andere); });
      h("p", "klein", t("Entstehung und Verteilung des BIP lassen sich nicht anschließen: Kein Schlüssel führt vom Einkommen zum zahlenden Sektor."), box);
      knopf(t("BIP-Diagramm öffnen"), "flows", () => { Z.kombi = null; Z.bereich = "wirtschaft"; Z.kette.wirtschaft = "entstehung"; detail = null; alles(); });
    } else if (g.ds.bereich === "sozial") {
      anfang("offen", t("Nahtstelle zum Sozialschutz: keine belegte Verbindung"));
      h("p", "klein", t("Die Sozialschutzstatistik grenzt anders ab als der Staatshaushalt. Kein veröffentlichter Wert führt von einer Position des Staates in dieses Diagramm, deshalb gibt es kein Band. Die Werte nicht addieren."), box);
      const u = FF.daten.ueberleitungen.find((x) => x.id === "sozial" && x.land === g.ds.land);
      if (u) {
        zahlen([t("Zum Vergleich, keine Rechnung"), Z.jahr], u.schritte.slice(0, 5).map((s) => [s.name, s.werte[ji]]));
        knopf(t("Warum? Zur Überleitung"), "bruecke", () => oeffneUeberleitung("sozial"));
      }
      const lab = h("label", "feld gliederung-teil");
      h("span", null, t("Gliederung Sozialschutz"), lab);
      const sel = h("select", null, null, lab);
      optionen(sel, g.ds.ketten.map((k) => [k.id, k.name]), ketteFuer(g.ds));
      sel.addEventListener("change", () => { Z.kette.sozial = sel.value; detail = null; alles(); });
      karte.insertBefore(lab, titel);
    } else {
      anfang("offen", t("{bereich}: eigene Darstellung ohne Band zu den anderen Teilen", { bereich: g.ds.titel }));
      h("p", "klein", t("Zwischen diesem Bereich und den anderen gewählten Bereichen gibt es keinen veröffentlichten Übergang."), box);
    }
  }
  /* Sprungmarken über den Teilen: lange Ansichten bleiben navigierbar */
  function sprungleiste() {
    const ziel = $("sprung");
    ziel.replaceChildren();
    const teile = verbunden() ? aktiveDs() : [];
    ziel.hidden = teile.length < 2;
    if (ziel.hidden) return;
    teile.forEach((ds) => {
      const b = h("button", "btn", null, ziel);
      b.type = "button";
      b.appendChild(FF.icon("flows"));
      h("span", null, ds.titel.split(" (")[0], b);
      b.addEventListener("click", () => document.querySelector(`#diagramme .diagramm-karte[data-ds="${ds.id}"]`)?.scrollIntoView({ block: "start", behavior: weniger() ? "auto" : "smooth" }));
    });
  }
  function spaltenSumme(g, k, i = g.ji) {
    if (i !== g.ji) return g.stufenSumme[k.art === "saldo" ? g.stufen[g.hub] : k.dim][i];
    if (k.art === "saldo") return g.knoten.filter((x) => x.stufe === g.hub && x.art !== "saldo" && x.art !== "zwischen").reduce((s, x) => s + (x.werte[g.ji] || 0), 0);
    return g.knoten.filter((x) => x.dim === k.dim && x.art !== "saldo" && x.art !== "zwischen" && !x.intern).reduce((s, x) => s + (x.werte[g.ji] || 0), 0);
  }

  function fehlerAnzeige(ziel, g) {
    ziel.replaceChildren();
    const box = h("div", "leer-box", null, ziel);
    h("p", null, g.fehler, box);
    for (const x of g.hinweise || []) h("p", "klein", x, box);
    const moegliche = (verbunden() ? g.ds.ketten : kettenListe()).filter((k) => (verbunden() ? [g.ds] : aktiveDs()).every((d) => !FF.modell.baue(d, k.id, Z.jahr, modellZustand(d)).fehler));
    if (moegliche.length) {
      h("p", null, t("Für {jahr} verfügbar:", { jahr: Z.jahr }), box);
      const leiste = h("div", "aktionen", null, box);
      for (const k of moegliche) {
        const b = h("button", "btn", k.name, leiste);
        b.type = "button";
        b.addEventListener("click", () => { Z.kette[g.ds.bereich] = k.id; alles(); });
      }
    }
  }

  function flussTabelle(ziel, g) {
    const tab = h("table", "daten");
    const cap = h("caption", null, t("Flüsse {land} {jahr}: {name}", { land: g.ds.land, jahr: Z.jahr, name: g.kette.name }), tab);
    cap.className = "unsichtbar";
    const tr0 = h("tr", null, null, h("thead", null, null, tab));
    // Das gewählte Jahr, die vier davor und das Vergleichsjahr – die ganze Reihe steht im Zeitverlauf
    const spalten = J.map((_, i) => i).filter((i) => (i > g.ji - 5 && i <= g.ji && g.links.some((l) => l.werte[i] != null)) || J[i] === Z.vgl);
    for (const s of ["Von", "Nach"]) h("th", null, t(s), tr0).scope = "col";
    for (const i of spalten) h("th", "zahl", J[i], tr0).scope = "col";
    h("th", null, t("Art"), tr0).scope = "col";
    const tb = h("tbody", null, null, tab);
    const V = FF.modell.vorbereiten(g.ds);
    const eintrag = (k) => V.dims[k.dim] && V.dims[k.dim].map.get(k.id);
    // Erklärung des Codes als Kurzhinweis an der Zelle; vollständig in der Begriffsliste unter der Tabelle
    const erklaere = (zelle, k) => {
      const x = eintrag(k), b = x && x.begriff ? FF.panel.begriff(x.begriff) : null;
      if (b) zelle.title = FF.panel.begriffTitel(b) + ": " + b.text;
    };
    const nachKey = new Map(g.knoten.map((k) => [k.key, k]));
    const links = g.links.map((l) => Object.assign(l, { qk: nachKey.get(l.q), zk: nachKey.get(l.z) })).filter((l) => l.qk && l.zk)
      .sort((a, b) => a.qk.col - b.qk.col || a.qk.ord - b.qk.ord || a.zk.ord - b.zk.ord);
    for (const l of links) {
      const tr = h("tr", l.art === "fluss" ? null : "nebensache", null, tb);
      const von = h("th", null, l.qk.name, tr);
      von.scope = "row";
      erklaere(von, l.qk);
      erklaere(h("td", null, l.zk.name, tr), l.zk);
      spalten.forEach((ji) => h("td", "zahl" + (ji === g.ji ? " aktuell" : ""), FF.fmt.wert(l.werte[ji], Z.einheit, Z.einheit === "bip" ? g.ds.bip.werte[J[ji]] : Z.einheit === "anteil" ? l.qk.werte[ji] : null), tr));
      h("td", "klein", t({ fluss: "Zahlungsstrom", ebene: "Zusammenfassung", saldo: "Saldo", kontext: "Kontext" }[l.art]), tr);
    }
    const huelle = h("div", "tabelle-huelle");
    huelle.tabIndex = 0;
    huelle.setAttribute("role", "region");
    huelle.setAttribute("aria-label", t("Flüsse als Tabelle"));
    huelle.appendChild(tab);
    ziel.replaceChildren(huelle);
    FF.panel.begriffListe(ziel, g.knoten.map(eintrag).filter(Boolean), [g.ds]);
  }

  /* Detailansicht: am Desktop Seitenleiste, schmal und verbunden ein Blatt von unten */
  const istBlatt = () => window.innerWidth <= 1100 || graphen.length > 1 || vollbild;
  function panelLeer(panel) {
    FF.panel.start(panel, graphen);
    panel.classList.add("leer");
    document.body.classList.remove("blatt-offen");
    schalterKnoepfe();
  }
  function schliesseDetail() {
    const war = detail;
    detail = null;
    zeigeDetail();
    hervorheben(null);
    if (war) { const k = document.querySelector(`#diagramme .kn[data-key="${CSS.escape(war.key)}"]`); if (k && istBlatt()) k.focus({ preventScroll: true }); }
  }
  function hervorheben(d) {
    for (const karte of document.querySelectorAll("#diagramme .diagramm-karte")) {
      const svg = karte.querySelector("svg.sankey");
      if (svg && svg._ruhe) svg._ruhe(d && d.dsId === karte.dataset.ds ? d.fluss || d.key : null);
    }
  }
  function zeigeDetail(fokusPanel) {
    const panel = $("panel");
    if (!detail) { panelLeer(panel); return; }
    const g = graphen.find((x) => x && !x.fehler && x.ds.id === detail.dsId);
    if (!g) { detail = null; panelLeer(panel); return; }
    const schliessen = schliesseDetail;
    {
      const k = g.knoten.find((x) => x.key === detail.key);
      if (!k) { detail = null; panelLeer(panel); return; }
      const ds = g.ds;
      FF.panel.knoten(panel, {
        ds, graph: g, k, einheit: Z.einheit, intern: Z.intern, istGruppe: k.art === "gruppe", schliessen,
        sim: simRegler(g, k),
        fluss: detail.fluss ? g.links.find((x) => x.key === detail.fluss) : null,
        inAuswahl: auswahl.has(ds.id + "|" + k.key),
        versteckbar: k.art !== "saldo" && k.art !== "auto" && g.knoten.filter((x) => x.dim === k.dim && x.art !== "saldo").length > 1,
        aktionen: {
          umschalten: (x) => umschalten(ds, x),
          fokus: (x) => setzeFokus(ds, x),
          ausblenden: (x) => ausblenden(ds, x),
          auswahl: (x) => auswahlUmschalten(ds, x),
          auftrennen: (x) => auftrennen(ds, x.dim, x.id),
          ueberleitung: oeffneUeberleitung,
          laender: (kid) => { Z.lv = Object.assign(FF.laender.pruefe(Z.lv), { k: kid, j: null }); Z.ansicht = "laender"; alles(); },
        },
      });
    }
    panel.classList.remove("leer");
    document.body.classList.toggle("blatt-offen", istBlatt() && Z.details);
    schalterKnoepfe();
    hervorheben(detail);
    if (fokusPanel) {
      panel.scrollTop = 0;
      if (istBlatt() && Z.details) { panel.focus({ preventScroll: true }); requestAnimationFrame(() => sichtbarUeberBlatt(detail)); }
    }
  }
  /* Die gewählte Position in den freien Bereich über dem Blatt rollen */
  function sichtbarUeberBlatt(d) {
    if (!d || window.innerWidth > 1100) return;
    const karte = document.querySelector(`#diagramme .diagramm-karte[data-ds="${CSS.escape(d.dsId)}"]`);
    const el = karte && karte.querySelector(`[data-key="${CSS.escape(d.key)}"]`);
    if (!el) return;
    const huelle = karte.querySelector(".huelle");
    const r = el.getBoundingClientRect(), rh = huelle.getBoundingClientRect();
    const fest = !vollbild && document.body.classList.contains("fest"), seitlich = vollbild && window.innerWidth > 700; // Details rechts über dem Diagramm statt unten
    const rechts = seitlich ? Math.max(rh.left + 120, $("panel").getBoundingClientRect().left) : rh.right;
    if (r.left < rh.left || r.right + 110 > rechts) schiebe(huelle, r.left + 60 - (rh.left + rechts) / 2, 0);
    // Im Vollbild rollt die Diagrammfläche selbst, in der festen Arbeitsfläche der Inhalt, sonst die Seite
    const roller = vollbild ? $("diagramme") : FF.rahmen.roller();
    const oben = vollbild || fest ? roller.getBoundingClientRect().top : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oben")) || 40;
    const unten = seitlich || fest ? roller.getBoundingClientRect().bottom : window.innerHeight - $("panel").offsetHeight - 16;
    const mitte = Math.min(r.top + 40, (r.top + r.bottom) / 2);
    if (r.top < oben + 8 || r.top + 40 > unten) roller.scrollBy({ top: mitte - (oben + unten) / 2, behavior: weniger() ? "auto" : "smooth" });
  }

  /* ───────── Simulation ───────── */
  const amtlicherGraph = (ds) => FF.modell.baue(ds, verbunden() ? ketteFuer(ds) : ketteId(), Z.jahr, modellZustand(ds, true));
  function simRegler(g, k) {
    if (k.art === "saldo") return null;
    const ds = g.ds, ids = k.mitglieder ? k.mitglieder.slice() : [k.id];
    const basis = amtlicherGraph(ds);
    const alt = basis.fehler ? null : basis.knoten.find((x) => x.key === k.key);
    const wert = () => {
      const neu = graphen.find((x) => x && !x.fehler && x.ds === ds);
      const kn = neu && neu.knoten.find((x) => x.key === k.key);
      return kn ? kn.werte[neu.ji] : null;
    };
    return {
      dsId: simVon(ds), dim: k.dim, ids, wert, amtlich: alt ? alt.werte[basis.ji] : null, jahr: Z.jahr,
      beiEingabe: () => { baueGraphen(); hinweiseAnzeigen(); simLeiste(); kennzahlenZeigen(); farbModusKnopf(); zeichneAlle(false); hervorheben(detail); },
      beiEnde: (fokusId) => {
        const panel = $("panel"), oben = panel.scrollTop;
        alles(false);
        panel.scrollTop = oben;
        const e = document.getElementById(fokusId);
        if (e && !e.disabled) e.focus({ preventScroll: true });
      },
    };
  }
  /* ───── Simulation in Kennzahlen und Farben ───── */
  const ketteVon = (ds) => (verbunden() ? ketteFuer(ds) : ketteId());
  /* Ohne Aufklappen, Ausblenden oder Fokus: Die Summen hängen nicht davon ab, was gerade zu sehen ist */
  const gesamtGraph = (ds, kid, sim) => FF.modell.baue(ds, kid, Z.jahr, { offen: {}, versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: false, intern: false, schwelle: 0, sim });
  const linkSumme = (g, passt) => g.links.reduce((s, l) => s + (l.art === "fluss" && passt(l) ? l.werte[g.ji] || 0 : 0), 0);
  /* Änderung der amtlichen Summen eines Datensatzes durch die Simulation, je Summe als [unten, oben]; null = keine */
  function simDelta(ds) {
    const sim = simMit(ds);
    const szen = Z.szp && Z.ansicht === "fluss" && mitNationalenQuellen() && /-staat$/.test(simVon(ds)) ? FF.szenarien.ohnePosition(ds.land, Z.sz[ds.land] || {}) : null;
    const extra = szen && szen.jahr === Z.jahr ? szen : null;
    if (!sim && !extra) return null;
    const d = {};
    const dazu = (art, lo, hi) => { const a = d[art] || (d[art] = [0, 0]); a[0] += lo; a[1] += hi == null ? lo : hi; };
    const vergleiche = (kid, wert) => {
      const a = gesamtGraph(ds, kid, null), n = gesamtGraph(ds, kid, sim);
      return a.fehler || n.fehler ? 0 : wert(n) - wert(a);
    };
    if (sim && ds.bereich === "wirtschaft") {
      const prod = vergleiche("entstehung", (g) => seitenSummen(g).ein);
      dazu("bip", Math.abs(prod) >= 0.5 ? prod : vergleiche("entstehung", (g) => seitenSummen(g).aus));
      dazu("bws", vergleiche("entstehung", (g) => linkSumme(g, (l) => l.q.startsWith("entstehung:") && l.q !== "entstehung:GST")));
      dazu("staat", vergleiche("abgaben", (g) => linkSumme(g, (l) => l.z === "empfaenger:S13")));
    } else if (sim) {
      const kid = ketteVon(ds);
      const ein = vergleiche(kid, (g) => seitenSummen(g).ein), aus = vergleiche(kid, (g) => seitenSummen(g).aus);
      dazu("einnahmen", ein);
      dazu("ausgaben", aus);
      dazu("saldo", ein - aus);
    }
    if (extra) for (const art of ["einnahmen", "ausgaben", "saldo"]) { const f = realGilt() ? FF.preise.faktor(ds.land, Z.jahr, Z.preise) : 1; dazu(art, extra[art][0] * f, extra[art][1] * f); }
    return Object.values(d).some((x) => Math.abs(x[0]) >= 0.5 || Math.abs(x[1]) >= 0.5) ? d : null;
  }
  function kennzahlenZeigen() {
    const liste = aktiveDs();
    FF.vergleich.kennzahlen($("kennzahlen"), liste.map((ds) => (ds.simId ? inPreisen(dsVon(ds.land, "staat")) : ds)), Z.jahr,
      Z.vgl ? J.indexOf(Z.vgl) : null, Z.einheit, liste.map(simDelta));
  }
  /* Was die Simulation im gezeigten Diagramm verändert: je Position und Fluss +1 (verbessert den Saldo) oder −1 */
  function simEffekt(g) {
    if (!simMit(g.ds)) return null;
    const basis = amtlicherGraph(g.ds);
    if (basis.fehler) return null;
    const wert = (x, gr) => (x ? x.werte[gr.ji] || 0 : 0);
    const haushalt = g.ds.bereich !== "wirtschaft";
    const stufe = (key) => g.stufen.indexOf(String(key).split(":")[0]);
    const a = seitenSummen(basis), n = seitenSummen(g);
    const saldo = n.ein - n.aus - (a.ein - a.aus);
    const zeichen = (d) => (d > 0.5 ? 1 : d < -0.5 ? -1 : 0);
    const out = { knoten: new Map(), links: new Map() };
    const altK = new Map(basis.knoten.map((k) => [k.key, k])), altL = new Map(basis.links.map((l) => [l.key, l]));
    for (const k of g.knoten) {
      const s = stufe(k.key);
      const e = k.art === "saldo" ? zeichen(saldo) : haushalt && s === g.hub ? 0 : zeichen((wert(k, g) - wert(altK.get(k.key), basis)) * (haushalt && s > g.hub ? -1 : 1));
      if (e) out.knoten.set(k.key, e);
    }
    for (const l of g.links) {
      const e = l.art === "saldo" ? zeichen(saldo) : zeichen((wert(l, g) - wert(altL.get(l.key), basis)) * (haushalt && stufe(l.z) > g.hub ? -1 : 1));
      if (e) out.links.set(l.key, e);
    }
    return out;
  }
  function farbModusKnopf() {
    const ziel = $("s-simfarbe");
    ziel.hidden = !aktiveDs().some((ds) => simMit(ds));
    if (ziel.hidden) return;
    segment(ziel, [["kategorie", t("Kategorien")], ["effekt", t("Haushaltseffekt")]], Z.simFarbe, (v) => {
      Z.simFarbe = v;
      speichere();
      alles(false);
    });
  }

  /* Summen der linken und rechten Seite eines Graphen im gewählten Jahr */
  function seitenSummen(g) {
    if (g.ds.simId) {
      // Verbunden zählt, was beim Staat ankommt und ihn verlässt, nicht die Zahlungen der Sektoren insgesamt
      const summe = (seite) => g.links.filter((l) => l.art === "fluss" && l[seite] === "staat:S13").reduce((a, l) => a + (l.werte[g.ji] || 0), 0);
      return { ein: summe("z"), aus: summe("q") };
    }
    const erste = g.stufen[0] + ":", letzte = g.stufen[g.stufen.length - 1] + ":";
    let ein = 0, aus = 0;
    for (const l of g.links) {
      if (l.art !== "fluss") continue;
      if (l.q.startsWith(erste)) ein += l.werte[g.ji] || 0;
      if (l.z.startsWith(letzte)) aus += l.werte[g.ji] || 0;
    }
    return { ein, aus };
  }
  function simLeiste() {
    const ziel = $("sim-leiste");
    ziel.replaceChildren();
    const szenario = (ds) => Object.keys(szenarioFaktoren(ds)).length > 0;
    const dsListe = aktiveDs().filter((ds) => FF.sim.aenderungen(simVon(ds)).length || szenario(ds));
    const sichtbar = (FF.sim.anzahl() > 0 && (Z.ansicht === "fluss" || Z.ansicht === "zeit")) || aktiveDs().some(szenario);
    ziel.hidden = !sichtbar;
    if (!sichtbar) return;
    const kopf = h("div", "sim-kopf", null, ziel);
    h("strong", null, t("Simulation aktiv"), kopf);
    h("span", null, t(Z.ansicht === "zeit" ? "Der Zeitverlauf zeigt weiterhin die amtlichen Werte." : "Kennzahlen und Diagramm zeigen die Änderungen. Die amtlichen Daten bleiben unverändert."), kopf);
    if (Z.simFarbe === "effekt" && Z.ansicht === "fluss") h("span", "sim-schluessel", t("Grün: verbessert den Saldo. Rot: verschlechtert ihn."), kopf);
    const alle = h("button", "btn", null, kopf);
    alle.hidden = !FF.sim.anzahl();
    alle.type = "button";
    alle.id = "sim-alle";
    alle.appendChild(FF.icon("undo"));
    h("span", null, t("Verwerfen"), alle);
    alle.title = t("Alle Änderungen verwerfen");
    alle.setAttribute("aria-label", t("Alle Änderungen verwerfen"));
    alle.addEventListener("click", () => { FF.sim.loesche(); alles(false); });
    const andere = FF.sim.anzahl() - dsListe.reduce((s, ds) => s + FF.sim.aenderungen(simVon(ds)).length, 0);
    if (Z.ansicht !== "fluss") return;
    for (const ds of dsListe) {
      const V = FF.modell.vorbereiten(ds);
      const g = graphen.find((x) => x && !x.fehler && x.ds === ds);
      const chips = h("div", "sim-chips", null, ziel);
      const imBild = new Set(g ? g.paare.flatMap((p) => ds.fakten.find((f) => f.id === p.fakt).dims) : []);
      let fremd = 0;
      for (const x of FF.sim.aenderungen(simVon(ds))) {
        const k = V.dims[x.dim] && V.dims[x.dim].map.get(x.id);
        if (!imBild.has(x.dim)) fremd++;
        const titel = t("Änderung zurücknehmen: {name}", { name: k ? k.name : x.id });
        // Farbe nach Wirkung: höhere Einnahmen oder niedrigere Ausgaben verbessern den Saldo
        const richtung = (x.f - 1) * (["cofog", "ausart"].includes(x.dim) ? -1 : 1);
        const b = h("button", "chip " + (richtung > 0 ? "gut" : "schlecht"), null, chips);
        b.type = "button";
        b.title = titel;
        b.setAttribute("aria-label", titel);
        h("span", null, `${k ? k.name : x.id}: ${FF.sim.prozentText(x.f)}`, b);
        b.appendChild(FF.icon("x", "x"));
        b.addEventListener("click", () => { FF.sim.setze(simVon(ds), x.dim, [x.id], 1); alles(false); });
      }
      if (fremd) h("p", "klein", t("{n} Änderung(en) betreffen eine Gliederung, die dieses Diagramm nicht enthält. Sie bleiben gespeichert.", { n: fremd }), ziel);
    }
    if (andere) h("p", "klein", t("{n} weitere Änderung(en) in anderen Bereichen oder Ländern sind gespeichert.", { n: andere }), ziel);
  }

  function hinweiseAnzeigen() {
    const ziel = $("hinweise");
    ziel.replaceChildren();
    const texte = new Set();
    if (realGilt()) texte.add(FF.preise.hinweis(Z.preise, Z.land));
    for (const g of graphen) for (const x of (g && g.hinweise) || []) texte.add((graphen.length > 1 ? g.ds.land + ": " : "") + x);
    // Tabellen mit abweichendem Datenstand: Hinweis, sobald das betroffene Jahr gezeigt oder verglichen wird
    for (const g of graphen) for (const p of (g && g.paare) || []) for (const j of new Set([Z.jahr, Z.vgl])) if (p.jahrHinweis && p.jahrHinweis[j]) texte.add(`${g.ds.land} ${p.jahrHinweis[j]}`);
    for (const ds of aktiveDs()) {
      // Hinweis nur bei vorläufigen oder geschätzten Werten (ds.jahrFest: sprachunabhängig, siehe sprache.js)
      const genannt = graphen.some((g) => g && g.ds === ds && (g.paare || []).some((p) => p.jahrHinweis && p.jahrHinweis[Z.jahr]));
      if (ds.jahrStatus[Z.jahr] && !ds.jahrFest[Z.jahr] && !genannt) texte.add(`${ds.land} ${Z.jahr}: ${ds.jahrStatus[Z.jahr]}.`);
    }
    for (const x of texte) h("p", null, x, ziel);
    // Das neueste Jahr dieser Ansicht ist nicht das neueste überhaupt: sagen, warum, und den Weg dorthin anbieten
    const neuer = Z.jahrAuto && ["fluss", "ueberleitung", "kette"].includes(Z.ansicht) ? jahreWaehlbar().filter((j) => j > Z.jahr).pop() : null;
    if (neuer) {
      texte.add(neuer);
      const p = h("p", "neuer-jahr", null, ziel);
      h("span", null, t(Z.ansicht === "fluss" ? "{jahr} ist das neueste Jahr mit vollständigen Daten in dieser Gliederung. {neuer} liegt in einer anderen Gliederung vor."
        : "{jahr} ist das neueste Jahr mit vollständigen Daten für diese Ansicht. Für {neuer} fehlen noch Teile.", { jahr: Z.jahr, neuer }), p);
      const b = h("button", "btn", t("{jahr} zeigen", { jahr: neuer }), p);
      b.type = "button";
      b.addEventListener("click", () => setzeJahr(neuer));
    }
    ziel.hidden = !texte.size || ["planung", "umwelt", "welt", "szenarien", "laender"].includes(Z.ansicht); // betrifft nur die Flussdaten; diese Ansichten nennen ihren Datenstand selbst
  }

  /* ───────── Zeitansicht ───────── */
  function zeitansicht() {
    const dsListe = aktiveDs();
    const kid = ketteId();
    const kette = dsListe[0].ketten.find((k) => k.id === kid);
    const dims = kette.dims.filter((d) => dsListe[0].dims[d].knoten.length > 1);
    let dim = Z.zeitDim[Z.bereich];
    if (!dims.includes(dim)) dim = dims[dims.length - 1];
    optionen($("w-zeitdim"), dims.map((d) => [d, dsListe[0].dims[d].name]), dim);
    const bloecke = dsListe.map((ds) => ({ ds, land: ds.land, daten: FF.vergleich.reihen(ds, kid, dim, modellZustand(ds, true)) }));
    // Zeitraum: nur Jahre, in denen irgendetwas steht; Lücken dazwischen bleiben sichtbar
    const belegt = J.map((_, i) => i).filter((i) => bloecke.some((b) => b.daten.summe[i] != null));
    const mitWert = J.filter((_, i) => i >= belegt[0] && i <= belegt[belegt.length - 1]);
    const von = Z.von > mitWert[0] ? Z.von : mitWert[0], ende = mitWert[mitWert.length - 1], bis = Z.bis < ende ? Z.bis : ende;
    optionen($("w-von"), mitWert.map((j) => [j, j]), von);
    optionen($("w-bis"), mitWert.map((j) => [j, j]).reverse(), bis);
    const jahre = mitWert.filter((j) => j >= von && j <= bis).map((j) => J.indexOf(j));
    const info = [];
    for (const b of bloecke) {
      const je = new Map();
      for (const ji of jahre) { const hk = b.daten.herkunft[ji]; if (hk) je.set(hk, (je.get(hk) || []).concat(J[ji])); }
      for (const [name, js] of je) info.push(t("{land} {jahr}: Werte aus „{name}“", { land: b.land, jahr: FF.fmt.spannen(js), name }));
      const leer = jahre.filter((ji) => b.daten.summe[ji] == null).map((ji) => J[ji]);
      if (leer.length) info.push(t("{land} {jahr}: keine Daten", { land: b.land, jahr: FF.fmt.spannen(leer) }));
      for (const x of b.daten.vermerke) info.push(`${b.land} ${x}`);
    }
    if (jahre.length > 6) info.push(t("Ältere Jahre sind oft gröber gegliedert; „–“ heißt: in diesem Jahr nicht einzeln veröffentlicht."));
    $("zeit-info").textContent = info.join(" · ");
    const opt = { tooltip, einheit: Z.einheit, real: realGilt(), jahre, titel: t("Werte nach {name}", { name: dsListe[0].dims[dim].name }) };
    const anteile = jahre.length <= 6 || Z.einheit === "anteil";
    $("z-stitel").textContent = t("Struktur je Jahr");
    $("z-stext").textContent = anteile ? t("Anteile der sichtbaren Positionen an der Summe (ohne interne Zahlungen). Aufklappen und Zusammenführen aus der Flussansicht gelten auch hier.")
      : t(realGilt() ? "Sichtbare Positionen je Jahr, real (ohne interne Zahlungen). Aufklappen und Zusammenführen aus der Flussansicht gelten auch hier." : "Sichtbare Positionen je Jahr, nominal (ohne interne Zahlungen). Aufklappen und Zusammenführen aus der Flussansicht gelten auch hier.");
    FF.vergleich.struktur($("z-struktur"), bloecke, opt);
    // Legende für Strukturbalken
    const leg = $("z-legende");
    leg.replaceChildren();
    const C = FF.sankey.farben();
    const slots = FF.sankey._katSlots(Z.bereich, dim);
    const D = FF.modell.vorbereiten(dsListe[0]).dims[dim];
    // Auch Ausgeblendetes behält hier seinen Platz: die Kategorien stammen aus den Reihen ohne Ausblendungen
    const vorhanden = new Set(dsListe.flatMap((ds) => FF.vergleich.reihen(ds, kid, dim, Object.assign(modellZustand(ds, true), { versteckt: {} })).zeilen.filter((r) => D.map.has(r.id)).map((r) => D.pfad(r.id)[0])));
    const eintrag = (ids, farbe, name) => {
      const aus = ids.every((id) => dsListe.every((ds) => kategorieAusReihen(ds, dim, id)));
      FF.sankey.legendenEintrag(leg, { farbe, text: name, aus, beiAuge: () => { for (const ds of dsListe) kategorieUmschalten(ds, dim, ids, !aus); } });
    };
    for (const [id, sl] of slots) if (vorhanden.has(id)) eintrag([id], C.kat[sl], D.map.get(id).name);
    const uebrige = [...vorhanden].filter((id) => !slots.has(id));
    if (uebrige.length) eintrag(uebrige, C.intern, t("übrige") + ": " + uebrige.map((id) => D.map.get(id).name).join(", "));
    const ja = J.indexOf(von), jb = J.indexOf(bis);
    $("z-vtitel").textContent = t("Veränderung {a} → {b}", { a: von, b: bis });
    if (ja >= jb) {
      const z = $("z-veraenderung");
      z.replaceChildren();
      h("p", "klein", t("Bitte ein späteres „bis“-Jahr wählen."), z);
    } else FF.vergleich.veraenderung($("z-veraenderung"), bloecke, ja, jb, opt);
    FF.vergleich.tabelle($("z-tabelle"), bloecke, opt);
    FF.laender.langfrist($("z-lang"), Z, () => alles(false));
    $("ansicht-zeit").querySelector(".wirkung-hinweis").hidden = !FF.vergleich.wirkung(Z.bereich, dim);
  }

  /* ───────── Überleitungen ───────── */
  const uebEinheit = () => (Z.einheit === "anteil" ? "mrd" : Z.einheit);
  /* Szenarien als Seitenleiste neben dem Flussdiagramm */
  let szStand = "";
  const szSchluessel = () => JSON.stringify([Z.land, Z.sprache, FF.sprache.aktuell(), Z.sz, Z.kette.staat]);
  function szSeitenleiste() {
    $("b-szenarien").hidden = !mitNationalenQuellen();
    const offen = Z.szp && Z.ansicht === "fluss" && mitNationalenQuellen();
    const box = $("szpanel");
    document.body.classList.toggle("mit-sz", offen);
    box.hidden = !offen;
    $("b-szenarien").setAttribute("aria-pressed", String(Z.szp));
    if (!offen) { szStand = ""; box.replaceChildren(); return; }
    if (szStand === szSchluessel()) return; // beim Regeln nicht neu aufbauen: Fokus bleibt
    szStand = szSchluessel();
    const rollen = box.scrollTop;
    FF.szenarien.zeichne(box, {
      kompakt: true, land: Z.land, werte: Z.sz, nachArten: Z.kette.staat === "esvg",
      beiAenderung: (land, werte) => {
        if (Object.keys(werte).length) Z.sz[land] = werte; else delete Z.sz[land];
        szStand = szSchluessel();
        speichere();
        merke();
        baueGraphen();
        hinweiseAnzeigen();
        simLeiste();
        kennzahlenZeigen();
        farbModusKnopf();
        zeichneAlle(true);
      },
      beiZuruecksetzen: () => {
        delete Z.sz[Z.land];
        alles();
      },
      beiSchliessen: () => { setzeSzenarien(false); $("b-szenarien").focus(); },
    });
    box.scrollTop = rollen;
  }
  function setzeSzenarien(an) {
    Z.szp = an;
    const basis = window.FISKAL_SZ.basisjahr;
    if (an && Z.jahr !== basis) {
      Z.jahr = basis;
      melde(t("Jahr auf {jahr} gestellt: Darauf beruhen die Ausgangswerte der Szenarien.", { jahr: basis }));
    }
    alles();
  }
  function szenarien() {
    // Das Jahr steht dort, wo es in den anderen Ansichten wählbar ist, hier fest
    const feld = h("label", "feld"), wahl = h("select", null, null, (h("span", null, t("Basisjahr"), feld), feld));
    h("option", null, window.FISKAL_SZ.basisjahr, wahl);
    wahl.disabled = true;
    wahl.id = "sz-jahr";
    feld.title = t("Die Szenarien rechnen mit den amtlichen Werten und Annahmen dieses Jahres; ein anderes ist nicht hinterlegt.");
    FF.band.felder(feld);
    FF.szenarien.zeichne($("ansicht-szenarien"), {
      land: Z.land,
      werte: Z.sz,
      beiAenderung: (land, werte) => {
        if (Object.keys(werte).length) Z.sz[land] = werte; else delete Z.sz[land];
        speichere();
        merke();
      },
      beiZuruecksetzen: () => {
        delete Z.sz[Z.land];
        alles();
      },
    });
  }
  function ueberleitungen() {
    FF.ueberleitung.zeichne($("ansicht-ueberleitung"), {
      land: Z.land, landName, ji: J.indexOf(Z.jahr), vgl: Z.vgl ? J.indexOf(Z.vgl) : null,
      einheit: uebEinheit(), beiVerweis: oeffneVerweis,
    });
  }
  /* Von der Überleitung ins Diagramm: Bereich und Gliederung wählen, Position zeigen */
  function oeffneVerweis(v) {
    const ds = P.datensaetze.find((d) => d.id === v.ds);
    Z.land = ds.land;
    Z.bereich = ds.bereich;
    if (v.kette) Z.kette[ds.bereich] = v.kette;
    Z.ansicht = "fluss";
    auswahl.clear();
    detail = null;
    Z.kombi = null;
    if (v.knoten) zeigePosition(v.dim, v.knoten);
    else { alles(); FF.rahmen.roller().scrollTo({ top: 0, behavior: weniger() ? "auto" : "smooth" }); }
  }
  /* Aus den Details zur passenden Überleitung */
  function oeffneUeberleitung(id) {
    if (vollbild) setzeVollbild(false);
    Z.ansicht = "ueberleitung";
    detail = null;
    document.body.classList.remove("blatt-offen");
    alles();
    const karte = document.getElementById("ueb-" + id);
    if (karte) { karte.scrollIntoView({ block: "start", behavior: weniger() ? "auto" : "smooth" }); karte.focus({ preventScroll: true }); }
  }

  /* ───────── Sprache ───────── */
  function wechsleSprache() {
    Z.sprache = Z.sprache === "en" ? "de" : "en";
    alles(false);
    hilfeInhalt();
    if ($("ebenen").hidden === false) ebenenPanel();
  }
  function spracheAnwenden() {
    if (!FF.sprache.setze(Z.sprache)) return;
    const b = $("b-sprache");
    const en = Z.sprache === "en";
    // Wie im Dashboard: Die Pille zeigt die geltende Sprache
    b.querySelector(".kurz-t").textContent = en ? "EN" : "DE";
    b.title = en ? "Auf Deutsch anzeigen" : "Show in English";
    b.setAttribute("aria-label", b.title);
  }

  /* ───────── Hilfe: Anleitung, Begriffe, Über ───────── */
  let hilfeTeil = "anleitung";
  function hilfeInhalt() {
    segment($("s-hilfe"), [["anleitung", t("Anleitung")], ["begriffe", t("Begriffe")], ["version", t("Zurück und Version")], ["ueber", t("Daten und Lizenz")]], hilfeTeil, (v) => { hilfeTeil = v; hilfeInhalt(); $("hilfe").scrollTop = 0; });
    for (const x of ["anleitung", "begriffe", "version", "ueber"]) $("hilfe-" + x).hidden = x !== hilfeTeil;
    $("version-stand").textContent = t("Version {version}, Daten vom {datum}", { version: P.version, datum: P.erstellt });
    begriffeZeigen();
  }
  function begriffeZeigen() {
    const ziel = $("begriffe-liste");
    const teile = norm($("w-begriff").value.trim()).split(/\s+/).filter(Boolean);
    const liste = P.begriffe.filter((b) => { const n = norm(`${b.kennung} ${b.name} ${b.text}`); return teile.every((x) => n.includes(x)); });
    ziel.replaceChildren();
    if (liste.length) FF.panel.begriffDl(ziel, liste);
    else h("p", "klein", t("Kein Begriff gefunden"), ziel);
  }

  /* ───────── Gesamtablauf ───────── */
  function alles(animiert) {
    $("meldung").classList.remove("an"); // „Rückgängig“ in einer alten Meldung träfe sonst die falsche Änderung
    if (!FF.laden.hat(Z.land)) {
      // Daten des Landes fehlen noch: altes Land stehen lassen, laden, dann erst wechseln
      const wunsch = Z.land;
      Z.land = landGeladen;
      document.body.setAttribute("aria-busy", "true");
      FF.laden.land(wunsch, (gut) => {
        document.body.removeAttribute("aria-busy");
        if (gut) { Z.land = wunsch; alles(animiert); }
        else { alles(false); melde(t("Die Daten für {land} ließen sich nicht laden.", { land: landName(wunsch) })); }
      });
      return;
    }
    landGeladen = Z.land;
    spracheAnwenden();
    jahrPruefen();
    if (Z.thema) document.documentElement.dataset.thema = Z.thema; else delete document.documentElement.dataset.thema;
    steuerleiste();
    $("ansicht-fluss").hidden = Z.ansicht !== "fluss";
    $("ansicht-zeit").hidden = Z.ansicht !== "zeit";
    $("ansicht-ueberleitung").hidden = Z.ansicht !== "ueberleitung";
    $("ansicht-szenarien").hidden = Z.ansicht !== "szenarien";
    $("ansicht-quellen").hidden = Z.ansicht !== "quellen";
    $("ansicht-welt").hidden = Z.ansicht !== "welt";
    $("ansicht-kette").hidden = Z.ansicht !== "kette";
    $("ansicht-umwelt").hidden = Z.ansicht !== "umwelt";
    $("ansicht-planung").hidden = Z.ansicht !== "planung";
    $("ansicht-laender").hidden = Z.ansicht !== "laender";
    // Szenarien beruhen auf nationalen Studien, die es bisher nur für Österreich und Deutschland gibt
    const fehlt = !mitNationalenQuellen() && NUR_AT_DE.includes(Z.ansicht);
    $("ansicht-fehlt").hidden = !fehlt;
    if (fehlt) {
      $("ansicht-" + Z.ansicht).hidden = true;
      const box = $("ansicht-fehlt");
      box.replaceChildren();
      h("p", null, t("Diese Ansicht beruht auf nationalen Quellen, die bisher nur für Österreich und Deutschland ausgewertet sind."), box);
      const reihe = (text, liste) => {
        const r = h("p", "fehlt-reihe", null, box);
        h("span", null, text, r);
        for (const [name, fn] of liste) { const b = h("button", "btn", name, r); b.type = "button"; b.addEventListener("click", fn); }
      };
      reihe(t("Diese Ansicht zeigen für"), ["AT", "DE"].map((l) => [landName(l), () => waehleLand(l)]));
      reihe(t("{land} ansehen in", { land: landName(Z.land) }), ANSICHTEN.filter((a) => !NUR_AT_DE.includes(a[0]) && a[0] !== "quellen").map((a) => [t(a[2] || a[1]), () => { Z.ansicht = a[0]; alles(); }]));
    }
    FF.band.stand(Z.ansicht, !$("ansicht-fehlt").hidden);
    FF.rahmen.kontext();
    vollbildKlassen();
    kennzahlenZeigen();
    farbModusKnopf();
    $("kennzahlen").hidden = Z.ansicht === "laender" || Z.ansicht === "kette" || Z.ansicht === "welt" || Z.ansicht === "quellen" || Z.ansicht === "ueberleitung" || Z.ansicht === "szenarien" || Z.ansicht === "umwelt" || Z.ansicht === "planung";
    szSeitenleiste();
    baueGraphen();
    hinweiseAnzeigen();
    simLeiste();
    $("zoomleiste").hidden = Z.tabelle;
    if (Z.ansicht === "fluss") {
      ebenenPanel();
      sprungleiste();
      zustandChips();
      auswahlLeiste();
      zeichneAlle(animiert !== false);
      zeigeDetail(false);
      rahmenStand();
    } else if (Z.ansicht === "zeit") {
      rahmenStand();
      zeitansicht();
    } else if (fehlt) {
      $("kennzahlen").hidden = true;
    } else if (Z.ansicht === "ueberleitung") {
      ueberleitungen();
    } else if (Z.ansicht === "szenarien") {
      szenarien();
    } else if (Z.ansicht === "kette") {
      FF.kette.zeichne($("ansicht-kette"), Z, () => alles(false));
    } else if (Z.ansicht === "umwelt") {
      FF.umwelt.zeichne($("ansicht-umwelt"), Z, () => alles(false));
    } else if (Z.ansicht === "planung") {
      FF.planung.zeichne($("ansicht-planung"), Z, () => alles(false));
    } else if (Z.ansicht === "laender") {
      FF.laender.zeichne($("ansicht-laender"), Z, () => alles(false));
    } else if (Z.ansicht === "welt") {
      FF.welt.zeichne($("ansicht-welt"), Z, () => alles(false));
    } else {
      FF.panel.quellenSeite($("ansicht-quellen"), aktiveDs());
    }
    // „Zurücksetzen“ nur anbieten, wenn die Ansicht vom Ausgangszustand abweicht
    $("b-zuruecksetzen").disabled = !weichtAb();
    ortMerken();
    FF.band.spiegeln();
    speichere();
    merke();
  }

  /* ───────── Positionssuche ───────── */
  const norm = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function suchKandidaten() {
    const ds = aktiveDs()[0];
    const kette = ds.ketten.find((k) => k.id === ketteId());
    const V = FF.modell.vorbereiten(ds);
    const liste = [];
    for (const d of kette.dims) {
      const D = V.dims[d];
      for (const k of D.map.values()) {
        const pf = D.pfad(k.id);
        liste.push({ d, id: k.id, name: k.name, stufe: ds.dims[d].kurz, pfad: pf.slice(0, -1).map((x) => D.map.get(x).name).join(" › "), n: norm(k.name + " " + (k.code || "") + " " + (FF.sprache.deutsch(ds.dims[d].knoten[k.ord]) || "")) });
      }
    }
    return liste;
  }
  function suchfeld() {
    const inp = $("w-suche"), box = $("suche-liste");
    /* Befehle und Länder (js/befehle.js) stehen in derselben Suche wie die Positionen */
    const befehle = () => FF.befehle.liste().map((x) => ({ name: x.name, n: norm(x.name), stufe: t(x.art), pfad: "", ic: x.ic, fn: x.fn }));
    let treffer = [], aktiv = -1;
    const zu = () => { box.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); aktiv = -1; };
    const markiere = (i) => {
      aktiv = i;
      [...box.children].forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
      if (i >= 0 && box.children[i]) { inp.setAttribute("aria-activedescendant", box.children[i].id); box.children[i].scrollIntoView({ block: "nearest" }); }
    };
    const zeige = () => {
      const q = norm(inp.value.trim());
      box.replaceChildren();
      if (q.length < 2) { zu(); return; }
      const teile = q.split(/\s+/), ds = aktiveDs()[0];
      treffer = suchKandidaten().concat(befehle()).filter((x) => teile.every((w) => x.n.includes(w)))
        .sort((a, b) => (a.n.startsWith(q) ? 0 : 1) - (b.n.startsWith(q) ? 0 : 1) || a.name.length - b.name.length).slice(0, 12);
      if (!treffer.length) { const li = h("li", "suche-leer", t("Keine Position gefunden"), box); li.setAttribute("role", "option"); li.setAttribute("aria-disabled", "true"); }
      treffer.forEach((x, i) => {
        const li = h("li", null, null, box);
        li.id = "su-" + i;
        li.setAttribute("role", "option");
        const n = h("span", "su-n", null, li);
        const sy = x.fn ? x.ic : FF.symbol(ds, x.d, x.id);
        if (sy) n.appendChild(FF.icon(sy));
        n.appendChild(document.createTextNode(x.name));
        h("span", "su-p", x.stufe + (x.pfad ? " · " + x.pfad : ""), li);
        li.addEventListener("pointerdown", (ev) => ev.preventDefault());
        li.addEventListener("click", () => waehle(x));
      });
      box.hidden = false;
      inp.setAttribute("aria-expanded", "true");
      markiere(treffer.length ? 0 : -1);
    };
    const waehle = (x) => {
      zu();
      inp.value = "";
      inp.blur();
      if (x.fn) x.fn(); else zeigePosition(x.d, x.id);
    };
    inp.addEventListener("input", zeige);
    inp.addEventListener("focus", () => { if (inp.value.trim().length >= 2) zeige(); });
    inp.addEventListener("blur", () => setTimeout(zu, 120));
    // auch schließen, wenn außerhalb getippt wird (ohne Blur, etwa nach einem Fensterwechsel)
    document.addEventListener("pointerdown", (ev) => { if (!box.hidden && !ev.target.closest(".suche")) zu(); });
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" && treffer.length) { ev.preventDefault(); markiere((aktiv + 1) % treffer.length); }
      else if (ev.key === "ArrowUp" && treffer.length) { ev.preventDefault(); markiere((aktiv - 1 + treffer.length) % treffer.length); }
      else if (ev.key === "Enter" && aktiv >= 0 && treffer[aktiv]) { ev.preventDefault(); waehle(treffer[aktiv]); }
      else if (ev.key === "Escape") { ev.stopPropagation(); if (!box.hidden) zu(); else { inp.value = ""; inp.blur(); } }
    });
  }
  /* Position sichtbar machen: Elternebenen aufklappen, Stufe und Position einblenden, Details öffnen */
  function zeigePosition(d, id) {
    for (const ds of leitDs()) {
      const D = FF.modell.vorbereiten(ds).dims[d];
      if (!D || !D.map.has(id)) continue;
      const s = sicht(ds);
      const pf = D.pfad(id);
      s.offen[d] = [...new Set((s.offen[d] || []).concat(pf.slice(0, -1)))];
      if (s.versteckt[d]) s.versteckt[d] = s.versteckt[d].filter((x) => !pf.includes(x));
      s.aus = s.aus.filter((x) => x !== d);
      if (s.fokus) s.fokus = null;
    }
    if (Z.ansicht !== "fluss") Z.ansicht = "fluss";
    if (Z.tabelle) Z.tabelle = false;
    alles(true);
    const g = graphen.find((x) => x && !x.fehler);
    if (!g) return;
    const D = FF.modell.vorbereiten(g.ds).dims[d];
    const pf = D ? D.pfad(id) : [id];
    let k = null;
    for (let i = pf.length - 1; i >= 0 && !k; i--) k = g.knoten.find((x) => x.dim === d && x.id === pf[i]);
    if (!k) { melde(t("Diese Position ist in der gewählten Gliederung und im Jahr {jahr} nicht enthalten.", { jahr: Z.jahr })); return; }
    if (k.id !== id) melde(t("„{name}“ ist hier nur als Teil von „{teil}“ ausgewiesen.", { name: D.map.get(id).name, teil: k.name }));
    detail = { dsId: g.ds.id, typ: "knoten", key: k.key };
    zeigeDetail(true);
    const el = document.querySelector(`#diagramme .kn[data-key="${CSS.escape(k.key)}"]`);
    if (el) {
      const huelle = el.closest(".huelle");
      const r = el.getBoundingClientRect(), rh = huelle.getBoundingClientRect();
      schiebe(huelle, r.left - rh.left - rh.width / 2, 0);
      const roller = FF.rahmen.roller(), feld = roller === window ? 0 : roller.getBoundingClientRect().top;
      if (r.top < feld + 80 || r.bottom > window.innerHeight * (istBlatt() ? 0.4 : 0.9)) roller.scrollBy({ top: r.top - feld - 140, behavior: weniger() ? "auto" : "smooth" });
      el.classList.add("puls");
      setTimeout(() => el.classList.remove("puls"), 1400);
    }
  }
  const weniger = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ───────── Zoom und Verschieben ───────── */
  function zoomAnzeige() {
    const b = $("b-zoom-fit");
    const wert = FF.fmt.prozentGanz(Z.zoom * 100);
    b.textContent = wert;
    const lab = t("Zoom {wert} – auf 100 % zurücksetzen", { wert });
    b.title = lab;
    b.setAttribute("aria-label", lab);
    b.disabled = Math.abs(Z.zoom - 1) < 0.01 && !FF.sankey.kameraBewegt();
    $("b-zoom-aus").disabled = Z.zoom <= 0.26;
    $("b-zoom-ein").disabled = Z.zoom >= 3.99;
  }
  /* Zoom setzen: nur die Diagrammgrafik, um den Anker (Zeiger) bzw. die Bildmitte */
  const diagrammBilder = () => [...document.querySelectorAll("#diagramme svg.sankey")];
  function setzeZoom(z, anker) {
    const neu = Math.min(4, Math.max(0.25, z));
    if (Math.abs(neu - Z.zoom) < 1e-3) return;
    Z.zoom = neu;
    let rollen = 0;
    for (const svg of diagrammBilder()) {
      const r = FF.sankey.zoome(svg, neu, anker), b = svg.getBoundingClientRect();
      if (!rollen && b.top < window.innerHeight && b.bottom > 0 && (!anker || (anker.y >= b.top && anker.y <= b.bottom))) rollen = r;
    }
    // Rollen nur, wenn die Seite schon unter der Werkzeugleiste steht; sonst bliebe das Diagramm nicht an seinem Platz
    const roller = FF.rahmen.roller();
    if (rollen && !vollbild && (roller === window ? window.scrollY : roller.scrollTop) > 0) roller.scrollBy(0, rollen);
    zoomAnzeige();
    speichere();
  }
  const zoomKnopf = (z) => setzeZoom(z);
  /* 100 %: Zoom und Ausschnitt in die Ausgangslage */
  function zoomZurueck() {
    setzeZoom(1);
    FF.sankey.kameraZurueck();
    zoomAnzeige();
  }
  function einpassen() {
    const bilder = diagrammBilder();
    if (!bilder.length) { setzeZoom(1); return; }
    const z = Math.min(...bilder.map((svg) => FF.sankey.einpassen(svg)));
    Z.zoom = z;
    for (const svg of bilder) { svg._r.zoom = z; FF.sankey.einpassen(svg); FF.sankey.rahme(svg); }
    zoomAnzeige();
    speichere();
  }
  /* Kann die Diagrammfläche im Vollbild noch senkrecht rollen? */
  const rollbar = (dy) => { const d = $("diagramme"); return dy > 0 ? d.scrollTop + d.clientHeight < d.scrollHeight - 1 : d.scrollTop > 0; };
  function schiebe(huelle, dx, dy) {
    const svg = huelle.querySelector("svg.sankey");
    if (!svg) return;
    if (vollbild && dy && rollbar(dy)) { $("diagramme").scrollTop += dy; dy = 0; }
    FF.sankey.schiebe(svg, dx, dy);
    zoomAnzeige();
  }
  const gesten = (huelle) => FF.gesten.binde(huelle, {
    zoom: () => Z.zoom, grenzen: [0.25, 4], setze: setzeZoom, schiebe, rollbar, beginn: () => tooltip.weg(),
  });
  /* Strg/⌘ + Rad bzw. Trackpad-Pinch über Menüs und Leisten zoomt die Grafik, nicht die ganze Anwendung.
     Strg + Plus/Minus im Browser bleibt unberührt. */
  function zoomUeberall(ev) {
    if (!(ev.ctrlKey || ev.metaKey) || ev.defaultPrevented || document.querySelector("dialog[open]")) return;
    const fluss = Z.ansicht === "fluss" && !Z.tabelle && diagrammBilder().length, karte = Z.ansicht === "welt";
    if (!fluss && !karte) return;
    ev.preventDefault();
    const f = Math.min(1.2, Math.max(1 / 1.2, Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 16 : 1) * 0.01)));
    if (fluss) setzeZoom(Z.zoom * f); else FF.welt.zoome(f);
  }

  /* ───────── Ereignisse ───────── */
  function verdrahten() {
    $("w-land").addEventListener("change", (ev) => waehleLand(ev.target.value));
    $("w-kette").addEventListener("change", (ev) => {
      Z.kette[Z.bereich] = ev.target.value;
      const mit = jahreMitDaten();
      if (!Z.jahrAuto && mit.length && !mit.includes(Z.jahr)) {
        melde(t("Diese Gliederung gibt es für {jahr} nicht; gezeigt wird {neu}.", { jahr: Z.jahr, neu: mit[mit.length - 1] }), true);
        Z.jahr = mit[mit.length - 1];
      }
      detail = null; auswahl.clear(); alles();
    });
    $("w-jahr").addEventListener("change", (ev) => setzeJahr(ev.target.value));
    for (const [id, d] of [["b-jahr-zurueck", -1], ["b-jahr-vor", 1]]) $(id).addEventListener("click", () => {
      const liste = jahreWaehlbar(), j = liste[liste.indexOf(Z.jahr) + d];
      if (j) setzeJahr(j);
    });
    $("w-vgl").addEventListener("change", (ev) => { Z.vgl = ev.target.value || null; alles(false); });
    $("w-einheit").addEventListener("change", (ev) => { [Z.einheit, Z.preise = null] = ev.target.value.split(":"); alles(false); });
    $("w-faerbung").addEventListener("change", (ev) => { Z.faerbung = ev.target.value; alles(false); });
    $("w-zeitdim").addEventListener("change", (ev) => { Z.zeitDim[Z.bereich] = ev.target.value; alles(); });
    $("w-von").addEventListener("change", (ev) => { Z.von = ev.target.value; alles(); });
    $("w-bis").addEventListener("change", (ev) => { Z.bis = ev.target.value; alles(); });
    $("b-zoom-ein").addEventListener("click", () => zoomKnopf(Z.zoom * 1.25));
    $("b-zoom-aus").addEventListener("click", () => zoomKnopf(Z.zoom / 1.25));
    $("b-zoom-fit").addEventListener("click", zoomZurueck);
    document.addEventListener("wheel", zoomUeberall, { passive: false });
    $("b-einpassen").addEventListener("click", einpassen);
    $("b-tabelle").addEventListener("click", () => { Z.tabelle = !Z.tabelle; alles(false); });
    $("b-vollbild").addEventListener("click", () => setzeVollbild(!vollbild));
    /* Export: in der Flussansicht das Flussdiagramm, sonst die Diagramme und Tabellen der gezeigten Ansicht */
    const imFluss = () => Z.ansicht === "fluss";
    const bilder = () => (imFluss() ? (Z.tabelle ? [] : diagrammBilder()) : [...$("ansicht-" + Z.ansicht).querySelectorAll("svg")].filter((x) => x._bild));
    FF.band.bilder = bilder;
    const ansichtName = () => { const b = document.querySelector('#s-ansicht [aria-checked="true"]'); return b ? b.textContent.trim() : ""; };
    const dateiname = () => (Z.ansicht === "welt" ? ["fiscal-flow", "karte", Z.welt.k, Z.welt.j] : ["fiscal-flow", Z.land].concat(imFluss() ? [Z.bereich, Z.jahr] : Z.ansicht === "zeit" ? [Z.bereich, "zeitverlauf"] : Z.ansicht === "planung" ? ["planung", Z.pl.t] : Z.ansicht === "laender" ? ["vergleich", Z.lv.k] : ["klima"])).join("_").toLowerCase();
    const exportTitel = () => Z.ansicht === "welt" ? "Fiscal Flow · " + ansichtName() : `Fiscal Flow · ${landName(Z.land)} · ${imFluss() ? Z.jahr : ansichtName()}` + (realGilt() ? " · " + FF.preise.kurz() : "");
    const exportQuellen = () => {
      if (Z.ansicht === "welt") return bilder()[0]._bild.quelle;
      const namen = imFluss() || Z.ansicht === "zeit" ? [] : [...$("ansicht-" + Z.ansicht).querySelectorAll(".um-quellen li a")].map((a) => a.textContent.trim());
      return namen.length ? t("Daten: {quellen}; eigene Berechnung und Darstellung.", { quellen: [...new Set(namen)].join(", ") }) : null;
    };
    $("x-csv").addEventListener("click", () => FF.export.csv(dateiname(), !imFluss() ? FF.export.tabellen($("ansicht-" + Z.ansicht)) : graphen.filter((g) => !g.fehler).map((g) => {
      const kasten = document.createElement("div");
      flussTabelle(kasten, g);
      return kasten.querySelector("table");
    })));
    $("x-svg").addEventListener("click", () => FF.export.svg(dateiname(), bilder(), exportTitel(), exportQuellen()));
    $("x-png").addEventListener("click", () => FF.export.png(dateiname(), bilder(), exportTitel(), exportQuellen()));
    $("b-auswahl").addEventListener("click", () => wahlZeigen(!document.body.classList.contains("auswahl-offen")));
    // Die aufgeklappte Auswahl liegt über dem Diagramm; ein Griff ins Diagramm schließt sie
    $("ansicht-fluss").addEventListener("pointerdown", () => { if (document.body.classList.contains("auswahl-offen")) wahlZeigen(false); });
    // Ändert die Navigationsleiste ihre Höhe (Einstellungen auf- oder zugeklappt), rückt das Diagramm mit
    if (window.ResizeObserver) new ResizeObserver(() => {
      if (!vollbild) return;
      const vorher = document.documentElement.style.getPropertyValue("--vb-nav");
      vollbildKlassen();
      if (vorher !== document.documentElement.style.getPropertyValue("--vb-nav")) requestAnimationFrame(neuZeichnen);
    }).observe(document.querySelector(".band"));
    $("b-details").addEventListener("click", () => umschaltenDetails());
    $("b-legende").addEventListener("click", umschaltenLegende);
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && vollbild) setzeVollbild(false); });
    $("b-zurueck").addEventListener("click", () => history.back());
    $("b-rueck").addEventListener("click", () => springe(-1));
    $("b-neustart").addEventListener("click", () => neustart(false));
    $("b-original").addEventListener("click", () => neustart(true));
    $("b-vor").addEventListener("click", () => springe(1));
    $("b-sprache").addEventListener("click", wechsleSprache);
    $("w-begriff").addEventListener("input", begriffeZeigen);
    $("b-hilfe").addEventListener("click", () => { hilfeInhalt(); const d = $("hilfe"); if (d.showModal) d.showModal(); else d.setAttribute("open", ""); });
    $("b-hilfe-zu").addEventListener("click", () => $("hilfe").close());
    $("hilfe").addEventListener("click", (ev) => { if (ev.target === $("hilfe")) $("hilfe").close(); });
    suchfeld();
    $("b-ebenen").addEventListener("click", () => {
      const e = $("ebenen");
      e.hidden = !e.hidden;
      $("b-ebenen").setAttribute("aria-expanded", String(!e.hidden));
      $("b-ebenen").classList.toggle("an", !e.hidden);
    });
    for (const id of ["b-kombi"]) $(id).addEventListener("click", umschaltenKombi);
    $("b-szenarien").addEventListener("click", () => setzeSzenarien(!Z.szp));
    $("b-zuruecksetzen").addEventListener("click", zuruecksetzen);
    $("b-thema").addEventListener("click", () => {
      Z.thema = istDunkel() ? "hell" : "dunkel";
      document.documentElement.classList.add("thema-wechsel");
      alles(false);
      setTimeout(() => document.documentElement.classList.remove("thema-wechsel"), 400);
    });
    $("b-teilen").addEventListener("click", async () => {
      speichere();
      const url = FF.adresse.voll(adresse(Z));
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { ok = false; }
      const b = $("b-teilen");
      b.replaceChildren(FF.icon(ok ? "check" : "link"));
      melde(t(ok ? "Link zu dieser Ansicht kopiert" : "Kopieren nicht möglich – bitte die Adresse aus der Adresszeile verwenden"));
      setTimeout(() => b.replaceChildren(FF.icon("link")), 1600);
    });
    let spielt = null;
    const spielKnopf = (an) => {
      const b = $("b-abspielen");
      const text = t(an ? "Abspielen anhalten" : "Jahre nacheinander abspielen");
      b.replaceChildren(FF.icon(an ? "pause" : "play"));
      b.title = text;
      b.setAttribute("aria-label", text);
      b.setAttribute("aria-pressed", String(an));
    };
    const halt = () => { clearInterval(spielt); spielt = spiel = null; spielKnopf(false); };
    $("b-abspielen").addEventListener("click", () => {
      if (spielt) { halt(); return; }
      // ab dem gewählten Jahr, am Ende der Reihe wieder von vorn
      const mit = jahreMitDaten(), ab = mit.indexOf(Z.jahr);
      spiel = ab >= 0 && ab < mit.length - 1 ? mit.slice(ab) : mit;
      let i = 0;
      spielKnopf(true);
      setzeJahr(spiel[0]);
      spielt = setInterval(() => {
        i++;
        if (!spiel || i >= spiel.length) { halt(); alles(false); return; }
        setzeJahr(spiel[i]);
      }, spiel.length > 6 ? 1000 : 1600);
    });
    for (const e of [$("w-jahr"), $("b-jahr-zurueck"), $("b-jahr-vor")]) for (const typ of ["pointerdown", "keydown"]) e.addEventListener(typ, () => { if (spielt) halt(); }, true);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!Z.thema) alles(false); });
    let rt = null, breite = window.innerWidth, hoehe = window.innerHeight;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const hoeheAnders = vollbild && Math.abs(window.innerHeight - hoehe) >= 8;
        hoehe = window.innerHeight;
        if (Math.abs(window.innerWidth - breite) < 8 && !hoeheAnders) return;
        breite = window.innerWidth;
        if (Z.ansicht === "fluss") { for (const hh of document.querySelectorAll("#diagramme .huelle")) hh._geom = null; zeichneAlle(false); zeigeDetail(false); }
        else if (Z.ansicht === "zeit") zeitansicht();
        else if (Z.ansicht === "ueberleitung") ueberleitungen();
      }, 160);
    });
    // Breite der Diagrammfläche beobachten (z. B. wenn die Bildlaufleiste der Seite erscheint)
    if (window.ResizeObserver) {
      let raf = 0;
      const ro = new ResizeObserver((eintraege) => {
        const b = Math.round(eintraege[0].contentRect.width);
        const alt = $("diagramme")._breite || 0;
        if (!b || Math.abs(b - alt) < 3 || Z.ansicht !== "fluss" || Z.tabelle) return;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { for (const hh of document.querySelectorAll("#diagramme .huelle")) hh._geom = null; zeichneAlle(false); });
      });
      ro.observe($("diagramme"));
      // Verlaufsdiagramme haben feste Pixelbreiten: beim Drehen oder Verbreitern neu zeichnen
      let zeitBreite = 0, zr = 0;
      new ResizeObserver((eintraege) => {
        const b = Math.round(eintraege[0].contentRect.width);
        if (!b || Math.abs(b - zeitBreite) < 3) return;
        zeitBreite = b;
        if (Z.ansicht !== "zeit") return;
        clearTimeout(zr);
        zr = setTimeout(zeitansicht, 60);
      }).observe($("ansicht-zeit"));
    }
    window.addEventListener("hashchange", () => {
      const alt = FF.adresse.alterLink(), a = alt ? null : FF.adresse.lies(location.hash.slice(1));
      if (!alt && !a) return; // anderer Anker
      const neu = alt ? pruefeZustand(alt) : ausAdresse(a, Z);
      if (adresse(neu) === adresse(Z)) return;
      Z = neu;
      auswahl.clear();
      detail = null;
      alles(false);
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if ($("hilfe").open) return;
        if (auswahl.size) { auswahl.clear(); alles(false); }
        else if (detail) schliesseDetail();
        else if (vollbild) setzeVollbild(false);
        return;
      }
      const ziel = ev.target;
      if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "SELECT" || ziel.tagName === "TEXTAREA")) return;
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
        const k = ev.key.toLowerCase();
        if (k === "z" && !ev.shiftKey) { if (springe(-1)) ev.preventDefault(); }
        else if (k === "y" || (k === "z" && ev.shiftKey)) { if (springe(1)) ev.preventDefault(); }
      } else if (ev.key === "/" && Z.ansicht === "fluss" && !$("hilfe").open) { ev.preventDefault(); $("w-suche").focus(); }
      else if (ev.key === "?") { ev.preventDefault(); $("b-hilfe").click(); }
      else if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key.toLowerCase() === "f" && !$("hilfe").open) { ev.preventDefault(); setzeVollbild(!vollbild); }
      else if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && Z.ansicht === "fluss" && !$("hilfe").open) {
        const k = ev.key.toLowerCase();
        if (k === "d") { ev.preventDefault(); umschaltenDetails(); }
        else if (k === "l") { ev.preventDefault(); umschaltenLegende(); }
      }
    });
  }

  FF.icons.einsetzen();
  // Höhe der Kopfbereiche messen: Oben stehen bleibt nur die Ansichtsleiste (--oben), Kopfzeile und Auswahl rollen weg
  (function messen() {
    const kopf = document.querySelector(".kopfzeile"), tabs = document.querySelector(".ansichten");
    const setze = () => {
      // Bruchteile behalten: gerundete Höhen ließen einen Spalt, durch den der Inhalt beim Rollen schien
      document.documentElement.style.setProperty("--kopf-h", kopf.getBoundingClientRect().height.toFixed(2) + "px");
      document.documentElement.style.setProperty("--oben", Math.max(0, tabs.getBoundingClientRect().height - 1).toFixed(2) + "px");
      document.documentElement.style.setProperty("--feld-h", $("inhalt").clientHeight + "px");
    };
    setze();
    if (window.ResizeObserver) { const ro = new ResizeObserver(setze); ro.observe(kopf); ro.observe(tabs); ro.observe($("inhalt")); }
  })();
  const starten = () => {
  lade();
  landGeladen = FF.laden.hat(Z.land) ? Z.land : "AT";
  FF.band.start(() => alles(false));
  FF.rahmen.start();
  verdrahten();
  alles(false);
  nachNeustart();
  // Vorschau als Claude-Artefakt: Zustand über ein Neuladen der Seite hinweg behalten (anderswo ohne Wirkung)
  try {
    const hot = window.claude && window.claude.hot;
    if (hot) {
      if (hot.snapshot) hot.snapshot(() => JSON.parse(JSON.stringify(Z)));
      if (hot.ready) hot.ready((d) => { if (d && typeof d === "object" && d.land) { Z = pruefeZustand(d); alles(false); } });
    }
  } catch (e) { /* ohne Vorschau-Umgebung */ }
  };
  const vorab = landVorab();
  FF.laden.land(vorab, (gut) => {
    if (gut) { starten(); return; }
    const p = h("p", "fehlt-hinweis", null);
    p.textContent = "Daten nicht geladen – bitte die Seite neu laden. / Data not loaded – please reload the page.";
    $("inhalt").prepend(p);
  });
  FF.app = { zustand: () => Z, graphen: () => graphen, springe, zeigePosition };
})(window.FF = window.FF || {});
