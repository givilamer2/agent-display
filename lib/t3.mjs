import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const execFileAsync = promisify(execFile);

const PROTOCOL = '2025-06-18';
const ACTIVE_STATUSES = new Set(['running', 'waiting', 'queued', 'starting', 'preparing']);

export class McpError extends Error {
  constructor(message, { status = 0, code = 'mcp_error' } = {}) {
    super(message);
    this.name = 'McpError';
    this.status = status;
    this.code = code;
  }
}

function parseBody(body, contentType) {
  if (!body) return undefined;
  if (contentType.includes('text/event-stream')) {
    const events = body.split(/\r?\n/).filter(line => line.startsWith('data: '));
    for (let i = events.length - 1; i >= 0; i -= 1) {
      try {
        const parsed = JSON.parse(events[i].slice(6));
        if (parsed && (parsed.result !== undefined || parsed.error !== undefined)) return parsed;
      } catch { /* try the previous event */ }
    }
    return undefined;
  }
  try { return JSON.parse(body); } catch { return undefined; }
}

export class McpClient {
  constructor({ url, token, timeoutMs = 8000 } = {}) {
    this.url = url;
    this.token = token;
    this.timeoutMs = timeoutMs;
    this.sessionId = undefined;
    this.chain = Promise.resolve();
    this.nextId = 1;
  }

  headers(includeSession = true) {
    const headers = {
      accept: 'application/json, text/event-stream',
      authorization: this.token.startsWith('Bearer ') ? this.token : `Bearer ${this.token}`,
      'content-type': 'application/json',
      'mcp-protocol-version': PROTOCOL
    };
    if (includeSession && this.sessionId) headers['mcp-session-id'] = this.sessionId;
    return headers;
  }

  async post(method, params, includeSession = true) {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: this.headers(includeSession),
      body: JSON.stringify({ jsonrpc: '2.0', id: this.nextId++, method, params }),
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    const nextSession = response.headers.get('mcp-session-id');
    if (nextSession) this.sessionId = nextSession;
    const text = await response.text();
    if (!response.ok) {
      let detail = text.slice(0, 300);
      try { detail = JSON.parse(text).error || detail; } catch { /* keep raw */ }
      throw new McpError(`T3 MCP ${method} failed (${response.status}): ${detail}`, {
        status: response.status,
        code: response.status === 401 ? 'unauthorized' : 'mcp_http'
      });
    }
    if (!text) return undefined;
    const parsed = parseBody(text, response.headers.get('content-type') || '');
    if (!parsed) throw new McpError(`T3 MCP ${method} returned an unreadable response`);
    if (parsed.error) {
      throw new McpError(parsed.error.message || `T3 MCP ${method} returned an error`, {
        status: 0,
        code: parsed.error.code || 'mcp_rpc'
      });
    }
    return parsed.result;
  }

  async notify(method, params) {
    await fetch(this.url, {
      method: 'POST',
      headers: this.headers(false),
      body: JSON.stringify({ jsonrpc: '2.0', method, params }),
      signal: AbortSignal.timeout(this.timeoutMs)
    }).catch(() => undefined);
  }

  async ensureSession() {
    if (this.sessionId) return;
    await this.post('initialize', {
      protocolVersion: PROTOCOL,
      capabilities: {},
      clientInfo: { name: 't3-live-board', version: '1.0.0' }
    }, false);
    await this.notify('notifications/initialized', {});
  }

  enqueue(work) {
    const run = this.chain.then(work, work);
    this.chain = run.catch(() => undefined);
    return run;
  }

  async callTool(name, args = {}) {
    return this.enqueue(async () => {
      await this.ensureSession();
      let result;
      try {
        result = await this.post('tools/call', { name, arguments: args });
      } catch (error) {
        // A restarted T3 server drops MCP sessions. Reinitialize once.
        if (error instanceof McpError && (error.status === 401 || error.status === 404)) {
          this.sessionId = undefined;
          await this.ensureSession();
          result = await this.post('tools/call', { name, arguments: args });
        } else {
          throw error;
        }
      }
      if (!result) throw new McpError(`T3 MCP ${name} returned no result`);
      if (result.isError) {
        const message = Array.isArray(result.content)
          ? result.content.filter(part => part.type === 'text').map(part => part.text).join('\n')
          : 'tool call failed';
        throw new McpError(message || `${name} failed`, { code: 'tool_error' });
      }
      if (result.structuredContent !== undefined) return result.structuredContent;
      if (Array.isArray(result.content)) {
        const text = result.content.find(part => part.type === 'text')?.text;
        if (text) {
          try { return JSON.parse(text); } catch { return { text }; }
        }
      }
      return result;
    });
  }
}

