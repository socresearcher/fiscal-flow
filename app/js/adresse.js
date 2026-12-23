/* Kurze, lesbare Adressen:  /de/sozialschutz?country=de&year=2025&open=art:versicherte

   Pfad:     Sprache, dann Bereich (bzw. „ueberleitungen“/„bridges“, die alle Bereiche verbinden)
   Parameter: nur, was vom Standard abweicht und in der gezeigten Ansicht wirkt
   Ohne Server (file://), in Unterordnern und in eingebetteten Vorschauen steht dieselbe Angabe hinter „#“.
   Die Pfade liefert app/_redirects auf die Startseite aus; neue Wörter dort ergänzen (tools/check-texts.js prüft das).
   Alte Links (ganzer Zustand als JSON hinter „#“) werden weiter gelesen. */
(function (FF) {
  "use strict";
  const WORTE = {
    en: { wirtschaft: "economy", staat: "government", sozial: "social-protection", ueberleitung: "bridges" },
    de: { wirtschaft: "wirtschaft", staat: "staat", sozial: "sozialschutz", ueberleitung: "ueberleitungen" },
  };
  // Zustandsfeld → Parameter und Werte; die Namen sind in beiden Sprachen gleich, damit Links beim Umschalten gültig bleiben
  // Eurostat-Kürzel der EU-Staaten, in der Adresse klein geschrieben
  const LAND = Object.fromEntries("AT BE BG HR CY CZ DK DE EE FI FR EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE NO IS CH".split(" ").map((l) => [l, l.toLowerCase()]));
  const ANSICHT = { fluss: "flows", zeit: "time", quellen: "sources", szenarien: "scenarios", welt: "map", kette: "chain", umwelt: "climate", planung: "planning", laender: "compare" };
  // Felder der Klimaansicht → Parameter; der Standard wird nicht geschrieben
  const KLIMA = [["j", "period", null], ["g", "gas", "GHG"], ["m", "measure", "bip"], ["p", "population", null], ["a", "growth", null], ["t", "intensity", null], ["zj", "until", 2040], ["red", "target", 55]];
  // Felder des Ländervergleichs → Parameter; „with“ ist eine Liste
  const LAENDERVERGLEICH = [["j", "period", null], ["k", "item", "TE"], ["m", "per", "bip"]];
  // Felder der Planungsansicht → Parameter
  const PLANUNG = [["t", "topic", "haushalt"], ["v", "with", "EU"], ["k", "indicator", null], ["j", "period", null], ["y", "asof", null], ["s", "primary", null], ["g", "growth", null], ["z", "interest", null],
    ["f", "cost", "alterung"], ["al", "joblosses", null], ["aw", "rehired", null], ["ap", "output", null], ["lo", "wage", null], ["mi", "emissioncut", null],
    ["n", "quantity", "bip"], ["e", "energy", "strom_haushalt"], ["ps", "power", null], ["po", "fuel", null], ["pw", "passthrough", null], ["pc", "payrise", null], ["pi", "indexation", null], ["pz", "rates", null], ["pb", "gdp", null]];
  const THEMA = { haushalt: "budget", verteilung: "distribution", demografie: "population", wirtschaft: "economy", klima: "climate", folgekosten: "costs", preise: "prices", vergleich: "countries" };
  const KOSTEN = { alterung: "ageing", umwelt: "environment", arbeit: "unemployment" };
  const EINHEIT = { mrd: "bn", anteil: "share", bip: "gdp" };
  const PREISE = { bip: "real-gdp", hvpi: "real-cpi" }; // Mrd. € zu Preisen des Basisjahrs, siehe preise.js
  const FAERBUNG = { kategorie: "category", richtung: "direction", veraenderung: "change" };
  const SCHALTER = { tabelle: "table", intern: "internal", zwischen: "sublevels", festerMassstab: "fixedscale" };
  const rueck = (karte, wert) => Object.keys(karte).find((k) => karte[k] === wert);

  const codiere = (x) => encodeURIComponent(x).replace(/%3A/g, ":").replace(/%2C/g, ",").replace(/%3B/g, ";");
  const gleich = (a, b) => [...a].sort().join() === [...b].sort().join();

  /* Sicht eines Datensatzes: Aufgeklapptes, Ausgeblendetes, Gruppen, ausgelassene Stufen, Fokus */
  function sichtParameter(s, standard, zusatz, out) {
    const listen = (m, gilt) => Object.keys(m || {}).filter((d) => gilt(d, m[d] || [])).map((d) => d + ":" + m[d].join(",")).join(";");
    const offen = listen(s.offen, (d, l) => !gleich(l, standard.offen[d] || []));
    if (offen) out.push(["open" + zusatz, offen]);
    const weg = listen(s.versteckt, (d, l) => l.length);
    if (weg) out.push(["hide" + zusatz, weg]);
    const gruppen = Object.keys(s.gruppen || {}).flatMap((d) => s.gruppen[d].map((g) => [d, encodeURIComponent(g.id), encodeURIComponent(g.name), g.m.join(",")].join(":"))).join(";");
    if (gruppen) out.push(["group" + zusatz, gruppen]);
    if (s.aus && s.aus.length) out.push(["skip" + zusatz, s.aus.join(",")]);
    if (s.fokus) out.push(["focus" + zusatz, s.fokus.dim + ":" + s.fokus.id]);
  }
  function sichtLesen(q, zusatz) {
    const s = {};
    const listen = (text) => {
      const m = {};
      for (const teil of text.split(";")) { const i = teil.indexOf(":"); if (i > 0) m[teil.slice(0, i)] = teil.slice(i + 1).split(",").filter(Boolean); }
      return m;
    };
    if (q.has("open" + zusatz)) s.offen = listen(q.get("open" + zusatz));
    if (q.has("hide" + zusatz)) s.versteckt = listen(q.get("hide" + zusatz));
    if (q.has("group" + zusatz)) {
      s.gruppen = {};
      for (const teil of q.get("group" + zusatz).split(";")) {
        const [d, id, name, m] = teil.split(":");
        if (!m) continue;
        try { (s.gruppen[d] = s.gruppen[d] || []).push({ id: decodeURIComponent(id), name: decodeURIComponent(name), m: m.split(",") }); } catch (e) { /* beschädigter Link */ }
      }
    }
    if (q.has("skip" + zusatz)) s.aus = q.get("skip" + zusatz).split(",");
    if (q.has("focus" + zusatz)) { const f = q.get("focus" + zusatz), i = f.indexOf(":"); if (i > 0) s.fokus = { dim: f.slice(0, i), id: f.slice(i + 1) }; }
    return Object.keys(s).length ? s : null;
  }

  /* Zustand → „de/sozialschutz?…“; S = Standardzustand, sichtStandard(dsId) = Standardsicht */
  function aus(Z, S, sichtStandard) {
    const ueb = Z.ansicht === "ueberleitung";
    const p = [];
    const wenn = (an, name, wert) => { if (an) p.push([name, wert]); };
    wenn(Z.land !== S.land, "country", LAND[Z.land]);
    wenn(!ueb && Z.ansicht !== S.ansicht, "view", ANSICHT[Z.ansicht]);
    if (Z.ansicht === "szenarien") wenn(FF.szenarien.alsText(Z.sz), "s", FF.szenarien.alsText(Z.sz));
    if (Z.ansicht === "fluss" && Z.szp) {
      p.push(["levers", "1"]);
      wenn(FF.szenarien.alsText(Z.sz), "s", FF.szenarien.alsText(Z.sz));
    }
    const kombi = Z.ansicht === "fluss" && Z.kombi;
    wenn(kombi, "combine", kombi ? kombi.join(",") : "");
    if (Z.ansicht === "welt" && Z.welt) {
      wenn(Z.welt.k !== "bip_kopf_kkp", "indicator", Z.welt.k);
      wenn(Z.welt.j !== "neu", "period", Z.welt.j);
      wenn(Z.welt.g, "trade", "all");
      wenn(Z.welt.g && Z.welt.n, "links", Z.welt.n);
      wenn(Z.welt.p !== "globus", "globe", "0");
      wenn(Z.welt.l, "countries", Z.welt.l && (Z.welt.l.join(",") || "-"));
      wenn(Z.welt.d != null, "detail", Z.welt.d || "-");
    }
    if (Z.ansicht === "umwelt" && Z.um) for (const [f, name, vor] of KLIMA) wenn(Z.um[f] != null && Z.um[f] !== vor, name, String(Z.um[f]));
    if (Z.ansicht === "laender" && Z.lv) {
      for (const [f, name, vor] of LAENDERVERGLEICH) wenn(Z.lv[f] != null && Z.lv[f] !== vor, name, String(Z.lv[f]));
      wenn(Z.lv.l, "with", Z.lv.l && (Z.lv.l.join(",") || "-"));
    }
    if (Z.ansicht === "planung" && Z.pl) {
      for (const [f, name, vor] of PLANUNG) wenn(Z.pl[f] != null && Z.pl[f] !== vor, name, f === "t" ? THEMA[Z.pl.t] : f === "f" ? KOSTEN[Z.pl.f] : String(Z.pl[f]));
      wenn(Z.pl.a, "ageing", "1");
      wenn(Z.pl.ue, "inpath", "1");
      wenn(Z.pl.up, "pricesinpath", "1");
      wenn(Z.pl.m.length, "measures", FF.planung.alsText(Z.pl.m));
    }
    if (Z.ansicht === "kette" && Z.gk) {
      wenn(!Z.jahrAuto, "year", Z.jahr);
      wenn(Z.gk.a !== "cofog", "expenditure", Z.gk.a);
      wenn(Z.gk.k, "item", Z.gk.k);
    }
    if (Z.ansicht !== "quellen" && Z.ansicht !== "szenarien" && Z.ansicht !== "welt" && Z.ansicht !== "kette" && Z.ansicht !== "umwelt" && Z.ansicht !== "planung" && Z.ansicht !== "laender") {
      wenn(!ueb && Z.kette[Z.bereich] !== S.kette[Z.bereich], "breakdown", Z.kette[Z.bereich]);
      if (Z.ansicht === "zeit") {
        wenn(Z.zeitDim[Z.bereich], "stage", Z.zeitDim[Z.bereich]);
        wenn(Z.von !== S.von, "from", Z.von);
        wenn(Z.bis !== S.bis, "to", Z.bis);
      }
      wenn(!Z.jahrAuto, "year", Z.jahr);
      wenn(Z.vgl, "compare", Z.vgl);
      if (Z.preise && Z.einheit === "mrd" && !ueb) wenn(true, "unit", PREISE[Z.preise]);
      else wenn(Z.einheit !== S.einheit, "unit", EINHEIT[Z.einheit]);
      if (!ueb) {
        wenn(Z.faerbung !== S.faerbung, "colour", FAERBUNG[Z.faerbung]);
        wenn(Z.schwelle !== S.schwelle, "bundle", String(Z.schwelle));
        for (const [feld, name] of Object.entries(SCHALTER)) wenn(Z[feld] !== S[feld], name, Z[feld] ? "1" : "0");
        if (kombi) {
          for (const ds of FF.verbund.teile(Z.land, kombi)) if (Z.sicht[ds.id]) sichtParameter(Z.sicht[ds.id], sichtStandard(ds.id), "." + ds.id.slice(3), p);
        } else {
          const id = Z.land + "-" + Z.bereich;
          if (Z.sicht[id]) sichtParameter(Z.sicht[id], sichtStandard(id), "", p);
        }
      }
    }
    return Z.sprache + "/" + WORTE[Z.sprache][ueb ? "ueberleitung" : Z.bereich] + (p.length ? "?" + p.map(([k, v]) => k + "=" + codiere(v)).join("&") : "");
  }

  /* „de/sozialschutz?…“ → Angaben für pruefeZustand(); null, wenn es keine solche Adresse ist */
  function lies(text) {
    const [pfad, ...rest] = text.replace(/^\/+/, "").split("?");
    const [sprache, wort] = pfad.replace(/\/+$/, "").split("/");
    if (!WORTE[sprache]) return null;
    const z = { sprache };
    if (!wort) return z;
    // Wörter beider Sprachen annehmen
    const feld = rueck(WORTE[sprache], wort) || rueck(WORTE.en, wort) || rueck(WORTE.de, wort);
    if (!feld) return null;
    const q = new URLSearchParams(rest.join("?"));
    z.genau = true;
    if (feld === "ueberleitung") z.ansicht = feld; else z.bereich = feld;
    const nimm = (name, setze) => { if (q.has(name)) { const v = q.get(name); if (v) setze(v); } };
    nimm("country", (v) => { z.land = rueck(LAND, v); });
    if (feld !== "ueberleitung") nimm("view", (v) => { z.ansicht = rueck(ANSICHT, v); });
    nimm("breakdown", (v) => { z.kette = { [z.bereich]: v }; });
    nimm("stage", (v) => { z.zeitDim = { [z.bereich]: v }; });
    for (const [name, f] of [["from", "von"], ["to", "bis"], ["year", "jahr"], ["compare", "vgl"], ["bundle", "schwelle"]]) nimm(name, (v) => { z[f] = v; if (f === "jahr") z.jahrAuto = false; });
    nimm("s", (v) => { z.sz = FF.szenarien.ausText(v); });
    if (z.ansicht === "kette") {
      z.gk = {};
      nimm("expenditure", (v) => { z.gk.a = v; });
      nimm("item", (v) => { z.gk.k = v; });
    }
    if (z.ansicht === "planung") {
      z.pl = {};
      for (const [f, name] of PLANUNG) nimm(name, (v) => { z.pl[f] = f === "t" ? rueck(THEMA, v) : f === "f" ? rueck(KOSTEN, v) : v; });
      nimm("ageing", (v) => { z.pl.a = v === "1"; });
      nimm("inpath", (v) => { z.pl.ue = v === "1"; });
      nimm("pricesinpath", (v) => { z.pl.up = v === "1"; });
      nimm("measures", (v) => { z.pl.m = FF.planung.ausText(v); });
    }
    if (z.ansicht === "laender") {
      z.lv = {};
      for (const [f, name] of LAENDERVERGLEICH) nimm(name, (v) => { z.lv[f] = v; });
      nimm("with", (v) => { z.lv.l = v === "-" ? [] : v.split(","); });
    }
    if (z.ansicht === "umwelt") {
      z.um = {};
      for (const [f, name] of KLIMA) nimm(name, (v) => { z.um[f] = v; });
    }
    if (z.ansicht === "welt") {
      z.welt = {};
      nimm("indicator", (v) => { z.welt.k = v; });
      nimm("period", (v) => { z.welt.j = v; });
      nimm("trade", (v) => { z.welt.g = v === "all"; });
      nimm("links", (v) => { z.welt.n = +v; });
      nimm("globe", (v) => { z.welt.p = v === "0" ? "karte" : "globus"; });
      nimm("countries", (v) => { z.welt.l = v.split(","); });
      // Ältere Links nennen das Land nur hier; es gilt für alle Ansichten
      nimm("detail", (v) => { z.welt.d = v === "-" ? "" : v; if (FF.welt.land(v)) z.land = FF.welt.land(v); });
    }
    nimm("levers", (v) => { z.szp = v === "1"; });
    nimm("unit", (v) => { z.preise = rueck(PREISE, v) || null; z.einheit = z.preise ? "mrd" : rueck(EINHEIT, v); });
    nimm("colour", (v) => { z.faerbung = rueck(FAERBUNG, v); });
    for (const [f, name] of Object.entries(SCHALTER)) nimm(name, (v) => { z[f] = v === "1"; });
    if (z.bereich) {
      z.sicht = {};
      const land = z.land || "AT";
      nimm("combine", (v) => { z.kombi = v.split(","); });
      if (z.kombi) for (const teil of ["verbund", "wirtschaft", "staat", "sozial"]) {
        const s = sichtLesen(q, "." + teil);
        if (s) z.sicht[land + "-" + teil] = s;
      }
      else {
        const s = sichtLesen(q, "");
        if (s) z.sicht[land + "-" + z.bereich] = s;
      }
    }
    for (const k of Object.keys(z)) if (z[k] === undefined) delete z[k];
    return z;
  }

  /* Echte Pfade nur auf der eigenen Seite an der Wurzel einer Domain; sonst „#“ */
  let mitPfad = false;
  try { mitPfad = /^https?:$/.test(location.protocol) && window.top === window && /^\/((en|de)(\/[a-z-]*)?)?$/.test(location.pathname); } catch (e) { /* eingebettet */ }

  function aktuelle() { return mitPfad && !/^#\/?(en|de)(\/|$)/.test(location.hash) ? location.pathname + location.search : location.hash.replace(/^#/, ""); }
  function voll(adresse) { return mitPfad ? location.origin + "/" + adresse : location.href.split("#")[0] + "#/" + adresse; }
  /* Alter Link: ganzer Zustand als JSON hinter „#“ */
  function alterLink() {
    if (!/^#(%7B|\{)/i.test(location.hash)) return null;
    try { return JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; }
  }
  FF.adresse = { aus, lies, aktuelle, voll, alterLink, WORTE };
})(window.FF = window.FF || {});
