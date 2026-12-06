/* ===== T3 host process drawer =====
   Beszel does not expose a process list (its agents report metrics, systemd,
   containers and SMART data). The board already samples the local T3 host's
   /proc, ps and user services for /api/system, so keep that signal available
   in the merged landing as a lightweight drawer. */
(() => {
  'use strict';

  const TOKEN_KEY = 't3live.token';
  const POLL_MS = 3000;
  const button = document.createElement('button');
  button.id = 'processes-toggle';
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.title = 'Show T3 host processes (P)';
  button.innerHTML = '<span class="pr-dot" aria-hidden="true"></span><span class="pr-label">PROCESSES · P</span>';

  const panel = document.createElement('section');
  panel.id = 'processes-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'T3 host processes');
  panel.innerHTML = `
    <header class="pr-head">
      <div class="pr-title">
        <span class="pr-kicker">BOARD HOST · READ-ONLY</span>
        <b>Processes</b>
        <span class="pr-meta" id="prMeta">LOADING</span>
      </div>
      <button class="pr-close" id="prClose" type="button" aria-label="Close processes">✕</button>
    </header>
    <div class="pr-cols">
      <div class="pr-col">
        <h3>TOP CPU <span>%CPU</span></h3>
        <div class="pr-table" id="prCpu"></div>
      </div>
      <div class="pr-col">
        <h3>TOP MEMORY <span>RSS</span></h3>
        <div class="pr-table" id="prMem"></div>
      </div>
    </div>
    <footer class="pr-foot">
      <div class="pr-services" id="prServices"></div>
      <span class="pr-state" id="prState">--</span>
    </footer>`;

  document.body.append(button, panel);

  const meta = panel.querySelector('#prMeta');
  const cpuRows = panel.querySelector('#prCpu');
  const memRows = panel.querySelector('#prMem');
  const services = panel.querySelector('#prServices');
  const state = panel.querySelector('#prState');
  let timer = null;
  let loading = false;
  let last = null;

  function readToken() {
    try {
      const match = location.pathname.match(/^\/d\/([^/]+)/);
      if (match) return decodeURIComponent(match[1]);
    } catch (_) { /* file:// */ }
    try {
      const query = new URLSearchParams(location.search).get('token');
      if (query) return query;
    } catch (_) { /* ignore */ }
    try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
  }

  function fmtBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value < 0) return '--';
    if (value >= 1024 ** 3) return (value / 1024 ** 3).toFixed(1) + ' GiB';
    if (value >= 1024 ** 2) return (value / 1024 ** 2).toFixed(1) + ' MiB';
    if (value >= 1024) return Math.round(value / 1024) + ' KiB';
    return Math.round(value) + ' B';
  }

  function fmtPct(value) {
    if (value === null || value === undefined || value === '') return '--';
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(1) + '%' : '--';
  }

  function setState(text, bad) {
    state.textContent = text;
    state.classList.toggle('bad', Boolean(bad));
  }

  function renderRows(root, rows) {
    root.replaceChildren();
    if (!rows || !rows.length) {
      const empty = document.createElement('div');
      empty.className = 'pr-empty';
      empty.textContent = 'NO PROCESS DATA';
      root.append(empty);
      return;
    }
    for (const row of rows) {
      const el = document.createElement('div');
      el.className = 'pr-row';
      const name = document.createElement('span');
      name.className = 'pr-name';
      name.textContent = row.name || '—';
      name.title = row.name || '';
      const pid = document.createElement('span');
      pid.className = 'pr-pid';
      pid.textContent = row.pid == null ? '—' : String(row.pid);
      const cpu = document.createElement('span');
      cpu.className = 'pr-num' + (Number(row.cpu) >= 50 ? ' hot' : '') + (Number(row.cpu) >= 85 ? ' crit' : '');
      cpu.textContent = fmtPct(row.cpu);
      const mem = document.createElement('span');
      mem.className = 'pr-num';
      mem.textContent = fmtPct(row.mem);
      const rss = document.createElement('span');
      rss.className = 'pr-num';
      rss.textContent = fmtBytes(row.rssBytes);
      el.append(name, pid, cpu, mem, rss);
      root.append(el);
    }
  }

  function render(data) {
    last = data;
    const host = data.host || {};
    const cpu = data.cpu || {};
    const memory = data.memory || {};
    meta.textContent = [
      host.hostname || 't3host',
      'load ' + (cpu.load1 == null ? '--' : Number(cpu.load1).toFixed(2)),
      (data.processCount == null ? '--' : data.processCount) + ' processes',
      'cpu ' + fmtPct(cpu.usage),
      'mem ' + fmtPct(memory.usage)
    ].join(' · ');
    renderRows(cpuRows, data.processes);
    renderRows(memRows, data.processesByMemory);
    services.replaceChildren();
    for (const service of data.services || []) {
      const chip = document.createElement('span');
      const active = String(service.active || '').toLowerCase() === 'active';
      chip.className = 'pr-service' + (active ? ' ok' : ' bad');
      const dot = document.createElement('i');
      dot.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = String(service.name || '').replace(/\.service$/, '') + ' · ' + (service.active || 'unknown');
      chip.append(dot, text);
      services.append(chip);
    }
    setState(data.generatedAt ? 'UPDATED ' + new Date(data.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : 'LIVE', false);
  }

  async function refresh() {
    if (loading) return;
    loading = true;
    if (!last) setState('READING /proc + ps', false);
    try {
      const headers = { accept: 'application/json' };
      const token = readToken();
      if (token) headers.authorization = 'Bearer ' + token;
      const initData = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData;
      if (initData) headers['x-telegram-init-data'] = initData;
      const response = await fetch('/api/system', { headers, cache: 'no-store', credentials: 'same-origin' });
      if (!response.ok) {
        const error = new Error(response.status === 401 ? 'PAIRING REQUIRED' : 'SYSTEM API ' + response.status);
        error.code = response.status;
        throw error;
      }
      render(await response.json());
    } catch (error) {
      setState(error.code === 401 ? 'PAIRING REQUIRED — open from the paired URL' : 'NO SIGNAL · ' + (error.message || 'unavailable'), true);
      if (!last) {
        renderRows(cpuRows, []);
        renderRows(memRows, []);
        services.replaceChildren();
      }
    } finally {
      loading = false;
    }
  }

  function openPanel() {
    panel.hidden = false;
    button.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
    button.title = 'Hide T3 host processes (P)';
    button.querySelector('.pr-label').textContent = 'CLOSE · P';
    refresh();
    if (!timer) timer = setInterval(refresh, POLL_MS);
  }

  function closePanel() {
    panel.hidden = true;
    button.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
    button.title = 'Show T3 host processes (P)';
    button.querySelector('.pr-label').textContent = 'PROCESSES · P';
    if (timer) { clearInterval(timer); timer = null; }
  }

  function toggle() {
    if (panel.hidden) openPanel();
    else closePanel();
  }

  button.addEventListener('click', toggle);
  panel.querySelector('#prClose').addEventListener('click', closePanel);
  window.addEventListener('agent-series-processes', toggle);
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.composedPath ? event.composedPath()[0] : event.target;
    const tag = (target && target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (target && target.isContentEditable)) return;
    if (event.key === 'p' || event.key === 'P') {
      event.preventDefault();
      toggle();
      return;
    }
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      closePanel();
    }
  }, true);
})();
