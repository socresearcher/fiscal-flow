/* Simulation im Flussdiagramm: Änderungen je Datensatz und Position als Faktor auf die amtlichen Werte.
   Die amtlichen Daten bleiben unberührt; das Modell rechnet die Faktoren beim Bauen des Graphen ein.
   Gespeichert wird nur für die Browser-Sitzung (sessionStorage), nie in Adresse oder localStorage. */
(function (FF) {
  "use strict";
  const SPEICHER = "fiscalflow.sim.v1";
  const NULL = 1e-9; // „auf null gesetzt“: Die Position bleibt sichtbar und damit wieder änderbar
  const HOCH = 1e6;
  const h = (tag, cls, text, eltern) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (eltern) eltern.appendChild(e);
    return e;
  };

  const gueltig = (f) => typeof f === "number" && isFinite(f) && f > 0 && f <= HOCH;
  let stand = {};
  try {
    const roh = JSON.parse(sessionStorage.getItem(SPEICHER) || "{}");
    for (const [ds, m] of Object.entries(roh || {})) for (const [k, f] of Object.entries(m || {})) if (gueltig(f)) (stand[ds] = stand[ds] || {})[k] = f;
  } catch (e) { stand = {}; }
  function merke() {
    try { sessionStorage.setItem(SPEICHER, JSON.stringify(stand)); } catch (e) { /* gesperrt: gilt dann bis zum Neuladen */ }
  }

  const fuer = (dsId) => stand[dsId] || null;
  const faktor = (dsId, dim, id) => (stand[dsId] && stand[dsId][dim + ":" + id]) || 1;
  function setze(dsId, dim, ids, f) {
    const m = stand[dsId] || (stand[dsId] = {});
    const wert = Math.min(HOCH, Math.max(NULL, f));
    for (const id of ids) {
      if (!isFinite(wert) || Math.abs(wert - 1) < 1e-9) delete m[dim + ":" + id];
      else m[dim + ":" + id] = wert;
    }
    if (!Object.keys(m).length) delete stand[dsId];
    merke();
  }
  function loesche(dsId) {
    if (dsId) delete stand[dsId]; else stand = {};
    merke();
  }
  /** Stand aus der Zeit vor einem Neustart zurückholen */
  function lade(text) {
    stand = {};
    try { for (const [ds, m] of Object.entries(JSON.parse(text) || {})) for (const [k, f] of Object.entries(m || {})) if (gueltig(f)) (stand[ds] = stand[ds] || {})[k] = f; } catch (e) { /* unlesbar: leer */ }
    merke();
  }
  const aenderungen = (dsId) => Object.entries(stand[dsId] || {}).map(([k, f]) => {
    const i = k.indexOf(":");
    return { dim: k.slice(0, i), id: k.slice(i + 1), f };
  });
  const anzahl = () => Object.values(stand).reduce((s, m) => s + Object.keys(m).length, 0);
  const prozentText = (f) => {
    const p = (f - 1) * 100;
    return (p > 0.0005 ? "+" : p < -0.0005 ? "−" : "±") + FF.fmt.prozent(Math.abs(p));
  };

  /* Stellschrauben für eine Position in der Detailansicht.
     ctx: { dsId, dim, ids, wert() = simulierter Wert im Jahr (Mio. €), amtlich (Mio. € oder null), jahr,
            beiEingabe() = Diagramm neu rechnen, beiEnde(fokusId) = alles neu aufbauen } */
  function regler(ziel, ctx) {
    const kasten = h("section", "sim-regler", null, ziel);
    h("h3", null, FF.t("Simulation"), kasten);
    const info = h("p", "sim-stand", null, kasten);
    info.setAttribute("aria-live", "polite");
    const jetzt = () => faktor(ctx.dsId, ctx.dim, ctx.ids[0]);

    const feld = (text, id, attr) => {
      const lab = h("label", "sim-feld", null, kasten);
      h("span", null, text, lab);
      const e = h("input", null, null, lab);
      e.id = id;
      for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
      return e;
    };
    const schieber = feld(FF.t("Änderung in Prozent"), "sim-schieber", { type: "range", min: "-100", max: "100", step: "1" });
    const prozent = feld(FF.t("Prozent (auch über 100)"), "sim-prozent", { type: "number", min: "-100", step: "any", inputmode: "decimal" });
    const betrag = feld(FF.t("Betrag {jahr} in Mio. €", { jahr: ctx.jahr }), "sim-betrag", { type: "number", min: "0", step: "any", inputmode: "decimal" });

    const zeige = (ausser) => {
      const f = jetzt(), p = (f - 1) * 100, v = ctx.wert();
      if (ausser !== schieber) schieber.value = String(Math.max(-100, Math.min(100, Math.round(p))));
      if (ausser !== prozent) prozent.value = String(Math.round(p * 10) / 10);
      if (ausser !== betrag) betrag.value = v == null ? "" : String(Math.round(v));
      info.textContent = (ctx.amtlich == null ? "" : FF.t("Amtlich: {wert}", { wert: FF.fmt.wert(ctx.amtlich, "mrd") }) + " · ")
        + FF.t("Simulation: {wert}", { wert: v == null ? "–" : FF.fmt.wert(v, "mrd") }) + " · " + FF.t("Eigene Änderung: {p}", { p: prozentText(f) });
      zurueck.disabled = Math.abs(f - 1) < 1e-9;
    };
    const wende = (f, quelle) => {
      setze(ctx.dsId, ctx.dim, ctx.ids, f);
      ctx.beiEingabe();
      zeige(quelle);
    };
    schieber.addEventListener("input", () => wende(1 + schieber.valueAsNumber / 100, schieber));
    schieber.addEventListener("change", () => ctx.beiEnde(schieber.id));
    // Zahlenfelder erst beim Bestätigen (Enter oder Verlassen), damit Zwischenstände beim Tippen nichts umrechnen
    prozent.addEventListener("change", () => {
      if (!isFinite(prozent.valueAsNumber)) { zeige(); return; }
      wende(1 + prozent.valueAsNumber / 100);
      ctx.beiEnde(prozent.id);
    });
    betrag.addEventListener("change", () => {
      const neu = betrag.valueAsNumber, v = ctx.wert();
      if (!isFinite(neu) || neu < 0 || !v) { zeige(); return; }
      wende((jetzt() * neu) / v);
      ctx.beiEnde(betrag.id);
    });
    const zurueck = h("button", "btn", null, kasten);
    zurueck.type = "button";
    zurueck.id = "sim-zurueck";
    zurueck.appendChild(FF.icon("undo"));
    h("span", null, FF.t("Amtlichen Wert herstellen"), zurueck);
    zurueck.addEventListener("click", () => { wende(1); ctx.beiEnde(schieber.id); });
    h("p", "klein", FF.t("Gerechnet wird statisch, für alle Jahre mit demselben Prozentsatz. Die Änderungen bleiben für diese Browser-Sitzung erhalten."), kasten);
    zeige();
    return kasten;
  }

  FF.sim = { fuer, faktor, setze, loesche, lade, aenderungen, anzahl, prozentText, regler };
})(window.FF = window.FF || {});
