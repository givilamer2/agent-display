import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { translateUi } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = path.join(ROOT, 'vendor/agent-display/index.html');
const NEURAL_TEMPLATE = path.join(ROOT, 'src/neural-original.template.html');
const NEURAL_CODE = path.join(ROOT, 'src/neural-original.code.js');
const NEURAL_ADAPTER = path.join(ROOT, 'src/neural-live-adapter.js');
const NEXT_BUTTON = path.join(ROOT, 'src/next-button.js');
const MOBILE_TOOLBAR = path.join(ROOT, 'src/mobile-toolbar.js');
const HQ_LIVE = path.join(ROOT, 'src/hq-live.js');
const LIVE_CORE = path.join(ROOT, 'src/t3-live-core.js');
const OPS_LIVE = path.join(ROOT, 'src/ops-live-adapter.js');
const FACTORY_LIVE = path.join(ROOT, 'src/factory-live-adapter.js');
const NEBULA_LIVE = path.join(ROOT, 'src/nebula-live-adapter.js');
const FORGE_LIVE = path.join(ROOT, 'src/forge-live-adapter.js');
const LOOM_LIVE = path.join(ROOT, 'src/loom-live-adapter.js');
const ION_LIVE = path.join(ROOT, 'src/ion-live-adapter.js');
const TELEGRAM_SWIPES = path.join(ROOT, 'src/telegram-swipes.js');
const BESZEL_SHELL = path.join(ROOT, 'src/beszel-shell.js');
const PROCESSES_SHELL = path.join(ROOT, 'src/processes-shell.js');
const OUT = path.join(ROOT, 'dist/index.html');
const BESZEL_PUBLIC_URL = (process.env.BESZEL_PUBLIC_URL || '/beszel/').replace(/\/?$/, '/');

const NEXT_CARD = '';

// Copy that must run before the Chinese-to-English map. These strings live in
// template literals whose surrounding code makes a whole-string match unsafe.
const RAW_COPY = [
  ['拆分派单 · 还剩 ${left} 个子板块', 'Split dispatch · ${left} modules left'],
  ['子板块全部派出 · 盯进度', 'All modules dispatched · tracking'],
  ['倒计时 · 准备点火', 'Ignition countdown'],
  ['发射指挥中', 'Launch control active'],
  ['准备下一单', 'Prep next order'],
  ['子板块并行中 · ${liveN()} 个工区在干活', '${liveN()} zones working in parallel'],
  ['发射倒计时 T-${Math.max(1, Math.ceil(proj.tc - .4))}', 'Launch countdown T-${Math.max(1, Math.ceil(proj.tc - .4))}'],
  ['总工程发射中', 'Master project launching'],
  ['总工程已交付 · 准备下一个', 'Master delivered · prep next'],
  ['飞往', 'Flying to'],
  ['扫描', 'Scanning'],
  ['已读 ${fmt(crawl.read)} 页', '${fmt(crawl.read)} pages read'],
  ['走向', 'Moving to'],
  ["${w.w} · 模糊", '${w.w} · ambiguous'],
  ['✓ SHIP<i>${t.final} 分</i>', '✓ SHIP<i>${t.final} pts</i>'],
  ['${t.id}<i>已派单</i>', '${t.id}<i>Dispatched</i>'],
  ['✓ SPEC<i>可验收</i>', '✓ SPEC<i>acceptance-ready</i>'],
  ['${t.reads} 词<i>已读完</i>', '${t.reads} words<i>read</i>'],
  ['星云蛛正在跳向 ${a.k.toLowerCase()} · ${s.words.length} 个词待读', 'Nebula crawler moving to ${a.k.toLowerCase()} · ${s.words.length} words to read'],
  ['已读 ${s.read} / ${s.words.length}', 'Read ${s.read} / ${s.words.length}'],
  [' · <em>模糊 ${v.length}</em>', ' · <em>ambiguous ${v.length}</em>'],
  [' · <u>已补齐 ${fx}</u>', ' · <u>backfilled ${fx}</u>'],
  [' · 没有模糊词', ' · no ambiguous terms'],
  [' · 审完', ' · reviewed'],
  [' · 审查中', ' · reviewing'],
  ['等 CHIEF 答完 ${openFlags()} 个问题', 'Waiting for CHIEF to answer ${openFlags()} questions'],
  ['评分 ${task.final || Math.round(task.shown)} · 沿丝线派单 → ${task.path.map(i => AG[i].k).join(\' → \')}', 'Score ${task.final || Math.round(task.shown)} · dispatch along the thread → ${task.path.map(i => AG[i].k).join(\' → \')}'],
  ['审完，回星核汇总', 'Reviewed · return to core'],
  ['${task.sections.filter(s => s.done).length} / ${task.sections.length} 审完', '${task.sections.filter(s => s.done).length} / ${task.sections.length} reviewed'],
  ['${sec.read}/${sec.words.length} 词 · 审查中', '${sec.read}/${sec.words.length} words · reviewing'],
  ['${sec.words.length}/${sec.words.length} 词 · 审完', '${sec.words.length}/${sec.words.length} words · reviewed'],
  [' · 补齐 ${v}', ' · backfilled ${v}'],
  ['${w.w} ⚑ 模糊', '${w.w} ⚑ ambiguous'],
  ['${w.w} ? 问 CHIEF', '${w.w} ? ask CHIEF'],
  ['本单已审完', 'order reviewed'],
  ['正在被审 · ${sec.read}/${sec.words.length}', 'under review · ${sec.read}/${sec.words.length}'],
  ['本单待审', 'order pending review'],
  ['负载 ${Math.round(load[k] * 100)}%', 'load ${Math.round(load[k] * 100)}%'],
  ['assert report.broken == 0, "断丝"', 'assert report.broken == 0, "broken thread"'],
  ["tone='口语'", "tone='conversational'"],
  ['# 短视频脚本：钩子 + 正文 + 互动', '# Short-video script: hook + body + CTA'],
  ['编辑Member', 'Edit member'],
  ['>移出<', '>Remove<'],
  ['>编辑<', '>Edit<'],
  ['全部门 ', 'All departments '],
];

