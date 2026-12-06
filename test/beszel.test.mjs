import test from 'node:test';
import assert from 'node:assert/strict';
import { BeszelClient, getBeszelFleet, summarizeT3 } from '../lib/beszel.mjs';

const now = Date.now();
const ago = ms => new Date(now - ms).toISOString();
const snapshot = {
  generatedAt: new Date(now).toISOString(),
  environments: [{ id: 'env', label: 't3code', local: true, reachable: true }],
  projects: [
    { id: 'p1', title: 'agent-display', threadCount: 2, activeCount: 1 },
    { id: 'p2', title: 'pikafish-overlay', threadCount: 1, activeCount: 0 }
  ],
  threads: [
    { threadId: 't1', projectId: 'p1', title: 'Live board', status: 'running', itemCount: 400, runCount: 4, updatedAt: ago(30_000), pendingRequestCount: 0 },
    { threadId: 't2', projectId: 'p1', title: 'Done work', status: 'completed', itemCount: 100, runCount: 2, updatedAt: ago(20 * 60_000) },
    { threadId: 't3', projectId: 'p2', title: 'Needs you', status: 'waiting', itemCount: 20, runCount: 1, updatedAt: ago(2 * 60_000), pendingRequestCount: 1 }
  ],
  totals: { projects: 2, threads: 3, running: 1, waiting: 1, needsInput: 2, openPRs: 1 }
};

const systems = [
  { id: 's1', name: 'alpha', host: '10.0.0.1', port: '45876', status: 'up', info: { v: '0.21.2', u: 90061, la: [1.2, 0.9, 0.4], sv: [52, 1], pu: [3, 0], cpu: 14.5, mp: 42, dp: 61 } },
  { id: 's2', name: 'beta', host: '10.0.0.2', port: '45876', status: 'up', info: { v: '0.21.2', u: 3600, la: [0.1, 0.2, 0.3], sv: [12, 0], pu: [0, 0], cpu: 3, mp: 20, dp: 33 } },
  { id: 's3', name: 'gamma', host: '10.0.0.3', port: '45876', status: 'down', info: { v: '0.21.2', u: 0, la: [0, 0, 0], sv: [0, 0], pu: [0, 0], cpu: 0, mp: 0, dp: 0 } }
];

