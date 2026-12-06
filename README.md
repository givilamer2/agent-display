# t3-display — T3 tactical board

One app: the Beszel fleet-status landing page plus a read-only T3 Code
visualiser with eight live pages. This repository is the standalone home of the
board; it has no runtime dependencies beyond Node 22.

- **Image:** `ghcr.io/givilamer2/agent-display:<full-commit-sha>`, built for
  `linux/arm64` on pushes to `main`. Immutable tags, never `latest`.
- **Contract:** the container runs unprivileged and listens on **8080**; a
  Service maps port 80 to it. `GET /healthz` (and `/health`) answers 200.
- **Where it runs:** on the T3 host, as the `agent-display` user service, because
  it reads `127.0.0.1:3773/mcp` and that host's own telemetry. Cluster manifests,
  if it ever moves, belong in
  [`givilamer2/oracle-vm`](https://github.com/givilamer2/oracle-vm).

The [agent-display](https://github.com/cyberdaddyleo/agent-display) shell with
**eight live pages**. The upstream animation themes are re-enabled and fed from
T3; NEURAL and HQ keep their original scenes with read-only T3 overlays:

- **OPS** — paper engineering dispatch: live threads become tasks, projects
  become workflows, and the flywheel reviews real pending work.
- **NEURAL** — the original upstream neural ring, patched with real T3 projects,
  threads, statuses, and feed data.
- **FACTORY** — the 3D robot foundry: live projects are assembled as vehicles
  and T3 threads become their sub-assemblies.
- **NEBULA** — the star-cloud crawler: it reviews a live T3 thread word by word
  while the 12 clusters map real projects.
- **FORGE** — the black-hole forge: live projects collapse into jobs and T3
  threads become forged parts and deliveries.
- **WORKS** — heaven works: eight looms weave live project threads into a
  model, with live delivery and silk meters.
- **ION** — the ion circuit: live threads run through six decision stages as
  colour-coded circuits.
- **HQ** — the original 3D headquarters office scene, with its demo HUD hidden
  and replaced by a live T3 projects/threads overlay.

The board is designed to run on the T3 VM and be opened as a **Telegram Mini
App**. All eight pages are in the picker and navigation rotation.

The board lands on **SYSTEM · BESZEL** (the live status hub embedded from
`/beszel/` on the same origin). `T` cycles
`BESZEL → OPS → NEURAL → FACTORY → NEBULA → FORGE → WORKS → ION → HQ → BESZEL`.
Direct hashes are `#beszel`, `#ops`, `#neural`, `#factory`, `#nebula`,
`#forge`, `#works`, `#ion`, and `#hq`.

## Navigation

- Use the **NEXT** button at the top right to move to the next page.
- On desktop, press **T** or use the NEXT button.
- Press **B** anywhere, or click the floating **BESZEL · B** button, to return
  to the status landing page from any visualiser page. The same button reads
  **T3 BOARD · T** while Beszel is visible.
- The theme picker also lists **SYSTEM · BESZEL**, so the landing page is part
  of the normal cycle.
- **PROCESSES · P** opens the board-host process drawer. Beszel itself has no
  process-list API, so the drawer uses the board's `/api/system` sample of
  `/proc`, `ps` and user services. It covers the local board host, not the
  remote Beszel VMs.
- HQ is mobile-first. The original 1920-wide animation boards scale for narrow
  screens; OPS also has a FIT / DESKTOP control with native panning.

## What NEURAL shows

| Area | Source |
| --- | --- |
| Ring projects | `t3_project_list`, project nodes (up to the free cluster slots) |
| Ring threads | `t3_thread_list`, real title/status/progress satellites |
| Centre | The live environment label and total thread count |
| Status ring | Real running / waiting / done / failed / project / thread counts |
| Left column | Real project and thread rows with status and progress |
| Activity heatmap | Real project/thread load over the last 30 seconds |
| Live feed | The most recently updated real T3 threads |
| Pulse sparkline | Live signal rate over the last 60 seconds |
| Crawler | The patrol probe scans real clusters; scan, thread, running, and needs-you counts |
| Needs you | Pending requests and waiting threads (crawler row) |
| Hover/tap detail | Real title, status, project, linked nodes, and progress |

## Live activity feed

The board reads recent **activity**, not just thread titles. For up to six
active threads it fetches `t3_thread_read` in `activity` mode and includes
reasoning steps, commands and their first output line, file changes, tool
calls, errors, replies, briefs and todo lists in `GET /api/snapshot`.

The read is incremental: each thread keeps an `afterPosition` cursor and a
short cache, so a refresh only asks for new items. The first snapshot takes
about a second; cached snapshots are served in milliseconds. The code,
terminal, event-stream and crawler panels across the animation themes render
those real lines instead of the upstream sample scripts. Beszel is the first
surface on every load; the picker, NEXT and B/T still switch surfaces.

The original upstream **NEURAL RING** (WebGL / three.js) is kept and patched
rather than replaced. Its simulated task engine is disabled; a read-only
adapter feeds it `GET /api/snapshot` every 6 seconds. The other animation
themes share the same snapshot bridge, `src/t3-live-core.js`, and each keeps its
own motion while replacing names, counts, queues and statuses with T3 data. The right column keeps
the original activity heatmap, feed, crawler panel, and pulse sparkline; their
values come from live project/thread load and signal flow. A running session
lights up as a pulse travels from the T3 core to the session, then onward to the
session's project. One-finger drag pans, pinch or the `+`/`−` buttons zoom, the
mouse wheel zooms on desktop, and the NEXT button switches pages. All labels and statuses are English.

## What HQ shows

| Area | Source |
| --- | --- |
| Office scene | The original HQ 3D headquarters from `agent-display` |
| Bottom metrics | Real completed / running / needs-you / thread totals |
| Project chips | `t3_project_list`, with real thread and active counts |
| NOW line | The highest-priority real running or waiting T3 thread |
| Data refresh | `GET /api/snapshot` every ~6 seconds |
| Controls | One-finger drag to pan, two-finger pinch to zoom and twist to rotate, mouse drag to orbit, Shift+drag to pan, wheel to zoom, `+` / `−` to zoom, NEXT to change pages |
| Worker tap | Opens the HQ staff info card; it does not move the camera. The office staff are scene characters, not T3 threads. |
| Room tap | Department rooms are decorative: no selection, camera move, or navigation. The automatic tour still visits departments and animates normally. |

HQ keeps the original office scene and hides the demo HUD, labels, task modals,
and sample numbers. A compact English overlay supplies the live T3 data. The
animated people and office props are decorative; every number and label shown
in the overlay comes from T3.

## Architecture

```text
Telegram Mini App
      │  HTTPS
      ▼
Cloudflare quick tunnel (or a named tunnel / your own domain)
      │  http://127.0.0.1:8787
      ▼
server.mjs ──► lib/t3.mjs ──► T3 MCP 127.0.0.1:3773/mcp
      │        └── lib/beszel.mjs ──► Beszel PocketBase API
      │                                             │
      └── serves dist/index.html                    └── T3 environments + 3 monitored VMs
                 │
                 └── iframe ──► /beszel/ (Beszel landing, same origin)
```

- `server.mjs` serves the patched `agent-display` page, `/api/snapshot`,
  `/api/thread`, `/api/system`, and `/api/fleet`. `/api/snapshot` also carries
  the cached fleet object.
- The landing iframe serves Beszel from the same origin under `/beszel/`.
  Caddy strips that prefix and the portal supplies the read-only viewer (or
  the signed-in admin email); `B`/`T`/`P` pressed inside the frame are posted
  to the parent shell.
- The Beszel frame loads only after the board shell paints. T3 MCP snapshots
  start only when a visualiser surface is shown and pause on the Beszel
  landing, so the two apps no longer compete on a cold load.
- `lib/t3.mjs` speaks MCP over HTTP with a scoped **read-only** bearer token.
- `lib/system.mjs` samples `/proc`, `statfs`, `ps`, and user services.
- `scripts/tunnel.mjs` starts cloudflared, records the public URL, and can set
  the Telegram bot menu button.
- The page is token-gated: the public URL contains a 32-byte board token in the
  path, and the API also accepts a valid Telegram `initData` signature when a
  bot token is configured.

## Quick start (on the T3 VM)

```bash
node scripts/init.mjs          # OAuth read-only token + board token, mode 600
node server.mjs                # foreground test on 127.0.0.1:8787
```

In another shell:

```bash
node scripts/tunnel.mjs        # prints the public base URL, writes state
cat ~/.local/state/agent-display/public-url.json
```

`public-url.json` contains:

```json
{
  "baseUrl": "https://….trycloudflare.com",
  "pairUrl": "https://….trycloudflare.com/d/<token>/#ops",
  "mode": "quick"
}
```

`pairUrl` is the URL to give to Telegram. It contains the board token; treat it
as a password. It opens on the OPS surface; press `T` or use NEXT to move through the series.

### Run as user services

```bash
bash scripts/install-service.sh
systemctl --user status agent-display agent-display-tunnel
systemctl --user list-timers agent-display-refresh.timer
journalctl --user -u agent-display -u agent-display-tunnel -f
```

The installer uses the existing `~/.config/agent-display/env`, starts the board
on `127.0.0.1:8787`, and starts a quick tunnel. User services are enabled for
`givilamer2`; linger is already on.

## Add it to the Telegram bot

### Option A — BotFather (no bot token leaves the Telegram VM)

1. Open `@BotFather` → `/mybots` → your bot.
2. **Bot Settings → Configure Mini App → Enable Mini App**.
3. Set the URL to the `pairUrl` from `public-url.json`.
4. Open the bot menu. The Mini App button opens the OPS board.

You can also use **Bot Settings → Configure menu button** for a custom label.

### Option B — automatic menu button

Put the bot token in the protected env file:

```sh
TELEGRAM_BOT_TOKEN='…'
# optional, locks initData to one Telegram user
DISPLAY_OWNER_ID='123456789'
MENU_TEXT='T3 Board'
```

Then restart the tunnel:

```bash
systemctl --user restart agent-display-tunnel
```

`scripts/tunnel.mjs` runs whenever the public URL changes. With
`DISPLAY_OWNER_ID` set it installs a **per-chat** `web_app` menu button and keeps
a persistent **Open T3 Board** message updated with the current URL. The
assistant's global commands menu can reset the default button, but the per-chat
button and the message survive that. Without `DISPLAY_OWNER_ID` it sets the
global button instead.

This duplicates the bot token on the T3 VM; keep the env file at mode `600`.
Option A avoids the duplication. `DISPLAY_OWNER_ID` is also required for
Telegram `initData`; without it, initData auth is disabled.

## "All environments"

T3 only exposes environments that this machine has **linked to itself**:

```bash
t3 environment list --json
```

At the time of writing that list is empty, so the board shows only the local
`t3code` environment. To add another machine:

```bash
# on the other machine
t3 pair

# on this machine
t3 environment link <url> --pairing-code <code> --access read-only
```

After that, `t3 environment list` has the remote environment and the board
includes it automatically on the next poll. Linking in the other direction
(other machine → this VM) does not make that machine visible here.

## Configuration

`~/.config/agent-display/env` (created by `scripts/init.mjs`):

| Key | Purpose |
| --- | --- |
| `DISPLAY_TOKEN` | 64-hex board token used in `/d/<token>/` and the API |
| `T3_MCP_URL` | Default `http://127.0.0.1:3773/mcp` |
| `T3_MCP_CLIENT_ID` | OAuth client registered with T3; reused for refreshes |
| `T3_MCP_BEARER_TOKEN` | OAuth `orchestration:read` session, 30 days; refreshed by timer |
| `PORT` | Default `8787`; the server binds `127.0.0.1` by default |
| `HOST` | Set `0.0.0.0` only if you really need LAN access |
| `TELEGRAM_BOT_TOKEN` | Optional; enables automatic menu button and initData |
| `DISPLAY_OWNER_ID` | Optional; restricts initData to one Telegram user |
| `MENU_TEXT` | Optional menu button label |
| `TUNNEL_TOKEN` | Optional named Cloudflare tunnel token |
| `PUBLIC_URL` | Required with a named tunnel, e.g. `https://board.example.com` |
| `SNAPSHOT_TTL_MS` | Server-side snapshot cache; default `2500` |
| `BESZEL_URL` | Beszel hub URL used by the server API client |
| `BESZEL_PUBLIC_URL` | Beszel URL shown in the landing iframe; default `/beszel/` |
| `BESZEL_PORTAL_URL` | Optional unified-SSO login URL, e.g. `https://jiaqiz.duckdns.org/login` |
| `BESZEL_PORTAL_PASSWORD` | Optional portal password; defaults to `BESZEL_PASSWORD` |
| `BESZEL_EMAIL` | Beszel account email, used only by the server |
| `BESZEL_PASSWORD` | Beszel account password, used only by the server |
| `BESZEL_SYSTEMS` | Optional comma list of Beszel system IDs or names to show |
| `BESZEL_REFRESH_MS` | Fleet cache TTL; default `15000` |
| `T3_DISPLAY_LABEL` | Fleet label for the T3 node; default `T3 · LAPTOP` |
| `T3_MCP_TOKEN_EXPIRES_AT` | Set by `init.mjs`; the refresh timer checks it |

For a stable URL, create a named Cloudflare tunnel, point it at
`http://127.0.0.1:8787`, set `TUNNEL_TOKEN` and `PUBLIC_URL`, then restart
`agent-display-tunnel`. A quick tunnel is fine for a personal demo but has no
uptime guarantee and gets a new hostname on restart. Cloudflare Tunnel is used
because this VM has no inbound 80/443 listener and the GCP firewall is not
managed by the service account.

## Security

- The Beszel email/password and the unified-portal session cookie stay in server memory only; the credentials live in `~/.config/agent-display/env` (mode 600) and are never sent to the browser. The fleet data is behind the same board token as the rest of the API.
- The T3 token is an OAuth session scoped to `orchestration:read` and expires after 30 days. The `agent-display-refresh.timer` runs `init.mjs --refresh` daily and replaces it when less than 7 days remain.
- The board token is a 32-byte random value, sent in the URL path. The page
  stores it only in the browser and the API accepts it as a bearer token or an
  HttpOnly cookie.
- Telegram `initData` validation is implemented (`X-Telegram-Init-Data`) and
  requires **both** `TELEGRAM_BOT_TOKEN` and `DISPLAY_OWNER_ID`; without the
  owner id it stays disabled.
- The quick tunnel itself is public; the token path is the access control.
  Cloudflare can see the traffic. For a stronger setup, use a named tunnel with
  Cloudflare Access, or keep the board on a private tunnel/VPN.
- Rotate with `node scripts/init.mjs --force`; it restarts the board and tunnel
  and prints a new board token. Update the BotFather/menu URL. Revoke the old
  OAuth client in T3 **Settings → Sharing & access → Authorized clients** (it is
  named `T3 Tactical Board`), or revoke the session shown by `t3 auth session list`.
- The CSP allows the upstream themes' Google Fonts, jsDelivr three.js, inline
  scripts, and WebGL eval. Remove those themes if you need a tighter policy.

## Development

```bash
npm test                     # auth, MCP client, system parsers, snapshot mapping, build
npm run refresh              # check/refresh the OAuth token now
node scripts/build.mjs       # writes dist/index.html
REBUILD=1 node server.mjs
```

The vendor page is not edited in place. `scripts/build.mjs` injects:

- the original `<div id="host-neural">`, `<template id="tpl-neural">`, and
  `mountNeural` are replaced with the patched NEURAL source
- the eight picker cards; the original NEURAL and HQ cards are relabelled and re-enabled
- the real-data adapter is inserted inside `mountNeural`
- `src/hq-live.js` hides the HQ demo HUD and injects the live office overlay
- the shared `src/t3-live-core.js` bridge and the per-theme live adapters
- the Telegram WebApp script and a no-referrer meta tag

The NEURAL theme lives in
`src/neural-original.template.html` and `src/neural-original.code.js` (the
upstream template/mount, retained and patched), with the real-data bridge in
`src/neural-live-adapter.js`. The HQ live overlay is in `src/hq-live.js`.

## Token refresh

The OAuth access token is valid for 30 days. `agent-display-refresh.timer`
runs daily; `init.mjs --refresh` verifies the current token against MCP and only
requests a new one when it is invalid or within 7 days of expiry. The refresh is
local and non-interactive: it creates a short-lived `t3 auth pairing` code,
approves the registered OAuth client at `read-only`, exchanges the code,
revokes the previous OAuth session, and then restarts `agent-display.service` if
the token changed.

## Limitations

- The original animation themes (OPS, FACTORY, NEBULA, FORGE, WORKS, and ION)
  keep their decorative motion. Their labels and counters are
  driven by the T3 snapshot, and progress between polls is extrapolated.
- NEURAL and the HQ data overlay are the real pages. The HQ office people/props
  are decorative animation, not real T3 agents.
- The board reads at most 300 threads per environment per poll and only asks for
  pending/queue counts on up to 20 active threads.
- Message previews are limited to the latest 8 items and 1,600 characters each.
- The board does not show token usage or billing; T3's MCP surface does not
  expose those here.
- A quick tunnel hostname changes when the process restarts. If `TELEGRAM_BOT_TOKEN`
  is configured, the menu button follows the new URL automatically; otherwise
  update BotFather manually.

## License

The vendored `agent-display` code is PolyForm Noncommercial 1.0.0. See
`vendor/agent-display/LICENSE` and `vendor/agent-display/SOURCE.md`. Keep the
original copyright notice if you redistribute it.