// Final English polish. Applied after the translation map so the result is
// consistent no matter which upstream phrase a label started from.
const POLISH = [
  ['<span class="zh">Dispatch center</span>', '<span class="zh">DISPATCH CONTROL</span>'],
  ['ROBOT<em>Robot factory</em>', 'ROBOT<em>ASSEMBLY</em>'],
  ['NEBULA<em>Starcore Spider</em>', 'NEBULA<em>SPEC</em>'],
  ['FORGE<em>Vision Forge</em>', 'FORGE<em>SYNTHESIS</em>'],
  ['WORKS<em>Heavenly Creations</em>', 'WORKS<em>ORBITAL BUILD</em>'],
  ['CIRCUIT<em>Ion circuit</em>', 'CIRCUIT<em>DECISION GRID</em>'],
  ['ROBOT FOUNDRY<i>Robot factory · T3 LIVE</i>', 'ROBOT FOUNDRY<i>ASSEMBLY LINE · T3 LIVE</i>'],
  ['NEBULA CRAWLER<i>Starcore Spider · T3 LIVE</i>', 'NEBULA CRAWLER<i>SPEC INTAKE · T3 LIVE</i>'],
  ['HORIZON FORGE<i>Vision Forge · T3 LIVE</i>', 'HORIZON FORGE<i>SYNTHESIS · T3 LIVE</i>'],
  ['HEAVEN WORKS<i>Heavenly Creations · T3 LIVE</i>', 'HEAVEN WORKS<i>ORBITAL BUILD · T3 LIVE</i>'],
  ['ION CIRCUIT<i>Ion circuit · T3 LIVE</i>', 'ION CIRCUIT<i>DECISION GRID · T3 LIVE</i>'],
  ['>Perspective<b', '>CAM<b'],
  ['data-series-pick>Topic<', 'data-series-pick>THEMES<'],
  ['>Fullscreen<', '>FULL<'],
  ['MASTER · Overall Engineering', 'MASTER BUILD'],
  ['LAST ACTION · Latest action', 'LAST ACTION · INGEST'],
  ['KPI</b><i>Today’s metrics</i>', 'KPI</b><i>SHIFT METRICS</i>'],
  ['LINE LOAD</b><i>Work Area Load</i>', 'LINE LOAD</b><i>ZONE UTILIZATION</i>'],
  ['RADAR</b><i>Shop-floor radar</i>', 'RADAR</b><i>FLOOR TRACK</i>'],
  ['TASK FLOW</b><i>Sub-board task flow</i>', 'TASK FLOW</b><i>SUB-BOARD STREAM</i>'],
  ['EXEC</b><i>Execute code</i>', 'EXEC</b><i>RUNTIME LOG</i>'],
  ['CRAWL LOG</b><i>Crawl logs</i>', 'CRAWL LOG</b><i>TRACE</i>'],
  ['SECTIONS</b><i>Section</i>', 'SECTIONS</b><i>SPEC UNITS</i>'],
  ['SPEC RADAR</b><i>Requirements quality</i>', 'SPEC RADAR</b><i>CLARITY SCORE</i>'],
  ['WORD HEAT</b><i>Term heatmap</i>', 'WORD HEAT</b><i>TOKEN LOAD</i>'],
  ['SPEC SCORE</b><i>Requirements scoring</i>', 'SPEC SCORE</b><i>DISPATCH GATE</i>'],
  ['CRAWLER.PY</b><i>Audit Script</i>', 'CRAWLER.PY</b><i>AUDITOR</i>'],
  ['Chief Dispatcher', 'Orchestrator'],
  ['Loom array · LOOM UNITS', 'LOOM ARRAY'],
  ['Weaving project · PROJECT', 'WEAVING PROJECT'],
  ['Silk activity · SILK ACTIVITY', 'SILK ACTIVITY'],
  ['Split dispatch · ', 'Split · '],
  ['Completed today', 'Done today'],
  ['Overall delivery project', 'Delivery project'],
  ['Today’s sub-board', 'Sub-boards today'],
  ['Transfer Workcell → Final Assembly', 'Workcell → Assembly'],
  ['Master Control Satellite', 'ORBITAL DISPATCH'],
  ['Oblique view', 'Oblique'],
  ['Forge station · FORGE BAY', 'Forge station · SYNTHESIS BAY'],
  ['Delivery log · DELIVERED', 'Delivery log · LEDGER'],
  ['Event stream · EVENT STREAM', 'Event stream · SIGNAL'],
  ['Dispatch load · DISPATCH', 'Dispatch load · QUEUE'],
  ['Starcore telemetry · CORE TELEMETRY', 'Starcore telemetry · CORE'],
  ['Current operation · ACTIVE OPERATION', 'Current operation · ACTIVE'],
  ['Command Queue · QUEUE', 'Command Queue'],
  ['Online Units · UNITS', 'Online Units'],
  ['Thread Tension · TENSION', 'Thread Tension'],
  ['01 / Loom array · LOOM UNITS', '01 / LOOM ARRAY'],
  ['02 / Weaving project · PROJECT', '02 / WEAVING PROJECT'],
  ['03 / Silk activity · SILK ACTIVITY', '03 / SILK ACTIVITY'],
  ['04 / Delivery log · DELIVERED', '04 / DELIVERY LOG'],
  ['<em>Decision count</em>DECISIONS · THIS RUN', '<em>Decisions</em>THIS RUN'],
  ['<em>Median latency</em>MEDIAN LATENCY · P50', '<em>Latency</em>P50'],
  ['<em>Per-decision token usage</em>TOKENS / DECISION', '<em>Tokens</em>PER DECISION'],
  ['<em>Confidence</em>CONFIDENCE · Gate 0.85', '<em>Confidence</em>GATE 0.85'],
  ['{ k: "STATE", zh: "Status" }', '{ k: "STATE", zh: "Context" }'],
  ['{ k: "ASK", zh: "Ask" }', '{ k: "ASK", zh: "Intent" }'],
  ['{ k: "THINK", zh: "Inference" }', '{ k: "THINK", zh: "Reasoning" }'],
  ['{ k: "DECIDE", zh: "Decision" }', '{ k: "DECIDE", zh: "Policy" }'],
  ['{ k: "GATE", zh: "Gate" }', '{ k: "GATE", zh: "Guardrail" }'],
  ['{ k: "CODE", zh: "Execute" }', '{ k: "CODE", zh: "Execution" }'],
  ['>WORKSPACE<i>Execute code</i>', '>WORKSPACE<i>RUNTIME</i>'],
  ['ADVECTION / PARTICLE SOLVER<i>Particle solver</i>', 'ADVECTION / PARTICLE SOLVER<i>VECTOR FIELD</i>'],
  ['<h1>AGENT OPS / ', '<h1>t3-display / '],
  ['STABILITY CHECK · Stability', 'T3 EVENT RATE · LIVE'],
  ['STABILITY CHECK · CFL', 'T3 EVENT RATE · LIVE'],
  ['CFL = |u|·Δt/Δx = ', 'events observed = '],
  ['.agents li{display:grid;grid-template-columns:1.7em 2.3em minmax(0,1fr);gap:6px;align-items:center;font-size:9.5px;min-width:0}', '.agents li{display:grid;grid-template-columns:1.7em minmax(0,1fr);grid-template-rows:auto auto;column-gap:6px;row-gap:2px;align-content:center;font-size:9.5px;min-width:0}'],
  ['.agents .r{font-family:var(--cjk)}', '.agents .r{font-family:var(--cjk);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'],
  ['.agents .b{display:grid;gap:2px;min-width:0}', '.agents .b{grid-column:1/-1;display:grid;gap:1px;min-width:0}'],
  ['.agents{flex:1;display:grid;grid-template-rows:repeat(8,minmax(0,1fr));gap:6px;padding:8px 11px 10px 10px;min-height:0}', '.agents{flex:1;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:repeat(8,minmax(0,1fr));gap:6px;padding:8px 11px 10px 10px;min-height:0;min-width:0}'],
  ['.ag{position:relative;display:flex;flex-direction:column;min-height:0;background:var(--card);border:1px solid rgba(160,190,220,.08);transition:border-color .5s,box-shadow .5s}', '.ag{position:relative;display:flex;flex-direction:column;min-height:0;min-width:0;max-width:100%;overflow:hidden;background:var(--card);border:1px solid rgba(160,190,220,.08);transition:border-color .5s,box-shadow .5s}'],
  ['.ag-b{flex:1;display:flex;flex-direction:column;justify-content:space-evenly;padding:1px 7px 2px;min-height:0}', '.ag-b{flex:1;display:flex;flex-direction:column;justify-content:space-evenly;padding:1px 7px 2px;min-height:0;min-width:0;overflow:hidden}'],
  ['.ag-r2 .role{flex:none;font-family:var(--cjk)}', '.ag-r2 .role{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--cjk)}'],
  ['.agents{list-style:none;margin:0;padding:0;height:100%;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(6,minmax(0,1fr));grid-auto-flow:column;column-gap:16px}', '.agents{list-style:none;margin:0;padding:0;height:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));grid-auto-flow:row;column-gap:10px;row-gap:2px}'],
  ['.agents .b b{display:block;height:5px;background:var(--hair2);position:relative;overflow:hidden}', '.agents .b b{display:block;height:3px;background:var(--hair2);position:relative;overflow:hidden}'],
  ['.agents .b small{font-size:7.5px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.04em}', '.agents .b small{font-size:7px;line-height:9px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.04em}'],
  ['DEVELOPED BY @赛博老爸', 'DEVELOPED BY @CYBERDAD'],
  ['>Change Theme<', '>THEMES<'],
  ['>Particle<', '>GLOW<'],
  ["themeBtn.textContent = T.dark ? 'Paper' : 'Particle';", "themeBtn.textContent = T.dark ? 'LIGHT' : 'DARK';"],
];

