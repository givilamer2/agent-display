import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { McpClient, getSnapshot, getThreadDetail } from './lib/t3.mjs';
import { getSystemSnapshot } from './lib/system.mjs';
import { BeszelClient, getBeszelFleet, summarizeT3 } from './lib/beszel.mjs';
import { isAuthorized, safeEqual } from './lib/auth.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// Secrets live outside the checkout. .env is a convenience for local runs only.
for (const envFile of [path.join(os.homedir(), '.config/agent-display/env'), path.join(HERE, '.env')]) {
  if (!existsSync(envFile)) continue;
  try { process.loadEnvFile(envFile); } catch (error) {
    console.error(`env: could not read ${envFile}: ${error.message}`);
  }
}

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const DISPLAY_TOKEN = process.env.DISPLAY_TOKEN || '';
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const OWNER_ID = process.env.DISPLAY_OWNER_ID || '';
const T3_MCP_URL = process.env.T3_MCP_URL || 'http://127.0.0.1:3773/mcp';
const T3_MCP_BEARER_TOKEN = process.env.T3_MCP_BEARER_TOKEN || '';
const DIST = path.join(HERE, 'dist/index.html');
const SNAPSHOT_TTL_MS = Number(process.env.SNAPSHOT_TTL_MS || 2500);
const BESZEL_URL = process.env.BESZEL_URL || 'https://ntnucampus.duckdns.org:9443';
const BESZEL_PUBLIC_URL = (process.env.BESZEL_PUBLIC_URL || '/beszel/').replace(/\/?$/, '/');
const BESZEL_EMAIL = process.env.BESZEL_EMAIL || '';
const BESZEL_PASSWORD = process.env.BESZEL_PASSWORD || '';
const BESZEL_PORTAL_URL = process.env.BESZEL_PORTAL_URL || '';
const BESZEL_PORTAL_PASSWORD = process.env.BESZEL_PORTAL_PASSWORD || BESZEL_PASSWORD;
const T3_DISPLAY_LABEL = process.env.T3_DISPLAY_LABEL || 'T3 · LAPTOP';
const FLEET_TTL_MS = Number(process.env.BESZEL_REFRESH_MS || 15_000);
const STATUS_FAVICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#071017"/><rect x="5" y="7" width="22" height="15" rx="3" fill="none" stroke="#49e6f5" stroke-width="1.8"/><path d="M8 14h4l2-3 3 6 2-3h5" fill="none" stroke="#49e6f5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="10" r="2" fill="#38f2a0"/><path d="M12 26h8" stroke="#49e6f5" stroke-width="1.8" stroke-linecap="round"/></svg>';

if (!DISPLAY_TOKEN) {
  console.error('agent-display: DISPLAY_TOKEN is required. Run `node scripts/init.mjs` first.');
  process.exit(1);
}
if (!T3_MCP_BEARER_TOKEN) {
  console.error('agent-display: T3_MCP_BEARER_TOKEN is required. Run `node scripts/init.mjs` first.');
  process.exit(1);
}

let html = '';
let lastSnapshotAt = null;
let snapshotCache = { at: 0, value: null };
let snapshotInflight = null;
let systemPrevious = null;
let systemCache = { at: 0, value: null };
let fleetCache = { at: 0, value: null };
let fleetInflight = null;

const client = new McpClient({ url: T3_MCP_URL, token: T3_MCP_BEARER_TOKEN, timeoutMs: 10_000 });
const beszel = new BeszelClient({
  url: BESZEL_URL,
  email: BESZEL_EMAIL,
  password: BESZEL_PASSWORD,
  portalUrl: BESZEL_PORTAL_URL,
  portalPassword: BESZEL_PORTAL_PASSWORD
});

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function ensureBuild() {
  if (!existsSync(DIST) || process.env.REBUILD === '1') {
    const { build } = await import('./scripts/build.mjs');
    const result = await build();
    log(`built ${path.relative(HERE, result.out)} (${(result.bytes / 1024).toFixed(0)} KiB)`);
  }
  html = await readFile(DIST, 'utf8');
  // The image is built once, but the Beszel route can differ per deployment.
  // Keep the iframe pointed at this environment's hub.
  html = html.replace(
    /(<iframe id="beszel-frame" data-src=")[^"]*(")/,
    (_, open, close) => open + BESZEL_PUBLIC_URL + close
  );
}

function commonHeaders(extra = {}) {
  return {
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    // The original agent-display themes need inline scripts, eval in WebGL
    // shaders, Google Fonts and jsDelivr. Telegram opens this page in an iframe
    // on web clients, so frame-ancestors must allow Telegram origins.
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval' https: data: blob:; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://telegram.org; base-uri 'self'; object-src 'none'",
    ...extra
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, commonHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  }));
  res.end(body);
}

