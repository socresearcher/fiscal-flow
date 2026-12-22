/* Mehrere Bereiche in einer Ansicht.
   Wirtschaft + Staat wird zu einem durchgängigen Datensatz: zahlende Sektoren → gezahlte Abgabe → Einnahmen des Staates → Staat → Ausgaben.
   Er besteht ausschließlich aus Zeilen der beiden amtlichen Datensätze; nichts wird geschätzt, aufgeteilt oder angeglichen.
   Zum Sozialschutz gibt es keinen veröffentlichten Übergang (andere Abgrenzung): Dort steht eine Nahtstelle ohne Band. */
(function (FF) {
  "use strict";
  const BEREICHE = ["wirtschaft", "staat", "sozial"];
  const ABGABEN = ["D2", "D5", "D61"];
  const cache = new Map();

  const original = (land, bereich) => FF.daten.datensaetze.find((d) => d.land === land && d.bereich === bereich);

  /* Zeilen aller Tabellen eines Datensatzes für zwei Stufen */
  const tabelle = (ds, a, b) => ds.fakten.find((f) => f.dims[0] === a && f.dims[1] === b);

  function bauen(land) {
    const w = original(land, "wirtschaft"), s = original(land, "staat");
    const gezahlt = tabelle(w, "sektor", "abgabe"), erhalten = tabelle(w, "abgabe", "empfaenger"), einnahmen = tabelle(s, "ein", "staat");
    const jahre = einnahmen.jahre.filter((j) => gezahlt.jahre.includes(j) && erhalten.jahre.includes(j));
    const quellen = (...fs) => [...new Set(fs.flatMap((f) => f.quellen || []))];
    const staatKnoten = s.dims.staat.knoten[0];
    const andere = w.dims.empfaenger.knoten.filter((k) => k.id !== "S13" && erhalten.zeilen.some((z) => z[1] === k.id));
    const rest = erhalten.zeilen.filter((z) => z[1] !== "S13" && z[2].some((v) => v));
    const addiere = (zeilen, schluessel) => {
      const m = new Map();
      for (const z of zeilen) {
        const k = schluessel(z), alt = m.get(k) || FF.daten.jahre.map(() => null);
        m.set(k, alt.map((v, j) => (z[2][j] == null ? v : (v || 0) + z[2][j])));
      }
      return [...m.entries()];
    };
    // Die Einnahmen des Staates bleiben Gliederung und Werte der Staatsansicht. Davor steht als eigene Stufe, was die
    // Sektoren je Abgabe zahlen; was andere als der Staat erhalten, läuft in eine eigene Position außerhalb seines Baums.
    const V = FF.modell.vorbereiten(s).dims.ein;
    const zumStaat = [];
    for (const z of einnahmen.zeilen) {
      const a = V.pfad(z[0]).find((x) => ABGABEN.includes(x));
      if (a) zumStaat.push([a, z[0], z[2]]);
    }
    const zuAnderen = addiere(rest, (z) => z[0]).map(([a, werte]) => [a, "ANDERE", werte]);
    const dims = {
      sektor: w.dims.sektor,
      abgabe: Object.assign({}, w.dims.abgabe, { name: FF.t("Gezahlte Abgaben"), kurz: FF.t("Gezahlt"),
        knoten: w.dims.abgabe.knoten.map((k) => Object.assign({}, k, { name: FF.t("{name}, gezahlt", { name: k.name }) })) }),
      ein: Object.assign({}, s.dims.ein, { knoten: s.dims.ein.knoten.concat([{ id: "ANDERE", name: FF.t("an andere Empfänger") }]) }),
      staat: Object.assign({}, s.dims.staat, { name: FF.t("Staat und andere Empfänger"), kurz: FF.t("Empfänger"),
        knoten: [staatKnoten].concat(andere.map((k) => ({ id: k.id, name: k.name }))) }),
      cofog: s.dims.cofog,
      ausart: s.dims.ausart,
    };
    const fakten = [
      Object.assign({}, gezahlt, { id: "v-gezahlt" }),
      Object.assign({}, einnahmen, { id: "v-abgabe", dims: ["abgabe", "ein"], jahre, quellen: quellen(einnahmen, erhalten), hinweis: null,
        zeilen: zumStaat.concat(zuAnderen) }),
      Object.assign({}, einnahmen, { id: "v-empfaenger", jahre, quellen: quellen(einnahmen, erhalten),
        zeilen: einnahmen.zeilen.concat(addiere(rest, (z) => z[1]).map(([e, werte]) => ["ANDERE", e, werte])) }),
    ].concat(s.fakten.filter((f) => f !== einnahmen).map((f) => Object.assign({}, f, { id: "v-" + f.id })));
    const kette = (k) => ({ id: k.id, name: FF.t("Sektoren → {kette}", { kette: k.name }), dims: ["sektor", "abgabe"].concat(k.dims),
      bilanz: "staat", legende: k.legende });
    const status = {};
    for (const j of FF.daten.jahre) status[j] = [...new Set([s.jahrStatus[j], w.jahrStatus[j]].filter(Boolean))].join(" · ");
    const jahrFest = {};
    for (const j of FF.daten.jahre) jahrFest[j] = !!((s.jahrFest || {})[j] && (w.jahrFest || {})[j]);
    return Object.assign({}, s, {
      id: land + "-verbund", simId: s.id, titel: FF.t("Wirtschaft und Staat"), dims, fakten, ketten: s.ketten.map(kette), jahrStatus: status,
      jahrFest, quellenListe: [...new Set((s.quellenListe || []).concat(w.quellenListe || []))], _v: null,
    });
  }

  /* Namen folgen der Sprache, darum je Sprache neu aufbauen */
  function datensatz(land) {
    const key = land + "|" + FF.sprache.aktuell();
    if (!cache.has(key)) cache.set(key, bauen(land));
    return cache.get(key);
  }
  const finde = (id) => FF.daten.datensaetze.find((d) => d.id === id) || (/^[A-Z]{2}-verbund$/.test(id) ? datensatz(id.slice(0, 2)) : undefined);

  /* Gewählte Bereiche → anzuzeigende Datensätze */
  function teile(land, kombi) {
    const out = [];
    // ohne Sektorkonten (Bulgarien) lassen sich die Bereiche nicht verketten, sie stehen dann nebeneinander
    if (kombi.includes("wirtschaft") && kombi.includes("staat") && original(land, "wirtschaft").dims.sektor) out.push(datensatz(land));
    else for (const b of ["wirtschaft", "staat"]) if (kombi.includes(b)) out.push(original(land, b));
    if (kombi.includes("sozial")) out.push(original(land, "sozial"));
    return out;
  }
  /* Gültige Auswahl (mindestens zwei Bereiche, feste Reihenfolge) oder null */
  function pruefe(kombi) {
    if (!Array.isArray(kombi)) return null;
    const k = BEREICHE.filter((b) => kombi.includes(b));
    return k.length >= 2 ? k : null;
  }

  /* Gegenprobe an der Nahtstelle Wirtschaft → Staat, je Abgabe (Mio. €) */
  function pruefung(land, ji) {
    const w = original(land, "wirtschaft"), s = original(land, "staat");
    const V = FF.modell.vorbereiten(s).dims.ein;
    const summe = (f, gilt) => f.zeilen.reduce((a, z) => a + (gilt(z) ? z[z.length - 1][ji] || 0 : 0), 0);
    return ABGABEN.map((a) => {
      const sektorkonto = summe(tabelle(w, "abgabe", "empfaenger"), (z) => z[0] === a && z[1] === "S13");
      return {
        abgabe: a, name: V.map.get(a).name,
        gezahlt: summe(tabelle(w, "sektor", "abgabe"), (z) => z[1] === a),
        empfangen: summe(tabelle(w, "abgabe", "empfaenger"), (z) => z[0] === a),
        andere: summe(tabelle(w, "abgabe", "empfaenger"), (z) => z[0] === a && z[1] !== "S13"),
        staat: summe(tabelle(s, "ein", "staat"), (z) => V.pfad(z[0]).includes(a)),
        sektorkonto,
      };
    });
  }

  FF.verbund = { BEREICHE, datensatz, finde, teile, pruefe, pruefung };
})(window.FF = window.FF || {});
