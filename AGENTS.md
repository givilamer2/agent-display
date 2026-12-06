# AGENTS — agent-display

This file is the entry point for agents. [`agent.md`](./agent.md) is the
authoritative rulebook for this repository and is **not** replaced by anything
here.

## Orientation (read before grepping)

1. Read [`graphify-out/GRAPH_REPORT.md`](./graphify-out/GRAPH_REPORT.md) —
   architecture map, communities and god nodes — before searching the tree.
2. Ask the graph structural questions instead of grepping blind:

   ```bash
   graphify query "how does the board read T3 MCP data and host telemetry?"
   graphify explain "McpClient"
   graphify callers getSystemSnapshot
   ```

   Install with `uv tool install graphifyy` if it is missing.
3. Only then use `rg`/read on the specific files the graph points at. The core
   abstractions are `mountNeural()`, `McpClient`, `BeszelClient` and
   `getSystemSnapshot()`.

## Repo rules and definition of done

Follow [`agent.md`](./agent.md) for every non-negotiable: the board stays
read-only, secrets live outside the repo and the image, image tags are
immutable full SHAs, publishing is main-only, and `vendor/agent-display/` is
never edited in place.

Definition of done from `agent.md`: `npm test` and `node scripts/build.mjs`
pass, `GET /healthz` answers 200, and the workflow published the image for the
merged SHA.

## Graphify

- `graphify-out/` is generated. Never hand-edit `graph.json`,
  `GRAPH_REPORT.md`, `graph.html` or `manifest.json`.
- [`.github/workflows/graphify.yml`](./.github/workflows/graphify.yml)
  refreshes the graph on every push to `main` and commits
  `chore(graphify): refresh knowledge graph [graphify-auto] [skip ci]`.
- Locally run `graphify update . --force` (local AST extraction, no API tokens).
- Only the four tracked outputs are committed; `graphify-out/cache/` and
  `graphify-out/.graphify_*` are ignored.

## Fleet context

This repo is one of several in the `givilamer2` fleet. For cross-host fleet
topology and live state, run `fleet-context` or consult `givilamer2/platform`
(private).