let t3BinCache;

export async function resolveT3Bin() {
  if (t3BinCache) return t3BinCache;
  const candidates = [
    process.env.T3_BIN,
    path.join(os.homedir(), '.local/bin/t3'),
    '/usr/local/bin/t3',
    '/usr/bin/t3'
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await access(candidate);
      t3BinCache = candidate;
      return candidate;
    } catch { /* try the next candidate */ }
  }
  t3BinCache = 't3';
  return t3BinCache;
}

let environmentCache = { at: 0, value: null };

export async function listLinkedEnvironments({ timeoutMs = 6000, fresh = false } = {}) {
  if (!fresh && environmentCache.value && Date.now() - environmentCache.at < 30_000) {
    return environmentCache.value;
  }
  const bin = await resolveT3Bin();
  try {
    const { stdout } = await execFileAsync(bin, ['environment', 'list', '--json'], {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024,
      env: { ...process.env, HOME: os.homedir() }
    });
    const parsed = JSON.parse(stdout);
    const raw = Array.isArray(parsed) ? parsed : (parsed.environments || []);
    const environments = [];
    for (const entry of raw) {
      const id = entry.environmentId || entry.id || entry.environment?.environmentId || entry.environment?.id;
      if (!id) continue;
      environments.push({
        id: String(id),
        label: entry.label || entry.name || entry.environment?.label || String(id).slice(0, 8),
        url: entry.url || entry.baseUrl || entry.environment?.url || null
      });
    }
    const value = { environments, error: null };
    environmentCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    const value = { environments: [], error: error.message };
    environmentCache = { at: Date.now(), value };
    return value;
  }
}

function threadSort(a, b) {
  const rank = (thread) => {
    if ((thread.pendingRequestCount || 0) > 0) return 0;
    if (thread.status === 'waiting') return 1;
    if (thread.status === 'running') return 2;
    if (thread.status === 'queued' || thread.status === 'starting' || thread.status === 'preparing') return 3;
    return 4;
  };
  return rank(a) - rank(b) || (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
}


// Activity is read incrementally: one lightweight `afterPosition` call per
// active thread, cached for a few seconds. We deliberately do not poll every
// thread in the environment; the visualiser only needs the live working set.
const ACTIVITY_TTL_MS = 5000;
const ACTIVITY_MAX_ITEMS = 90;
const ACTIVITY_THREADS = 6;
const ACTIVITY_CACHE_MAX = 40;
const activityCache = new Map();

const ACTIVITY_KIND = {
  reasoning: ['THINK', 'think'],
  command_execution: ['RUN', 'run'],
  file_change: ['PATCH', 'patch'],
  dynamic_tool: ['TOOL', 'tool'],
  assistant_message: ['REPLY', 'deliver'],
  user_message: ['BRIEF', 'brief'],
  error: ['ERROR', 'bad'],
  notification: ['NOTE', 'note'],
  todo_list: ['PLAN', 'plan'],
  checkpoint: ['CHECK', 'check'],
  user_input_request: ['ASK', 'ask'],
  run_interrupt_request: ['STOP', 'bad'],
  run_interrupt_result: ['STOP', 'bad']
};

function redactActivity(text) {
  return String(text || '')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+\/=-]+/gi, '$1<redacted>')
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, 'sk-<redacted>')
    .replace(/((?:token|password|secret|api[_-]?key)\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, '$1<redacted>');
}

