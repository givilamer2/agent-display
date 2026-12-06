/* ===== SPIDER · live T3 web =====
   The pink war-room remains; projects, threads, task titles, delivery counts
   and the queue are projected from the live T3 snapshot. */
(() => {
  const bridge = window.__t3Live;
  if (!bridge) return;

  let live = null;
  let liveCursor = 0;
  let liveGoal = 1;
  let liveThreads = [];
  const baseNewTask = newTask;
  const baseRenderHeader = renderHeader;
  const baseRenderFlyHud = renderFlyHud;
  const liveClip = (value, n = 46) => {
    const v = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return v.length > n ? v.slice(0, n - 1) + '…' : v;
  };
  const tagline = SR.querySelector('.tagline small');
  const goalLabel = SR.querySelector('.goal .gl');

  function text(el, value) {
    if (!el) return;
    if (el.__t3 !== value) { el.__t3 = value; el.textContent = value; }
  }

  function decorate() {
    if (tagline) text(tagline, 'T3 LIVE · real projects and threads · 12 agents + 1 crawler');
    if (goalLabel) {
      const first = goalLabel.firstChild;
      if (first && first.nodeType === 3) first.nodeValue = 'T3 threads · ';
      else goalLabel.insertBefore(document.createTextNode('T3 threads · '), first);
    }
    const day = SR.querySelector('.day');
    if (day) text(day, 'T3 LIVE · ' + (live ? live.sync : 'SYNCING'));
    const crawlCard = cardEls[CRAWLER];
    if (crawlCard) {
      const q = crawlCard.el.querySelector('.c4 .q');
      if (q) text(q, live ? `◉ ${live.threads.length} threads · ${live.needs} need you` : '◉ reading T3');
    }
  }

  function mixProjectNames(state) {
    const projects = state.projects.length ? state.projects : [{ title: 'T3', id: 't3' }];
    WF.forEach((workflow, i) => {
      const project = projects[i % projects.length];
      const own = state.threads.filter(thread => thread.projectId === project.id);
      workflow.zh = liveClip(project.title || 'T3', 12);
      workflow.names = (own.length ? own : state.recent).slice(0, 4).map(thread => thread.title || 'Untitled thread');
      if (!workflow.names.length) workflow.names = [project.title || 'T3 thread'];
      workflow.ch = i % CH.length;
    });
    for (let i = 1; i < 13; i++) {
      const project = projects[(i - 1) % projects.length];
      const agent = AG[i];
      if (!agent) continue;
      agent.role = liveClip(project.title || 'T3 project', 22);
      const el = cardEls[i] && cardEls[i].el;
      if (el) {
        const nm = el.querySelector('.nm span');
        if (nm) nm.textContent = agent.zh + ' · ' + agent.role;
      }
    }
    const crawler = AG[CRAWLER];
    if (crawler) crawler.role = 'reads T3, flags what needs you';
  }

  function apply(state) {
    if (!state || !state.ready) return;
    live = state;
    liveThreads = state.deck.length ? state.deck : state.recent;
    liveGoal = Math.max(1, state.threads.length);
    total = Math.max(0, state.doneCount);
    passN = state.doneCount;
    failN = state.failedCount;
    maxReworkSeen = Math.max(1, state.needs);
    tokDay = state.units + state.runs * 120;
    tokIn = tokDay * .72;
    tokOut = tokDay - tokIn;
    cacheHit = state.threads.length ? clamp(.56 + state.doneCount / Math.max(1, state.threads.length) * .12, .56, .7) : .62;
    crawl.pages = state.threads.length;
    crawl.read = state.units;
    crawl.bugs = state.failedCount;
    crawl.patrols = Math.max(1, state.active.length);

    bins.forEach((bin, i) => {
      const level = state.pulse[Math.min(23, Math.max(0, Math.floor(i / 59 * 23)))] || 10;
      bin.d = Math.max(1, Math.round(level / 12 + 2));
      bin.r = i % 11 === 0 ? 1 : 0;
    });

    mixProjectNames(state);

    const recent = state.recent;
    if (recent.length) {
      feed.length = 0;
      recent.slice(0, 15).forEach((thread, i) => {
        const verb = thread.status === 'completed' ? '交付' : thread._needs ? '打回' : thread._active ? '接手' : '派单';
        feed.push({
          t: hms(new Date(thread.updatedAt || Date.now())),
          a: 1 + (i % 12),
          verb,
          text: `${liveClip(thread.title, 38)} · ${liveClip(thread._project, 16)}`,
          kind: thread.status === 'completed' ? 'ship' : thread.status === 'failed' ? 'bad' : ''
        });
      });
      feedDirty = true;
    }

    tasks.forEach((task, i) => {
      const thread = liveThreads[i % Math.max(1, liveThreads.length)];
      if (!thread) return;
      task.name = thread.title || task.name;
      task.t3 = thread;
    });

    if (state.recent.length) {
      reviews.length = 0;
      state.recent.slice(0, 3).forEach((thread, i) => {
        reviews.push({
          n: 5000 - i,
          id: 'T-' + String(state.threads.length - i).padStart(3, '0'),
          name: liveClip(thread.title, 34),
          ok: thread.status === 'completed',
          item: thread.status === 'failed' ? 'T3 FAILED' : thread._needs ? 'NEEDS YOU' : '全部通过',
          dur: Math.max(1, Math.round((thread._items || 1) / 10))
        });
      });
    }

    decorate();
    renderCards(); renderFeed(); renderReview(); renderRules(); renderFlow(); renderHeader(); renderFlyHud();
  }

  newTask = function (wi) {
    const task = baseNewTask(wi);
    if (liveThreads.length) {
      const thread = liveThreads[liveCursor++ % liveThreads.length];
      if (thread) {
        task.name = thread.title || task.name;
        task.t3 = thread;
      }
    }
    return task;
  };

  renderHeader = function () {
    if (!live) { baseRenderHeader(); return; }
    const p = total / liveGoal;
    text($('#goalTxt'), `${fmt(total)} / ${fmt(liveGoal)}`);
    $('#goalBar').style.width = clamp(p, 0, 1) * 100 + '%';
    text($('#goalPct'), (p * 100).toFixed(1) + '%');
    text($('#feedMeta'), `${live.active.length} live · ${live.needs} need you · ${live.projects.length} projects`);
  };

  renderFlyHud = function () {
    if (!live) { baseRenderFlyHud(); return; }
    const denom = Math.max(1, total);
    text($('#outBig'), fmt(total));
    text($('#kTok'), fmtTok(tokDay));
    text($('#kCost'), '¥' + costDay().toFixed(2));
    text($('#kPer'), `${fmtTok(tokDay / denom)} units · ¥${(costDay() / denom).toFixed(3)}`);
    text($('#flyRpm'), `${live.active.length} active · ${live.doneCount} delivered · ${live.units} items`);
  };

  bridge.subscribe(apply);
  decorate();
})();