function fakeFetch(calls) {
  return async (input, options = {}) => {
    const url = new URL(String(input));
    calls.push({ url: url.toString(), method: options.method || 'GET' });
    if (url.pathname.endsWith('/auth-with-password')) {
      return new Response(JSON.stringify({ token: 'token-1', record: { email: 'a@b.test' } }), { status: 200 });
    }
    if (url.pathname.endsWith('/systems/records')) {
      return new Response(JSON.stringify({ items: systems }), { status: 200 });
    }
    if (url.pathname.endsWith('/system_stats/records')) {
      const filter = url.searchParams.get('filter') || '';
      const id = (filter.match(/system='([^']+)'/) || [])[1];
      const cpu = id === 's1' ? [10, 20, 30] : id === 's2' ? [1, 2, 3] : [0, 0, 0];
      return new Response(JSON.stringify({
        items: cpu.map((value, i) => ({
          created: `2026-12-06 04:5${7 - i}:00.000Z`,
          type: '1m',
          stats: {
            cpu: value,
            mp: 40 + i,
            dp: 60,
            la: [1 + i, 1, 1],
            b: [100 + i, 500 + i],
            mem: [1000, 400, 100, 0],
            d: 100,
            du: 60,
            cpus: [value, value],
            t: { cpu: 50 + i }
          }
        }))
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'not found' }), { status: 404 });
  };
}

test('getBeszelFleet maps systems, history, uptime, and T3 summary', async () => {
  const calls = [];
  const client = new BeszelClient({ url: 'https://beszel.test', email: 'a@b.test', password: 'secret', fetchImpl: fakeFetch(calls) });
  const fleet = await getBeszelFleet({ client, t3: snapshot, limit: 3 });
  assert.equal(fleet.configured, true);
  assert.equal(fleet.error, null);
  assert.equal(fleet.systems.length, 3);
  assert.equal(fleet.systems[0].name, 'alpha');
  assert.equal(fleet.systems[0].up, true);
  assert.equal(fleet.systems[0].metrics.cpu, 10);
  assert.equal(fleet.systems[0].metrics.uptime, 90061);
  assert.equal(fleet.systems[0].metrics.services.failed, 1);
  assert.deepEqual(fleet.systems[0].metrics.load, [1, 1, 1]);
  assert.equal(fleet.systems[0].history.length, 3);
  assert.equal(fleet.systems[0].history[2].cpu, 10);
  assert.equal(fleet.systems[2].up, false);
  assert.equal(fleet.t3.kind, 't3');
  assert.equal(fleet.t3.name, 'T3 · LAPTOP');
  assert.equal(fleet.t3.metrics.running, 1);
  assert.equal(fleet.t3.metrics.needs, 1);
  assert.equal(fleet.t3.metrics.threads, 3);
  assert.equal(fleet.t3.history.length, 30);
  assert.ok(fleet.t3.history.some(point => point.activity > 0));
  assert.ok(calls.some(call => call.method === 'POST' && call.url.includes('/auth-with-password')));
});

test('getBeszelFleet can filter systems and reports unconfigured state', async () => {
  const calls = [];
  const client = new BeszelClient({ url: 'https://beszel.test', email: 'a@b.test', password: 'secret', fetchImpl: fakeFetch(calls) });
  const filtered = await getBeszelFleet({ client, t3: snapshot, filter: 'beta' });
  assert.deepEqual(filtered.systems.map(system => system.name), ['beta']);

  const off = await getBeszelFleet({ client: new BeszelClient({ fetchImpl: fakeFetch([]) }), t3: snapshot });
  assert.equal(off.configured, false);
  assert.deepEqual(off.systems, []);
  assert.equal(off.t3.metrics.projects, 2);
});

test('summarizeT3 labels the laptop node and keeps live counters', () => {
  const node = summarizeT3(snapshot, 'Laptop T3');
  assert.equal(node.name, 'Laptop T3');
  assert.equal(node.up, true);
  assert.equal(node.metrics.done, 1);
  assert.equal(node.metrics.waiting, 1);
  assert.equal(node.metrics.items, 520);
  assert.equal(node.metrics.openPRs, 1);
});


test('BeszelClient can establish a unified SSO cookie before PocketBase auth', async () => {
  const calls = [];
  const portalFetch = async (input, options = {}) => {
    const url = new URL(String(input));
    calls.push({ url: url.toString(), method: options.method || 'GET', cookie: options.headers && options.headers.cookie || '' });
    if (url.pathname === '/login') {
      return new Response(null, { status: 303, headers: { 'set-cookie': 'jiaqiz_auth=v1.test; Domain=.jiaqiz.test; Path=/; HttpOnly' } });
    }
    if (!(options.headers && options.headers.cookie && options.headers.cookie.includes('jiaqiz_auth='))) {
      return new Response(null, { status: 302, headers: { location: 'https://portal.test/login' } });
    }
    if (url.pathname.endsWith('/auth-with-password')) {
      return new Response(JSON.stringify({ token: 'token-sso' }), { status: 200 });
    }
    if (url.pathname.endsWith('/systems/records')) {
      return new Response(JSON.stringify({ items: [systems[0]] }), { status: 200 });
    }
    if (url.pathname.endsWith('/system_stats/records')) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'not found' }), { status: 404 });
  };
  const client = new BeszelClient({
    url: 'https://status.beszel.test',
    email: 'a@b.test',
    password: 'secret',
    portalUrl: 'https://portal.test/login',
    fetchImpl: portalFetch
  });
  const fleet = await getBeszelFleet({ client, t3: snapshot });
  assert.equal(fleet.error, null);
  assert.deepEqual(fleet.systems.map(system => system.name), ['alpha']);
  assert.ok(calls.some(call => call.url === 'https://portal.test/login' && call.method === 'POST'));
  assert.ok(calls.some(call => call.url.includes('/auth-with-password') && call.cookie.includes('jiaqiz_auth=')));
});