function activityText(value, max = 600) {
  const s = redactActivity(value).replace(/\r/g, '').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function firstLine(text) {
  return String(text || '').split('\n').map(line => line.trim()).find(Boolean) || '';
}

function clipLine(value, max = 150) {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function normalizeActivity(item, thread) {
  const type = String(item.type || 'activity');
  if (!type || item.text == null || item.text === '') return null;
  const text = activityText(item.text);
  if (!text) return null;
  const label = ACTIVITY_KIND[type] || [type.replace(/_/g, ' ').toUpperCase(), 'note'];
  const line = firstLine(text);
  let codeLine = `- ${clipLine(line)}`;
  let detail = '';
  let title = item.title || clipLine(line, 96);

  if (type === 'command_execution') {
    const lines = text.split('\n');
    const command = clipLine((lines[0] || '').replace(/^\$\s*/, ''), 170);
    const output = lines.slice(1).map(x => x.trim()).find(Boolean) || '';
    title = command;
    codeLine = `$ ${command}`;
    detail = clipLine(output, 180);
  } else if (type === 'reasoning') {
    title = clipLine(line, 120);
    codeLine = `# ${title}`;
    detail = clipLine(text.replace(/\s+/g, ' '), 240);
  } else if (type === 'file_change') {
    const path = (text.match(/^\+\+\+ b\/(.+)$/m) || [])[1] || line;
    title = clipLine(path, 110);
    codeLine = `± ${title}`;
    detail = clipLine(item.title || 'file changed', 120);
  } else if (type === 'dynamic_tool') {
    title = clipLine(item.title || 'Tool call', 100);
    codeLine = `⚙ ${title}`;
    detail = clipLine(text, 180);
  } else if (type === 'assistant_message') {
    title = clipLine(line, 120);
    codeLine = `✓ ${title}`;
    detail = clipLine(text.replace(/\s+/g, ' '), 240);
  } else if (type === 'user_message') {
    title = clipLine(line, 120);
    codeLine = `» ${title}`;
    detail = clipLine(text.replace(/\s+/g, ' '), 200);
  } else if (type === 'error') {
    title = clipLine(item.title || line, 110);
    codeLine = `! ${title}`;
    detail = clipLine(text, 240);
  } else if (type === 'todo_list') {
    title = clipLine(line, 110);
    codeLine = `☐ ${title}`;
    detail = clipLine(text.replace(/\n/g, ' · '), 240);
  } else if (type === 'checkpoint') {
    title = clipLine(item.title || 'checkpoint', 100);
    codeLine = `◆ ${title}`;
    detail = clipLine(text.replace(/\s+/g, ' '), 180);
  } else if (type === 'user_input_request') {
    title = clipLine(item.title || 'input requested', 100);
    codeLine = `? ${title}`;
    detail = clipLine(text.replace(/\s+/g, ' '), 200);
  } else if (type === 'run_interrupt_request' || type === 'run_interrupt_result') {
    title = clipLine(item.title || line || 'stopped', 100);
    codeLine = `■ ${title}`;
    detail = clipLine(text, 160);
  } else if (type === 'notification') {
    title = clipLine(line, 110);
    codeLine = `· ${title}`;
    detail = clipLine(text, 180);
  }

  return {
    position: Number(item.position) || 0,
    type,
    kind: label[0],
    tone: label[1],
    title,
    text,
    textShort: clipLine(title + (detail && !detail.startsWith(title) ? ' — ' + detail : ''), 190),
    codeLine,
    detail,
    at: item.updatedAt || null,
    status: item.status || null,
    runId: item.runId || null,
    threadId: thread.threadId,
    threadTitle: thread.title || 'Untitled thread',
    projectTitle: thread.projectTitle || 'No project',
    environmentId: thread.environmentId || null,
    environmentLabel: thread.environmentLabel || null,
    model: thread.model || null
  };
}

async function collectActivity(client, base, thread) {
  const key = `${thread.environmentId || 'local'}:${thread.threadId}`;
  const cached = activityCache.get(key);
  const now = Date.now();
  if (cached && now - cached.at < ACTIVITY_TTL_MS) return cached;

  const args = {
    ...base,
    threadId: thread.threadId,
    view: 'activity',
    limit: cached ? 24 : 32,
    maxCharsPerItem: 650
  };
  if (cached && Number.isFinite(cached.position)) args.afterPosition = cached.position;

  let result;
  try {
    result = await client.callTool('t3_thread_read', args);
  } catch {
    if (cached) { cached.at = now; return cached; }
    return { at: now, position: null, events: [], thread };
  }

  const incoming = (Array.isArray(result?.items) ? result.items : [])
    .map(item => normalizeActivity(item, thread))
    .filter(Boolean);
  const merged = (cached ? cached.events : []).concat(incoming);
  const byPosition = new Map();
  for (const event of merged) {
    if (!byPosition.has(event.position)) byPosition.set(event.position, event);
  }
  const events = [...byPosition.values()]
    .sort((a, b) => a.position - b.position)
    .slice(-ACTIVITY_MAX_ITEMS);
  const position = events.length ? events[events.length - 1].position : (cached?.position ?? null);
  const info = Object.assign({}, thread, result?.thread || {});
  const entry = { at: now, position, events, thread: info };
  activityCache.set(key, entry);
  if (activityCache.size > ACTIVITY_CACHE_MAX) {
    const oldest = [...activityCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) activityCache.delete(oldest[0]);
  }
  return entry;
}

async function listThreads(client, args) {
  const threads = [];
  let cursor;
  let pages = 0;
  do {
    const page = await client.callTool('t3_thread_list', {
      ...args,
      allProjects: true,
      includeSubagents: false,
      limit: 100,
      ...(cursor === undefined ? {} : { cursor })
    });
    threads.push(...(Array.isArray(page.threads) ? page.threads : []));
    cursor = page.nextCursor;
    pages += 1;
  } while (cursor !== null && cursor !== undefined && pages < 3);
  return threads;
}

async function collectEnvironment(client, target) {
  const base = target.id ? { environmentId: target.id } : {};
  const [identity, projectPage, threads] = await Promise.all([
    client.callTool('t3_environment_read', base),
    client.callTool('t3_project_list', { ...base, limit: 100 }),
    listThreads(client, base)
  ]);

  const environmentId = identity.environmentId || target.id || 'local';
  const projects = Array.isArray(projectPage.projects) ? projectPage.projects : [];
  const projectMap = new Map(projects.map(project => [project.id, project]));

  const enriched = threads.map(thread => ({
    ...thread,
    environmentId,
    environmentLabel: identity.label || target.label || environmentId,
    projectTitle: projectMap.get(thread.projectId)?.title || null
  }));

  // The active set is small. One incremental activity read per thread gives
  // the visualiser real reasoning, commands, patches and tool calls, and also
  // carries the pending-request count. No per-thread pending/queue fan-out.
  const active = enriched
    .filter(thread => ACTIVE_STATUSES.has(thread.status) || thread.status === 'waiting')
    .sort(threadSort)
    .slice(0, 20);
  const detailed = active.slice(0, ACTIVITY_THREADS);
  const activityRows = [];
  await Promise.all(detailed.map(async (thread) => {
    const entry = await collectActivity(client, base, thread);
    thread.pendingRequestCount = Number(entry.thread?.pendingRequestCount ?? thread.pendingRequestCount ?? 0) || 0;
    thread.queuedMessages = Number(entry.thread?.queuedMessages ?? thread.queuedMessages ?? 0) || 0;
    for (const event of entry.events.slice(-14)) {
      activityRows.push({
        ...event,
        environmentId,
        environmentLabel: identity.label || target.label || environmentId,
        projectTitle: thread.projectTitle || event.projectTitle,
        threadTitle: thread.title || event.threadTitle,
        threadId: thread.threadId,
        model: thread.model || event.model
      });
    }
  }));

  const projectStats = new Map();
  for (const project of projects) {
    projectStats.set(project.id, {
      threadCount: 0,
      activeCount: 0,
      statusCounts: {},
      updatedAt: project.updatedAt || project.createdAt || null
    });
  }
  for (const thread of enriched) {
    const stat = projectStats.get(thread.projectId);
    if (!stat) continue;
    stat.threadCount += 1;
    if (ACTIVE_STATUSES.has(thread.status) || thread.status === 'waiting') stat.activeCount += 1;
    stat.statusCounts[thread.status] = (stat.statusCounts[thread.status] || 0) + 1;
    if (thread.updatedAt && (!stat.updatedAt || thread.updatedAt > stat.updatedAt)) stat.updatedAt = thread.updatedAt;
  }

  const projectRows = projects.map(project => {
    const stat = projectStats.get(project.id) || { threadCount: 0, activeCount: 0, statusCounts: {} };
    return {
      id: project.id,
      environmentId,
      environmentLabel: identity.label || target.label || environmentId,
      title: project.title,
      workspaceRoot: project.workspaceRoot,
      repository: project.repositoryIdentity?.displayName || project.repositoryIdentity?.canonicalKey || null,
      updatedAt: stat.updatedAt || project.updatedAt || project.createdAt || null,
      ...stat
    };
  });

  const counts = {
    projects: projectRows.length,
    threads: enriched.length,
    running: enriched.filter(thread => thread.status === 'running').length,
    waiting: enriched.filter(thread => thread.status === 'waiting').length,
    needsInput: enriched.filter(thread => (thread.pendingRequestCount || 0) > 0 || thread.blockedOnThreadWait || thread.status === 'waiting').length,
    openPRs: enriched.reduce((sum, thread) => sum + (Number(thread.openPullRequestCount) || 0), 0)
  };

  return {
    environment: {
      id: environmentId,
      label: identity.label || target.label || environmentId,
      local: Boolean(target.local),
      reachable: true,
      serverVersion: identity.serverVersion || null,
      platform: identity.platform || null,
      counts,
      error: null
    },
    projects: projectRows,
    threads: enriched,
    activity: activityRows
  };
}

async function collectTarget(client, target) {
  try {
    return await collectEnvironment(client, target);
  } catch (error) {
    if (target.local) throw error;
    return {
      environment: {
        id: target.id,
        label: target.label || String(target.id).slice(0, 8),
        local: false,
        reachable: false,
        serverVersion: null,
        platform: null,
        counts: { projects: 0, threads: 0, running: 0, waiting: 0, needsInput: 0, openPRs: 0 },
        error: error.message
      },
      projects: [],
      threads: []
    };
  }
}

export async function getSnapshot({ client, includeLinked = true, linkedEnvironments = null } = {}) {
  const localTarget = { id: null, label: 'local', local: true };
  const linked = linkedEnvironments || (includeLinked ? await listLinkedEnvironments() : { environments: [], error: null });
  const targets = [localTarget, ...linked.environments.map(env => ({ ...env, local: false }))];

  const collected = [];
  for (const target of targets) {
    collected.push(await collectTarget(client, target));
  }

  const environments = collected.map(row => row.environment);
  const projects = collected.flatMap(row => row.projects);
  const threads = collected.flatMap(row => row.threads);

  const activitySeen = new Set();
  const activities = [];
  const addActivity = event => {
    if (!event) return;
    const key = `${event.environmentId || ''}:${event.threadId || ''}:${event.position || 0}:${event.type || ''}`;
    if (activitySeen.has(key)) return;
    activitySeen.add(key);
    activities.push(event);
  };
  for (const row of collected) {
    for (const event of row.activity || []) addActivity(event);
  }
  // Keep the last few events from recently active threads so the visualiser
  // does not go blank the moment a run completes.
  const activityCutoff = Date.now() - 10 * 60_000;
  for (const entry of activityCache.values()) {
    if (entry.at < activityCutoff) continue;
    for (const event of entry.events.slice(-10)) addActivity(event);
  }
  activities.sort((a, b) => (Date.parse(b.at || 0) || 0) - (Date.parse(a.at || 0) || 0));
  activities.splice(180);

  const totals = {
    environments: environments.length,
    projects: projects.length,
    threads: threads.length,
    running: threads.filter(thread => thread.status === 'running').length,
    waiting: threads.filter(thread => thread.status === 'waiting').length,
    needsInput: threads.filter(thread => (thread.pendingRequestCount || 0) > 0 || thread.blockedOnThreadWait || thread.status === 'waiting').length,
    openPRs: threads.reduce((sum, thread) => sum + (Number(thread.openPullRequestCount) || 0), 0),
    activities: activities.length
  };

  return {
    generatedAt: new Date().toISOString(),
    environments,
    projects,
    threads,
    activities,
    totals,
    linkedError: linked.error || null
  };
}

async function environmentLabel(client, environmentId) {
  try {
    const identity = await client.callTool('t3_environment_read', environmentId ? { environmentId } : {});
    return identity.label || (environmentId ? String(environmentId).slice(0, 8) : 'local');
  } catch {
    return environmentId ? String(environmentId).slice(0, 8) : 'local';
  }
}

export async function getThreadDetail({ client, environmentId, threadId, limit = 8, maxChars = 1600 }) {
  const base = environmentId ? { environmentId } : {};
  const [read, pending, queue, label] = await Promise.all([
    client.callTool('t3_thread_read', {
      ...base,
      threadId,
      limit,
      maxCharsPerItem: maxChars,
      view: 'messages'
    }),
    client.callTool('t3_pending_request', { ...base, threadId, action: 'list' }).catch(() => ({ requestIds: [] })),
    client.callTool('t3_queue', { ...base, threadId, action: 'list', limit: 20 }).catch(() => ({ items: [] })),
    environmentLabel(client, environmentId)
  ]);

  const thread = read.thread || {};
  const items = Array.isArray(read.items)
    ? read.items.filter(item => item && item.text).map(item => ({
      position: item.position,
      itemId: item.itemId,
      createdBy: item.createdBy,
      type: item.type,
      status: item.status,
      text: item.text,
      textTruncated: Boolean(item.textTruncated),
      updatedAt: item.updatedAt
    }))
    : [];

  const queueItems = Array.isArray(queue.items)
    ? queue.items.map(item => ({
      id: item.queuedRunId || item.id || null,
      text: item.text || item.message || item.prompt || null
    }))
    : [];

  return {
    thread: {
      ...thread,
      environmentId: environmentId || null,
      environmentLabel: label
    },
    recentRuns: Array.isArray(read.recentRuns) ? read.recentRuns.slice(0, 6) : [],
    items,
    pendingRequestIds: Array.isArray(pending.requestIds) ? pending.requestIds : [],
    queue: queueItems
  };
}
