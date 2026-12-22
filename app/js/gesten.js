/* Zoomen und Verschieben im Flussdiagramm.
   - Ein Finger rollt nativ (mit Schwung), Seite bzw. Vollbildfläche inbegriffen.
   - Zwei Finger zoomen und verschieben: über Touch-Ereignisse, weil der Browser Zeiger-Ereignisse abbricht, sobald er
     selbst rollt. Während der Geste wird nur transformiert (ruckelfrei), die Größe erst am Ende neu gesetzt.
   - Maus: Ziehen auf freier Fläche verschiebt die Ansicht (Positionen und Flüsse verschiebt sankey.js);
     ein Klick ohne Bewegung bleibt ein Klick.
   - Strg/⌘ + Mausrad bzw. Trackpad-Pinch zoomt stufenlos um den Zeiger. */
(function (FF) {
  "use strict";
  const SCHWELLE = 5; // px: ab hier ist es Ziehen, kein Klick

  /* opt: { zoom(), grenzen: [min, max], setze(z), senkrecht(): rollender Behälter oder window, beginn() } */
  function binde(huelle, opt) {
    let geste = null, maus = null, klickSperre = 0, raf = 0, rad = null;
    const klemme = (z) => Math.min(opt.grenzen[1], Math.max(opt.grenzen[0], z));
    const bild = () => huelle.querySelector("svg.sankey");
    const rolle = (dx, dy) => {
      huelle.scrollLeft += dx;
      const s = opt.senkrecht();
      if (dy) s.scrollBy(0, dy);
    };

    /* Zoom setzen und den Punkt (x0, y0) des Fensters nach (x1, y1) mitnehmen */
    function zoome(z, x0, y0, x1 = x0, y1 = y0) {
      const svg = bild();
      if (!svg) return;
      const vorher = svg.getBoundingClientRect();
      const alt = opt.zoom();
      const neu = klemme(z);
      const px = x0 - vorher.left, py = y0 - vorher.top;
      opt.setze(neu);
      const nachher = bild().getBoundingClientRect();
      const f = neu / alt;
      rolle(nachher.left + px * f - x1, nachher.top + py * f - y1);
    }

    /* ───── zwei Finger ───── */
    const paar = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2,
      d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1 });
    function zeichneGeste() {
      raf = 0;
      if (!geste) return;
      const { p0, p, z0, rahmen, svg } = geste;
      const f = klemme(z0 * p.d / p0.d) / z0;
      const dx = p.x - rahmen.left - f * (p0.x - rahmen.left), dy = p.y - rahmen.top - f * (p0.y - rahmen.top);
      svg.style.transform = `translate(${dx}px, ${dy}px) scale(${f})`;
    }
    function ende() {
      if (!geste) return;
      const g = geste;
      geste = null;
      cancelAnimationFrame(raf);
      raf = 0;
      g.svg.style.transform = "";
      g.svg.style.willChange = "";
      klickSperre = Date.now() + 400;
      zoome(g.z0 * g.p.d / g.p0.d, g.p0.x, g.p0.y, g.p.x, g.p.y);
    }
    huelle.addEventListener("touchstart", (ev) => {
      if (ev.touches.length < 2) return;
      if (ev.cancelable) ev.preventDefault();
      const svg = bild();
      if (geste || !svg) return;
      opt.beginn();
      const p = paar(ev.touches);
      svg.style.transformOrigin = "0 0";
      svg.style.willChange = "transform";
      geste = { p0: p, p, z0: opt.zoom(), rahmen: svg.getBoundingClientRect(), svg };
    }, { passive: false });
    huelle.addEventListener("touchmove", (ev) => {
      if (!geste || ev.touches.length < 2) return;
      if (ev.cancelable) ev.preventDefault();
      geste.p = paar(ev.touches);
      if (!raf) raf = requestAnimationFrame(zeichneGeste);
    }, { passive: false });
    const losgelassen = (ev) => { if (ev.touches.length < 2) ende(); };
    huelle.addEventListener("touchend", losgelassen);
    huelle.addEventListener("touchcancel", losgelassen);

    /* ───── Maus ───── */
    huelle.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType !== "mouse" || ev.button !== 0 || ev.target.closest(".kn, .fl")) return; // Positionen und Flüsse verschiebt das Diagramm selbst
      maus = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, zieht: false };
    });
    huelle.addEventListener("pointermove", (ev) => {
      if (!maus || ev.pointerId !== maus.id) return;
      if (!(ev.buttons & 1)) { loslassen(); return; }
      const dx = maus.x - ev.clientX, dy = maus.y - ev.clientY;
      if (!maus.zieht) {
        if (Math.abs(dx) < SCHWELLE && Math.abs(dy) < SCHWELLE) return;
        maus.zieht = true;
        huelle.classList.add("zieht");
        try { huelle.setPointerCapture(maus.id); } catch (e) { /* Zeiger schon weg */ }
        opt.beginn();
      }
      rolle(dx, dy);
      maus.x = ev.clientX;
      maus.y = ev.clientY;
    });
    function loslassen() {
      if (maus && maus.zieht) klickSperre = Date.now() + 100;
      maus = null;
      huelle.classList.remove("zieht");
    }
    huelle.addEventListener("pointerup", loslassen);
    huelle.addEventListener("pointercancel", loslassen);
    huelle.addEventListener("dragstart", (ev) => ev.preventDefault());
    // Nach Ziehen oder Zoomen darf das Loslassen keine Position auswählen
    for (const art of ["click", "dblclick"]) {
      huelle.addEventListener(art, (ev) => { if (Date.now() < klickSperre) { ev.stopPropagation(); ev.preventDefault(); } }, true);
    }

    /* ───── Mausrad und Trackpad ───── */
    huelle.addEventListener("wheel", (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      ev.preventDefault();
      const weg = ev.deltaY * (ev.deltaMode === 1 ? 16 : 1);
      const schritt = Math.min(1.2, Math.max(1 / 1.2, Math.exp(-weg * 0.01)));
      // Viele kleine Ereignisse je Bild sammeln, nur einmal neu setzen
      if (!rad) { rad = { f: 1 }; requestAnimationFrame(() => { const r = rad; rad = null; zoome(opt.zoom() * r.f, r.x, r.y); }); }
      rad.f *= schritt;
      rad.x = ev.clientX;
      rad.y = ev.clientY;
    }, { passive: false });
    // Safari meldet den Trackpad-Pinch als eigene Ereignisse; auf Touch-Geräten übernehmen ihn die Touch-Ereignisse
    let safari = null;
    huelle.addEventListener("gesturestart", (ev) => { ev.preventDefault(); safari = geste ? null : opt.zoom(); });
    huelle.addEventListener("gesturechange", (ev) => {
      ev.preventDefault();
      if (safari && !geste && !navigator.maxTouchPoints) zoome(safari * ev.scale, ev.clientX, ev.clientY);
    });
    huelle.addEventListener("gestureend", (ev) => { ev.preventDefault(); safari = null; });
  }

  FF.gesten = { binde };
})(window.FF = window.FF || {});
