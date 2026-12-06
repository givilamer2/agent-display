/* ===== PARK · live T3 industrial park =====
   The six workshops keep their machines and conveyor choreography. Project
   names, work orders, step labels and the park's live counters now come from
   T3; the simulation keeps extrapolating motion between snapshots. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let signature = '';
  const baseUpdatePanels = updatePanels;
  const sub2 = SR.querySelector('.sub2');
  const mobile = SR.querySelector('#mSub');

  const text = (el, value) => {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  };
  const short = (value, n = 20) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  const setVar = (el, name, value) => { if (el) el.style.setProperty(name, value); };

  function paintWorkshop(k, project) {
    const w = WS[k];
    if (!w) return;
    w.zh = short(project.title || 'T3 project', 16);
    w.en = short(project.title || 'T3', 22).toUpperCase();
    w.ag = short(project.title || 'T3', 20) + ' Agent';
    w.c = project._color || w.c;
    w.col = hex3(w.c);
    const own = (project._threads || []).slice(0, 5);
    w.titles = (own.length ? own : []).map(thread => short(thread.title, 30));
    if (!w.titles.length) w.titles = [short(project.title || 'T3 order', 30)];
    for (let j = 0; j < w.steps.length; j++) {
      const thread = own[j];
      if (thread) {
        w.steps[j].zh = short(thread.title, 16);
        w.steps[j].en = short(thread._status, 14);
      } else {
        w.steps[j].zh = w.steps[j].zh || 'WAITING';
      }
    }
    const row = WSR[k];
    if (row) {
      setVar(row.el, '--c', w.c);
      const b = row.el.querySelector('.nm b'), em = row.el.querySelector('.nm em');
      if (b) text(b, w.zh);
      if (em) text(em, `${w.en} · ${w.steps.length} steps · ${project._active || 0} active`);
    }
    const matrix = MXR[k];
    if (matrix) {
      setVar(matrix.el, '--c', w.c);
      const b = matrix.el.querySelector('.hn b');
      if (b) text(b, w.zh);
      matrix.cells.forEach((cell, j) => {
        const step = w.steps[j];
        const span = cell.el.querySelector('span');
        if (step && span && span.firstChild) span.firstChild.nodeValue = step.zh;
      });
    }
    const control = CR[k];
    if (control) {
      setVar(control.el, '--c', w.c);
      const b = control.el.querySelector('.hn2 b'), em = control.el.querySelector('.hn2 em');
      if (b) text(b, w.zh);
      if (em) text(em, w.id);
    }
    const label = LABELS[k];
    if (label) {
      setVar(label.el, '--c', w.c);
      const b = label.el.querySelector('.l1 b'), u = label.el.querySelector('.l1 u');
      if (b) text(b, w.zh);
      if (u) text(u, pad(k + 1, 2));
    }
    const tab = TABS[k + 2];
    if (tab) {
      setVar(tab, '--c', w.c);
      const span = tab.querySelector('span');
      if (span) text(span, w.zh.slice(0, 2));
    }
    const legend = SHL[k];
    if (legend) text(legend, String(project.threadCount || 0));
    if (SHB[k]) SHB[k].style.flexGrow = String(Math.max(1, project.threadCount || 1));
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    PK.del = state.units;
    PK.launched = state.doneCount;
    PK.rej = state.failedCount;
    PK.ord = state.threads.length + state.active.length;
    const slots = state.projects.slice(0, WS.length);
    const nextSignature = slots.map(project => project.id + ':' + (project._threads || []).map(thread => thread.threadId).join(',')).join('|');
    for (let k = 0; k < WS.length; k++) {
      const project = slots[k] || {
        id: 't3-' + k, title: 'T3 UNASSIGNED', _color: WS[k].c, _threads: [], threadCount: 0, _active: 0
      };
      paintWorkshop(k, project);
    }
    const liveTitles = WS.map(w => w.titles);
    BOXES.forEach(box => { const titles = liveTitles[box.h]; if (titles && titles.length) box.title = titles[box._titleTick || 0] || box.title; });
    H.forEach(hall => { hall.st.forEach(slot => { if (slot.item) { const titles = liveTitles[hall.k]; if (titles && titles.length) slot.item.title = titles[0]; } }); });
    if (nextSignature !== signature) {
      signature = nextSignature;
      if (scene >= 0 && scene < WS.length) buildHallDom(scene);
    }
    buildMini(scene >= 0 ? scene : -1);
    syncButtons();
    updatePanels(true);

    if (sub2) {
      const first = sub2.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 LIVE · real projects and threads · ';
      else sub2.insertBefore(document.createTextNode('T3 LIVE · real projects and threads · '), first);
    }
    text(mobile, 'T3 LIVE · real projects and threads');
    text($('tpMeta'), `${state.active.length} active · ${state.units} items`);
    text($('pDelD'), `T3 ${state.doneCount} done · ${state.active.length} active`);
    text($('pWipD'), `T3 ${state.threads.length} threads · ${state.needs} need you`);
  }

  updatePanels = function (force) {
    baseUpdatePanels(force);
    if (!live) return;
    text($('pDelD'), `T3 ${live.doneCount} done · ${live.active.length} active`);
    text($('pWipD'), `T3 ${live.threads.length} threads · ${live.needs} need you`);
    text($('tpMeta'), `${live.active.length} active · ${live.units} items`);
  };

  bridge.subscribe(apply);
  if (sub2 && !live && sub2.firstChild && sub2.firstChild.nodeType === 3) sub2.firstChild.nodeValue = 'T3 LIVE · waiting for snapshot · ';
})();
