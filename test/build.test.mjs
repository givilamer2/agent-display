import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { build } from '../scripts/build.mjs';

test('build injects the live themes and enabled-only navigation', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'agent-display-build-'));
  try {
    const out = path.join(dir, 'index.html');
    const result = await build({ out });
    const html = await readFile(out, 'utf8');
    assert.ok(result.bytes > 1_000_000);

    for (const id of ['ops', 'neural', 'factory', 'nebula', 'forge', 'works', 'ion', 'hq']) {
      assert.match(html, new RegExp(`<div class="th-host" id="host-${id}" hidden></div>`));
      const templateId = id === 'works' ? 'loom' : id;
      assert.match(html, new RegExp(`<template id="tpl-${templateId}">`));
      assert.match(html, new RegExp(`data-theme-id="${id}"`));
    }
    assert.match(html, /function mountNeural\(host, SR\)/);
    assert.match(html, /function mountHQ\(host, SR\)/);
    assert.doesNotMatch(html, /host-neural-live|tpl-neural-live|mountNeuralLive/);
    assert.match(html, /id === 'neural-live'\) id = 'neural';/);
    assert.match(html, /const ORDER = \['beszel', 'ops', 'neural', 'factory', 'nebula', 'forge', 'works', 'ion', 'hq'\]/);
    assert.match(html, /const ENABLED = new Set\(ORDER\);/);
    assert.doesNotMatch(html, /host-live|host-sys|tpl-live|tpl-sys|mountLive|mountSys/);
    assert.match(html, /if \(!THEMES\[id\] \|\| !ENABLED\.has\(id\)\) id = 'ops';/);
    assert.match(html, /if \(!ORDER\.includes\(start\)\) start = 'beszel';/);
    assert.match(html, /show\(start\);/);

    assert.match(html, /agent-series-next/);
    assert.match(html, /data-series-next/);
    assert.match(html, /NEXT TO CHANGE PAGES/);
    assert.doesNotMatch(html, /doubleTapBlocked|lastTap/);
    assert.match(html, /<title>t3-display<\/title>/);
    assert.match(html, /<b id="pkT">t3-display<\/b>/);
    assert.match(html, /if \(!ORDER\.includes\(start\)\) start = 'beszel';/);
    assert.match(html, /\.agents\{list-style:none;margin:0;padding:0;height:100%;display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
    assert.match(html, /eventFeed/);

    assert.match(html, /02 · NEURAL — Neural Ring/);
    assert.match(html, /T3 LIVE CORE/);
    assert.match(html, /<div id="beszel-surface" hidden>/);
    assert.match(html, /id="beszel-frame" data-src="\/beszel\/"/);
    assert.match(html, /id="surface-toggle"/);
    assert.match(html, /data-theme-id="beszel"/);
    assert.match(html, /SYSTEM · BESZEL — Fleet Status/);
    assert.match(html, /agent-series-beszel/);
    assert.match(html, /e\.key === 'b'/);
    assert.match(html, /t3-display:shortcut/);
    assert.match(html, /PROCESSES · P/);
    assert.match(html, /agent-series-processes/);
    assert.match(html, /BOARD HOST · READ-ONLY/);
    assert.match(html, /if \(document\.documentElement\.dataset\.series === 'beszel'\) return;/);
    assert.doesNotMatch(html, /<iframe id="beszel-frame" src=/);
    assert.match(html, /OPS · live T3 dispatch/);
    assert.match(html, /FACTORY · live T3 assembly/);
    assert.match(html, /NEBULA · live T3 requirement review/);
    assert.match(html, /FORGE · live T3 jobs/);
    assert.match(html, /WORKS · live T3 weaving/);
    assert.match(html, /ION · live T3 decision circuits/);
    assert.match(html, /LIVE T3 ADAPTER/);
    assert.match(html, /camPointers/);
    assert.match(html, /data-act="zin"/);
    assert.match(html, /clamp\(cam\.zoom \/ 1\.32, \.30, 3\.2\)/);
    assert.match(html, /NEURAL CLUSTERS/);
    assert.match(html, /SYNAPTIC ACTIVITY/);
    assert.match(html, /id="heat"/);
    assert.match(html, /id="spark"/);
    assert.match(html, /id="cwP"/);
    assert.doesNotMatch(html, /\.p-heat,\.p-crawl,#spark\{display:none/);
    assert.match(html, /liveHeatLoad/);
    assert.match(html, /liveSeedHeat/);
    // NEURAL shows in-progress sessions only; historical threads are counters.
    assert.match(html, /const LIVE_ACTIVE_STATUSES = new Set/);
    assert.match(html, /allThreads\.filter\(liveIsActive\)/);
    assert.match(html, /No active session/);
    assert.match(html, /probeArrive = function/);
    assert.match(html, /crawlerStep\(dt\)/);
    assert.match(html, /sendSignal\(0, slot, liveStatus\(thread\)\.color, \(\) => \{/);
    assert.match(html, /sendSignal\(slot, liveProject, AG\[liveProject\]\.col, null, 'live'\)/);
    assert.doesNotMatch(html, /sendSignal\(from, slot/);
    assert.match(html, /08 · HQ — Operations Office/);
    assert.match(html, /hqLive/);
    assert.match(html, /hqlDone/);
    assert.match(html, /hqlZoomIn/);
    assert.match(html, /pinchDist/);
    assert.match(html, /if \(e\.pointerType !== 'touch' \|\| panDesktopShift\) return;/);
    assert.match(html, /while Shift\+left-drag pans/);
    assert.match(html, /e\.shiftKey && !pinching && panPointer === null/);
    assert.match(html, /panDesktopShift/);
    assert.match(html, /DRG\.zoom = clamp\(DRG\.zoom \* Math\.exp\(e\.deltaY \* 0\.0012\), 0\.20, 1\.8\)/);
    assert.match(html, /disableVerticalSwipes/);
    assert.match(html, /host\.__panBy/);
    assert.match(html, /if \(k === "dp" && !fromTour\) snapCam\(\);/);
    assert.match(html, /if \(deptRoom\) return null;/);
    assert.match(html, /function onPick\(pk\) \{ if \(!pk\) return; if \(view === 1\) view = 0; if \(pk\.p\) personAct\(pk\.p\); else if \(pk\.chief\) openTask\(\); else if \(pk\.r !== undefined\) roomAct\(pk\.r\); syncButtons\(\); \}/);
    assert.doesNotMatch(html, /else if \(pk\.d !== undefined\) goView\("dp", pk\.d\)/);
    assert.doesNotMatch(html, /best = \{ d: k, dd: r\[4\] \}/);
    assert.match(html, /TWO-FINGER ZOOM \/ ROTATE/);
    assert.match(html, /hq-worker/);
    assert.match(html, /host\.__rotateBy/);
    assert.match(html, /ONE-FINGER PAN/);
    assert.match(html, /hqlWorker/);
    assert.match(html, /LIVE FEED/);
    assert.match(html, /01 · OPS — Dispatch Engine/);
    assert.match(html, /03 · FACTORY — Robot Foundry/);
    assert.match(html, /04 · NEBULA — Spec Crawler/);
    assert.match(html, /05 · FORGE — Event Horizon/);
    assert.match(html, /06 · WORKS — Orbital Build/);
    assert.match(html, /07 · ION — Decision Grid/);

    const visibleHtml = html
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    assert.doesNotMatch(visibleHtml, /[\u4e00-\u9fff]/, 'visible HTML should be fully English');

    assert.match(html, /tgWebAppData=/);
    assert.match(html, /telegram-web-app\.js/);
    assert.match(html, /referrer" content="no-referrer"/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
