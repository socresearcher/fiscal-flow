/* Gesamtkette: eine gemeinsame Struktur aus Positionen (eindeutige Kennung, Stufe, Werte, Quelle, Definition) und
   Verknüpfungen (Art, Betrag) vom Wirtschaftsbereich bis zur Staatsausgabe. Keine Werte werden geschätzt oder verteilt:
   Ein Betrag steht an einer Verknüpfung nur, wenn er so veröffentlicht oder die Differenz veröffentlichter Werte ist.
   Ohne Oberfläche, damit tools/check-kette.js jede Verknüpfung nachrechnen kann. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);

  /* Arten von Verknüpfungen */
  const ARTEN = {
    identitaet: ["Rechnerisch (Identität)", "Teil derselben Größe in der Volkswirtschaftlichen Gesamtrechnung. Kein Geld, das weitergeleitet wird."],
    zahlung: ["Zahlungsstrom (gebucht)", "In den amtlichen Konten als Zahlung zwischen diesen beiden Seiten gebucht."],
    definition: ["Zuordnung nach Definition", "Die Abgrenzung der Position sagt, wer zahlt. Ein Betrag je Zahlergruppe ist damit nicht zwingend veröffentlicht."],
    indirekt: ["Indirekt, nicht aufteilbar", "Sachlich verbunden, aber die Statistik teilt den Betrag nicht zu."],
    fehlt: ["Nicht verfügbar", "Es gibt keine veröffentlichte Zuordnung. Es wird keine geschätzt."],
  };
  const STUFEN = [
    ["bereich", "Wirtschaftsbereiche", "Bruttowertschöpfung je Bereich (NACE Rev. 2)"],
    ["bip", "BIP und Einkommensentstehung", "Zwei Rechenwege zum selben BIP: nicht addieren"],
    ["sektor", "Einkommen je Sektor", "Wer die Einkommen erhält (Sektorkonten)"],
    ["abgabe", "Gezahlte Abgaben", "D.2, D.5 und D.61 nach zahlendem Sektor"],
    ["einnahme", "Staatseinnahmen", "Gesamtstaat S.13"],
    ["ausgabe", "Staatsausgaben", "Nach Aufgabenbereich (COFOG) oder nach Art"],
    ["sozial", "Sozialschutz", "Eigene Statistik, nur zum Vergleich"],
  ];
  const SEKTOREN = ["S11", "S12", "S13", "S14_S15"];
  const HAUSHALTE = ["S14_S15"], KAPITAL = ["S11", "S12"];

  function baue(land, jahr, gliederung) {
    const K = window.FF_KETTE, L = K.laender[land], de = () => FF.sprache && FF.sprache.aktuell() === "de";
    const jk = K.jahre.indexOf(jahr), jd = FF.daten.jahre.indexOf(jahr);
    const ds = (b) => FF.daten.datensaetze.find((d) => d.id === land + "-" + b);
    const w = ds("wirtschaft"), s = ds("staat"), soz = ds("sozial");
    const begriff = (id) => { const b = (FF.daten.begriffe || []).find((x) => x.id === id); return b ? b.text : null; };
    const knoten = new Map(), kanten = [];
    const neu = (key, stufe, name, werte, o) => {
      const k = Object.assign({ key, stufe, name, werte, wert: werte ? werte[jk] : null, eltern: null, kinder: [], quelle: null, def: null }, o);
      knoten.set(key, k);
      if (k.eltern) knoten.get(k.eltern).kinder.push(key);
      return k;
    };
    const kante = (von, nach, art, betrag, text) => {
      if (knoten.has(von) && knoten.has(nach)) kanten.push({ von, nach, art, betrag: betrag == null ? null : betrag, text: text || null });
    };
    const diff = (a, ...b) => a.map((v, i) => (v == null || b.some((x) => x[i] == null) ? null : b.reduce((r, x) => r - x[i], v)));
    const summe = (reihen) => K.jahre.map((_, i) => (reihen.some((r) => r[i] != null) ? reihen.reduce((a, r) => a + (r[i] || 0), 0) : null));
    const kern = (w) => K.jahre.map((j) => w[FF.daten.jahre.indexOf(j)]); // Werte der Datensätze auf die Jahre der Kette
    const NAMA = "Eurostat nama_10_a64", VGR = "Eurostat nama_10_gdp", NASA = "Eurostat nasa_10_nf_tr";

    const ohne = K.jahre.map(() => null), da = (r) => !!r && r.some((x) => x != null);
    const posten = (id) => L.werte[id] || { B1G: ohne, D1: ohne, D11: ohne, D29X39: ohne };

    /* 1 Wirtschaftsbereiche; eine Gliederung, von der ein Land gar nichts veröffentlicht, entfällt */
    const bereiche = K.bereiche.filter((b) => b.id !== "TOTAL" && (!b.eltern || b.eltern === "TOTAL" || K.bereiche.some((x) => x.eltern === b.eltern && L.werte[x.id])));
    for (const b of bereiche) {
      const v = posten(b.id);
      neu("w:" + b.id, "bereich", de() ? b.de : b.en, v.B1G, {
        code: b.id, eltern: b.eltern && b.eltern !== "TOTAL" ? "w:" + b.eltern : null, quelle: NAMA, posten: v,
        def: t("Bruttowertschöpfung: Produktionswert minus Vorleistungen dieses Bereichs."),
      });
    }
    /* 2 BIP und Einkommensentstehung */
    const bip = L.bip, gesamt = posten("TOTAL");
    neu("bip:B1GQ", "bip", t("Bruttoinlandsprodukt (BIP)"), bip.B1GQ, { quelle: VGR, def: begriff("B.1*g") || t("BIP = Bruttowertschöpfung + Gütersteuern − Gütersubventionen.") });
    neu("bip:B1G", "bip", t("Bruttowertschöpfung aller Bereiche"), bip.B1G, { eltern: "bip:B1GQ", quelle: VGR, def: t("Summe der Wertschöpfung aller Wirtschaftsbereiche.") });
    neu("bip:D21", "bip", t("Gütersteuern (D.21)"), bip.D21, { eltern: "bip:B1GQ", quelle: VGR, def: begriff("D.21") });
    neu("bip:D31", "bip", t("abzüglich Gütersubventionen (D.31)"), bip.D31, { eltern: "bip:B1GQ", quelle: VGR, abzug: true, def: t("Wird vom BIP abgezogen.") });
    neu("e:D1", "bip", t("Arbeitnehmerentgelt (D.1)"), bip.D1, { quelle: VGR, def: begriff("D.1"), verteilung: true });
    neu("e:D11", "bip", t("Bruttolöhne und -gehälter (D.11)"), gesamt.D11, { eltern: "e:D1", quelle: NAMA, def: begriff("D.11") });
    neu("e:D12", "bip", t("Sozialbeiträge der Arbeitgeber (D.12)"), diff(gesamt.D1, gesamt.D11), { eltern: "e:D1", quelle: NAMA, def: t("D.1 minus D.11, einschließlich unterstellter Beiträge und Beiträgen an nichtstaatliche Systeme.") });
    neu("e:B2A3G", "bip", t("Betriebsüberschuss und Selbstständigeneinkommen (B.2g + B.3g)"), bip.B2A3G, { quelle: VGR, def: begriff("B.2a3g"), verteilung: true });
    neu("e:D2X3", "bip", t("Produktions- und Importabgaben abzüglich Subventionen (D.2 − D.3)"), bip.D2X3, { quelle: VGR, def: t("Saldo aus allen Produktions- und Importabgaben und allen Subventionen."), verteilung: true });
    kante("bip:B1G", "bip:B1GQ", "identitaet", bip.B1G[jk]);
    kante("bip:D21", "bip:B1GQ", "identitaet", bip.D21[jk]);
    for (const e of ["e:D1", "e:B2A3G", "e:D2X3"]) kante(e, "bip:B1GQ", "identitaet", knoten.get(e).wert, t("Verteilungsrechnung: D.1 + B.2a3g + (D.2 − D.3) = BIP"));
    /* Bereich → BIP und Einkommen */
    for (const b of bereiche) {
      const v = posten(b.id), x = (p) => v[p][jk], von = "w:" + b.id;
      const rest = x("B1G") == null || x("D1") == null || x("D29X39") == null ? null : x("B1G") - x("D1") - x("D29X39");
      kante(von, "bip:B1G", "identitaet", x("B1G"));
      kante(von, "e:D1", "identitaet", x("D1"), t("Arbeitnehmerentgelt dieses Bereichs"));
      kante(von, "e:B2A3G", "identitaet", rest, t("B.1g − D.1 − (D.29 − D.39) dieses Bereichs, berechnet"));
      kante(von, "e:D2X3", "identitaet", x("D29X39"), t("nur sonstige Produktionsabgaben abzüglich Subventionen (D.29 − D.39); Gütersteuern sind keinem Bereich zugeordnet"));
    }

    /* 3 Einkommen je Sektor */
    const sn = (id) => { const x = w.dims.sektor.knoten.find((k) => k.id === id); return x ? x.name : id; };
    const E = L.einkommen; // fehlt für Länder ohne Sektorkonten
    if (E) {
      neu("s:B2A3G", "sektor", t("Überschüsse und Selbstständigeneinkommen (B.2g + B.3g)"), E.PAID_B2A3G.S1, { quelle: NASA });
      for (const x of SEKTOREN) neu("s:B2A3G:" + x, "sektor", sn(x), E.PAID_B2A3G[x], { eltern: "s:B2A3G", quelle: NASA, sektor: x });
      neu("s:D1", "sektor", t("Empfangenes Arbeitnehmerentgelt (D.1)"), summe([E.RECV_D1.S14_S15, E.RECV_D1.S2]), { quelle: NASA, def: t("Nach Wohnsitz der Empfänger; enthält Grenzgänger und ist deshalb nicht gleich dem im Inland entstandenen D.1.") });
      for (const x of ["S14_S15", "S2"]) neu("s:D1:" + x, "sektor", sn(x), E.RECV_D1[x], { eltern: "s:D1", quelle: NASA, sektor: x });
      for (const x of SEKTOREN) kante("e:B2A3G", "s:B2A3G:" + x, "identitaet", E.PAID_B2A3G[x][jk], t("Anteil des Sektors am Betriebsüberschuss aller Bereiche"));
      for (const x of ["S14_S15", "S2"]) kante("e:D1", "s:D1:" + x, "zahlung", E.RECV_D1[x][jk], t("Empfangen nach Wohnsitz; grenzüberschreitende Entgelte eingeschlossen"));
    }
    for (const b of knoten.values()) if (b.stufe === "bereich" && !b.eltern) kante(b.key, "s:B2A3G", "fehlt", null, t("Welcher Sektor die Einkommen eines Bereichs erhält, ist hier nicht veröffentlicht."));

    /* 4 Gezahlte Abgaben */
    const tabelle = (id) => (w.fakten.find((f) => f.id === id) || { zeilen: [] }).zeilen;
    const zahl = tabelle("sektor_abgabe"), an = tabelle("abgabe_empfaenger");
    for (const a of w.dims.abgabe ? w.dims.abgabe.knoten : []) {
      const zeilen = zahl.filter((z) => z[1] === a.id), gezahlt = summe(zeilen.map((z) => kern(z[2])));
      if (!da(gezahlt)) continue;
      neu("g:" + a.id, "abgabe", a.name, gezahlt, { quelle: NASA, def: begriff(a.begriff) });
      for (const z of zeilen) neu(`g:${a.id}:${z[0]}`, "abgabe", sn(z[0]), kern(z[2]), { eltern: "g:" + a.id, quelle: NASA, sektor: z[0] });
    }
    for (const x of SEKTOREN.concat("S2")) {
      for (const a of ["D2", "D5", "D61"]) {
        const hin = t("Derselbe Sektor. Aus welchem Einkommen er zahlt, ist nicht veröffentlicht.");
        kante("s:B2A3G:" + x, `g:${a}:${x}`, "indirekt", null, hin);
        kante("s:D1:" + x, `g:${a}:${x}`, "indirekt", null, hin);
      }
    }
    if (knoten.has("g:D2")) kante("e:D2X3", "g:D2", "identitaet", knoten.get("g:D2").wert, t("D.2 ist der Abgabenteil von D.2 − D.3 (alle Empfänger, auch EU)"));
    kante("e:D12", "g:D61", "indirekt", null, t("Arbeitgeberbeiträge sind ein Teil der Sozialbeiträge; D.12 und D.61 sind verschieden abgegrenzt."));
    kante("e:D1", "g:D5", "indirekt", null, t("Lohnsteuer wird aus Arbeitsentgelten gezahlt; die Konten weisen sie nicht getrennt nach Einkommensart aus."));
    kante("e:B2A3G", "g:D5", "indirekt", null, t("Gewinn- und Einkommensteuern auf Überschüsse sind nicht getrennt nach Einkommensart veröffentlicht."));

    /* 5 und 6 Staat */
    const V = FF.modell.vorbereiten(s);
    const staat = (praefix, stufe, dim, faktId, o) => {
      const f = s.fakten.find((x) => x.id === faktId), ix = f.dims.indexOf(dim), D = V.dims[dim];
      for (const k of s.dims[dim].knoten) {
        if (k.internAb) continue;
        const zeilen = f.zeilen.filter((z) => D.pfad(z[ix]).includes(k.id));
        if (!zeilen.length) continue;
        neu(praefix + k.id, stufe, k.name, summe(zeilen.map((z) => kern(z[2]))), Object.assign({
          code: k.begriff || k.id, eltern: k.eltern && knoten.has(praefix + k.eltern) ? praefix + k.eltern : null,
          quelle: (f.quellen || []).join(", "), def: begriff(k.begriff),
        }, o));
      }
    };
    staat("r:", "einnahme", "ein", "ein_staat");
    const art = gliederung === "esvg";
    staat(art ? "u:" : "f:", "ausgabe", art ? "ausart" : "cofog", art ? "staat_ausart" : "staat_cofog");

    /* Abgaben → Staatseinnahmen */
    for (const a of ["D2", "D5", "D61"]) {
      const anStaat = an.find((z) => z[0] === a && z[1] === "S13");
      kante("g:" + a, "r:" + a, "zahlung", anStaat && anStaat[2][jd], t("Davon erhält der Staat; der Rest geht an andere Empfänger (EU, Sozialsysteme außerhalb des Staates u. a.)."));
      for (const x of SEKTOREN.concat("S2", "S1NZ")) kante(`g:${a}:${x}`, "r:" + a, "indirekt", null, t("Wie viel dieses Sektors beim Staat ankommt, ist nicht veröffentlicht."));
    }
    const def = (von, nach, text) => kante(von, nach, "definition", null, text);
    for (const x of HAUSHALTE) def("g:D5:" + x, "r:D51A_C1", t("D.51A + D.51C1: Steuern auf Einkommen der privaten Haushalte"));
    for (const x of KAPITAL) def("g:D5:" + x, "r:D51B_C2", t("D.51B + D.51C2: Steuern auf Gewinne der Kapitalgesellschaften"));
    for (const x of HAUSHALTE) {
      for (const id of ["D611", "D613CE", "D613CS", "D613CN"]) def("g:D61:" + x, "r:" + id, t("Im ESVG werden alle Sozialbeiträge als Zahlung der privaten Haushalte gebucht."));
    }
    kante("e:D12", "r:D611", "indirekt", null, t("Tatsächliche Arbeitgeberbeiträge an den Staat sind in D.12 enthalten."));
    kante("bip:D21", "r:D21", "identitaet", knoten.has("r:D21") ? knoten.get("r:D21").wert : null, t("Anteil des Staates an den Gütersteuern im BIP; der Rest geht an die EU."));
    kante("e:D2X3", "r:D29", "indirekt", null, t("Sonstige Produktionsabgaben an den Staat sind in D.2 − D.3 enthalten."));

    if (!knoten.has("g:D2")) kante("e:D2X3", "r:D2", "indirekt", null, t("Produktions- und Importabgaben an den Staat sind in D.2 − D.3 enthalten."));

    /* Einnahmen → Ausgaben: bewusst ohne Zuordnung */
    const oben = (stufe) => [...knoten.values()].filter((k) => k.stufe === stufe && !k.eltern);
    const deckung = t("Gesamtdeckung: Einnahmen fließen in den Haushalt. Keine Statistik ordnet eine Einnahme einer Ausgabe zu.");
    for (const r of oben("einnahme")) for (const a of oben("ausgabe")) kante(r.key, a.key, "fehlt", null, deckung);
    /* Rückbezug: dieselbe Größe auf beiden Seiten */
    if (art && knoten.has("u:D1")) kante("u:D1", "s:D1", "indirekt", null, t("Löhne des Staates sind Teil der Arbeitnehmerentgelte (im Bereich öffentliche Verwaltung, Erziehung, Gesundheit und weiteren)."));
    if (art && knoten.has("u:D3")) kante("u:D3", "e:D2X3", "indirekt", null, t("Subventionen des Staates sind Teil von D.3; dazu kommen Subventionen der EU."));

    /* 7 Sozialschutz */
    const g = FF.modell.baue(soz, soz.ketten[0].id, jahr, { offen: Object.fromEntries(Object.entries(soz.dims).map(([d, v]) => [d, (v.offen || []).slice()])), versteckt: {}, gruppen: {}, aus: [], fokus: null, zwischen: true, intern: false, schwelle: 0 });
    if (!g.fehler) {
      for (const k of g.knoten.filter((x) => x.dim === "funktion" && x.art !== "saldo" && !x.intern)) {
        neu("p:" + k.id, "sozial", k.name, kern(k.werte), { quelle: (soz.quellenListe || []).join(", ") });
        kante(art ? "u:SOZ" : "f:C10", "p:" + k.id, "fehlt", null, t("Andere Abgrenzung (auch außerhalb des Staates): nicht verknüpft, nicht addieren."));
      }
    }
    return { land, jahr, knoten, kanten, abweichung: L.abweichung[jahr] || {}, ohneSektoren: !E, gliederung: art ? "esvg" : "cofog" };
  }

  /* Verknüpfungen einer Position, in beide Richtungen */
  function verbindungen(m, key) {
    const rang = (k) => STUFEN.findIndex((x) => x[0] === m.knoten.get(k).stufe);
    return m.kanten.filter((e) => e.von === key || e.nach === key).map((e) => {
      const andere = e.von === key ? e.nach : e.von;
      return { andere, art: e.art, betrag: e.betrag, text: e.text, richtung: e.von === key ? "nach" : "von", rang: rang(andere) };
    }).sort((a, b) => a.rang - b.rang || (b.betrag || 0) - (a.betrag || 0));
  }

  FF.kettenmodell = { ARTEN, STUFEN, baue, verbindungen };
})(window.FF = window.FF || {});
