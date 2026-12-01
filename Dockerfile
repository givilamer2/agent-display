# Build the static app.
FROM oven/bun:1.4.5 AS build

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
RUN bun run build

# Serve it. The same nginx contract as every other app: static SPA on :80,
# GET /healthz for probes, /api and /ws left to the reverse proxy.
FROM nginx:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
