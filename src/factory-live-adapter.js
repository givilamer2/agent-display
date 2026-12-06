/* ===== FACTORY · live T3 assembly =====
   The robot foundry keeps building, but every master project and every part
   now comes from the T3 snapshot: projects become vehicles, threads become
   sub-assemblies, and the KPI strip is anchored to live counts. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let seeded = false;
  const baseRenderBottom = renderBottom;
  const sub2 = SR.querySelector('.sub2');
  const subtitle = SR.querySelector('.sub');
  const mobile = SR.querySelector('.m-title i');

  const text = (el, value) => {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  };
  const codeFor = value => {
    const s = String(value || 'T3').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (s || 'T3').slice(0, 8);
  };
  const short = (value, n = 18) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };

  function setHeaders(state) {
    if (sub2) {
      const first = sub2.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 LIVE · read-only · ';
      else sub2.insertBefore(document.createTextNode('T3 LIVE · read-only · '), first);
    }
    text(subtitle, `${state.projects.length} live projects · ${state.threads.length} threads · ${state.active.length} active · ${state.needs} need you`);
    text(mobile, 'T3 LIVE · real projects and threads');
    const kpi = SR.querySelector('#kpiMeta');
    if (kpi) text(kpi, `${state.sync} · T3 LIVE`);
  }

  function buildProjects(state) {
    const source = state.projects.length ? state.projects : [{
      id: 't3', title: 'T3 Orphan Threads', _threads: state.recent, _progress: 0, _active: 0, _model: ''
    }];
    const types = ['rocket', 'mech', 'shuttle', 'fighter'];
    PROJECTS.length = 0;
    source.slice(0, 8).forEach((project, i) => {
      const own = (project._threads || state.threads.filter(thread => thread.projectId === project.id)).slice(0, 8);
      const subs = own.map(thread => short(thread.title, 16));
      const stages = ['INTAKE', 'PLAN', 'BUILD', 'REVIEW', 'TEST', 'MERGE', 'DOCS', 'SHIP'];
      while (subs.length < 8) subs.push(`${stages[subs.length] || 'SYNC'} · ${short(project.title || 'T3', 10)}`);
      PROJECTS.push({
        name: project.title || 'Untitled project',
        type: types[i % types.length],
        code: codeFor(project.title || project.id),
        wf: Array.from({ length: 8 }, (_, k) => (i * 3 + k) % WF.length),
        subs
      });
    });
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    buildProjects(state);
    total = state.doneCount;
    passN = state.doneCount;
    failN = state.failedCount;
    launches = state.doneCount;
    tokDay = state.units + state.runs * 120;
    tokIn = tokDay * .7;
    tokOut = tokDay - tokIn;
    cacheHit = state.threads.length ? clamp(.56 + state.doneCount / state.threads.length * .1, .56, .69) : .62;
    projNo = Math.max(projNo, state.projects.length + 6);

    if (!seeded && PROJECTS.length) {
      seeded = true;
      projIdx = 0;
      startProject();
      sheetDirty = true;
      renderProj(); renderFlow(); renderCards(); renderCap(); drawPanels();
    }

    setHeaders(state);
    renderBottom();
  }

  renderBottom = function () {
    if (!live) { baseRenderBottom(); return; }
    const nx = PROJECTS[projIdx % Math.max(1, PROJECTS.length)] || { name: 'T3' };
    text($('#bLaunch'), fmt(launches));
    $('#bLaunchS').innerHTML = `next <b>${esc(nx.name)}</b>`;
    const denom = Math.max(1, live.threads.length);
    const pct = Math.min(1, live.doneCount / denom);
    text($('#bOut'), fmt(live.doneCount));
    $('#bOutS').innerHTML = `live <b>${fmt(live.threads.length)}</b> · <b>${(pct * 100).toFixed(1)}%</b> · active <b>${live.active.length}</b>`;
    $('#bOutBar').style.width = (pct * 100).toFixed(2) + '%';
    const checks = live.doneCount + live.failedCount;
    text($('#bPass'), checks ? (live.doneCount / checks * 100).toFixed(1) + '%' : '—');
    $('#bPassS').innerHTML = `passed <b>${live.doneCount}</b> · failed <b>${live.failedCount}</b>`;
    text($('#bTok'), fmtTok(live.units));
    $('#bTokS').innerHTML = `<b>${fmt(live.runs)}</b> runs · <b>${fmt(live.active.length)}</b> active · <b>${live.openPRs}</b> PRs`;
    $('#bFps').innerHTML = glOK ? `${fps}<small>fps</small>` : '—';
    $('#bFpsS').innerHTML = glOK ? `${MODES[modeI].zh}${autoNote}` : 'WebGL unavailable';
    text($('#sbLive'), `${live.active.length} / ${live.projects.length}`);
    text($('#sbQ'), String(live.needs + live.waitingCount));
    if (proj) text($('#sbProj'), `#${pad(proj.no)} ${proj.name} · ${Math.round(proj.parts.filter(p => p.state === 'done').length / 8 * 100)}%`);
    text($('#kpiMeta'), `${live.sync} · T3 LIVE`);
    if (proj) {
      text($('#mProj'), proj.name);
      text($('#mParts'), `${proj.parts.filter(p => p.state === 'done').length} / 8`);
    }
    text($('#mLaunch'), fmt(live.doneCount));
  };

  bridge.subscribe(apply);
  if (subtitle && !live) subtitle.textContent = 'T3 LIVE · waiting for snapshot';
})();