function sendText(res, status, body) {
  res.writeHead(status, commonHeaders({
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  }));
  res.end(body);
}

function sendHtml(res, cookie) {
  const headers = commonHeaders({
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html)
  });
  if (cookie) headers['Set-Cookie'] = cookie;
  res.writeHead(200, headers);
  res.end(html);
}

function cookieFor(req) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket.encrypted);
  return `display_token=${encodeURIComponent(DISPLAY_TOKEN)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? '; Secure' : ''}`;
}

function validPathToken(url) {
  const match = url.pathname.match(/^\/d\/([^/]+)\/?$/);
  if (!match) return { matched: false, valid: false };
  let token = match[1];
  try { token = decodeURIComponent(token); } catch { /* keep raw */ }
  return { matched: true, valid: safeEqual(token, DISPLAY_TOKEN) };
}

async function snapshot() {
  if (snapshotCache.value && Date.now() - snapshotCache.at < SNAPSHOT_TTL_MS) return snapshotCache.value;
  if (snapshotInflight) return snapshotInflight;
  snapshotInflight = (async () => {
    const value = await getSnapshot({ client });
    snapshotCache = { at: Date.now(), value };
    lastSnapshotAt = value.generatedAt;
    return value;
  })().finally(() => { snapshotInflight = null; });
  return snapshotInflight;
}

async function systemSnapshot() {
  if (systemCache.value && systemCache.value.cpu.usage !== null && Date.now() - systemCache.at < 1000) return systemCache.value;
  const result = await getSystemSnapshot({ previous: systemPrevious, lastSnapshotAt });
  systemPrevious = result.previous;
  systemCache = { at: Date.now(), value: result.snapshot };
  return result.snapshot;
}

function fleetPending(snapshot) {
  return {
    configured: beszel.configured,
    source: 'beszel',
    url: beszel.url,
    generatedAt: new Date().toISOString(),
    systems: [],
    t3: summarizeT3(snapshot, T3_DISPLAY_LABEL),
    pending: true,
    error: null
  };
}

function ensureFleet(snapshot) {
  if (fleetInflight) return fleetInflight;
  fleetInflight = getBeszelFleet({ client: beszel, t3: snapshot, label: T3_DISPLAY_LABEL })
    .then(value => {
      fleetCache = { at: Date.now(), value };
      return value;
    })
    .catch(error => {
      const value = fleetPending(snapshot);
      value.error = error.message || 'Beszel API unavailable';
      fleetCache = { at: Date.now(), value };
      return value;
    })
    .finally(() => { fleetInflight = null; });
  return fleetInflight;
}

async function fleetSnapshot(snapshot, { wait = true } = {}) {
  let value = fleetCache.value && Date.now() - fleetCache.at < FLEET_TTL_MS ? fleetCache.value : null;
  if (!value) {
    if (!wait) {
      ensureFleet(snapshot);
      value = fleetCache.value || fleetPending(snapshot);
    } else {
      value = await ensureFleet(snapshot);
    }
  }
  return Object.assign({}, value, { t3: summarizeT3(snapshot, T3_DISPLAY_LABEL) });
}

