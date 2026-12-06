/* ===== WORKS · live T3 weaving =====
   The eight looms keep weaving; each live T3 project becomes a woven job and
   each thread becomes a section of the model. The delivery ledger and meters
   follow the snapshot. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let signature = '';
  const sub2 = SR.querySelector('.sub2');
  const mobile = SR.querySelector('.m-title i');
  const KINDS = ['bridge', 'stadium', 'web', 'drone', 'dc', 'pagoda'];
  const KIND_NAMES = {
    bridge: 'BRIDGE · CONTEXT SPAN',
    stadium: 'ARENA · EVAL HARNESS',
    web: 'WEB · SURFACE LAYER',
    drone: 'DRONE · RETRIEVAL PROBE',
    dc: 'DATA HALL · VECTOR STORE',
    pagoda: 'PAGODA · MEMORY STACK'
  };

  const text = (el, value) => {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  };
  const short = (value, n = 30) => {
    const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };

  let liveEvents = [];
  let liveCode = [];
  let liveEventIx = 0;
  let liveCodeIx = 0;
  let liveSeeded = false;
  const baseLog = log;
  const basePush = cPush;
  log = function(agent, verb, text) {
    if (!liveEvents.length) return baseLog(agent, verb, text);
    const event = liveEvents[(liveEventIx++) % liveEvents.length];
    const idx = Number.isInteger(agent) && agent >= 0 ? agent : 0;
    return baseLog(idx, event.kind, event.text);
  };
  cPush = function(src) {
    if (!liveCode.length) return basePush(src);
    return basePush(liveCode[(liveCodeIx++) % liveCode.length]);
  };

  function buildJobs(state) {
    const projects = state.projects.slice(0, 6);
    if (!projects.length) return false;
    JOBS = projects.map((project, i) => {
      const own = (project._threads || []).slice(0, 7);
      const secs = own.map((thread, k) => ({
        n: short(thread.title, 12),
        en: short(thread._status, 14),
        task: short(thread.title, 34),
        ag: AGENTS[k % AGENTS.length].id
      }));
      const stages = ['INTAKE', 'PLAN', 'WEAVE', 'VERIFY', 'DELIVER', 'UNRAVEL', 'SHIP'];
      while (secs.length < 3) {
        const stage = stages[secs.length] || 'SLOT';
        secs.push({
          n: stage,
          en: 'T3 LIVE',
          task: `${short(project.title, 18)} · ${stage.toLowerCase()}`,
          ag: AGENTS[(i + secs.length) % AGENTS.length].id
        });
      }
      const kind = KINDS[i % KINDS.length];
      return {
        id: 'T3-' + String(i + 1).padStart(2, '0'),
        title: project.title || 'Untitled project',
        kind,
        kindName: KIND_NAMES[kind],
        check: 'review',
        secs
      };
    });
    MODELS = JOBS.map(jobRef => {
      const model = new MB();
      MODEL_DEFS[jobRef.kind](model);
      return compileModel(model, NARROW ? 0.018 : 0.011, 5200, { n: NARROW ? 1 : 2, r: 0.014, fill: NARROW ? 500 : 1100 });
    });
    SOLIDS = JOBS.map(() => ({ pos: new Float32Array(3), nrm: new Float32Array(3), att: new Float32Array(4), idx: new Uint16Array(3), n: 1, ni: 0, big: false }));
    return true;
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    liveEvents = bridge.eventFeed ? bridge.eventFeed(state.events || [], 48) : [];
    liveCode = bridge.eventLines ? bridge.eventLines(state.events || [], 160) : [];
    if (liveEvents.length) {
      AGENTS.forEach((agent, i) => {
        const own = liveEvents.filter((_, k) => k % AGENTS.length === i).map(event => event.text).slice(0, 6);
        agent.beat = own.length ? own : ['idle · no recent activity'];
        if (SW[i]) SW[i].lastBeat = agent.beat[0];
      });
    }
    if (!liveSeeded && liveEvents.length && liveCode.length) {
      liveSeeded = true;
      LOG.length = 0;
      CODE.q.length = 0;
      CODE.lines.length = 0;
      CODE.n = 0;
      CODE.cur = null;
      codeBox.innerHTML = '';
      for (let i = 0; i < 6; i++) log(0, '', '');
      for (let i = 0; i < 6; i++) cPush();
    }
    TEL.deliv = state.doneCount;
    TEL.silk = state.units / 1000;
    TEL.knots = state.units + state.runs * 37;

    DELIV.length = 0;
    state.recent.slice(0, 4).forEach((thread, i) => {
      if (thread.status === 'completed' || i === 0) {
        DELIV.push({
          t: hms(new Date(thread.updatedAt || Date.now())).slice(0, 5),
          id: 'T3-' + String(thread.threadId || i).slice(0, 4).toUpperCase(),
          title: short(thread.title, 32),
          d: mmss(Math.max(1, Math.round((thread._items || 1) / 8)))
        });
      }
    });
    renderDeliv();

    const nextSignature = state.projects.slice(0, 6).map(project =>
      project.id + ':' + (project._threads || []).map(thread => thread.threadId).join(',')).join('|');
    if (nextSignature !== signature && buildJobs(state)) {
      signature = nextSignature;
      ST.job = 0;
      ST.ph = 0;
      ST.t = 0;
      ST.jobT0 = now;
      planJob();
      uploadModel();
      syncCols();
      buildJobDom();
      buildStrands();
      enterPhase();
    }

    if (sub2) {
      const first = sub2.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 LIVE · real projects and threads · ';
      else sub2.insertBefore(document.createTextNode('T3 LIVE · real projects and threads · '), first);
    }
    text(mobile, 'T3 LIVE · real projects and threads');
    const meta = SR.querySelector('#delivMeta');
    if (meta) text(meta, `${fmt(state.doneCount)} TOTAL`);
    const codeMeta = SR.querySelector('#codeMeta');
    if (codeMeta) text(codeMeta, `${(state.commands || []).length} CMD · ${(state.thoughts || []).length} THINK`);
  }

  bridge.subscribe(apply);
  if (sub2 && !live && sub2.firstChild && sub2.firstChild.nodeType === 3) sub2.firstChild.nodeValue = 'T3 LIVE · waiting for snapshot · ';
})();
