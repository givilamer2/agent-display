/* ===== NEBULA · live T3 requirement review =====
   The spider still reads word by word; the brief it reads is the newest live
   T3 thread, its clusters are the real projects, and the counters are real. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let cursor = 0;
  let seededTask = false;
  let liveThreads = [];
  const baseNewTask = newTask;
  const sub2 = SR.querySelector('.sub2');
  const mobile = SR.querySelector('.m-title i');

  const text = (el, value) => {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  };
  const short = (value, n = 32) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };

  let liveEvents = [];
  let liveEventIx = 0;
  let liveSeeded = false;
  let liveLines = [];
  const baseLog = log;
  const baseRenderCode = renderCode;
  log = function(verb, text) {
    if (!liveEvents.length) return baseLog(verb, text);
    const event = liveEvents[(liveEventIx++) % liveEvents.length];
    return baseLog(event.kind, event.text);
  };
  renderCode = function() {
    if (!liveLines.length) return baseRenderCode();
    const el = $('#code');
    if (!el) return;
    const rows = liveLines.slice(-10);
    const html = rows.map((line, i) => `<li class="${i === rows.length - 1 ? 'hl' : ''}">${esc(line)}</li>`).join('');
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  };

  function nameProjects(state) {
    const projects = state.projects.length ? state.projects : [{ id: 't3', title: 'T3', _color: '#f4f7ff', _active: 0, _progress: 0 }];
    for (let i = 1; i <= 12; i++) {
      const project = projects[(i - 1) % projects.length];
      const agent = AG[i];
      if (!agent) continue;
      agent.k = 'P' + pad(i);
      agent.zh = short(project.title || 'T3', 8);
      agent.role = `${project._active || 0} active · ${project.threadCount || 0} threads`;
      agent.col = project._color || agent.col;
      const el = clEls[i];
      if (el) {
        const b = el.querySelector('b'), zh = el.querySelector('i');
        if (b) b.textContent = agent.k.toLowerCase();
        if (zh) zh.textContent = agent.zh;
        el.style.setProperty('--c', agent.col);
      }
    }
    const chief = AG[0];
    if (chief) {
      chief.zh = 'T3 core';
      chief.role = `${state.active.length} active · ${state.needs} need you`;
    }
    const core = clEls[0];
    if (core) {
      const b = core.querySelector('b'), zh = core.querySelector('i');
      if (b) b.textContent = 't3';
      if (zh) zh.textContent = 'T3 core';
    }
    const crawler = AG[CRAWLER];
    if (crawler) crawler.role = 'reads T3 threads, asks the fuzzy questions';
  }

  function nameWorkflows(state) {
    const projects = state.projects.length ? state.projects : [{ id: 't3', title: 'T3', _threads: state.recent }];
    WF.forEach((workflow, i) => {
      const project = projects[i % projects.length];
      const own = (project._threads || []).slice(0, 4);
      workflow.zh = short(project.title || 'T3', 10);
      workflow.names = (own.length ? own : state.recent).slice(0, 4).map(thread => short(thread.title, 32));
      if (!workflow.names.length) workflow.names = [short(project.title || 'T3 thread', 32)];
    });
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    liveThreads = state.deck.length ? state.deck : state.recent;
    liveEvents = bridge.eventFeed ? bridge.eventFeed(state.events || [], 48) : [];
    liveLines = Array.isArray(state.activityLines) ? state.activityLines : [];
    const codeMeta = $('#codeMeta');
    if (codeMeta) text(codeMeta, `${(state.commands || []).length} CMD · ${(state.thoughts || []).length} THINK`);
    if (!liveSeeded && liveEvents.length) {
      liveSeeded = true;
      logs.length = 0;
      for (let i = 0; i < 8; i++) log('', '');
    }
    shipped = state.doneCount;
    wordsToday = state.units;
    fixesToday = state.needs + state.waitingCount;
    for (let i = 0; i < scoreHist.length; i++) {
      const project = state.projects[i % Math.max(1, state.projects.length)];
      scoreHist[i] = project ? Math.round(58 + project._progress * 40) : 72;
    }
    for (let i = 0; i < load.length; i++) {
      const thread = state.deck[i % Math.max(1, state.deck.length)];
      load[i] = thread ? (thread._active ? .86 : thread.status === 'completed' ? .42 : .22) : .18;
    }
    nameProjects(state);
    nameWorkflows(state);
    if (sub2) {
      const first = sub2.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 LIVE · real threads and projects · ';
      else sub2.insertBefore(document.createTextNode('T3 LIVE · real threads and projects · '), first);
    }
    text(mobile, 'T3 LIVE · real threads and projects');
    text($('#sbWords'), fmt(state.units));
    text($('#sbFix'), String(state.needs + state.waitingCount));
    text($('#sbShip'), fmt(state.doneCount));
    const cap = state.featured;
    if (cap) capText = `${short(cap.title, 54)} · ${cap._project}`;
    if (!seededTask && task) {
      seededTask = true;
      const thread = state.featured || state.recent[0];
      if (thread) {
        task.id = 'T3-' + String(thread.threadId || '1').slice(0, 4).toUpperCase();
        task.name = short(thread.title, 38);
        task.thread = thread;
        task.base = thread.status === 'completed' ? 92 : thread.status === 'failed' ? 61 : thread._needs ? 72 : 84;
        calcScore();
        task.shown = task.score;
        log('load', `${task.id} ${task.name} · ${thread._project}`);
      }
    }
    logDirty = true;
    renderLog(); renderTabs(); renderSec(); renderStrip(); renderSecs(); renderCounters(); renderCode();
  }

  newTask = function () {
    baseNewTask();
    if (liveThreads.length) {
      const thread = liveThreads[cursor++ % liveThreads.length];
      if (thread) {
        task.id = 'T3-' + String(thread.threadId || cursor).slice(0, 4).toUpperCase();
        task.name = short(thread.title, 38);
        task.thread = thread;
        task.base = thread.status === 'completed' ? 92 : thread.status === 'failed' ? 61 : thread._needs ? 72 : 84;
        calcScore();
        task.shown = task.score;
        log('load', `${task.id} ${task.name} · ${thread._project}`);
      }
    }
    return task;
  };

  bridge.subscribe(apply);
  if (sub2 && !live && sub2.firstChild && sub2.firstChild.nodeType === 3) sub2.firstChild.nodeValue = 'T3 LIVE · waiting for snapshot · ';
})();
