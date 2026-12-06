/* ===== Beszel landing shell =====
   Beszel is the first surface in the series. The frame is loaded only after
   the board shell has painted (or the first time Beszel is shown), so the
   visualiser's large inline bundle never competes with the Beszel UI on a
   cold load. B/T/P shortcuts are relayed from the embedded page. */
(() => {
  'use strict';

  const SURFACE = 'beszel';
  const frame = document.getElementById('beszel-frame');
  const toggle = document.getElementById('surface-toggle');
  const boot = document.getElementById('beszel-boot');
  if (!frame || !toggle) return;

  const target = frame.getAttribute('data-src') || frame.getAttribute('src') || '';
  const label = toggle.querySelector('.st-label');
  const origin = (() => {
    try { return new URL(target, location.href).origin; }
    catch (_) { return ''; }
  })();
  let requested = false;
  let scheduled = false;

  const emit = name => window.dispatchEvent(new CustomEvent(name));
  const current = () => document.documentElement.dataset.series || SURFACE;

  function loadFrame() {
    if (requested || !target) return;
    requested = true;
    frame.src = target;
  }

  // Let the board shell paint first, then wait for an idle frame. If the
  // visitor moves to the visualiser first, the frame is not requested at all
  // until they return.
  function scheduleFrame() {
    if (requested || scheduled) return;
    scheduled = true;
    const run = () => {
      scheduled = false;
      if (current() === SURFACE) loadFrame();
    };
    setTimeout(() => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1200 });
      else run();
    }, 300);
  }

  function sync() {
    const beszel = current() === SURFACE;
    if (label) label.textContent = beszel ? 'T3 BOARD · T' : 'BESZEL · B';
    toggle.title = beszel ? 'Open the T3 visualiser (T)' : 'Open Beszel system status (B)';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-pressed', String(beszel));
    if (beszel) scheduleFrame();
  }

  toggle.addEventListener('click', () => {
    if (current() === SURFACE) emit('agent-series-next');
    else emit('agent-series-beszel');
  });

  frame.addEventListener('load', () => {
    if (boot) boot.hidden = true;
  });

  // Beszel's page receives a viewer identity from the T3 route. The parent
  // only needs keyboard shortcuts, which cannot cross the frame boundary on
  // their own, so the embedded page posts them here.
  window.addEventListener('message', (event) => {
    if (!origin || event.origin !== origin || event.source !== frame.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== 't3-display:shortcut') return;
    if (data.key === 'b') emit('agent-series-beszel');
    else if (data.key === 't') emit('agent-series-next');
    else if (data.key === 'p') emit('agent-series-processes');
  });

  window.addEventListener('agent-series-theme', sync);
  sync();
})();
