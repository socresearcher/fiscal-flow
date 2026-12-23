/* Daten je Land: Der Kern (daten/fiskaldaten.js) enthält nur Metadaten; die Datensätze eines Landes liegen in
   daten/land/XX.js und werden erst geladen, wenn das Land gewählt ist – über ein script-Element, damit die App auch
   ohne Server (file://) läuft.
   In den Dateien führt jede Tabelle nur Werte für ihre eigenen Jahre. Hier werden sie auf die volle Jahresliste
   (FF.daten.jahre) gebracht; Jahre ohne Wert sind null und bleiben sichtbare Lücken. */
(function (FF) {
  "use strict";
  const offen = new Map();   // Land → Liste wartender Funktionen
  const fertig = new Set();

  /* Wertelisten einer Tabelle: eigene Jahre → alle Jahre */
  function strecke(ds, J) {
    for (const f of ds.fakten) {
      const ix = f.jahre.map((j) => J.indexOf(j));
      for (const z of f.zeilen) {
        const kurz = z[z.length - 1], lang = J.map(() => null);
        ix.forEach((n, i) => { if (n >= 0) lang[n] = kurz[i]; });
        z[z.length - 1] = lang;
      }
    }
    return ds;
  }
  function uebernehmen(land) {
    const teil = (window.FISKAL_LAND || {})[land], P = window.FISKAL;
    if (!teil || fertig.has(land)) return !!teil;
    for (const ds of teil.datensaetze) P.datensaetze.push(strecke(ds, P.jahre));
    P.pruefungen.liste.push(...teil.pruefungen);
    fertig.add(land);
    if (FF.sprache && FF.sprache.ergaenze) FF.sprache.ergaenze(teil.datensaetze, teil.pruefungen);
    return true;
  }
  const hat = (land) => fertig.has(land) || uebernehmen(land);

  /* Lädt ein Land und ruft danach beiFertig(erfolg) auf */
  function land(id, beiFertig) {
    if (hat(id)) { beiFertig(true); return; }
    if (offen.has(id)) { offen.get(id).push(beiFertig); return; }
    offen.set(id, [beiFertig]);
    const s = document.createElement("script"), eigen = document.querySelector('script[src*="js/laden.js"]');
    const ende = (gut) => { const liste = offen.get(id) || []; offen.delete(id); s.remove(); for (const f of liste) f(gut); };
    s.src = "daten/land/" + id + ".js" + (eigen && eigen.src.includes("?") ? "?" + eigen.src.split("?")[1] : "");
    s.onload = () => ende(uebernehmen(id));
    s.onerror = () => ende(false);
    document.head.appendChild(s);
  }
  FF.laden = { land, hat, uebernehmen };
})(window.FF = window.FF || {});
