# Graph Report - agent-display  (2026-12-06)

## Corpus Check
- 38 files · ~275,414 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 463 nodes · 748 edges · 29 communities (22 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 25 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `66ac31d5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mountNeural
- init.mjs
- server.mjs
- build.mjs
- publish.yml
- beszel.mjs
- Agent 战术大屏 · v10.0
- t3.mjs
- graphify.yml
- neural-live-adapter.js
- Status — Beszel + T3 visualiser
- system.mjs
- tunnel.mjs
- package.json
- hq-live.js
- t3-live-core.js
- agent.md
- mobile-toolbar.js
- next-button.js
- beszel-shell.js
- factory-live-adapter.js
- nebula-live-adapter.js
- forge-live-adapter.js
- ion-live-adapter.js
- loom-live-adapter.js
- ops-live-adapter.js
- install-service.sh
- SOURCE.md

## God Nodes (most connected - your core abstractions)
1. `mountNeural()` - 59 edges
2. `server` - 15 edges
3. `frame()` - 15 edges
4. `Status — Beszel + T3 visualiser` - 15 edges
5. `getSystemSnapshot()` - 13 edges
6. `McpClient` - 13 edges
7. `BeszelClient` - 11 edges
8. `Agent 战术大屏 · v10.0` - 11 edges
9. `功能一览` - 11 edges
10. `liveApply()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Development` --references--> `mountNeural()`  [INFERRED]
  README.md → src/neural-original.code.js
- `接入真实数据的改造方向` --references--> `mountNeural()`  [INFERRED]
  vendor/agent-display/README.md → src/neural-original.code.js
- `接入真实数据的改造方向` --references--> `newTask()`  [INFERRED]
  vendor/agent-display/README.md → src/neural-original.code.js
- `Architecture` --references--> `initData()`  [INFERRED]
  README.md → test/auth.test.mjs
- `Option B — automatic menu button` --references--> `initData()`  [INFERRED]
  README.md → test/auth.test.mjs

## Import Cycles
- None detected.

## Communities (29 total, 7 thin omitted)

### Community 0 - "mountNeural"
Cohesion: 0.07
Nodes (57): mountNeural(), act(), arcs(), buildBrain(), buildHud(), buildSky(), busyList(), camWant() (+49 more)

### Community 1 - "init.mjs"
Cohesion: 0.09
Nodes (25): baseUrl(), createPairingCredential(), execFileAsync, obtainReadOnlyToken(), postJson(), testToken(), McpClient, McpError (+17 more)

### Community 2 - "server.mjs"
Cohesion: 0.11
Nodes (29): extractToken(), isAuthorized(), parseCookies(), safeEqual(), verifyTelegramInitData(), beszel, BESZEL_PUBLIC_URL, client (+21 more)

### Community 3 - "build.mjs"
Cohesion: 0.08
Nodes (28): BESZEL_PUBLIC_URL, BESZEL_SHELL, build(), injectTheme(), FACTORY_LIVE, FORGE_LIVE, HQ_LIVE, ION_LIVE (+20 more)

### Community 4 - "publish.yml"
Cohesion: 0.07
Nodes (32): concurrency, cancel-in-progress, group, IMAGE, jobs, publish, verify, name (+24 more)

### Community 5 - "beszel.mjs"
Cohesion: 0.14
Nodes (16): BeszelClient, BeszelError, getBeszelFleet(), isoOf(), mapSystem(), maxTemp(), normalizeHistory(), number() (+8 more)

### Community 6 - "Agent 战术大屏 · v10.0"
Cohesion: 0.07
Nodes (28): 01 · OPS 纸面工程, 02 · SPIDER 蛛网战术, 03 · NEURAL 神经星环, 04 · FACTORY 机器人工厂, 05 · NEBULA 星核蜘蛛, 06 · FORGE 视界熔炉, 07 · WORKS 天工开物, 08 · ION 离子回路 (+20 more)

### Community 7 - "t3.mjs"
Cohesion: 0.13
Nodes (19): ACTIVE_STATUSES, ACTIVITY_KIND, activityCache, activityText(), clipLine(), collectActivity(), collectEnvironment(), collectTarget() (+11 more)

### Community 8 - "graphify.yml"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, jobs, update-graph, name, on, push (+15 more)

### Community 9 - "neural-live-adapter.js"
Cohesion: 0.13
Nodes (20): LIVE_ACTIVE_STATUSES, LIVE_COLORS, LIVE_STATUS, LIVE_TOKEN, liveApply(), liveClearAgents(), liveClip(), liveFetchSnapshot() (+12 more)

### Community 10 - "Status — Beszel + T3 visualiser"
Cohesion: 0.11
Nodes (19): Add it to the Telegram bot, "All environments", Architecture, Configuration, Development, License, Limitations, Live activity feed (+11 more)

### Community 11 - "system.mjs"
Cohesion: 0.24
Nodes (16): clamp(), execFileAsync, getSystemSnapshot(), parseMeminfo(), parseMeminfoBytes(), parseNetDev(), parseProcStat(), parsePs() (+8 more)

### Community 12 - "tunnel.mjs"
Cohesion: 0.18
Nodes (16): child, env, handleLine(), log(), MENU_TEXT, pipeLines(), PORT, PUBLIC_URL (+8 more)

### Community 13 - "package.json"
Cohesion: 0.13
Nodes (14): description, engines, node, name, private, scripts, build, init (+6 more)

### Community 14 - "hq-live.js"
Cohesion: 0.46
Nodes (6): ensure(), headers(), install(), load(), render(), tick()

### Community 15 - "t3-live-core.js"
Cohesion: 0.48
Nodes (5): derive(), fetchSnapshot(), load(), notify(), start()

### Community 16 - "agent.md"
Cohesion: 0.40
Nodes (3): Definition of done, Non-negotiables, What this repo is

### Community 17 - "mobile-toolbar.js"
Cohesion: 0.80
Nodes (4): apply(), clearAll(), hostFor(), update()

### Community 18 - "next-button.js"
Cohesion: 0.70
Nodes (4): add(), iconButton(), scan(), textButton()

### Community 19 - "beszel-shell.js"
Cohesion: 0.83
Nodes (3): loadFrame(), scheduleFrame(), sync()

### Community 20 - "factory-live-adapter.js"
Cohesion: 0.83
Nodes (3): apply(), buildProjects(), setHeaders()

### Community 21 - "nebula-live-adapter.js"
Cohesion: 0.83
Nodes (3): apply(), nameProjects(), nameWorkflows()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mountNeural()` connect `mountNeural` to `Status — Beszel + T3 visualiser`?**
  _High betweenness centrality (0.243) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `mountNeural()` (e.g. with `Development` and `frame()`) actually correct?**
  _`mountNeural()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `mountNeural` be split into smaller, more focused modules?**
  _Cohesion score 0.06663141195134849 - nodes in this community are weakly interconnected._
- **Why does `initData()` connect `Status — Beszel + T3 visualiser` to `server.mjs`?**
  _High betweenness centrality (0.238) - this node is a cross-community bridge._
- **Should `init.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.08906882591093117 - nodes in this community are weakly interconnected._
- **Should `server.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.11229946524064172 - nodes in this community are weakly interconnected._
- **Should `build.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.0766488413547237 - nodes in this community are weakly interconnected._