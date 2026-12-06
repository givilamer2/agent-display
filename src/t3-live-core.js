/* ===== T3 LIVE CORE =====
   One read-only snapshot stream shared by every enabled theme. The themes keep
   their original motion and add a derived "fancy" layer on top of the real T3
   projects, threads, statuses, queues, PRs, item counts and run counts. */
(() => {
  'use strict';

  const TOKEN_KEY = 't3live.token';
  const ACTIVE = new Set(['running', 'waiting', 'queued', 'starting', 'preparing']);
  const COLORS = ['#49e6f5', '#38f2a0', '#a78bfa', '#ff4f92', '#ffc55c', '#74a7ff'];
  const STATUS = {
    running:    { label: 'RUNNING',    color: '#38f2a0', progress: 0.64 },
    waiting:    { label: 'WAITING',    color: '#ffc55c', progress: 0.34 },
    queued:     { label: 'QUEUED',     color: '#74a7ff', progress: 0.18 },
    starting:   { label: 'STARTING',   color: '#74a7ff', progress: 0.26 },
    preparing:  { label: 'PREPARING',  color: '#a78bfa', progress: 0.22 },
    completed:  { label: 'DONE',       color: '#49e6f5', progress: 1 },
    failed:     { label: 'FAILED',     color: '#ff6675', progress: 0.93 },
    interrupted:{ label: 'STOPPED',    color: '#ff6675', progress: 0.88 },
    cancelled:  { label: 'CANCELLED',  color: '#7c9ca0', progress: 0.82 },
    rolled_back:{ label: 'ROLLED BACK',color: '#ff6675', progress: 0.90 },
    idle:       { label: 'IDLE',       color: '#48666c', progress: 0.12 }
  };

  const token = (() => {
    try {
      const m = location.pathname.match(/\/d\/([^/]+)/);
      if (m) {
        const t = decodeURIComponent(m[1]);
        localStorage.setItem(TOKEN_KEY, t);
        return t;
      }
      const q = new URLSearchParams(location.search).get('token');
      if (q) {
        localStorage.setItem(TOKEN_KEY, q);
        return q;
      }
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  })();

  const clip = (value, n = 46) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  const fmt = value => Number(value || 0).toLocaleString('en-US');
  const fmtCompact = value => {
    const n = Number(value) || 0;
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'm';
    if (n >= 1e4) return Math.round(n / 1e3) + 'k';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  };
  const ago = iso => {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '--';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 5) return 'now';
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60);
    if (m < 60) return m + 'm';
    const h = Math.floor(m / 60);
    if (h < 24) return h + 'h';
    return Math.floor(h / 24) + 'd';
  };
  const clock = iso => {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  };
  const colorOf = id => {
    let h = 0;
    for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return COLORS[h % COLORS.length];
  };
  const statusOf = thread => {
    if ((thread && thread.pendingRequestCount || 0) > 0) {
      return { label: 'NEEDS YOU', color: '#ffc55c', progress: 0.38 };
    }
    const st = STATUS[thread && thread.status] || STATUS.idle;
    return { label: st.label, color: st.color, progress: st.progress };
  };

  const eventDetails = event => {
    const lines = [event.codeLine || `- ${clip(event.title, 120)}`];
    if (event.detail && ['command_execution', 'file_change', 'error'].includes(event.type)) {
      lines.push('  ' + clip(event.detail, 180));
    }
    return lines;
  };

  const cycleTo = (items, count) => {
    if (!items.length) return [];
    const out = [];
    for (let i = 0; i < count; i++) out.push(items[i % items.length]);
    return out;
  };

  const eventLines = (events, count = 80) => {
    const lines = [];
    for (const event of events.slice().reverse()) lines.push(...eventDetails(event));
    return cycleTo(lines, count);
  };

  const eventCodeSets = (events, maxSets = 4) => {
    const groups = new Map();
    for (const event of events) {
      const key = event.threadId || event.threadTitle || 't3';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    }
    const sets = [];
    let i = 0;
    for (const [key, rows] of groups) {
      const lines = [];
      for (const event of rows.slice().reverse()) lines.push(...eventDetails(event));
      if (!lines.length) continue;
      const thread = rows[0];
      sets.push({
        file: clip(thread.threadTitle || key, 30),
        agent: i % 12,
        start: 1,
        lines: cycleTo(lines, 10)
      });
      i++;
      if (sets.length >= maxSets) break;
    }
    return sets;
  };

  const eventFeed = (events, limit = 40) => {
    const rows = events.slice(0, limit).map(event => ({
      kind: event.kind || 'EVENT',
      tone: event.tone || 'note',
      text: `${clip(event.threadTitle || event.threadId, 40)} · ${clip(event.textShort || event.title, 120)}`,
      threadTitle: event.threadTitle,
      projectTitle: event.projectTitle,
      at: event.at,
      type: event.type
    }));
    return rows;
  };

  const modelOf = model => {
    let s = String(model || 'unknown').replace(/_/g, ' ');
    const slash = s.lastIndexOf('/');
    if (slash >= 0) s = s.slice(slash + 1);
    return clip(s, 34);
  };

  const state = {
    ready: false,
    at: 0,
    error: null,
    totals: { environments: 0, projects: 0, threads: 0, running: 0, waiting: 0, needsInput: 0, openPRs: 0 },
    environments: [],
    projects: [],
    threads: [],
    active: [],
    recent: [],
    done: [],
    failed: [],
    queue: [],
    deck: [],
    models: [],
    units: 0,
    runs: 0,
    doneCount: 0,
    failedCount: 0,
    waitingCount: 0,
    needs: 0,
    openPRs: 0,
    featured: null,
    featuredProject: null,
    pulse: [],
    activity: [],
    events: [],
    commands: [],
    thoughts: [],
    signal: 'SYNCING',
    sync: '--:--',
    fleet: null,
    event: null
  };

  const subscribers = new Set();
  let loading = false;
  let queued = false;
  let shapeSeq = 0;

  function fetchSnapshot() {
    const headers = { accept: 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    const initData = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData;
    if (initData) headers['x-telegram-init-data'] = initData;
    return fetch('/api/snapshot', { headers, cache: 'no-store', credentials: 'same-origin' })
      .then(response => {
        if (!response.ok) {
          const err = new Error(response.status === 401 ? 'PAIRING REQUIRED · open from Telegram' : 'T3 API ' + response.status);
          err.code = response.status;
          throw err;
        }
        return response.json();
      });
  }

  function derive(snapshot) {
    const raw = snapshot && typeof snapshot === 'object' ? snapshot : {};
    const totals = Object.assign({ environments: 0, projects: 0, threads: 0, running: 0, waiting: 0, needsInput: 0, openPRs: 0 }, raw.totals || {});
    const environments = Array.isArray(raw.environments) ? raw.environments : [];
    const projects = Array.isArray(raw.projects) ? raw.projects : [];
    const threads = Array.isArray(raw.threads) ? raw.threads : [];
    const rawEvents = Array.isArray(raw.activities) ? raw.activities : [];
    const events = rawEvents
      .map((event, index) => Object.assign({}, event, {
        _index: index,
        _color: colorOf(event.threadId || event.threadTitle),
        _thread: clip(event.threadTitle || 'Untitled thread', 34),
        _project: event.projectTitle || 'No project'
      }))
      .sort((a, b) => (Date.parse(b.at || 0) || 0) - (Date.parse(a.at || 0) || 0));
    const commands = events.filter(event => event.type === 'command_execution');
    const thoughts = events.filter(event => event.type === 'reasoning');
    const projectMap = new Map(projects.map(project => [project.id, project]));

    const rows = threads.map((thread, index) => {
      const project = projectMap.get(thread.projectId);
      const status = statusOf(thread);
      const items = Number(thread.itemCount) || 0;
      const runs = Number(thread.runCount) || 0;
      const progress = status.progress === 1 ? 1 : Math.min(0.96, Math.max(0.08,
        status.progress + Math.min(0.18, (items % 97) / 540)));
      return Object.assign({}, thread, {
        _index: index,
        _status: status.label,
        _color: status.color,
        _project: thread.projectTitle || (project && project.title) || 'No project',
        _projectColor: colorOf(thread.projectId),
        _progress: progress,
        _model: modelOf(thread.model),
        _items: items,
        _runs: runs,
        _prs: Number(thread.openPullRequestCount) || 0,
        _needs: (thread.pendingRequestCount || 0) > 0 || thread.blockedOnThreadWait || thread.status === 'waiting',
        _active: ACTIVE.has(thread.status) || (thread.pendingRequestCount || 0) > 0
      });
    });

    const active = rows.filter(thread => thread._active).sort((a, b) =>
      ((b._needs ? 1 : 0) - (a._needs ? 1 : 0)) ||
      ((b._prs > 0 ? 1 : 0) - (a._prs > 0 ? 1 : 0)) ||
      ((Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)) ||
      (b._items - a._items));
    const recent = rows.slice().sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
    const done = rows.filter(thread => thread.status === 'completed');
    const failed = rows.filter(thread => thread.status === 'failed' || thread.status === 'rolled_back' || thread.status === 'interrupted');

    const projectRows = projects.map(project => {
      const own = rows.filter(thread => thread.projectId === project.id);
      const ownActive = own.filter(thread => thread._active);
      const ownDone = own.filter(thread => thread.status === 'completed').length;
      const ownFailed = own.filter(thread => thread.status === 'failed' || thread.status === 'rolled_back').length;
      const ownNeeds = own.filter(thread => thread._needs).length;
      const progress = own.length ? Math.min(1, (ownDone + ownActive.length * 0.55 + own.length * 0.06) / own.length) : 0;
      return Object.assign({}, project, {
        _color: colorOf(project.id),
        _threads: own,
        _active: ownActive.length,
        _done: ownDone,
        _failed: ownFailed,
        _needs: ownNeeds,
        _progress: progress,
        _repo: project.repository || project.workspaceRoot || '',
        _model: (own.find(thread => thread.model) || {}).model || ''
      });
    }).sort((a, b) => (b._active - a._active) || (b._needs - a._needs) || (b.threadCount - a.threadCount) || String(a.title || '').localeCompare(String(b.title || '')));

    const units = rows.reduce((sum, thread) => sum + thread._items, 0);
    const runs = rows.reduce((sum, thread) => sum + thread._runs, 0);
    const openPRs = rows.reduce((sum, thread) => sum + thread._prs, 0);
    const needs = rows.filter(thread => thread._needs).length;
    const models = [];
    const modelMap = new Map();
    for (const thread of rows) {
      const key = thread.model || 'model unknown';
      const entry = modelMap.get(key) || { model: key, label: modelOf(key), count: 0, color: thread._color };
      entry.count++;
      modelMap.set(key, entry);
    }
    for (const entry of modelMap.values()) models.push(entry);
    models.sort((a, b) => b.count - a.count);

    // A 12-slot deck for the demo themes: live work first, then recent history,
    // then project slots so every animation has something meaningful to show.
    const deck = [];
    const seen = new Set();
    const push = thread => {
      if (!thread || seen.has(thread.threadId) || deck.length >= 12) return;
      seen.add(thread.threadId);
      deck.push(thread);
    };
    for (const thread of active) push(thread);
    for (const thread of recent) push(thread);
    if (deck.length < 12) {
      for (const project of projectRows) {
        if (deck.length >= 12) break;
        deck.push({
          synthetic: true,
          threadId: 'project:' + project.id,
          projectId: project.id,
          title: project.title || 'Untitled project',
          projectTitle: project.title,
          status: project._active ? 'running' : 'idle',
          updatedAt: project.updatedAt,
          itemCount: project.threadCount,
          runCount: project._active,
          model: project._model,
          _status: project._active ? 'RUNNING' : 'IDLE',
          _color: project._color,
          _project: project.title || 'No project',
          _projectColor: project._color,
          _progress: project._progress,
          _model: modelOf(project._model),
          _items: project.threadCount,
          _runs: project._active,
          _prs: 0,
          _needs: project._needs > 0,
          _active: project._active > 0
        });
      }
    }

    // Browser-local pulse derived from thread update times. It is an
    // extrapolation, not a T3 metric, and the theme labels it as activity.
    const now = Date.now();
    const pulse = Array.from({ length: 24 }, () => 0);
    for (const thread of rows) {
      const t = Date.parse(thread.updatedAt) || 0;
      const age = Math.max(0, now - t);
      const slot = 23 - Math.min(23, Math.floor(age / (6 * 60 * 60 * 1000) * 24));
      pulse[slot] += 1 + Math.min(6, thread._items / 200);
    }
    const maxPulse = Math.max(1, ...pulse);
    for (let i = 0; i < pulse.length; i++) {
      pulse[i] = Math.round((pulse[i] / maxPulse) * 100);
    }
    const activity = Array.from({ length: 18 }, (_, i) => {
      const p = pulse[Math.min(23, Math.max(0, Math.floor(i / 17 * 23)))];
      return Math.max(8, Math.min(100, p + ((rows.length * 7 + i * 13) % 17) - 5));
    });

    const featureProject = projectRows.find(project => project._active > 0) || projectRows[0] || null;
    const featured = active[0] || recent[0] || null;

    return {
      ready: true,
      at: Date.now(),
      error: null,
      totals: Object.assign({}, totals, {
        threads: rows.length,
        projects: projectRows.length,
        needsInput: needs,
        openPRs
      }),
      environments,
      projects: projectRows,
      threads: rows,
      active,
      recent,
      done,
      failed,
      queue: active.slice(),
      deck,
      models,
      units,
      runs,
      doneCount: done.length,
      failedCount: failed.length,
      waitingCount: rows.filter(thread => thread.status === 'waiting').length,
      needs,
      openPRs,
      featured,
      featuredProject: featureProject,
      pulse,
      activity,
      events,
      commands,
      thoughts,
      activityLines: eventLines(events, 100),
      codeSets: eventCodeSets(events, 4),
      signal: 'LIVE',
      sync: clock(new Date()),
      fleet: raw.fleet || null,
      event: null
    };
  }

  function notify() {
    for (const fn of subscribers) {
      try { fn(state); } catch (err) { console.error('t3 live subscriber', err); }
    }
  }

  async function load() {
    if (loading) { queued = true; return; }
    loading = true;
    try {
      const snapshot = await fetchSnapshot();
      const next = derive(snapshot);
      Object.assign(state, next);
      notify();
    } catch (err) {
      state.error = err;
      state.ready = Boolean(state.at);
      state.signal = state.ready ? 'STALE' : (err.code === 401 ? 'PAIRING' : 'NO SIGNAL');
      state.sync = clock(new Date());
      notify();
    } finally {
      loading = false;
      if (queued) { queued = false; setTimeout(load, 300); }
    }
  }

  function subscribe(fn) {
    subscribers.add(fn);
    if (state.ready) {
      try { fn(state); } catch (err) { console.error('t3 live subscriber', err); }
    }
    return () => subscribers.delete(fn);
  }

  window.__t3Live = {
    state,
    subscribe,
    refresh: load,
    colorOf,
    statusOf,
    modelOf,
    clip,
    fmt,
    fmtCompact,
    ago,
    clock,
    eventLines,
    eventCodeSets,
    eventFeed
  };

  // Do not call the T3 MCP on the Beszel landing. The snapshot read is the
  // expensive part of the page; start it only when a visualiser surface is
  // actually shown, then pause it again whenever Beszel is visible.
  let started = false;
  function start() {
    if (started) return;
    started = true;
    load();
    setInterval(() => {
      if (document.hidden) return;
      if (document.documentElement.dataset.series === 'beszel') return;
      load();
    }, 5000);
  }

  window.addEventListener('agent-series-theme', (event) => {
    const surface = event && event.detail;
    if (!surface || surface === 'beszel') return;
    if (!started) start();
    else if (!document.hidden) load();
  });
  if (document.documentElement.dataset.series && document.documentElement.dataset.series !== 'beszel') start();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (started && document.documentElement.dataset.series !== 'beszel') load();
  });
})();
