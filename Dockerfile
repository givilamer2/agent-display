FROM node:22-alpine AS build

WORKDIR /app
COPY package.json ./
COPY scripts ./scripts
COPY src ./src
COPY vendor ./vendor
RUN node scripts/build.mjs

FROM node:22-alpine AS runtime

# procps gives the SYS theme a real process list.
RUN apk add --no-cache procps

WORKDIR /app
# The server runs unprivileged, so it listens on 8080. A Kubernetes Service
# maps its port 80 to this targetPort; the app contract at the Service level
# is unchanged.
ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

COPY package.json ./
COPY server.mjs ./
COPY lib ./lib
COPY scripts ./scripts
COPY src ./src
COPY vendor ./vendor
COPY --from=build /app/dist ./dist

USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
