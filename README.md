# App

A small app: Vite + TypeScript, built into a static nginx image and deployed from
[`givilamer2/oracle-vm`](https://github.com/givilamer2/oracle-vm).

Created from [`givilamer2/app-template`](https://github.com/givilamer2/app-template).

## Local development

```bash
bun install
bun run dev      # http://localhost:5173
bun run lint     # tsc --noEmit
bun run build    # static build in dist/
```

## Image contract

Every app in this fleet follows the same contract, so the proxy and the probes
never need per-app special cases:

- listens on container port **80**;
- serves an SPA at `/` with history fallback;
- answers `GET /healthz` with `200 ok`;
- leaves `/api/*` and `/ws*` to the reverse proxy.

`docker/nginx.conf` implements it; `Dockerfile` builds `linux/arm64`.

## Publishing

`.github/workflows/publish.yml` runs on pushes to `main` (and manual dispatch):

1. install, type-check, build;
2. build and push `ghcr.io/<owner>/<repo>:<full-commit-sha>`.

The tag is the **full 40-character commit SHA**, immutable, never `latest`.
That is the whole release model: the SHA in `oracle-vm` identifies the code.

## Deploying

Deployment does not live here. In `oracle-vm`:

1. add the manifests under `apps/<name>/` and an Application in
   `clusters/prod/apps/`;
2. set the image to `ghcr.io/<owner>/<repo>:<full-sha>`;
3. optional auto-update: add the image to
   `bootstrap/image-updater/image-updater.yaml` (see that repo's README).

## Rename this app

The image name comes from the GitHub repository, so only the app's own labels
need changing:

- `package.json` → `name`
- `index.html` → `<title>`
- `src/main.ts` → visible copy
