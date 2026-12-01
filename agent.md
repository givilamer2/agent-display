# agent.md

Rules for agents working in this repository.

## What this repo is

One small app. It builds a static, `linux/arm64` image and publishes it to GHCR.
It does **not** provision infrastructure, hold runtime secrets, or deploy
anything.

## Non-negotiables

1. **Deployment stays in `givilamer2/oracle-vm`.** Do not add SSH, `kubectl`,
   deploy workflows, Terraform, or cloud credentials here.
2. **Immutable tags.** The only production tag is the full 40-character commit
   SHA. Never introduce `latest`, `main`, dates, or version ranges.
3. **Main-only publishing.** Work on a branch, merge to `main`; the push to
   `main` is the release. `t3`-style long-lived branches are not used here.
4. **Keep the image contract**: port 80, SPA fallback, `GET /healthz` → 200,
   `/api` and `/ws` reserved for the reverse proxy.
5. **No runtime secrets in the repo.** Public build-time values only; anything
   secret is created on the VM by `oracle-vm/bootstrap/`.

## Definition of done

- `bun run lint` and `bun run build` pass;
- the workflow published `ghcr.io/<owner>/<repo>:<full-sha>`;
- `oracle-vm` references that exact SHA (or its Image Updater entry is added);
- the app answers `200` on `/` and `/healthz` after Argo CD syncs.
