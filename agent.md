# agent.md

Rules for agents working in this repository.

## What this repo is

The T3 tactical board (`agent-display`): a Node 22 server with no runtime
dependencies that serves one built page and reads T3 MCP data plus host
telemetry. It builds one `linux/arm64` image and publishes it to GHCR.

## Non-negotiables

1. **Read-only.** The board never sends messages, approves requests, answers
   prompts, or changes T3 or Beszel settings. Keep it that way.
2. **Secrets stay outside the repo and the image.** The T3 MCP bearer token,
   the board token, the Beszel API credentials, and the Telegram bot token live
   in `~/.config/agent-display/env` (mode 600). The container only reads them
   from its environment.
3. **Immutable tags.** Production is
   `ghcr.io/givilamer2/agent-display:<full-40-char-sha>`. Never `latest`, never
   reuse a tag.
4. **Main-only publishing.** Work on a branch, merge to `main`; that push is the
   release.
5. **Do not edit `vendor/agent-display/` in place.** It is the upstream page
   under PolyForm Noncommercial 1.0.0; changes go in `src/` and
   `scripts/build.mjs`, and `SOURCE.md` / `LICENSE` stay intact.
6. **Deployment lives in `givilamer2/oracle-vm`** if the board ever moves to
   k3s. Today it runs on the T3 host as the `agent-display` user service,
   because it reads `127.0.0.1:3773/mcp` and that host's own telemetry.

## Definition of done

- `npm test` and `node scripts/build.mjs` pass;
- `GET /healthz` answers 200;
- the workflow published the image for the merged SHA;
- if the running host was updated: `systemctl --user restart agent-display`
  and the pair URL still opens.
