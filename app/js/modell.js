/* Flussmodell: aus Faktentabellen, Kette und Ansichtszustand einen Graphen bauen.

   Begriffe
   - Dimension: Baum von Knoten (z. B. Einnahmen nach ESVG, Aufgaben nach COFOG).
   - Fakt: Tabelle mit Zeilen [Schlüssel je Dimension…, [Wert je Jahr]] auf der feinsten verfügbaren Ebene. Für dieselben
     Stufen kann es mehrere geben, jede für ihre Jahre (f.jahre), weil die Quellen früher gröber gliedern.
   - Kette: Folge von Dimensionen (Stufen). Zwischen zwei Stufen liefert ein Fakt, der beide enthält, die Flüsse.
   - Offen: aufgeklappter Knoten. Liegt eine Quelle auf einer Seite nur gröber vor, bleibt der Knoten als
     Zwischenebene stehen (Kinder → Knoten oder Knoten → Kinder). Die App teilt nie auf, sie fasst nur zusammen.
*/
(function (FF) {
  "use strict";

  const SEITE_GEGEN = { L: "R", R: "L" };

  /* ───────────── Vorbereitung je Datensatz ───────────── */
  function vorbereiten(ds) {
    if (ds._v) return ds._v;
    const dims = {};
    for (const [did, d] of Object.entries(ds.dims)) {
      const map = new Map(), kinder = new Map();
      d.knoten.forEach((k, i) => map.set(k.id, Object.assign({}, k, { ord: i })));
      for (const k of map.values()) {
        if (k.eltern) {
          if (!kinder.has(k.eltern)) kinder.set(k.eltern, []);
          kinder.get(k.eltern).push(k.id);
        }
      }
      const pfade = new Map();
      const pfad = (id) => {
        if (pfade.has(id)) return pfade.get(id);
        const k = map.get(id);
        const p = k && k.eltern ? pfad(k.eltern).concat([id]) : [id];
        pfade.set(id, p);
        return p;
      };
      for (const k of map.values()) {
        const p = pfad(k.id);
        k.tiefe = p.length - 1;
        k.internAb = p.some((x) => map.get(x).intern);
      }
      dims[did] = { id: did, def: d, map, kinder, pfad };
    }
    ds._v = { dims };
    return ds._v;
  }

  /* Tabelle für zwei Stufen. Eine Kette kann Tabellen bevorzugen (kette.vorrang), z. B. damit eine Ansicht nicht zwei
     Fassungen derselben Statistik mischt; Tabellen mit „nurVorrang“ gelten ausschließlich dort. */
  function paarFakt(ds, a, b, jahr, kette) {
    const vorrang = (kette && kette.vorrang) || [];
    const liste = ds.fakten.filter((f) => vorrang.includes(f.id)).concat(ds.fakten.filter((f) => !f.nurVorrang && !vorrang.includes(f.id)));
    for (const f of liste) {
      const ia = f.dims.indexOf(a), ib = f.dims.indexOf(b);
      if (ia < 0 || ib < 0) continue;
      if (!f.jahre.includes(jahr)) continue;
      return { f, ia, ib };
    }
    return null;
  }

  function hatPaar(ds, a, b, jahr, kette) { return !!paarFakt(ds, a, b, jahr, kette); }

  /* Stufen der Kette für ein Jahr: ausgeblendete Stufen weglassen (wenn möglich), fehlende Ränder abschneiden */
  function stufen(ds, kette, jahr, aus) {
    const hinweise = [];
    let st = kette.dims.slice();
    for (const d of aus || []) {
      const i = st.indexOf(d);
      if (i <= 0 || i >= st.length - 1) continue;
      if (hatPaar(ds, st[i - 1], st[i + 1], jahr, kette)) st.splice(i, 1);
      else hinweise.push(FF.t("Stufe „{stufe}“ lässt sich nicht ausblenden: Für die angrenzenden Stufen gibt es keine gemeinsame Tabelle.", { stufe: ds.dims[d].kurz }));
    }
    const weg = [];
    while (st.length >= 2 && !hatPaar(ds, st[0], st[1], jahr, kette)) weg.push(st.shift());
    while (st.length >= 2 && !hatPaar(ds, st[st.length - 2], st[st.length - 1], jahr, kette)) weg.push(st.pop());
    if (weg.length) hinweise.push(FF.t("{jahr}: {stufen} – keine Daten für dieses Jahr.", { jahr, stufen: weg.map((d) => ds.dims[d].name).join(", ") }));
    for (let i = 0; i + 1 < st.length; i++) {
      if (!hatPaar(ds, st[i], st[i + 1], jahr, kette)) return { fehler: FF.t("Für {jahr} fehlt die Verbindung {von} → {nach}.", { jahr, von: ds.dims[st[i]].kurz, nach: ds.dims[st[i + 1]].kurz }), hinweise };
    }
    if (st.length < 2) return { fehler: FF.t("Für {jahr} gibt es in dieser Ansicht keine Daten.", { jahr }), hinweise };
    return { stufen: st, hinweise };
  }

  /* ───────────── Simulation ───────────── */
  /* Faktor einer Faktenzeile: Produkt der Änderungen aller betroffenen Positionen und ihrer übergeordneten.
     „ohne“ lässt Gliederungen weg, die eine andere Tabelle schon selbst berücksichtigt. */
  function zeilenFaktor(V, f, z, sim, ohne) {
    let x = 1;
    f.dims.forEach((d, i) => {
      if (ohne && ohne.includes(d)) return;
      for (const n of V.dims[d].pfad(z[i])) x *= sim[d + ":" + n] || 1;
    });
    return x;
  }

  /* ───────────── Graph bauen ───────────── */
  function baue(ds, ketteId, jahr, zust) {
    const V = vorbereiten(ds);
    const J = FF.daten.jahre;
    const kette = ds.ketten.find((k) => k.id === ketteId) || ds.ketten[0];
    const s = stufen(ds, kette, jahr, zust.aus);
    if (s.fehler) return { fehler: s.fehler, hinweise: s.hinweise, kette, ds, jahr };
    const ST = s.stufen;
    const hinweise = s.hinweise.slice();
    const paare = [];
    for (let i = 0; i + 1 < ST.length; i++) {
      const p = paarFakt(ds, ST[i], ST[i + 1], jahr, kette);
      paare.push(Object.assign({ a: ST[i], b: ST[i + 1], i }, p));
    }
    let hub = ST.indexOf(kette.bilanz);
    const mitBilanz = hub > 0 && hub < ST.length - 1;
    if (hub < 0) hub = ds.dims[ST[0]].knoten.length === 1 ? 0 : Math.floor((ST.length - 1) / 2);

    const intern = !!zust.intern;
    const offenSet = {}, versteckt = {}, gruppenVon = {};
    for (const d of ST) {
      const D = V.dims[d];
      offenSet[d] = new Set((zust.offen[d] || []).filter((id) => D.kinder.has(id)));
      versteckt[d] = new Set(zust.versteckt[d] || []);
      gruppenVon[d] = new Map();
      for (const g of zust.gruppen[d] || []) for (const m of g.m) gruppenVon[d].set(m, g);
    }

    /* Welche Knoten haben feinere Daten? (für „aufklappbar“) */
    const tiefer = {};
    for (const d of ST) tiefer[d] = new Set();
    for (const p of paare) {
      for (const [dim, ix] of [[p.a, p.ia], [p.b, p.ib]]) {
        const D = V.dims[dim];
        const gesehen = new Set();
        for (const z of p.f.zeilen) {
          const k = z[ix];
          if (gesehen.has(k)) continue;
          gesehen.add(k);
          const pf = D.pfad(k);
          for (let t = 0; t < pf.length - 1; t++) tiefer[dim].add(pf[t]);
        }
      }
    }

    /* Flaggen: Zwischenebenen je Seite.
       1. „grob“: Eine angrenzende Tabelle führt den aufgeklappten Knoten selbst (keine feineren Zeilen) → er bleibt
          auf dieser Seite als Zwischenebene stehen. Grob auf beiden Seiten → nicht aufteilbar, wird wieder zugeklappt.
       2. Sonst, wenn „Zwischenebenen zeigen“ an ist: Zwischenebene auf der dem Mittelpunkt zugewandten Seite. */
    for (const d of ST) for (const id of [...offenSet[d]]) if (!tiefer[d].has(id)) offenSet[d].delete(id);
    const hatTabelle = (si, seite) => (seite === "L" ? si > 0 : si < ST.length - 1);
    const flag = {};
    for (let runde = 0; runde < 6; runde++) {
      const grob = {};
      for (const d of ST) grob[d] = new Map();
      const markiere = (d, key, seite) => {
        const pf = V.dims[d].pfad(key);
        for (const n of pf) if (!offenSet[d].has(n)) return;
        if (!grob[d].has(key)) grob[d].set(key, new Set());
        grob[d].get(key).add(seite);
      };
      for (const p of paare) {
        for (const z of p.f.zeilen) {
          markiere(p.a, z[p.ia], "R");
          markiere(p.b, z[p.ib], "L");
        }
      }
      let konflikt = false;
      for (const d of ST) {
        for (const [id, sei] of grob[d]) {
          if (sei.size === 2) {
            offenSet[d].delete(id);
            konflikt = true;
            hinweise.push(FF.t("„{name}“ lässt sich in dieser Ansicht nicht aufteilen: Beide angrenzenden Tabellen gliedern gröber.", { name: V.dims[d].map.get(id).name }));
          }
        }
      }
      if (konflikt) continue;
      ST.forEach((d, si) => {
        flag[d] = new Map();
        let std = si < hub ? "R" : si > hub ? "L" : "R";
        if (!hatTabelle(si, std)) std = SEITE_GEGEN[std];
        for (const id of offenSet[d]) {
          if (grob[d].has(id)) flag[d].set(id, [...grob[d].get(id)][0]);
          else if (zust.zwischen && hatTabelle(si, std)) flag[d].set(id, std);
        }
        // Eine gröbere Zwischenebene darf auf der Gegenseite keine übergeordnete Zwischenebene haben: Sonst lägen
        // Ober- und Unterpositionen in derselben Spalte und die Unterpositionen verschwänden. Die obere entfällt dann.
        for (const [id, sei] of flag[d]) {
          if (!grob[d].has(id)) continue;
          for (const oben of V.dims[d].pfad(id).slice(0, -1)) if (flag[d].has(oben) && flag[d].get(oben) !== sei) flag[d].delete(oben);
        }
      });
      break;
    }
    for (const d of ST) if (!flag[d]) flag[d] = new Map();
    const lauf = (d, key, seite) => {
      const pf = V.dims[d].pfad(key);
      for (const n of pf) {
        if (!offenSet[d].has(n)) return n;
        if (flag[d].get(n) === seite) return n;
      }
      return key;
    };

    /* Abbildung Schlüssel → angezeigter Knoten (inkl. Gruppen) */
    const autoGruppen = zust._auto || {};
    const abbild = (d, key, seite) => {
      const n = lauf(d, key, seite);
      const g = gruppenVon[d].get(n) || (autoGruppen[d] && autoGruppen[d].get(n));
      return g ? g.id : n;
    };
    const istVersteckt = (d, key) => {
      if (!versteckt[d] || !versteckt[d].size) return false;
      const pf = V.dims[d].pfad(key);
      for (const n of pf) {
        if (versteckt[d].has(n)) return true;
        const g = gruppenVon[d].get(n);
        if (g && versteckt[d].has(g.id)) return true;
      }
      return false;
    };
    const unter = (d, key, ziel) => {
      const pf = V.dims[d].pfad(key);
      if (pf.includes(ziel)) return true;
      for (const n of pf) {
        const g = gruppenVon[d].get(n) || (autoGruppen[d] && autoGruppen[d].get(n));
        if (g && g.id === ziel) return true;
      }
      return false;
    };

    /* Zeilenfilter: intern, versteckt */
    const zeileOk = (f, z) => {
      for (let i = 0; i < f.dims.length; i++) {
        const d = f.dims[i];
        const D = V.dims[d];
        const k = D.map.get(z[i]);
        if (!intern && k && k.internAb) return false;
        if (ST.includes(d) && istVersteckt(d, z[i])) return false;
      }
      return true;
    };

    /* Fokus (Drill-down) */
    let fokus = zust.fokus && ST.includes(zust.fokus.dim) ? zust.fokus : null;
    const fokusStufe = fokus ? ST.indexOf(fokus.dim) : -1;

    /* Simulation: Wo zwei Tabellen an einer Stufe ohne Saldo anschließen, gibt die eine Änderungen an Gliederungen,
       die der anderen fehlen, anteilig weiter. Am Saldo (Staat, Systeme) wird nichts weitergegeben – dort entsteht
       das Defizit oder der Überschuss. Bei der Wirtschaftsleistung gelten beide Seiten als Identität. */
    const sim = zust.sim && Object.keys(zust.sim).length ? zust.sim : null;
    /* Faktor aus den Änderungen, die eine angrenzende Tabelle weitergibt */
    const vonNachbarn = (liste, z) => J.map((_, j) => liste.reduce((x, g) => {
      const key = z[g.ixP];
      let e = g.unterhalb.get(key);
      if (!e) for (const n of g.D.pfad(key).slice().reverse()) if ((e = g.genau.get(n))) break;
      return e && e.roh[j] ? x * (e.neu[j] / e.roh[j]) : x;
    }, 1));
    const weitergabe = paare.map(() => []);
    // Verbunden liegen Zahler und Staat zwei Tabellen auseinander: Dort wird über mehrere Tabellen weitergereicht.
    const richtungen = [-1, 1];
    for (const richtung of richtungen) {
      const empfangen = paare.map(() => []);
      const folge = paare.map((_, i) => i);
      if (richtung > 0) folge.reverse();
      for (const pi of folge) {
        if (!sim) break;
        const p = paare[pi], qi = pi + richtung, q = paare[qi], s_ = richtung < 0 ? p.i : p.i + 1;
        if (!q || (mitBilanz && s_ === hub && ds.bereich !== "wirtschaft")) continue;
        const dim = ST[s_], D = V.dims[dim];
        const ixQ = q.f.dims.indexOf(dim), ixP = p.f.dims.indexOf(dim);
        const unterhalb = new Map(), genau = new Map();
        const zaehle = (karte, key, w, f) => {
          let e = karte.get(key);
          if (!e) karte.set(key, (e = { roh: J.map(() => 0), neu: J.map(() => 0) }));
          w.forEach((v, j) => { if (v != null) { e.roh[j] += v; e.neu[j] += v * (typeof f === "number" ? f : f[j]); } });
        };
        for (const z of q.f.zeilen) {
          if (!zeileOk(q.f, z)) continue;
          let f = zeilenFaktor(V, q.f, z, sim, p.f.dims);
          if (ds.simId) f = vonNachbarn(empfangen[qi], z).map((x) => x * f);
          const w = z[z.length - 1];
          zaehle(genau, z[ixQ], w, f);
          for (const n of D.pfad(z[ixQ])) zaehle(unterhalb, n, w, f);
        }
        empfangen[pi].push({ ixP, D, unterhalb, genau });
      }
      empfangen.forEach((e, i) => weitergabe[i].push(...e));
    }
    const simuliert = (pi, z) => {
      const w = z[z.length - 1];
      if (!sim) return w;
      const x = J.map(() => zeilenFaktor(V, paare[pi].f, z, sim));
      vonNachbarn(weitergabe[pi], z).forEach((f, j) => { x[j] *= f; });
      return w.map((v, j) => (v == null ? null : v * x[j]));
    };

    /* Flüsse aggregieren */
    const links = new Map();
    const addLink = (q, z, werte, art, seite, extra) => {
      const key = q + "→" + z + "|" + art;
      let l = links.get(key);
      if (!l) {
        l = Object.assign({ key, q, z, werte: J.map(() => null), art, seite }, extra || {});
        links.set(key, l);
      }
      werte.forEach((v, i) => {
        if (v == null) return;
        l.werte[i] = (l.werte[i] || 0) + v;
      });
      return l;
    };
    const seiteVon = (i) => (mitBilanz ? (i < hub ? "ein" : "aus") : (i < hub ? "ein" : "aus"));
    const erreicht = ST.map(() => null); // Fokus: erreichte Knoten je Stufe

    /* Am Rand der Kette fehlt die Gegenseite: Werte der Ebenen aus derselben Tabelle durch Abstieg im Baum */
    const eigen = new Map();
    const abstieg = (d, key, n, seite, w) => {
      if (flag[d].get(n) !== seite || !offenSet[d].has(n)) return;
      const pf = V.dims[d].pfad(key);
      let prev = n;
      for (let i = pf.indexOf(n) + 1; i < pf.length; i++) {
        const x = pf[i];
        const fx = offenSet[d].has(x) ? flag[d].get(x) : null;
        if (offenSet[d].has(x) && !fx) continue;
        const g = gruppenVon[d].get(x) || (autoGruppen[d] && autoGruppen[d].get(x));
        const ziel = g ? g.id : x;
        const k = d + ":" + ziel + "\t" + d + ":" + prev; // Kennungen enthalten „|“, darum Tabulator als Trenner
        if (!eigen.has(k)) eigen.set(k, J.map(() => null));
        w.forEach((v, j) => { if (v != null) eigen.get(k)[j] = (eigen.get(k)[j] || 0) + v; });
        if (fx === seite) { prev = x; continue; }
        return;
      }
    };
    const reihenfolge = paare.map((p) => p.i);
    if (fokus) {
      reihenfolge.sort((x, y) => Math.abs(x + 0.5 - fokusStufe) - Math.abs(y + 0.5 - fokusStufe));
    }
    for (const pi of reihenfolge) {
      const p = paare[pi];
      const fd = fokus ? p.f.dims.indexOf(fokus.dim) : -1;
      let kontext = false, nahe = null, naheIx = -1, naheDim = null, naheSeite = null;
      if (fokus && fd < 0) {
        kontext = true;
        // Seite zum Fokus hin
        if (p.i + 1 <= fokusStufe) { nahe = erreicht[p.i + 1]; naheDim = p.b; naheIx = p.ib; naheSeite = "L"; }
        else { nahe = erreicht[p.i]; naheDim = p.a; naheIx = p.ia; naheSeite = "R"; }
      }
      if (!erreicht[p.i]) erreicht[p.i] = new Set();
      if (!erreicht[p.i + 1]) erreicht[p.i + 1] = new Set();
      for (const z of p.f.zeilen) {
        if (!zeileOk(p.f, z)) continue;
        if (fokus && fd >= 0 && !unter(fokus.dim, z[fd], fokus.id)) continue;
        if (kontext && nahe && !nahe.has(abbild(naheDim, z[naheIx], naheSeite))) continue;
        const ka = abbild(p.a, z[p.ia], "R"), kb = abbild(p.b, z[p.ib], "L");
        if (!z[z.length - 1].some((v) => v)) continue;
        const w = simuliert(pi, z);
        // Verbunden beginnen manche Einnahmen erst an der zweiten Stufe: Ebenenwerte auch dort sammeln
        if (p.i === 0 || ds.simId) abstieg(p.a, z[p.ia], ka, "R", w);
        if (p.i + 1 === ST.length - 1) abstieg(p.b, z[p.ib], kb, "L", w);
        addLink(p.a + ":" + ka, p.b + ":" + kb, w, kontext ? "kontext" : "fluss", seiteVon(p.i), { quelle: p.f.id });
        erreicht[p.i].add(ka);
        erreicht[p.i + 1].add(kb);
      }
    }

    /* Angezeigte Knoten und Zwischenebenen */
    const knoten = new Map();
    const knotenInfo = (d, id) => {
      const D = V.dims[d];
      const key = d + ":" + id;
      if (knoten.has(key)) return knoten.get(key);
      let k;
      const t = D.map.get(id);
      if (t) {
        const fl = offenSet[d].has(id) ? flag[d].get(id) : null;
        k = { key, dim: d, id, name: t.name, tiefe: t.tiefe, ord: t.ord, art: fl ? "zwischen" : "baum", flagSeite: fl || null,
              intern: t.internAb, rest: !!t.rest, hinweis: t.hinweis, code: t.code, kannAuf: tiefer[d].has(id) && D.kinder.has(id) && !offenSet[d].has(id),
              offen: offenSet[d].has(id), eltern: t.eltern };
      } else {
        const g = (zust.gruppen[d] || []).find((x) => x.id === id) || (autoGruppen[d] && [...autoGruppen[d].values()].find((x) => x.id === id));
        if (!g) return null;
        const m0 = D.map.get(g.m[0]);
        k = { key, dim: d, id, name: g.name, tiefe: m0 ? m0.tiefe : 0, ord: Math.min(...g.m.map((x) => (D.map.get(x) || { ord: 1e6 }).ord)),
              art: g.auto ? "auto" : "gruppe", mitglieder: g.m.slice(), eltern: m0 && m0.eltern, intern: false };
      }
      k.stufe = ST.indexOf(d);
      knoten.set(key, k);
      return k;
    };
    for (const l of links.values()) {
      const [dq, iq] = teile(l.q), [dz, iz] = teile(l.z);
      knotenInfo(dq, iq);
      knotenInfo(dz, iz);
    }
    for (const k of eigen.keys()) {
      const [kind] = k.split("\t");
      const [d, id] = teile(kind);
      knotenInfo(d, id);
    }
    // Zwischenebenen: nächster geflaggter Vorfahr
    const flaggVorfahr = (k) => {
      const D = V.dims[k.dim];
      let p = k.eltern;
      while (p) {
        if (flag[k.dim].has(p) && offenSet[k.dim].has(p)) return p;
        p = D.map.get(p).eltern;
      }
      return null;
    };
    let neu = [...knoten.values()];
    const ebenenLinks = [];
    while (neu.length) {
      const naechste = [];
      for (const k of neu) {
        const o = flaggVorfahr(k);
        if (!o) continue;
        const ko = knoten.has(k.dim + ":" + o) ? knoten.get(k.dim + ":" + o) : (naechste.push(knotenInfo(k.dim, o)), knoten.get(k.dim + ":" + o));
        ebenenLinks.push({ kind: k, eltern: ko });
      }
      neu = naechste;
    }
    // Werte der Zwischenebenen: tiefste zuerst
    const summe = (key, richtung) => {
      const out = J.map(() => null);
      for (const l of links.values()) {
        if ((richtung === "ein" ? l.z : l.q) !== key) continue;
        l.werte.forEach((v, i) => { if (v != null) out[i] = (out[i] || 0) + v; });
      }
      return out;
    };
    ebenenLinks.sort((x, y) => y.kind.tiefe - x.kind.tiefe);
    for (const e of ebenenLinks) {
      const s_ = e.eltern.flagSeite;
      const rand = (s_ === "R" && e.kind.stufe === 0) || (s_ === "L" && e.kind.stufe === ST.length - 1);
      const gesammelt = () => eigen.get(e.kind.key + "\t" + e.eltern.key) || J.map(() => null);
      let w = rand ? gesammelt() : s_ === "R" ? summe(e.kind.key, "ein") : summe(e.kind.key, "aus");
      if (ds.simId && s_ === "R" && w.every((v) => v == null)) w = gesammelt();
      if (s_ === "R") addLink(e.kind.key, e.eltern.key, w, "ebene", seiteVon(e.kind.stufe));
      else addLink(e.eltern.key, e.kind.key, w, "ebene", seiteVon(e.kind.stufe));
    }

    /* Positionen in Spalten */
    const pos = new Map();
    for (const k of knoten.values()) {
      const D = V.dims[k.dim];
      let p = 0, e = k.art === "baum" || k.art === "zwischen" ? D.map.get(k.id).eltern : k.eltern;
      while (e) {
        const fl = flag[k.dim].get(e);
        if (fl && offenSet[k.dim].has(e)) p += fl === "R" ? -1 : 1;
        e = D.map.get(e).eltern;
      }
      pos.set(k.key, p);
    }
    const spalten = [];
    const stufeBereich = [];
    let col = 0;
    ST.forEach((d, si) => {
      const ps = [...knoten.values()].filter((k) => k.dim === d).map((k) => pos.get(k.key));
      const min = ps.length ? Math.min(...ps) : 0, max = ps.length ? Math.max(...ps) : 0;
      stufeBereich.push({ start: col, min, max });
      for (let c = min; c <= max; c++) {
        spalten.push({ stufe: si, dim: d, titel: ds.dims[d].kurz, ebene: c - min, ebenen: max - min + 1 });
      }
      col += max - min + 1;
    });
    for (const k of knoten.values()) {
      const b = stufeBereich[k.stufe];
      k.col = b.start + (pos.get(k.key) - b.min);
    }

    /* Bilanz (Saldo) */
    if (mitBilanz && fokus) hinweise.push(FF.t("Im Fokus wird kein Saldo gezeigt: Einnahmen lassen sich nicht nach dem Fokus aufteilen."));
    if (mitBilanz && !fokus) {
      const d = ST[hub];
      const zu = { key: "__zu", dim: d, id: "__zu", name: ds.bilanzNamen.zu, art: "saldo", ord: 1e7, stufe: hub, hinweis: ds.bilanzNamen.hinweis };
      const ab = { key: "__ab", dim: d, id: "__ab", name: ds.bilanzNamen.ab, art: "saldo", ord: 1e7, stufe: hub, hinweis: ds.bilanzNamen.hinweis };
      const ks = [...knoten.values()].filter((k) => k.dim === d);
      let brauchtZu = false, brauchtAb = false;
      const linkListe = [...links.values()];
      for (const k of ks) {
        const ein = J.map(() => null), aus = J.map(() => null);
        for (const l of linkListe) {
          if (l.z === k.key) l.werte.forEach((v, i) => { if (v != null) ein[i] = (ein[i] || 0) + v; });
          if (l.q === k.key) l.werte.forEach((v, i) => { if (v != null) aus[i] = (aus[i] || 0) + v; });
        }
        // nur Knoten, die auf beiden Seiten an Tabellen hängen (sonst ist keine Bilanz definiert)
        const hatEin = linkListe.some((l) => l.z === k.key), hatAus = linkListe.some((l) => l.q === k.key);
        if (!hatEin && !hatAus) continue;
        const wZu = J.map(() => null), wAb = J.map(() => null);
        J.forEach((_, i) => {
          if (ein[i] == null && aus[i] == null) return;
          if (ein[i] == null || aus[i] == null) return; // Jahr nur einseitig vorhanden → kein Saldo
          const diff = aus[i] - ein[i];
          const tol = Math.max(0.6, Math.abs(aus[i]) * 2e-5);
          if (diff > tol) wZu[i] = diff;
          else if (diff < -tol) wAb[i] = -diff;
        });
        if (wZu.some((v) => v)) { addLink("__zu", k.key, wZu, "saldo", "ein"); brauchtZu = true; }
        if (wAb.some((v) => v)) { addLink(k.key, "__ab", wAb, "saldo", "aus"); brauchtAb = true; }
      }
      const cols = ks.map((k) => k.col);
      if (brauchtZu) { zu.col = Math.min(...cols) - 1; knoten.set("__zu", zu); }
      if (brauchtAb) { ab.col = Math.max(...cols) + 1; knoten.set("__ab", ab); }
    }

    /* Knotenwerte */
    for (const k of knoten.values()) {
      const ein = J.map(() => null), aus = J.map(() => null);
      for (const l of links.values()) {
        if (l.z === k.key) l.werte.forEach((v, i) => { if (v != null) ein[i] = (ein[i] || 0) + v; });
        if (l.q === k.key) l.werte.forEach((v, i) => { if (v != null) aus[i] = (aus[i] || 0) + v; });
      }
      k.ein = ein;
      k.aus = aus;
      k.werte = J.map((_, i) => (ein[i] == null && aus[i] == null ? null : Math.max(ein[i] || 0, aus[i] || 0)));
      if (k.art !== "saldo") k.kontext = [...links.values()].every((l) => (l.q !== k.key && l.z !== k.key) || l.art === "kontext");
    }
    const ji = J.indexOf(jahr);
    // Summe je Stufe und Jahr, solange auch Knoten ohne Wert im gewählten Jahr noch da sind
    const stufenSumme = {};
    for (const d of ST) stufenSumme[d] = J.map((_, i) => {
      const v = [...knoten.values()].filter((k) => k.dim === d && k.art !== "saldo" && k.art !== "zwischen" && !k.intern).map((k) => k.werte[i]).filter((x) => x != null);
      return v.length ? v.reduce((a, b) => a + b, 0) : null;
    });
    // Knoten ohne Wert im gewählten Jahr entfernen (mit ihren Flüssen)
    for (const [key, k] of knoten) {
      if (!zust._alle && !k.werte[ji]) {
        knoten.delete(key);
      }
    }
    const linkArr = [...links.values()].filter((l) => (zust._alle || l.werte[ji]) && knoten.has(l.q) && knoten.has(l.z));

    if (fokus && !linkArr.length) {
      hinweise.push(FF.t("Der gewählte Fokus hat in diesem Jahr keine Werte."));
    }

    return {
      ds, kette, jahr, ji, stufen: ST, hub, mitBilanz, spalten, knoten: [...knoten.values()], links: linkArr, hinweise, fokus, stufenSumme, auto: zust._auto || null,
      paare: paare.map((p) => ({ a: p.a, b: p.b, fakt: p.f.id, quellen: p.f.quellen, hinweis: p.f.hinweis, jahrHinweis: p.f.jahrHinweis })),
    };
  }

  function teile(key) {
    const i = key.indexOf(":");
    return [key.slice(0, i), key.slice(i + 1)];
  }

  /* Kleine Knoten automatisch bündeln: zweiter Durchlauf mit Auto-Gruppen */
  function baueMitBuendelung(ds, ketteId, jahr, zust) {
    const g1 = baue(ds, ketteId, jahr, Object.assign({}, zust, { _auto: null }));
    if (g1.fehler || !(zust.schwelle > 0)) return g1;
    const V = vorbereiten(ds);
    const ji = g1.ji;
    const basis = Math.max(...g1.stufen.map((d) => g1.knoten.filter((k) => k.dim === d && k.art !== "zwischen").reduce((s, k) => s + (k.werte[ji] || 0), 0)));
    const auto = {};
    for (const d of g1.stufen) {
      const eimer = new Map();
      for (const k of g1.knoten) {
        if (k.dim !== d || k.art !== "baum" || k.intern) continue;
        if ((k.werte[ji] || 0) >= zust.schwelle * basis) continue;
        const e = k.eltern || "__wurzel";
        if (!eimer.has(e)) eimer.set(e, []);
        eimer.get(e).push(k.id);
      }
      for (const [e, ids] of eimer) {
        if (ids.length < 2) continue;
        if (!auto[d]) auto[d] = new Map();
        const en = e === "__wurzel" ? "" : V.dims[d].map.get(e).name;
        const g = { id: "~auto~" + e, name: en ? FF.t("übrige „{name}“ ({n})", { name: kurzName(en), n: ids.length }) : FF.t("übrige Positionen ({n})", { n: ids.length }), m: ids, auto: true };
        for (const id of ids) auto[d].set(id, g);
      }
    }
    if (!Object.keys(auto).length) return g1;
    return baue(ds, ketteId, jahr, Object.assign({}, zust, { _auto: auto }));
  }

  /* Tabellen, aus denen ein Jahr entsteht; null = keine Daten */
  function herkunft(ds, kette, jahr, aus) {
    const s = stufen(ds, kette, jahr, aus);
    return s.fehler ? null : s.stufen.map((d, i) => (i ? paarFakt(ds, s.stufen[i - 1], d, jahr, kette).f.id : "")).join("|");
  }
  /* Ein Graph gilt für die Tabellen seines Jahres. Werte anderer Jahre stammen teils aus anderen Tabellen: je Tabellensatz
     einmal bauen und die Werte gleicher Positionen übernehmen. Restposten bleiben leer, ihr Inhalt hängt von der Gliederung ab. */
  function baueVoll(ds, ketteId, jahr, zust) {
    const g = baueMitBuendelung(ds, ketteId, jahr, zust);
    if (g.fehler || zust.nurJahr) return g;
    const J = FF.daten.jahre, satz = J.map((j) => herkunft(ds, g.kette, j, zust.aus)), eigen = satz[g.ji];
    if (satz.every((x) => x === eigen)) return g;
    const reihen = (x) => [...x.knoten.flatMap((k) => [k.werte, k.ein, k.aus]), ...x.links.map((l) => l.werte), ...Object.values(x.stufenSumme)];
    for (const w of reihen(g)) satz.forEach((x, i) => { if (x !== eigen) w[i] = null; });
    for (const andere of new Set(satz)) {
      if (!andere || andere === eigen) continue;
      const jahre = J.map((_, i) => i).filter((i) => satz[i] === andere);
      const x = baue(ds, ketteId, J[jahre[jahre.length - 1]], Object.assign({}, zust, { _auto: g.auto, _alle: true }));
      if (x.fehler) continue;
      const kn = new Map(x.knoten.map((k) => [k.key, k])), li = new Map(x.links.map((l) => [l.key, l])), rest = new Set();
      const hole = (ziel, quelle) => { for (const i of jahre) ziel[i] = quelle[i]; };
      for (const k of g.knoten) {
        if (k.rest) { rest.add(k.key); continue; }
        const q = kn.get(k.key);
        if (q) for (const f of ["werte", "ein", "aus"]) hole(k[f], q[f]);
      }
      for (const l of g.links) { const q = li.get(l.key); if (q && !rest.has(l.q) && !rest.has(l.z)) hole(l.werte, q.werte); }
      for (const d of Object.keys(g.stufenSumme)) if (x.stufenSumme[d]) hole(g.stufenSumme[d], x.stufenSumme[d]);
    }
    return g;
  }

  function kurzName(n) { return n.length > 34 ? n.slice(0, 32) + "…" : n; }

  /* Zusammensetzung eines Knotens nach Kindern (für die Detailansicht), aus der feinsten angrenzenden Tabelle */
  function zusammensetzung(ds, graph, dim, id, intern, sim) {
    const V = vorbereiten(ds);
    const D = V.dims[dim];
    if (!D || !D.kinder.has(id)) return null;
    let best = null;
    for (const p of graph.paare) {
      const f = ds.fakten.find((x) => x.id === p.fakt);
      const ix = f.dims.indexOf(dim);
      if (ix < 0) continue;
      let tief = 0;
      for (const z of f.zeilen) { const pf = D.pfad(z[ix]); const i = pf.indexOf(id); if (i >= 0 && pf.length - 1 > i) tief++; }
      if (tief && (!best || tief > best.tief)) best = { f, ix, tief };
    }
    if (!best) return null;
    const J = FF.daten.jahre;
    const out = new Map();
    for (const z of best.f.zeilen) {
      const pf = D.pfad(z[best.ix]);
      const i = pf.indexOf(id);
      if (i < 0 || i === pf.length - 1) continue;
      let ok = true;
      for (let d = 0; d < best.f.dims.length; d++) {
        const k = V.dims[best.f.dims[d]].map.get(z[d]);
        if (!intern && k && k.internAb) ok = false;
      }
      if (!ok) continue;
      const c = pf[i + 1];
      if (!out.has(c)) out.set(c, J.map(() => null));
      const x = sim ? zeilenFaktor(V, best.f, z, sim) : 1;
      z[z.length - 1].forEach((v, j) => { if (v != null) out.get(c)[j] = (out.get(c)[j] || 0) + v * x; });
    }
    return { fakt: best.f.id, kinder: [...out.entries()].map(([c, w]) => ({ id: c, name: D.map.get(c).name, werte: w })).sort((a, b) => D.map.get(a.id).ord - D.map.get(b.id).ord) };
  }

  FF.modell = { vorbereiten, baue: baueVoll, stufen, zusammensetzung, teile, hatPaar, herkunft };
})(window.FF = window.FF || {});
