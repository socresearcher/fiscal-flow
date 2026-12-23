/* Ansicht „Kette“: die Stufen nebeneinander (schmal: untereinander). Eine gewählte Position zeigt ihre Teile, ihre
   Summen und ihre Verknüpfungen in beide Richtungen, jeweils mit der Art der Verbindung. Modell: kettenmodell.js. */
(function (FF) {
  "use strict";
  const t = (...a) => FF.t(...a);
  const NS = "http://www.w3.org/2000/svg";
  let ziel, Z, aendern, m = null, beobachter = null;
  const offen = new Set(); // aufgeklappte Positionen: nur für die Sitzung
  let gezeigt = null; // zuletzt aufgedeckte Auswahl
  const STAERKE = ["zahlung", "identitaet", "definition", "indirekt"];

  const h = (tag, klasse, text, eltern) => {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };
  const geld = (v) => (v == null ? "–" : FF.fmt.wert(v, "mrd"));
  const artName = (a) => t(FF.kettenmodell.ARTEN[a][0]);
  const name = (key) => m.knoten.get(key).name;
  const stufe = (key) => t(FF.kettenmodell.STUFEN.find((x) => x[0] === m.knoten.get(key).stufe)[1]);
  const zust = () => Z.gk;

  function waehle(key) {
    zust().k = key;
    aendern();
  }

  function zeile(box, k, tiefe, groesste, bezug) {
    const li = h("div", "kette-zeile", null, box);
    li.style.setProperty("--tiefe", tiefe);
    if (k.kinder.length) {
      const auf = h("button", "kette-auf", offen.has(k.key) ? "−" : "+", li);
      auf.type = "button";
      auf.setAttribute("aria-expanded", String(offen.has(k.key)));
      auf.setAttribute("aria-label", t(offen.has(k.key) ? "{name}: zuklappen" : "{name}: Teilpositionen zeigen", { name: k.name }));
      auf.addEventListener("click", () => { if (!offen.delete(k.key)) offen.add(k.key); aendern(); });
    } else h("span", "kette-auf leer", null, li);
    const b = h("button", "kette-pos", null, li);
    b.type = "button";
    b.dataset.key = k.key;
    b.title = k.name;
    h("span", "kette-name", k.name, b);
    h("span", "kette-wert", (k.abzug ? "− " : "") + geld(k.wert), b);
    const balken = h("span", "kette-balken", null, b);
    balken.style.width = k.wert > 0 && groesste > 0 ? Math.max(2, (100 * k.wert) / groesste) + "%" : "0";
    const bez = bezug.get(k.key);
    if (zust().k === k.key) { b.classList.add("gewaehlt"); b.setAttribute("aria-pressed", "true"); }
    else if (bez) {
      b.classList.add("verbunden", "art-" + bez.art);
      h("span", "kette-marke", artName(bez.art) + (bez.betrag != null ? ": " + geld(bez.betrag) : ""), b);
    } else if (zust().k) b.classList.add("fern");
    b.addEventListener("click", () => waehle(zust().k === k.key ? null : k.key));
    if (offen.has(k.key)) for (const c of k.kinder) zeile(box, m.knoten.get(c), tiefe + 1, groesste, bezug);
  }

  function detail(box) {
    const key = zust().k;
    const pfad = h("section", "kette-detail", null, box);
    pfad.setAttribute("aria-live", "polite");
    if (!key) {
      h("p", null, t("Eine Position antippen: Teile, Summen und Verbindungen erscheinen hier und werden in den Stufen markiert. Die Kette lässt sich in beide Richtungen verfolgen."), pfad);
      return;
    }
    const k = m.knoten.get(key);
    const kopf = h("div", "kette-kopf", null, pfad);
    h("h2", null, k.name, kopf);
    const zu = h("button", "btn", t("Auswahl aufheben"), kopf);
    zu.type = "button";
    zu.addEventListener("click", () => waehle(null));
    h("p", "klein", `${stufe(key)} · ${window.FF_KETTE.jahre.map((j, i) => j + ": " + geld(k.werte[i])).join(" · ")}`, pfad);
    if (k.def) h("p", "klein", k.def, pfad);
    h("p", "klein", `${t("Quelle")}: ${k.quelle || "–"} · ${t("Kennung")}: ${key} · ${t("Einheit")}: ${t("Euro, jeweilige Preise")}`, pfad);
    const posten = (titel, keys) => {
      if (!keys.length) return;
      h("h3", null, titel, pfad);
      const ul = h("ul", "kette-liste", null, pfad);
      for (const x of keys) {
        const b = h("button", "kette-sprung", `${name(x)} · ${geld(m.knoten.get(x).wert)}`, h("li", null, null, ul));
        b.type = "button";
        b.addEventListener("click", () => waehle(x));
      }
    };
    const eltern = [];
    for (let e = k.eltern; e; e = m.knoten.get(e).eltern) eltern.push(e);
    posten(t("Gehört zu"), eltern);
    posten(t("Besteht aus"), k.kinder);
    // Verknüpfungen: je Art und Begründung gebündelt, damit gleiche Hinweise nur einmal stehen
    const alle = FF.kettenmodell.verbindungen(m, key);
    for (const [richtung, titel] of [["von", t("Kommt von / hängt zusammen mit (davor)")], ["nach", t("Führt zu / hängt zusammen mit (danach)")]]) {
      const liste = alle.filter((v) => v.richtung === richtung);
      if (!liste.length) continue;
      h("h3", null, titel, pfad);
      const raster = h("div", "kette-gruppen", null, pfad);
      const gruppen = new Map();
      for (const v of liste) {
        const g = v.art + "|" + (v.text || "");
        if (!gruppen.has(g)) gruppen.set(g, []);
        gruppen.get(g).push(v);
      }
      for (const g of gruppen.values()) {
        const kasten = h("div", "kette-gruppe art-" + g[0].art, null, raster);
        h("strong", "kette-art", artName(g[0].art), kasten);
        h("p", "klein", g[0].text || t(FF.kettenmodell.ARTEN[g[0].art][1]), kasten);
        let ziel_ = kasten;
        if (g.length > 8) {
          const det = h("details", null, null, kasten);
          h("summary", null, t("{n} Positionen", { n: g.length }), det);
          ziel_ = det;
        }
        const ul = h("ul", "kette-liste", null, ziel_);
        for (const v of g) {
          const b = h("button", "kette-sprung", `${name(v.andere)} (${stufe(v.andere)})${v.betrag != null ? " · " + geld(v.betrag) : ""}`, h("li", null, null, ul));
          b.type = "button";
          b.addEventListener("click", () => waehle(v.andere));
        }
      }
    }
    if (key.startsWith("w:")) {
      const p = k.posten, i = window.FF_KETTE.jahre.indexOf(m.jahr);
      const x = (n) => p[n][i];
      if (["B1G", "D1", "D29X39"].every((n) => x(n) != null)) {
        h("p", "kette-gleichung", t("{a} Wertschöpfung = {b} Arbeitnehmerentgelt + {c} Überschüsse und Selbstständigeneinkommen + {d} sonstige Produktionsabgaben abzüglich Subventionen",
          { a: geld(x("B1G")), b: geld(x("D1")), c: geld(x("B1G") - x("D1") - x("D29X39")), d: geld(x("D29X39")) }), pfad);
      } else h("p", "klein", t("Für diesen Bereich und dieses Jahr ist die Einkommensaufteilung nicht vollständig veröffentlicht."), pfad);
    }
  }

  /* Linien von der gewählten Position zu den verbundenen, soweit die Stufen nebeneinander stehen */
  function linien() {
    const feld = ziel.querySelector(".kette-stufen");
    if (!feld) return;
    feld.querySelector("svg.kette-linien")?.remove();
    const q = zust().k && feld.querySelector(`.kette-pos[data-key="${CSS.escape(zust().k)}"]`);
    if (!q || getComputedStyle(feld).flexDirection === "column") return;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "kette-linien");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", feld.scrollWidth);
    svg.setAttribute("height", feld.scrollHeight);
    const f = feld.getBoundingClientRect(), a = q.getBoundingClientRect();
    for (const b of feld.querySelectorAll(".kette-pos.verbunden")) {
      const r = b.getBoundingClientRect();
      if (Math.abs(r.left - a.left) < 5) continue;
      const rechts = r.left > a.left;
      const x1 = (rechts ? a.right : a.left) - f.left + feld.scrollLeft, y1 = a.top + 16 - f.top;
      const x2 = (rechts ? r.left : r.right) - f.left + feld.scrollLeft, y2 = r.top + 16 - f.top;
      const p = document.createElementNS(NS, "path");
      const mx = (x1 + x2) / 2;
      p.setAttribute("d", `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`);
      p.setAttribute("class", [...b.classList].find((c) => c.startsWith("art-")));
      svg.appendChild(p);
    }
    feld.appendChild(svg);
  }

  function aufbauen() {
    const alt = ziel.querySelector(".kette-stufen");
    const rollen = alt ? alt.scrollLeft : 0;
    const fokus = document.activeElement && ziel.contains(document.activeElement) ? document.activeElement.dataset.key || document.activeElement.id : null;
    const land = Z.land, landName = FF.daten.laender.find((x) => x.id === land).name;
    m = FF.kettenmodell.baue(land, window.FF_KETTE.jahre.includes(Z.jahr) ? Z.jahr : window.FF_KETTE.jahre[window.FF_KETTE.jahre.length - 1], zust().a);
    if (zust().k && !m.knoten.has(zust().k)) zust().k = null;
    // Eine neu gewählte Position (auch aus einem Link) sichtbar machen
    if (zust().k !== gezeigt) for (let e = zust().k && m.knoten.get(zust().k).eltern; e; e = m.knoten.get(e).eltern) offen.add(e);
    gezeigt = zust().k;
    ziel.replaceChildren();
    const leiste = h("div", "welt-leiste", null, ziel);
    const auswahl = (id, text, optionen, wahl, fn) => {
      const lab = h("label", "feld", null, leiste);
      h("span", null, text, lab);
      const sel = h("select", null, null, lab);
      sel.id = "kette-" + id;
      for (const [v, n] of optionen) h("option", null, n, sel).value = v;
      sel.value = wahl;
      sel.addEventListener("change", () => fn(sel.value));
    };
    auswahl("jahr", t("Jahr"), window.FF_KETTE.jahre.map((j) => [j, j]), m.jahr, (v) => { Z.jahr = v; Z.jahrAuto = false; aendern(); });
    auswahl("art", t("Staatsausgaben"), [["cofog", t("nach Aufgabenbereichen")], ["esvg", t("nach Ausgabenarten")]], zust().a, (v) => { zust().a = v; zust().k = null; aendern(); });
    const alleKeys = [...m.knoten.values()].map((k) => [k.key, `${k.name} – ${stufe(k.key)}`]);
    auswahl("pos", t("Position"), [["", t("wählen …")]].concat(alleKeys), zust().k || "", (v) => waehle(v || null));
    if (FF.band) FF.band.felder(leiste);
    h("h2", null, t("Gesamtkette {land} {jahr}", { land: landName, jahr: m.jahr }), ziel);
    h("p", "klein", t("Die Stufen sind keine durchlaufende Geldmenge: BIP-Bestandteile werden nicht an den Staat weitergeleitet, und Spalten dürfen nicht addiert werden. Jede Verbindung nennt ihre Art."), ziel);
    const luecken = [], A = m.abweichung;
    if (m.knoten.get("bip:B1G").wert == null) luecken.push(t("Für {jahr} hat Eurostat für dieses Land noch keine Werte. Ein früheres Jahr wählen.", { jahr: m.jahr }));
    else if (![...m.knoten.values()].some((k) => k.stufe === "bereich" && k.wert != null)) luecken.push(t("Die Wertschöpfung je Wirtschaftsbereich ist für {jahr} noch nicht veröffentlicht.", { jahr: m.jahr }));
    if (m.ohneSektoren) luecken.push(t("Eurostat führt für dieses Land keine Sektorkonten. Einkommen je Sektor und gezahlte Abgaben fehlen."));
    if (A.B1G || A.D1 || A.B2A3G) luecken.push(t("Die Eurostat-Tabellen haben verschiedene Datenstände: Die Summe der Bereiche weicht um {b} Wertschöpfung von der BIP-Rechnung ab. Nichts wurde angeglichen.", { b: FF.fmt.mio(A.B1G || 0) }));
    if (A.SEKTOR && !A.DIFF) luecken.push(t("Die Überschüsse aus den Sektorkonten weichen um {b} von der BIP-Rechnung ab.", { b: FF.fmt.mio(A.SEKTOR) }));
    if (A.DIFF) luecken.push(t("Eurostat weist für Irland eine statistische Differenz von {b} zwischen den Rechenwegen und dem BIP aus.", { b: FF.fmt.mio(A.DIFF) }));
    for (const x of luecken) h("p", "hinweis", x, ziel);
    const leg = h("ul", "kette-legende", null, ziel);
    for (const [a, [n, erkl]] of Object.entries(FF.kettenmodell.ARTEN)) {
      const li = h("li", "art-" + a, t(n), leg);
      li.title = t(erkl);
    }
    detail(ziel);
    const bezug = new Map();
    if (zust().k) {
      for (const v of FF.kettenmodell.verbindungen(m, zust().k)) {
        if (v.art === "fehlt") continue;
        // Liegt das Ziel in einer zugeklappten Position, markiert die nächste sichtbare darüber
        let x = v.andere, betrag = v.betrag;
        for (let e = m.knoten.get(x).eltern, sichtbar = []; e; e = m.knoten.get(e).eltern) {
          sichtbar.push(e);
          if (!offen.has(e)) { x = e; betrag = null; }
        }
        const alt = bezug.get(x);
        if (!alt || STAERKE.indexOf(v.art) < STAERKE.indexOf(alt.art)) bezug.set(x, { art: v.art, betrag });
      }
    }
    const feld = h("div", "kette-stufen", null, ziel);
    for (const [id, titel, unter] of FF.kettenmodell.STUFEN) {
      const sp = h("section", "kette-stufe", null, feld);
      h("h3", null, t(titel), sp);
      h("p", "klein", t(unter), sp);
      const oben = [...m.knoten.values()].filter((k) => k.stufe === id && !k.eltern);
      if (!oben.length) h("p", "klein", t("keine Daten"), sp);
      const groesste = Math.max(0, ...oben.map((k) => k.wert || 0));
      const gruppe = (text, liste) => {
        if (text) h("p", "kette-zwischen", text, sp);
        for (const k of liste) zeile(sp, k, 0, groesste, bezug);
      };
      if (id === "bip") {
        gruppe(t("Entstehung"), oben.filter((k) => !k.verteilung));
        gruppe(t("Einkommen (Verteilung)"), oben.filter((k) => k.verteilung));
      } else gruppe(null, oben);
    }
    feld.scrollLeft = rollen;
    linien();
    if (fokus) (ziel.querySelector(`[data-key="${CSS.escape(fokus)}"]`) || document.getElementById(fokus))?.focus({ preventScroll: true });
    if (!beobachter && window.ResizeObserver) {
      let breite = 0;
      beobachter = new ResizeObserver(() => { if (ziel.clientWidth !== breite) { breite = ziel.clientWidth; linien(); } });
      beobachter.observe(ziel);
    }
  }

  function zeichne(box, zustand, beiAenderung) {
    ziel = box; Z = zustand; aendern = beiAenderung;
    const da = () => !!(window.FF_KETTE && window.FF_KETTE.laender[Z.land]);
    if (da()) { aufbauen(); return; }
    ziel.replaceChildren();
    h("p", "leer-box", t("Daten werden geladen …"), ziel);
    FF.laden.kette(Z.land, (gut) => {
      if (ziel.hidden) return;
      if (da()) { aufbauen(); return; } // inzwischen kann ein anderes Land gewählt sein
      if (gut) return;
      ziel.replaceChildren();
      h("p", "leer-box", t("Die Daten konnten nicht geladen werden. Seite neu laden."), ziel);
    });
  }
  FF.kette = { zeichne };
})(window.FF = window.FF || {});
