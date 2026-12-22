/* Zoomen und Verschieben im Flussdiagramm. Drei getrennte Dinge:
   - Zoom: zwei Finger, Strg/⌘ + Mausrad bzw. Trackpad-Pinch, um den Zeiger.
   - Verschieben des Ausschnitts (Kamera): Ziehen auf freier Fläche mit Maus oder Finger.
   - Verschieben von Positionen und Flüssen: macht sankey.js selbst.
   Außerhalb des Vollbilds bleibt das senkrechte Wischen und das Mausrad beim Rollen der Seite.
   Während der Zwei-Finger-Geste wird nur transformiert (ruckelfrei), die Kamera erst am Ende gesetzt. */
(function (FF) {
  "use strict";
  const SCHWELLE = 5; // px: ab hier ist es Ziehen, kein Klick

  /* opt: { zoom(), grenzen: [min, max], setze(z, anker), schiebe(huelle, dx, dy), rollbar(dy), beginn() } */
  function binde(huelle, opt) {
    let geste = null, maus = null, klickSperre = 0, raf = 0, rad = null;
    const klemme = (z) => Math.min(opt.grenzen[1], Math.max(opt.grenzen[0], z));
    const bild = () => huelle.querySelector("svg.sankey");
    const rolle = (dx, dy) => opt.schiebe(huelle, dx, dy);

    /* Zoom um den Punkt (x0, y0), dabei nach (x1, y1) mitnehmen */
    function zoome(z, x0, y0, x1 = x0, y1 = y0) {
      if (!bild()) return;
      opt.setze(klemme(z), { x: x0, y: y0 });
      if (x1 !== x0 || y1 !== y0) rolle(x0 - x1, y0 - y1);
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
      maus = null;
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

    /* ───── Ausschnitt ziehen: Maus, Stift oder ein Finger auf freier Fläche ───── */
    huelle.addEventListener("pointerdown", (ev) => {
      // Positionen verschiebt das Diagramm selbst; mit der Maus auch die Flüsse (mit dem Finger erst nach kurzem Halten)
      if (!ev.isPrimary || ev.button !== 0 || geste || !bild() || ev.target.closest(ev.pointerType === "mouse" ? ".kn, .fl, .auf-b" : ".kn, .auf-b")) return;
      maus = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, zieht: false, schwelle: ev.pointerType === "mouse" ? SCHWELLE : 10 };
    });
    huelle.addEventListener("pointermove", (ev) => {
      if (!maus || ev.pointerId !== maus.id) return;
      if (ev.pointerType === "mouse" && !(ev.buttons & 1)) { loslassen(); return; }
      if (bild() && bild().classList.contains("verschiebt")) { maus = null; return; } // eine Position wird gezogen
      const dx = maus.x - ev.clientX, dy = maus.y - ev.clientY;
      if (!maus.zieht) {
        if (Math.abs(dx) < maus.schwelle && Math.abs(dy) < maus.schwelle) return;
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
      if (!bild()) return;
      if (!(ev.ctrlKey || ev.metaKey)) {
        // Waagrecht (Trackpad, Umschalt + Rad) verschiebt den Ausschnitt; senkrecht rollt die Seite, im Vollbild auch hier der Ausschnitt
        const quer = ev.shiftKey && !ev.deltaX ? ev.deltaY : ev.deltaX, hoch = ev.shiftKey && !ev.deltaX ? 0 : ev.deltaY;
        const voll = document.body.classList.contains("vollbild");
        if (voll ? !opt.rollbar(hoch) || Math.abs(quer) > Math.abs(hoch) : Math.abs(quer) > Math.abs(hoch)) { ev.preventDefault(); rolle(quer, voll ? hoch : 0); }
        return;
      }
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
