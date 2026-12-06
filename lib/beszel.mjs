/* ===== Beszel fleet bridge =====
   Read-only PocketBase API client for the three Beszel VMs plus a derived T3
   node. Credentials live only in the server environment. */
const DEFAULT_URL = 'https://ntnucampus.duckdns.org:9443';
const TOKEN_TTL_MS = 15 * 60 * 1000;

export class BeszelError extends Error {
  constructor(message, { status = 0, code = 'beszel_error' } = {}) {
    super(message);
    this.name = 'BeszelError';
    this.status = status;
    this.code = code;
  }
}

const number = value => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const isoOf = value => {
  if (!value) return null;
  const d = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const maxTemp = temps => {
  if (!temps || typeof temps !== 'object') return null;
  let max = null;
  for (const value of Object.values(temps)) {
    const n = Number(value);
    if (Number.isFinite(n) && (max === null || n > max)) max = n;
  }
  return max;
};

export class BeszelClient {
  constructor({ url = process.env.BESZEL_URL || DEFAULT_URL, email = process.env.BESZEL_EMAIL || '', password = process.env.BESZEL_PASSWORD || '', portalUrl = process.env.BESZEL_PORTAL_URL || '', portalPassword = process.env.BESZEL_PORTAL_PASSWORD || '', timeoutMs = 6000, fetchImpl = fetch } = {}) {
    this.url = String(url || DEFAULT_URL).replace(/\/+$/, '');
    this.email = email;
    this.password = password;
    this.portalUrl = portalUrl;
    this.portalPassword = portalPassword || password;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
    this.token = '';
    this.tokenAt = 0;
    this.cookie = '';
    this.authInflight = null;
    this.portalInflight = null;
  }

  get configured() {
    return Boolean(this.email && this.password);
  }

  async request(path, { params, auth = true, retry = true } = {}) {
    const url = new URL(this.url + path);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
      }
    }
    const headers = { accept: 'application/json' };
    if (auth && this.token) headers.authorization = this.token;
    if (this.cookie) headers.cookie = this.cookie;
    const response = await this.fetchImpl(url, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    if (auth && retry && (response.status === 401 || response.status === 403 || (response.status >= 300 && response.status < 400))) {
      this.token = '';
      if (this.portalUrl) this.cookie = '';
      await this.authenticate();
      return this.request(path, { params, auth, retry: false });
    }
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json()).message || ''; } catch { /* not JSON */ }
      throw new BeszelError(detail || `Beszel API ${response.status}`, {
        status: response.status,
        code: response.status === 401 ? 'unauthorized' : 'beszel_http'
      });
    }
    const text = await response.text();
    try { return JSON.parse(text); } catch {
      throw new BeszelError('Beszel API returned a non-JSON response', { status: response.status, code: 'beszel_html' });
    }
  }

  async portalLogin() {
    if (!this.portalUrl || !this.portalPassword) throw new BeszelError('Beszel portal login is not configured', { code: 'portal_not_configured' });
    if (this.portalInflight) return this.portalInflight;
    this.portalInflight = (async () => {
      const url = new URL(this.portalUrl);
      const body = new URLSearchParams({ password: this.portalPassword, next: this.url + '/' });
      const response = await this.fetchImpl(url, {
        method: 'POST',
        headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        redirect: 'manual',
        signal: AbortSignal.timeout(this.timeoutMs)
      });
      if (response.status >= 400) throw new BeszelError(`Beszel portal login failed (${response.status})`, { status: response.status, code: 'portal_login_failed' });
      const cookies = typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : [response.headers.get('set-cookie')].filter(Boolean);
      const authCookie = cookies.map(value => String(value).split(';')[0]).find(value => value.startsWith('jiaqiz_auth=')) || cookies.map(value => String(value).split(';')[0])[0];
      if (!authCookie) throw new BeszelError('Beszel portal login returned no session cookie', { code: 'portal_login_failed' });
      this.cookie = authCookie;
      return this.cookie;
    })().finally(() => { this.portalInflight = null; });
    return this.portalInflight;
  }

  async authenticate() {
    if (!this.configured) throw new BeszelError('Beszel credentials are not configured', { code: 'not_configured' });
    if (this.token && Date.now() - this.tokenAt < TOKEN_TTL_MS) return this.token;
    if (this.authInflight) return this.authInflight;
    this.authInflight = (async () => {
      if (this.portalUrl && !this.cookie) await this.portalLogin();
      const headers = { accept: 'application/json', 'content-type': 'application/json' };
      if (this.cookie) headers.cookie = this.cookie;
      let response = await this.fetchImpl(new URL(this.url + '/api/collections/users/auth-with-password'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ identity: this.email, password: this.password }),
        redirect: 'manual',
        signal: AbortSignal.timeout(this.timeoutMs)
      });
      if ((response.status === 401 || response.status === 403 || (response.status >= 300 && response.status < 400)) && this.portalUrl) {
        this.cookie = '';
        await this.portalLogin();
        headers.cookie = this.cookie;
        response = await this.fetchImpl(new URL(this.url + '/api/collections/users/auth-with-password'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ identity: this.email, password: this.password }),
          redirect: 'manual',
          signal: AbortSignal.timeout(this.timeoutMs)
        });
      }
      if (!response.ok) {
        let detail = '';
        try { detail = (await response.json()).message || ''; } catch { /* not JSON */ }
        throw new BeszelError(detail || 'Beszel login failed', { status: response.status, code: 'login_failed' });
      }
      const body = await response.json();
      if (!body || !body.token) throw new BeszelError('Beszel login returned no token', { code: 'login_failed' });
      this.token = body.token;
      this.tokenAt = Date.now();
      return this.token;
    })().finally(() => { this.authInflight = null; });
    return this.authInflight;
  }

  async listSystems() {
    await this.authenticate();
    const body = await this.request('/api/collections/systems/records', {
      params: {
        page: 1,
        perPage: 100,
        skipTotal: 1,
        sort: '+name',
        fields: 'id,name,host,port,status,info,updated'
      }
    });
    return Array.isArray(body.items) ? body.items : [];
  }

  async listSystemStats(systemId, limit = 30) {
    await this.authenticate();
    const body = await this.request('/api/collections/system_stats/records', {
      params: {
        page: 1,
        perPage: Math.max(1, Math.min(120, limit)),
        filter: `(system='${String(systemId).replace(/'/g, "\\'")}' && type='1m')`,
        sort: '-created',
        fields: 'created,type,stats'
      }
    });
    return Array.isArray(body.items) ? body.items.slice().reverse() : [];
  }
}

