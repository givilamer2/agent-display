/* ===== Beszel landing shell =====
   Beszel is the first surface in the series. Its iframe keeps the Beszel
   origin and read-only viewer session; this shell only synchronises the
   visible surface and relays B/T shortcuts when the frame has focus. */
(() => {
  'use strict';

  const SURFACE = 'beszel';
  const frame = document.getElementById('beszel-frame');
  const toggle = document.getElementById('surface-toggle');
  const boot = document.getElementById('beszel-boot');
  if (!frame || !toggle) return;

  const label = toggle.querySelector('.st-label');
  const origin = (() => {
    try { return new URL(frame.getAttribute('src'), location.href).origin; }
    catch (_) { return ''; }
  })();

  const emit = name => window.dispatchEvent(new CustomEvent(name));
  const current = () => document.documentElement.dataset.series || SURFACE;

  function sync() {
    const beszel = current() === SURFACE;
    if (label) label.textContent = beszel ? 'T3 BOARD · T' : 'BESZEL · B';
    toggle.title = beszel ? 'Open the T3 visualiser (T)' : 'Open Beszel system status (B)';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-pressed', String(beszel));
  }

  toggle.addEventListener('click', () => {
    if (current() === SURFACE) emit('agent-series-next');
    else emit('agent-series-beszel');
  });

  frame.addEventListener('load', () => {
    if (boot) boot.hidden = true;
  });

  // Beszel's page receives a viewer identity from the status proxy. The parent
  // only needs keyboard shortcuts, which cannot cross the frame boundary on
  // their own, so the embedded page posts them here.
  window.addEventListener('message', (event) => {
    if (!origin || event.origin !== origin || event.source !== frame.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== 't3-display:shortcut') return;
    if (data.key === 'b') emit('agent-series-beszel');
    else if (data.key === 't') emit('agent-series-next');
  });

  window.addEventListener('agent-series-theme', sync);
  sync();
})();