function safeId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 240 && !/[\u0000-\u001f]/.test(value);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try { url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`); } catch {
    sendText(res, 400, 'bad request');
    return;
  }

  const safePath = url.pathname.replace(/^\/d\/[^/]+/, '/d/<redacted>');
  const finish = () => {
    const ms = Date.now() - started;
    if (ms > 1000 || res.statusCode >= 400) log(`${req.method} ${safePath} ${res.statusCode} ${ms}ms`);
  };
  res.on('finish', finish);

  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'method not allowed');
      return;
    }

    if (url.pathname === '/health' || url.pathname === '/healthz') {
      sendJson(res, 200, {
        ok: true,
        service: 'agent-display',
        uptimeSeconds: Math.round(process.uptime()),
        lastSnapshotAt,
        environments: 'configured',
        beszel: beszel.configured ? 'configured' : 'disabled'
      });
      return;
    }

    if (url.pathname === '/robots.txt') {
      sendText(res, 200, 'User-agent: *\nDisallow: /\n');
      return;
    }

    if (url.pathname === '/favicon.ico') {
      res.writeHead(204, commonHeaders());
      res.end();
      return;
    }

    if (url.pathname === '/favicon.svg') {
      res.writeHead(200, commonHeaders({
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
        'Content-Length': Buffer.byteLength(STATUS_FAVICON)
      }));
      res.end(STATUS_FAVICON);
      return;
    }

    if (url.pathname === '/manifest.webmanifest') {
      sendJson(res, 200, {
        name: 'Status',
        short_name: 'Status',
        start_url: '/#beszel',
        display: 'standalone',
        background_color: '#04070a',
        theme_color: '#04070a',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
      });
      return;
    }

    if (url.pathname === '/api/snapshot') {
      if (!isAuthorized({ req, url, displayToken: DISPLAY_TOKEN, telegramBotToken: TELEGRAM_BOT_TOKEN, ownerId: OWNER_ID })) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendJson(res, 401, { error: 'pairing required' });
        return;
      }
      const value = await snapshot();
      const fleet = await fleetSnapshot(value, { wait: false });
      sendJson(res, 200, Object.assign({}, value, { fleet }));
      return;
    }

    if (url.pathname === '/api/system') {
      if (!isAuthorized({ req, url, displayToken: DISPLAY_TOKEN, telegramBotToken: TELEGRAM_BOT_TOKEN, ownerId: OWNER_ID })) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendJson(res, 401, { error: 'pairing required' });
        return;
      }
      sendJson(res, 200, await systemSnapshot());
      return;
    }

    if (url.pathname === '/api/fleet') {
      if (!isAuthorized({ req, url, displayToken: DISPLAY_TOKEN, telegramBotToken: TELEGRAM_BOT_TOKEN, ownerId: OWNER_ID })) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendJson(res, 401, { error: 'pairing required' });
        return;
      }
      const value = await snapshot();
      sendJson(res, 200, await fleetSnapshot(value));
      return;
    }

    if (url.pathname === '/api/thread') {
      if (!isAuthorized({ req, url, displayToken: DISPLAY_TOKEN, telegramBotToken: TELEGRAM_BOT_TOKEN, ownerId: OWNER_ID })) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        sendJson(res, 401, { error: 'pairing required' });
        return;
      }
      const threadId = url.searchParams.get('threadId');
      const environmentId = url.searchParams.get('environmentId') || null;
      if (!safeId(threadId) || (environmentId && !safeId(environmentId))) {
        sendJson(res, 400, { error: 'threadId is required' });
        return;
      }
      const detail = await getThreadDetail({
        client,
        environmentId,
        threadId,
        limit: Math.min(20, Math.max(1, Number(url.searchParams.get('limit')) || 8)),
        maxChars: 1600
      });
      sendJson(res, 200, detail);
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'not found' });
      return;
    }

    const pathToken = validPathToken(url);
    if (pathToken.matched) {
      if (!pathToken.valid) {
        // Do not reveal whether a guessed path is close.
        sendText(res, 404, 'not found');
        return;
      }
      sendHtml(res, cookieFor(req));
      return;
    }

    if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/app' || url.pathname === '/app/') {
      // The HTML itself is not secret; the API is. A visitor without a token
      // sees the pairing panel, not data.
      const queryToken = url.searchParams.get('token');
      const setCookie = queryToken && safeEqual(queryToken, DISPLAY_TOKEN) ? cookieFor(req) : undefined;
      sendHtml(res, setCookie);
      return;
    }

    sendText(res, 404, 'not found');
  } catch (error) {
    const message = error && error.message ? error.message : 'unknown error';
    log(`error ${req.method} ${safePath}: ${message}`);
    if (!res.headersSent) sendJson(res, 502, { error: 'T3 query failed', detail: message.slice(0, 500) });
    else res.end();
  }
});

await ensureBuild();
server.listen(PORT, HOST, () => {
  log(`agent-display listening on http://${HOST}:${PORT}`);
  log(`T3 MCP ${T3_MCP_URL}`);
  log(`auth: board token${TELEGRAM_BOT_TOKEN && OWNER_ID ? ' + Telegram initData' : ''}`);
  if (TELEGRAM_BOT_TOKEN && !OWNER_ID) {
    log('warning: TELEGRAM_BOT_TOKEN is set without DISPLAY_OWNER_ID; Telegram initData auth is disabled');
  }
  log(`pair path: /d/<DISPLAY_TOKEN>/#ops (token not logged)`);
});

function shutdown(signal) {
  log(`${signal}: stopping`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