function replaceOnce(source, search, replacement, label) {
  const index = source.indexOf(search);
  if (index < 0) throw new Error(`build: marker not found: ${label}`);
  if (source.indexOf(search, index + search.length) >= 0) {
    throw new Error(`build: marker is not unique: ${label}`);
  }
  return source.slice(0, index) + replacement + source.slice(index + search.length);
}

function replaceLast(source, search, replacement, label) {
  const index = source.lastIndexOf(search);
  if (index < 0) throw new Error(`build: marker not found: ${label}`);
  return source.slice(0, index) + replacement + source.slice(index + search.length);
}

export async function build({ vendor = VENDOR, out = OUT } = {}) {
  const [base, neuralTemplate, neuralCode, neuralAdapter, mobileToolbar, hqLive, telegramSwipes, nextButton, liveCore, opsLive, factoryLive, nebulaLive, forgeLive, loomLive, ionLive, beszelShell, processesShell] = await Promise.all([
    readFile(vendor, 'utf8'),
    readFile(NEURAL_TEMPLATE, 'utf8'),
    readFile(NEURAL_CODE, 'utf8'),
    readFile(NEURAL_ADAPTER, 'utf8'),
    readFile(MOBILE_TOOLBAR, 'utf8'),
    readFile(HQ_LIVE, 'utf8'),
    readFile(TELEGRAM_SWIPES, 'utf8'),
    readFile(NEXT_BUTTON, 'utf8'),
    readFile(LIVE_CORE, 'utf8'),
    readFile(OPS_LIVE, 'utf8'),
    readFile(FACTORY_LIVE, 'utf8'),
    readFile(NEBULA_LIVE, 'utf8'),
    readFile(FORGE_LIVE, 'utf8'),
    readFile(LOOM_LIVE, 'utf8'),
    readFile(ION_LIVE, 'utf8'),
    readFile(BESZEL_SHELL, 'utf8'),
    readFile(PROCESSES_SHELL, 'utf8')
  ]);

  let html = base;

  function removeRange(source, startMarker, endMarker, label) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    if (start < 0 || end < 0) throw new Error(`build: removal marker not found: ${label}`);
    return source.slice(0, start) + source.slice(end);
  }


  // Keep the original NEURAL RING theme and its Three.js scene. The patched
  // files are still the same theme, with live T3 data and mobile camera fixes.
  const templateStart = base.indexOf('<template id="tpl-neural">');
  const templateEnd = base.indexOf('</template>', templateStart) + '</template>'.length;
  if (templateStart < 0 || templateEnd < templateStart) throw new Error('build: original neural template not found');
  const originalNeuralTemplate = base.slice(templateStart, templateEnd);
  const codeStart = base.indexOf('function mountNeural(host, SR)');
  const codeEnd = base.indexOf('/* ===== 主题 04 · FACTORY', codeStart);
  if (codeStart < 0 || codeEnd < codeStart) throw new Error('build: original mountNeural not found');
  const originalNeuralCode = base.slice(codeStart, codeEnd);
  if (!neuralCode.includes('/*__LIVE_T3_ADAPTER__*/')) throw new Error('build: live adapter marker missing');
  const patchedNeuralCode = neuralCode.replace('/*__LIVE_T3_ADAPTER__*/', neuralAdapter.trim());
  html = replaceOnce(html, originalNeuralTemplate, neuralTemplate.trim(), 'neural template');
  html = replaceOnce(html, originalNeuralCode, patchedNeuralCode + '\n\n', 'neural mount');


  // SPIDER and PARK are intentionally retired. Remove their templates, mounts,
  // hosts, picker cards, and registry entries from the vendor page.
  html = removeRange(html,
    '<!-- ===== 主题 02 · SPIDER 蛛网战术 ===== -->',
    '<!-- ===== 主题 03 · NEURAL 神经星环 ===== -->',
    'spider template');
  html = removeRange(html,
    '<!-- ===== 主题 09 · PARK 智造园区 ===== -->',
    '<!-- ===== 主题 10 · HQ 智能总部 ===== -->',
    'park template');
  html = removeRange(html,
    '/* ===== 主题 02 · SPIDER 蛛网战术 ===== */',
    '/* ===== 主题 03 · NEURAL 神经星环 ===== */',
    'spider mount');
  html = removeRange(html,
    '/* ================= 主题 09 · PARK 智造园区（原生 WebGL 3D 园区 + 车间，不依赖 three.js） ================= */',
    '/* ================= 主题 10 · HQ 智能总部（原生 WebGL 3D 行政总部，不依赖 three.js） ================= */',
    'park mount');
  html = html.replace(/<button class="tcard" type="button" data-theme-id="spider">[\s\S]*?<\/button>\n?/, '');
  html = html.replace(/<button class="tcard" type="button" data-theme-id="park">[\s\S]*?<\/button>\n?/, '');
  html = html.replace(/<div class="th-host" id="host-spider" hidden><\/div>\n?/, '');
  html = html.replace(/<div class="th-host" id="host-park" hidden><\/div>\n?/, '');
  html = html.replace(/    spider: \{host: 'host-spider',[^\n]*\n/, '');
  html = html.replace(/    park:   \{host: 'host-park',[^\n]*\n/, '');
  html = html.replace(/<div class="tcard next"[\s\S]*?<\/div>\n?/, '');

  html = replaceOnce(html, '<head>', `<head>
<script>\n${liveCore.trim()}\n</script>
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#04070a">
<script src="https://telegram.org/js/telegram-web-app.js"></script>`, 'head');

  html = replaceOnce(html, '<title>Agent 战术大屏</title>', '<title>t3-display</title>', 'title');
  html = html.replaceAll('示例数据 · 本地模拟 · 未接模型', 'T3 LIVE · READ-ONLY');
  html = html.replaceAll('示例数据 · 模拟运行', 'T3 LIVE · REAL SIGNAL');
  html = html.replaceAll(' · 示例数据', ' · T3 LIVE');
  html = html.replaceAll('示例单价', 'EXTRAPOLATED PRICE');


  html = replaceOnce(
    html,
    '</style>\n\n<div class="th-host" id="host-ops"',
    '</style>\n<style>.pk-h b{white-space:nowrap}.pk-h span{white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}.tcard.next{display:none!important}#mobile-theme-bar{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;gap:6px;font-family:var(--mono)}#mobile-theme-bar[hidden]{display:none!important}#mobile-theme-bar button{appearance:none;border:1px solid rgba(73,230,245,.45);background:rgba(5,12,17,.88);color:#b9d6d3;border-radius:3px;padding:7px 9px;font:700 8px/1 var(--mono);letter-spacing:.14em;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}#mobile-theme-bar button:hover,#mobile-theme-bar button:focus-visible{border-color:#49e6f5;color:#e8f7f3;outline:none}</style>\n\n<div class="th-host" id="host-ops"',
    'picker header style'
  );

  html = replaceOnce(
    html,
    '<b id="pkT">AGENT 战术大屏</b><span>THEME SERIES · 主题</span>',
    '<b id="pkT">t3-display</b><span>THEME SERIES</span>',
    'picker heading'
  );
  html = replaceOnce(
    html,
    '<div class="pk-f"><span>按 T 键直接轮换主题 · 选择会被记住</span><span>DEVELOPED BY @赛博老爸</span></div>',
    '<div class="pk-f"><span>NEXT TO CHANGE PAGES · T TO CYCLE</span><span>DEVELOPED BY @赛博老爸</span></div>',
    'picker footer'
  );
  const neuralCard = '<button class="tcard" type="button" data-theme-id="neural"><span class="sw sw-neural" aria-hidden="true"></span><span class="tn"><b>02 · NEURAL — Neural Ring</b><small>13 agent clusters · synaptic handoffs · live HUD</small></span><em>当前</em></button>';
  html = replaceOnce(
    html,
    '<b>03 · NEURAL 神经星环</b><small>13 个神经团 · 突触脉冲派单 · HUD 星环</small>',
    '<b>02 · NEURAL — Neural Ring</b><small>13 agent clusters · synaptic handoffs · live HUD</small>',
    'neural card'
  );

  html = html.replaceAll('<em>当前</em>', '<em>CURRENT</em>');
  const cardLabels = [
    ['<b>01 · OPS 纸面工程</b><small>纸与墨的工程图 · 调度飞轮 · 可切粒子荧光</small>', '<b>01 · OPS — Dispatch Engine</b><small>Context routing · review flywheel · particle telemetry</small>', 'ops card'],
    ['<b>04 · FACTORY 机器人工厂</b><small>整座 3D 车间 · 12 台机器人接力 · 总工程造完就发射</small>', '<b>03 · FACTORY — Robot Foundry</b><small>Master assembly · 12 robot stages · ship on green</small>', 'factory card'],
    ['<b>05 · NEBULA 星核蜘蛛</b><small>12 团智能体星云 · 星云蛛逐字审需求 · 过线才派单</small>', '<b>04 · NEBULA — Spec Crawler</b><small>Requirement crawl · ambiguity flags · score gate</small>', 'nebula card'],
    ['<b>06 · FORGE 视界熔炉</b><small>黑洞吸积子 Agent 情报 · 星核投影出整机再拆解 · 逐件交付</small>', '<b>05 · FORGE — Event Horizon</b><small>Sub-agent intel · part-by-part synthesis · delivery ledger</small>', 'forge card'],
    ['<b>07 · WORKS 天工开物</b><small>总控卫星派单 · 8 台机械喷射光丝 · 粒子一滴滴织出项目</small>', '<b>06 · WORKS — Orbital Build</b><small>Satellite dispatch · 8 weaving agents · particle loom</small>', 'works card'],
    ['<b>08 · ION 离子回路</b><small>全屏决策电路 · 离子高速穿行 · 每个任务一种颜色</small>', '<b>07 · ION — Decision Grid</b><small>State → ask → think → decide · ion-fast routing</small>', 'ion card'],
  ];
  for (const [search, replacement, label] of cardLabels) html = replaceOnce(html, search, replacement, label);

  html = replaceOnce(
    html,
    '<b>10 · HQ 智能总部</b><small>回字形总部沙盘 · 中央总经理办公室 · 点 Chief 派任务、点 HR 管人员</small>',
    '<b>08 · HQ — Operations Office</b><small>Isometric floor · Chief dispatch · live project load</small>',
    'hq card'
  );

  html = html.replaceAll('<div class="tcard next" aria-disabled="true"><span class="sw sw-next" aria-hidden="true"></span><span class="tn"><b>NEXT · More pages</b><small>Series placeholder</small></span></div>', '');

  // Beszel is the landing surface. It stays on its own origin, so the status
  // proxy can keep supplying the read-only viewer identity and the hub keeps
  // its own navigation, charts and history. The shell only toggles it.
  html = replaceOnce(
    html,
    '<div class="th-host" id="host-ops" hidden></div>',
    `<div id="beszel-surface" hidden>
  <div id="beszel-boot" role="status"><i aria-hidden="true"></i><span>CONNECTING TO BESZEL</span></div>
  <iframe id="beszel-frame" data-src="${BESZEL_PUBLIC_URL}" title="Beszel system status" referrerpolicy="no-referrer" allow="fullscreen"></iframe>
</div>
<button id="surface-toggle" type="button" aria-label="Switch surface"><span class="st-dot" aria-hidden="true"></span><span class="st-label">T3 BOARD · T</span></button>
<div class="th-host" id="host-ops" hidden></div>`,
    'beszel surface'
  );

  html = replaceOnce(
    html,
    '<div class="pk-list">',
    '<div class="pk-list">\n   <button class="tcard" type="button" data-theme-id="beszel"><span class="sw sw-beszel" aria-hidden="true"></span><span class="tn"><b>SYSTEM · BESZEL — Fleet Status</b><small>Live VM health · landing surface · read-only</small></span><em>CURRENT</em></button>',
    'beszel card'
  );

  html = replaceOnce(
    html,
    "const ORDER = ['ops', 'spider', 'neural', 'factory', 'nebula', 'forge', 'works', 'ion', 'park', 'hq'], KEY = 'agent-series-theme';",
    "const ORDER = ['beszel', 'ops', 'neural', 'factory', 'nebula', 'forge', 'works', 'ion', 'hq'], KEY = 'agent-series-theme';\n  const ENABLED = new Set(ORDER);",
    'theme order'
  );

  const beszelBranch = `if (id === 'neural-live') id = 'neural';
  if (id === 'beszel') {
    ORDER.forEach(k => { const t = THEMES[k]; if (t) { const h = document.getElementById(t.host); if (h) h.hidden = true; } });
    const surf = document.getElementById('beszel-surface'); if (surf) surf.hidden = false;
    cur = id;
    document.documentElement.dataset['series'] = id;
    window.dispatchEvent(new CustomEvent('agent-series-theme', { detail: id }));
    document.querySelectorAll('.tcard[data-theme-id]').forEach(b => b.setAttribute('aria-current', String(b.dataset.themeId === id)));
    try { localStorage.setItem(KEY, id); } catch (e) { /* no storage */ }
    try { if (!/tgWebAppData=/.test(location.hash) && location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id); } catch (e) { /* preview */ }
    return;
  }
  if (!THEMES[id] || !ENABLED.has(id)) id = 'ops';`;
  html = replaceOnce(html, "if (!THEMES[id]) id = 'spider';", beszelBranch, 'fallback');

  html = replaceOnce(
    html,
    'ORDER.forEach(k => { document.getElementById(THEMES[k].host).hidden = k !== id; });',
    "const surf = document.getElementById('beszel-surface'); if (surf) surf.hidden = true;\n    ORDER.forEach(k => { const t = THEMES[k]; if (t) { const h = document.getElementById(t.host); if (h) h.hidden = k !== id; } });",
    'hide beszel surface'
  );

  // Telegram appends #tgWebAppData=... to Mini App URLs. Do not overwrite it
  // with the theme id; the theme is still stored in localStorage.
  html = replaceOnce(
    html,
    "try { if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id); } catch (e) { /* 预览环境可能不让改地址 */ }",
    "try { if (!/tgWebAppData=/.test(location.hash) && location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id); } catch (e) { /* 预览环境可能不让改地址 */ }",
    'telegram hash'
  );
  html = replaceOnce(
    html,
    "let start = location.hash.slice(1);\n  if (!THEMES[start]) { try { start = localStorage.getItem(KEY) || ''; } catch (e) { start = ''; } }\n  show(THEMES[start] ? start : 'spider');",
    "let start = location.hash.slice(1);\n  if (start === 'neural-live') start = 'neural';\n  if (!ORDER.includes(start)) start = 'beszel';\n  show(start);",
    'default theme'
  );

  html = replaceOnce(
    html,
    "    cur = id;\n    document.documentElement.dataset.series = id;",
    "    cur = id;\n    document.documentElement.dataset.series = id;\n    window.dispatchEvent(new CustomEvent('agent-series-theme', { detail: id }));",
    'theme event'
  );

  html = replaceOnce(
    html,
    "  document.addEventListener('keydown', e => {",
    "  window.addEventListener('agent-series-next', () => show(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]));\n  window.addEventListener('agent-series-beszel', () => show('beszel'));\n  document.addEventListener('keydown', e => {",
    'next event'
  );

  html = replaceOnce(
    html,
    "    if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(tag)) {\n      show(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]);\n    }",
    "    if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(tag)) {\n      show('beszel');\n      return;\n    }\n    if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(tag)) {\n      show(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]);\n    }",
    'beszel shortcut'
  );

  html = replaceOnce(
    html,
    "  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (THEMES[h] && h !== cur) show(h); });",
    "  window.addEventListener('hashchange', () => { let h = location.hash.slice(1); if (h === 'neural-live') h = 'neural'; if (ORDER.includes(h) && h !== cur) show(h); });",
    'mobile swipe'
  );

  html = replaceOnce(
    html,
    '</script>\n\n</body></html>',
    '</script>\n\n<script>\n' + mobileToolbar.trim() + '\n</script>\n\n</body></html>',
    'mobile toolbar'
  );

  html = replaceOnce(html, '</body></html>', '<script>\n' + hqLive.trim() + '\n</script>\n</body></html>', 'hq live');
  html = replaceOnce(html, '</body></html>', '<script>\n' + telegramSwipes.trim() + '\n</script>\n</body></html>', 'telegram swipes');
  html = replaceOnce(html, '</body></html>', '<script>\n' + nextButton.trim() + '\n</script>\n</body></html>', 'next button');
  html = replaceOnce(html, '</body></html>', '<script>\n' + beszelShell.trim() + '\n</script>\n</body></html>', 'beszel shell');
  html = replaceOnce(html, '</body></html>', '<script>\n' + processesShell.trim() + '\n</script>\n</body></html>', 'processes shell');
  html = replaceOnce(html, 'DRG.zoom = clamp(DRG.zoom * Math.exp(e.deltaY * 0.0012), 0.35, 1.8);', 'DRG.zoom = clamp(DRG.zoom * Math.exp(e.deltaY * 0.0012), 0.20, 1.8);', 'hq zoom range');

  html = replaceOnce(html,
    '  startFly(pk === "ov" || k === "ov" ? 0 : 0.3);',
    '  if (k === "dp" && !fromTour) snapCam(); else startFly(pk === "ov" || k === "ov" ? 0 : 0.3);',
    'hq instant room view');

  // Department rooms are decorative in this board: no hover cursor, no pick,
  // no navigation. People, Chief, and the special rooms keep their behavior.
  html = replaceOnce(html,
    '  DEPTS.forEach(function (D, k) { var R = D.R, r = rectOf(boxPts(R.x0, R.x1, 0, 0.9, R.z0, R.z1)); if (r && px > r[0] && px < r[2] && py > r[1] && py < r[3] && (!best || r[4] < best.dd)) best = { d: k, dd: r[4] }; });\n  if (best) return best;',
    '  var deptRoom = false;\n  DEPTS.forEach(function (D) { var R = D.R, r = rectOf(boxPts(R.x0, R.x1, 0, 0.9, R.z0, R.z1)); if (r && px > r[0] && px < r[2] && py > r[1] && py < r[3]) deptRoom = true; });\n  if (deptRoom) return null;',
    'hq department rooms are not pickable');

  html = replaceOnce(html,
    'function onPick(pk) { if (!pk) return; if (view === 1) view = 0; if (pk.p) personAct(pk.p); else if (pk.chief) openTask(); else if (pk.d !== undefined) goView("dp", pk.d); else if (pk.r !== undefined) roomAct(pk.r); syncButtons(); }',
    'function onPick(pk) { if (!pk) return; if (view === 1) view = 0; if (pk.p) personAct(pk.p); else if (pk.chief) openTask(); else if (pk.r !== undefined) roomAct(pk.r); syncButtons(); }',
    'hq no department room tap');

  html = replaceOnce(html,
    'function personAct(p) {\n  if (p.isChief) { openTask(); return; }\n  if (p.d === HRD) { openHR(); return; }\n  goView("ps", p);\n}',
    'function personAct(p) {\n  var D = p.isChief ? null : DEPTS[p.d];\n  var status = p.cur ? (p.cur.st === "rev" ? "REVIEW" : p.cur.st === "work" ? "WORKING" : String(p.cur.st || "ACTIVE").toUpperCase()) : (p.mode === "walk" ? "WALKING" : p.mode === "stand" ? "STANDING" : "IDLE");\n  var current = p.cur && p.cur.P ? p.cur.P.zh : (p.task === "deliver" ? "DELIVERING A FILE" : p.task === "home" ? "RETURNING TO DESK" : p.task === "lounge" ? "AT THE LOUNGE" : p.task ? String(p.task).toUpperCase() : "NO ACTIVE TASK");\n  try {\n    host.dispatchEvent(new CustomEvent("hq-worker", {bubbles: true, composed: true, detail: {\n      name: p.n, role: p.role, dept: p.isChief ? "CHIEF OFFICE" : (D ? D.en : "HQ"),\n      ai: !!p.ai, chief: !!p.isChief, head: !!p.head, status: status, current: current,\n      skills: (p.skills || []).join(" · ")\n    }}));\n  } catch (e) {}\n}',
    'hq worker card');


  html = replaceOnce(html,
    'var CV = { t: [0.3, 0, 0.9], yaw: 0.28, pitch: 0.95, dist: 60 }, DRG = { yaw: 0, pitch: 0, zoom: 1 };',
    'var PAN = [0, 0]; var CV = { t: [0.3, 0, 0.9], yaw: 0.28, pitch: 0.95, dist: 60 }, DRG = { yaw: 0, pitch: 0, zoom: 1 };',
    'hq pan state');

  html = replaceLast(html,
    '  var yaw = CV.yaw + DRG.yaw, pitch = clamp(CV.pitch + DRG.pitch, 0.06, 1.45), dist = CV.dist * DRG.zoom;\n  var eye = [CV.t[0] + dist * Math.sin(yaw) * Math.cos(pitch), CV.t[1] + dist * Math.sin(pitch), CV.t[2] + dist * Math.cos(yaw) * Math.cos(pitch)];\n  CAMP = eye;\n  VIEWM = m4look(eye, CV.t, Math.abs(Math.cos(pitch)) < 0.02 ? [0, 0, -1] : [0, 1, 0]);',
    '  var yaw = CV.yaw + DRG.yaw, pitch = clamp(CV.pitch + DRG.pitch, 0.06, 1.45), dist = CV.dist * DRG.zoom;\n  var tx = CV.t[0] + PAN[0], tz = CV.t[2] + PAN[1];\n  var eye = [tx + dist * Math.sin(yaw) * Math.cos(pitch), CV.t[1] + dist * Math.sin(pitch), tz + dist * Math.cos(yaw) * Math.cos(pitch)];\n  CAMP = eye;\n  VIEWM = m4look(eye, [tx, CV.t[1], tz], Math.abs(Math.cos(pitch)) < 0.02 ? [0, 0, -1] : [0, 1, 0]);',
    'hq pan camera');

  html = replaceLast(html,
    'function snapCam() { var g = camGoal(); CV = { t: g.t.slice(), yaw: g.yaw, pitch: g.pitch, dist: g.dist }; FLY = null; }\nfunction startFly(hop) {',
    'function snapCam() { var g = camGoal(); CV = { t: g.t.slice(), yaw: g.yaw, pitch: g.pitch, dist: g.dist }; FLY = null; PAN[0] = PAN[1] = 0; }\nfunction startFly(hop) {\n  PAN[0] = PAN[1] = 0;',
    'hq pan reset');

  html = replaceOnce(html,
    'function resetView() { DRG.yaw = 0; DRG.pitch = 0; DRG.zoom = 1; syncButtons(); }',
    'function resetView() { DRG.yaw = 0; DRG.pitch = 0; DRG.zoom = 1; PAN[0] = PAN[1] = 0; syncButtons(); }\nhost.__panBy = function (dx, dy) {\n  var s = (CV.dist * DRG.zoom) * 0.0014, yaw = CV.yaw + DRG.yaw;\n  PAN[0] += (-dx * Math.cos(yaw) - dy * Math.sin(yaw)) * s;\n  PAN[1] += (dx * Math.sin(yaw) - dy * Math.cos(yaw)) * s;\n};\nhost.__rotateBy = function (da) { DRG.yaw = clamp(DRG.yaw + da, -2.4, 2.4); };',
    'hq pan api');



  function injectTheme(source, marker, adapter, label) {
    const replacement = marker.replace('\n}', '\n' + adapter.trim() + '\n}');
    return replaceOnce(source, marker, replacement, label);
  }

  html = injectTheme(html,
    'setTimeout(hudTick, 500);\nrequestAnimationFrame(frame);\n}',
    opsLive, 'ops live adapter');
  html = injectTheme(html,
    'requestAnimationFrame(frame);\n}\n\n/* ===== 主题 05 · NEBULA 星核蜘蛛 ===== */',
    factoryLive, 'factory live adapter');
  html = injectTheme(html,
    'requestAnimationFrame(frame);\n}\n\n/* ================= 主题 06 · FORGE 视界熔炉（原生 WebGL，不依赖 three.js） ================= */',
    nebulaLive, 'nebula live adapter');
  html = injectTheme(html,
    'requestAnimationFrame(frame);\n\n}\n\n/* ================= 主题 07 · WORKS 天工开物（原生 WebGL + 2D，不依赖 three.js） ================= */',
    forgeLive, 'forge live adapter');
  html = injectTheme(html,
    'requestAnimationFrame(frame);\n}\n\n/* ================= 主题 08 · ION 离子回路（DOM 决策卡 + 原生 WebGL 离子电路，不依赖 three.js） ================= */',
    loomLive, 'loom live adapter');
  html = injectTheme(html,
    'host.__st = function () { return { ci: ST.ci, ph: ST.ph, hop: ST.hop, sub: ST.sub, s: VW.s, rib: nRib, spr: nSpr, glow: nGlow, vis: VISROWS.map(function (r) { return r ? r.join("-") : "x"; }).join(" ") }; };\nrequestAnimationFrame(frame);\n}',
    ionLive, 'ion live adapter');

  html = replaceOnce(
    html,
    '</head>',
    `<style>
/* Desktop theme picker: two compact columns instead of one tall strip. */
#picker .pk{width:min(1080px,100%)}
#picker .pk-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#picker .tcard{grid-template-columns:68px minmax(0,1fr) auto;gap:12px;padding:9px 12px 9px 8px}
#picker .sw{width:68px;height:46px}
#picker .pk-h b{font-size:20px}
#picker .pk-h span{font-size:9px}
@media (max-width:760px){
  #picker .pk{width:min(560px,100%)}
  #picker .pk-list{grid-template-columns:minmax(0,1fr)}
  #picker .tcard{grid-template-columns:64px minmax(0,1fr)}
  #picker .sw{width:64px;height:42px}
}
/* Beszel landing surface: the iframe owns the full viewport, so the parent
   only draws the boot pane and the one switch back to the visualiser. */
#beszel-surface{position:fixed;inset:0;z-index:30;background:#07080d;overflow:hidden}
#beszel-surface[hidden]{display:none!important}
#beszel-frame{position:absolute;inset:0;display:block;width:100%;height:100%;border:0;background:#07080d}
#beszel-boot{position:absolute;inset:0;z-index:0;display:grid;place-items:center;align-content:center;gap:12px;background:#07080d;color:#7d8298;font:700 10px/1 var(--mono);letter-spacing:.22em}
#beszel-boot[hidden]{display:none}
#beszel-boot i{width:24px;height:24px;border-radius:50%;border:1px solid rgba(73,230,245,.2);border-top-color:#49e6f5;animation:beszel-spin 1s linear infinite}
@keyframes beszel-spin{to{transform:rotate(360deg)}}
#surface-toggle{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:90;display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border:1px solid #1d3b45;border-radius:999px;background:rgba(8,18,26,.92);color:#e8f7f3;font-family:var(--mono);font-size:10px;font-weight:700;line-height:1;letter-spacing:.14em;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.32);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:.94;transition:border-color .15s,color .15s,opacity .15s}
#surface-toggle:hover,#surface-toggle:focus-visible{border-color:#49e6f5;color:#49e6f5;opacity:1;outline:none}
#surface-toggle .st-dot{width:6px;height:6px;border-radius:50%;background:#38f2a0;box-shadow:0 0 8px #38f2a0}
.sw-beszel{border:1px solid rgba(73,230,245,.3);background:linear-gradient(90deg,transparent 0 8px,rgba(73,230,245,.8) 8px 14px,transparent 14px 22px,rgba(56,242,160,.8) 22px 28px,transparent 28px 36px,rgba(255,197,92,.8) 36px 42px,transparent 42px 52px,rgba(167,139,250,.8) 52px 58px,transparent 58px),linear-gradient(145deg,#0b1820,#071017 60%,#0b1218)}
@media (max-width:640px){#surface-toggle{bottom:calc(10px + env(safe-area-inset-bottom,0px));padding:8px 11px;font-size:9px;letter-spacing:.1em}}
/* T3 host process drawer. Beszel has no process view, so the local /proc
   sample stays available as a parent overlay on every surface. */
#processes-toggle{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:90;display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border:1px solid #1d3b45;border-radius:999px;background:rgba(8,18,26,.92);color:#b9d6d3;font-family:var(--mono);font-size:10px;font-weight:700;line-height:1;letter-spacing:.14em;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.32);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:.9;transition:border-color .15s,color .15s,opacity .15s}
#processes-toggle:hover,#processes-toggle:focus-visible,#processes-toggle.open{border-color:#49e6f5;color:#e8f7f3;opacity:1;outline:none}
#processes-toggle .pr-dot{width:6px;height:6px;border-radius:50%;background:#ffc55c;box-shadow:0 0 8px #ffc55c}
#processes-panel{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(60px + env(safe-area-inset-bottom,0px));width:min(960px,calc(100vw - 32px));max-height:min(64vh,640px);z-index:95;display:flex;flex-direction:column;overflow:hidden;border:1px solid #1d3b45;border-radius:10px;background:rgba(7,13,19,.98);color:#dce9e6;font-family:var(--mono);box-shadow:0 18px 60px rgba(0,0,0,.58);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
#processes-panel[hidden]{display:none!important}
.pr-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid #162b34;background:linear-gradient(180deg,rgba(12,25,32,.95),rgba(7,13,19,.95))}
.pr-title{display:flex;align-items:baseline;gap:10px;min-width:0;flex-wrap:wrap}
.pr-kicker{font-size:8px;letter-spacing:.18em;color:#49e6f5}
.pr-title b{font-family:var(--display);font-size:17px;letter-spacing:.02em;font-weight:900;color:#eef7f4}
.pr-meta{font-size:8.5px;letter-spacing:.06em;color:#7d9298;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pr-close{appearance:none;border:1px solid #1d3b45;background:transparent;color:#7d9298;border-radius:4px;padding:5px 8px;font:700 12px/1 var(--mono);cursor:pointer}
.pr-close:hover,.pr-close:focus-visible{color:#e8f7f3;border-color:#49e6f5;outline:none}
.pr-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:#13242c;overflow:auto;min-height:0}
.pr-col{min-width:0;background:#071017;overflow:auto}
.pr-col h3{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;padding:8px 12px;border-bottom:1px solid #13242c;font-size:8px;font-weight:700;letter-spacing:.16em;color:#7d9298}
.pr-col h3 span{color:#48666c;font-weight:400;letter-spacing:.1em}
.pr-table{display:grid}
.pr-row{display:grid;grid-template-columns:minmax(0,1fr) 50px 54px 54px 72px;gap:7px;align-items:center;padding:6px 12px;border-bottom:1px solid rgba(19,36,44,.65);font-size:8.5px;min-width:0}
.pr-row:last-child{border-bottom:0}
.pr-name{color:#c3d6d3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pr-pid{color:#5f7d82;text-align:right;font-variant-numeric:tabular-nums}
.pr-num{color:#87a5a3;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.pr-num.hot{color:#ffc55c}
.pr-num.crit{color:#ff6675}
.pr-empty{padding:22px 12px;text-align:center;font-size:8px;letter-spacing:.12em;color:#48666c}
.pr-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-top:1px solid #13242c;background:#061017;flex-wrap:wrap}
.pr-services{display:flex;flex-wrap:wrap;gap:5px;min-width:0}
.pr-service{display:inline-flex;align-items:center;gap:5px;border:1px solid #1a3038;border-radius:999px;padding:3px 7px;font-size:7.5px;letter-spacing:.04em;color:#87a5a3;white-space:nowrap}
.pr-service i{width:5px;height:5px;border-radius:50%;background:#48666c}
.pr-service.ok{color:#9fd8c4;border-color:rgba(56,242,160,.25)}
.pr-service.ok i{background:#38f2a0;box-shadow:0 0 6px rgba(56,242,160,.6)}
.pr-service.bad{color:#ff9aa5;border-color:rgba(255,102,117,.28)}
.pr-service.bad i{background:#ff6675}
.pr-state{font-size:7.5px;letter-spacing:.1em;color:#48666c;white-space:nowrap}
.pr-state.bad{color:#ffc55c}
@media (max-width:760px){#processes-toggle{left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));padding:8px 10px;font-size:9px;letter-spacing:.08em}#processes-panel{width:calc(100vw - 20px);max-height:72vh;bottom:calc(54px + env(safe-area-inset-bottom,0px))}.pr-cols{grid-template-columns:minmax(0,1fr)}.pr-title b{font-size:15px}.pr-meta{display:none}.pr-row{grid-template-columns:minmax(0,1fr) 44px 48px 48px 64px;padding:6px 9px}}
</style></head>`,
    'final style'
  );

  for (const [source, target] of [...RAW_COPY].sort((a, b) => b[0].length - a[0].length)) {
    html = html.replaceAll(source, target);
  }
  html = await translateUi(html);
  for (const [source, target] of [...POLISH].sort((a, b) => b[0].length - a[0].length)) {
    html = html.replaceAll(source, target);
  }

  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, html, 'utf8');
  return { out, bytes: Buffer.byteLength(html) };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const result = await build();
  console.log(`built ${path.relative(process.cwd(), result.out)} (${(result.bytes / 1024).toFixed(0)} KiB)`);
}