function normalizeHistory(records) {
  return records.map(record => {
    const stats = record.stats || {};
    return {
      at: isoOf(record.created),
      cpu: number(stats.cpu),
      mem: number(stats.mp),
      disk: number(stats.dp),
      load: Array.isArray(stats.la) ? number(stats.la[0]) : 0,
      netIn: Array.isArray(stats.b) ? number(stats.b[1]) : 0,
      netOut: Array.isArray(stats.b) ? number(stats.b[0]) : 0,
      temp: maxTemp(stats.t)
    };
  }).filter(point => point.at);
}

function mapSystem(system, records) {
  const history = normalizeHistory(records);
  const last = records.length ? records[records.length - 1] : null;
  const stats = last && last.stats ? last.stats : {};
  const info = system.info && typeof system.info === 'object' ? system.info : {};
  const load = Array.isArray(stats.la) ? stats.la : Array.isArray(info.la) ? info.la : [0, 0, 0];
  const mem = Array.isArray(stats.mem) ? stats.mem : [];
  const bandwidth = Array.isArray(stats.b) ? stats.b : [];
  const services = Array.isArray(info.sv) ? info.sv : null;
  return {
    kind: 'beszel',
    id: system.id,
    name: system.name || system.id,
    host: system.host || null,
    port: system.port || null,
    status: system.status || 'unknown',
    up: system.status === 'up',
    agentVersion: info.v || null,
    updatedAt: isoOf(system.updated),
    metrics: {
      cpu: number(stats.cpu ?? info.cpu),
      mem: number(stats.mp ?? info.mp),
      disk: number(stats.dp ?? info.dp),
      load: [number(load[0]), number(load[1]), number(load[2])],
      netIn: number(bandwidth[1]),
      netOut: number(bandwidth[0]),
      uptime: number(info.u ?? stats.u),
      memTotal: number(mem[0]),
      memUsed: number(mem[1]),
      diskTotal: number(stats.d ?? info.d),
      diskUsed: number(stats.du ?? info.du),
      temperature: maxTemp(stats.t),
      perCore: Array.isArray(stats.cpus) ? stats.cpus.slice(0, 16).map(number) : [],
      services: services ? { total: number(services[0]), failed: number(services[1]) } : null,
      pendingUpdates: Array.isArray(info.pu) ? { total: number(info.pu[0]), security: number(info.pu[1]) } : null
    },
    history
  };
}

