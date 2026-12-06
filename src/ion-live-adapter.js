/* ===== ION · live T3 decision circuits =====
   The circuit wall cycles 12 live slots: real threads first, project slots
   after that. Every card path carries the project, status, item/run counts and
   PR state from T3. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let signature = '';
  const sub2 = SR.querySelector('.sub2');
  const mobile = SR.querySelector('.m-title i');
  const HIGHLIGHTS = ['#a8f0ff', '#ffd23f', '#c9a2ff', '#ff9a7a', '#d9ff6a', '#8fd4ff'];
  const FILAMENTS = ['#ffd23f', '#ff8a3d', '#b38bff', '#ff8fd6', '#6affd6', '#ff7a2a'];

  const text = (el, value) => {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  };
  const short = (value, n = 18) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };

  function buildCases(state) {
    const slots = state.deck.length ? state.deck.slice(0, 12) : [];
    const cases = [];
    for (let i = 0; i < 12; i++) {
      const thread = slots[i] || state.recent[i % Math.max(1, state.recent.length)];
      if (!thread) break;
      const completed = thread.status === 'completed';
      const failed = thread.status === 'failed' || thread.status === 'rolled_back';
      const needs = !!thread._needs;
      const color = thread._projectColor || thread._color || '#18c8ff';
      const project = short(thread._project || 'T3', 18).toUpperCase();
      const title = short(thread.title || 'Untitled thread', 14);
      cases.push({
        id: (thread.projectId || 't3').slice(0, 8),
        zh: title,
        en: project,
        c0: color,
        hi: HIGHLIGHTS[i % HIGHLIGHTS.length],
        fil: FILAMENTS[i % FILAMENTS.length],
        conf: completed ? 0.97 : failed ? 0.58 : needs ? 0.62 : 0.9,
        hold: failed || needs,
        liveThread: thread,
        path: [
          ['thread_ctx', `${thread._items || 0} items`],
          ['needs_review?', needs ? 'yes · NEEDS YOU' : completed ? 'no · settled' : 'no · running'],
          ['extract_fields', `${thread._runs || 0} runs`],
          ['SCORE|priority', completed ? 'done 1.00' : needs ? 'hold 0.62' : `${thread._active ? 'active' : 'queued'} ${(thread._progress || 0).toFixed(2)}`],
          ['human_ok?', needs ? 'HOLD · review' : `PASS ${completed ? '0.97' : '0.90'}`],
          ['save_notes', thread._prs ? `PR ${thread._prs} open` : completed ? 'archived' : 'draft synced']
        ]
      });
    }
    while (cases.length < 12) {
      const project = state.projects[cases.length % Math.max(1, state.projects.length)] || { title: 'T3', _color: '#9db4ff' };
      const thread = (project._threads || [])[0];
      cases.push({
        id: (project.id || 't3').slice(0, 8),
        zh: short(project.title || 'T3 slot', 14),
        en: short(project.title || 'T3', 18).toUpperCase(),
        c0: project._color || '#9db4ff',
        hi: HIGHLIGHTS[cases.length % HIGHLIGHTS.length],
        fil: FILAMENTS[cases.length % FILAMENTS.length],
        conf: 0.78,
        hold: false,
        liveThread: thread || null,
        path: [
          ['doc_index', `${project.threadCount || 0} threads`],
          ['in_scope?', 'yes · live'],
          ['plan_steps', `${project._active || 0} active`],
          ['CHOICE|priority', 'idle 0.40'],
          ['policy_check', 'PASS'],
          ['save_notes', 'waiting for T3']
        ]
      });
    }
    return cases;
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    const nextSignature = state.deck.slice(0, 12).map(thread => thread.threadId + ':' + thread.status).join('|');
    if (nextSignature !== signature) {
      signature = nextSignature;
      CASES = buildCases(state);
      UC_SHORT = CASES.map(c => short(c.zh, 6));
      UCD.forEach((dot, i) => {
        const c = CASES[i];
        if (!c) return;
        dot.style.setProperty('--uc', c.c0);
        dot.title = String(i + 1).padStart(2, '0') + ' ' + c.zh;
      });
      startCase(0);
      ST.t = DUR.slide * 0.9;
      ST.dec = state.units;
      ST.gateConf = state.featured ? (state.featured.status === 'completed' ? 0.97 : state.featured._needs ? 0.62 : 0.9) : 0.89;
    } else {
      ST.dec = Math.max(ST.dec, state.units);
    }
    if (sub2) {
      const first = sub2.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 LIVE · real threads and projects · ';
      else sub2.insertBefore(document.createTextNode('T3 LIVE · real threads and projects · '), first);
    }
    text(mobile, 'T3 LIVE · real threads and projects');
    text($('ucdN'), `${state.active.length} live · ${state.threads.length} threads · ${state.projects.length} projects`);
  }

  bridge.subscribe(apply);
  if (sub2 && !live && sub2.firstChild && sub2.firstChild.nodeType === 3) sub2.firstChild.nodeValue = 'T3 LIVE · waiting for snapshot · ';
})();
