/* ===== OPS · live T3 dispatch =====
   The paper/particle flywheel stays the same; its agents, workflows, task
   stream and review counts are replaced by real T3 projects and threads. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let liveTasks = [];
  let liveAgents = [];
  let activitySig = '';
  const baseRenderStats = renderStats;
  const baseHudTick = hudTick;
  const header = SR.querySelector('.top .title p');
  const agentRoles = agents.map(agent => agent.name);

  const liveFmt = value => Number(value || 0).toLocaleString('en-US');
  const liveClamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const liveClip = (value, n = 46) => {
    const v = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return v.length > n ? v.slice(0, n - 1) + '…' : v;
  };
  const setText = (el, text) => {
    if (!el) return;
    if (el.__t3 !== text) { el.__t3 = text; el.textContent = text; }
  };

  function decorate() {
    if (header) {
      const first = header.firstChild;
      const text = 'TASKS → AGENTS → OUTPUTS · T3 LIVE · ';
      if (first && first.nodeType === 3) { if (first.nodeValue !== text) first.nodeValue = text; }
      else header.insertBefore(document.createTextNode(text), first);
    }
    const labels = [['THREADS', ''], ['ACTIVE', ''], ['PROJECTS', ''], ['DONE', ''], ['NEEDS', ''], ['QUEUED', '']];
    SR.querySelectorAll('.top .stat').forEach((cell, i) => {
      const k = cell.querySelector('.k');
      if (!k || !labels[i]) return;
      const html = labels[i][0] + (labels[i][1] ? '<i>' + labels[i][1] + '</i>' : '');
      if (k.__t3Label !== html) { k.__t3Label = html; k.innerHTML = html; }
    });
    const feedHead = SR.querySelector('.panel .ph h2');
    if (feedHead) setText(feedHead, 'LIVE THREADS');
    const feedCount = SR.querySelector('.panel .ph > span');
    if (feedCount && live) setText(feedCount, `${live.threads.length} threads`);
    const agentHead = SR.querySelectorAll('.panel .ph h2')[3];
    if (agentHead) setText(agentHead, 'LIVE AGENTS / DISPATCH');
  }

  hudTick = function() {
    if (!live) return baseHudTick();
    const cfl = $('#cfl');
    if (cfl) cfl.textContent = String((live.events || []).length);
    const st = $('#cflst');
    if (st) { st.textContent = 'LIVE'; st.className = ''; }
    const step = $('#stepN');
    if (step) step.textContent = 'event ' + String((live.events || []).length);
  };

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    const projectIndex = new Map();
    state.projects.slice(0, wfs.length).forEach((project, i) => projectIndex.set(project.id, i));
    for (let i = 0; i < wfs.length; i++) {
      const project = state.projects[i];
      const w = wfs[i];
      if (project) {
        w.id = 'P' + pad2(i + 1);
        w.name = liveClip(project.title || 'Project', 18);
        w.q = liveClamp(project._progress, 0.05, 0.99);
        w.cells = Array.from({ length: 16 }, (_, k) => (project._active + project._done * .5 + (k * 7) % 9) / Math.max(1, project.threadCount || 1) % 1);
      } else {
        w.id = 'P' + pad2(i + 1);
        w.name = 'EMPTY SLOT';
        w.q = 0;
        w.cells = new Array(16).fill(0);
      }
    }

    const source = state.threads.slice(0, 64);
    liveTasks = source.map((thread, i) => {
      const wf = projectIndex.has(thread.projectId) ? projectIndex.get(thread.projectId) : i % wfs.length;
      const done = thread.status === 'completed';
      const active = thread._active;
      return {
        i,
        id: 'T-' + String(i + 1).padStart(3, '0'),
        name: thread.title || 'Untitled thread',
        wf,
        prog: done ? 1 : active ? thread._progress : Math.max(.05, thread._progress * .5),
        state: done ? 'done' : active ? 'run' : 'queued',
        agent: -1,
        thread
      };
    });
    tasks.length = 0;
    tasks.push(...liveTasks);

    liveAgents = agents.map((agent, i) => Object.assign(agent, {
      task: -1,
      name: agentRoles[i],
      code: agent.code
    }));
    const busy = state.active.slice(0, NA);
    busy.forEach((thread, k) => {
      const idx = liveTasks.findIndex(t => t.thread && t.thread.threadId === thread.threadId);
      if (idx < 0) return;
      liveAgents[k].task = idx;
      liveTasks[idx].agent = k;
      liveAgents[k].name = liveClip(thread._model || thread._project, 14);
    });

    feed.length = 0;
    const verbs = { running: 'build', waiting: 'review', queued: 'read', completed: 'check', failed: 'review' };
    state.recent.slice(0, 20).forEach((thread, i) => {
      feed.push({
        n: ++logN,
        verb: verbs[thread.status] || (thread._needs ? 'review' : 'read'),
        text: `${liveClip(thread.title, 54)} · ${thread._project}`
      });
    });

    if (state.codeSets && state.codeSets.length) {
      const sig = (state.events || []).slice(0, 8).map(event => event.position).join(':');
      if (sig !== activitySig) {
        activitySig = sig;
        CONFIG.codeSets.length = 0;
        CONFIG.codeSets.push(...state.codeSets);
        codeOrder = [];
        codeIdx = -1;
        nextCodeSet();
      }
    }
    const cfl = $('#cfl');
    if (cfl) cfl.textContent = String((state.events || []).length);
    const cflst = $('#cflst');
    if (cflst) cflst.textContent = 'LIVE';
    decorate();
    renderAll();
  }

  renderStats = function () {
    if (!live) { baseRenderStats(); return; }
    const run = live.active.length;
    const projects = live.projects.length;
    setText($('#s0'), liveFmt(live.threads.length));
    $('#s1').innerHTML = `${run} <small>/ ${NA}</small>`;
    setText($('#s2'), String(projects));
    setText($('#s3'), liveFmt(live.doneCount));
    $('#s4').innerHTML = `${liveFmt(live.active.length)} <small>/ ${projects}</small>`;
    setText($('#s5'), String(live.needs + live.waitingCount));
    setText($('#noteMain'), `${live.active.length} active · ${live.needs} need you · ${live.doneCount} done`);
    setText($('#agMeta'), `${Math.max(0, NA - run)} idle`);
  };

  step = function () {
    if (!live) return;
    renderAll();
  };

  const paint = () => decorate();
  bridge.subscribe(apply);
  paint();
})();