export function summarizeT3(snapshot, label = process.env.T3_DISPLAY_LABEL || 'T3 · LAPTOP') {
  const threads = snapshot && Array.isArray(snapshot.threads) ? snapshot.threads : [];
  const projects = snapshot && Array.isArray(snapshot.projects) ? snapshot.projects : [];
  const totals = snapshot && snapshot.totals ? snapshot.totals : {};
  const now = Date.now();
  const history = Array.from({ length: 30 }, (_, i) => ({
    at: new Date(now - (29 - i) * 60_000).toISOString(),
    cpu: null,
    mem: null,
    disk: null,
    load: 0,
    netIn: 0,
    netOut: 0,
    activity: 0
  }));
  for (const thread of threads) {
    const updated = Date.parse(thread.updatedAt);
    if (!Number.isFinite(updated)) continue;
    const slot = 29 - Math.floor((now - updated) / 60_000);
    if (slot < 0 || slot >= history.length) continue;
    history[slot].activity += 1 + Math.min(6, (Number(thread.itemCount) || 0) / 500);
  }
  const done = threads.filter(thread => thread.status === 'completed').length;
  const failed = threads.filter(thread => thread.status === 'failed' || thread.status === 'rolled_back').length;
  const running = threadStatusCount(threads, 'running');
  const waiting = threadStatusCount(threads, 'waiting');
  const needs = threads.filter(thread => (thread.pendingRequestCount || 0) > 0 || thread.blockedOnThreadWait || thread.status === 'waiting').length;
  const items = threads.reduce((sum, thread) => sum + (Number(thread.itemCount) || 0), 0);
  const runs = threads.reduce((sum, thread) => sum + (Number(thread.runCount) || 0), 0);
  const reachable = snapshot && Array.isArray(snapshot.environments) && snapshot.environments.some(env => env.reachable);
  const environment = snapshot && Array.isArray(snapshot.environments) ? snapshot.environments[0] : null;
  return {
    kind: 't3',
    id: 't3-laptop',
    name: label,
    host: environment && environment.label ? environment.label : 't3',
    port: null,
    status: reachable ? 'up' : 'unknown',
    up: Boolean(reachable),
    updatedAt: snapshot && snapshot.generatedAt ? snapshot.generatedAt : null,
    metrics: {
      projects: projects.length,
      threads: threads.length,
      running,
      waiting,
      needs,
      done,
      failed,
      openPRs: number(totals.openPRs),
      items,
      runs
    },
    projects: projects.slice(0, 4).map(project => ({
      id: project.id,
      title: project.title,
      active: number(project.activeCount),
      threads: number(project.threadCount)
    })),
    history
  };
}

function threadStatusCount(threads, status) {
  return threads.filter(thread => thread.status === status).length;
}

export async function getBeszelFleet({ client, t3, label, limit = 30, filter = process.env.BESZEL_SYSTEMS || '' } = {}) {
  const beszel = client || new BeszelClient();
  const t3Node = summarizeT3(t3, label);
  if (!beszel.configured) {
    return { configured: false, source: 'beszel', url: beszel.url, systems: [], t3: t3Node, error: null };
  }
  try {
    const systems = await beszel.listSystems();
    const wanted = filter.split(',').map(value => value.trim()).filter(Boolean);
    const selected = (wanted.length ? systems.filter(system => wanted.some(value => value === system.id || value === system.name)) : systems).slice(0, 6);
    const enriched = await Promise.all(selected.map(async system => {
      try {
        return mapSystem(system, await beszel.listSystemStats(system.id, limit));
      } catch (error) {
        return mapSystem(system, []);
      }
    }));
    return {
      configured: true,
      source: 'beszel',
      url: beszel.url,
      generatedAt: new Date().toISOString(),
      systems: enriched,
      t3: t3Node,
      error: null
    };
  } catch (error) {
    return {
      configured: true,
      source: 'beszel',
      url: beszel.url,
      generatedAt: new Date().toISOString(),
      systems: [],
      t3: t3Node,
      error: error.message || 'Beszel API unavailable'
    };
  }
}
