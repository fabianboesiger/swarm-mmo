# Stage 1: Build the SpacetimeDB WASM module and generate TypeScript bindings
FROM rust:slim AS server-build
RUN rustup target add wasm32-unknown-unknown
# The installer always installs the latest CLI, so the version is pinned in a second step.
RUN apt-get update && apt-get install -y curl ca-certificates && \
    curl -fsSL https://install.spacetimedb.com | sh -s -- -y && \
    /root/.local/bin/spacetime version install 2.8.3 && \
    /root/.local/bin/spacetime version use 2.8.3 && \
    apt-get remove -y curl && rm -rf /var/lib/apt/lists/*
ENV PATH="/root/.local/bin:$PATH"
ENV SPACETIMEDB_NIX_BUILD_GIT_COMMIT="docker-build"
WORKDIR /app
COPY server/spacetimedb/ .
RUN spacetime build
RUN spacetime generate --lang typescript --out-dir /generated --module-path /app

# Stage 2: Build the frontend (uses bindings generated from the WASM module)
FROM node:22-slim AS client-build
WORKDIR /app
ARG VITE_SPACETIMEDB_URL
ARG VITE_MODULE_NAME
ENV VITE_SPACETIMEDB_URL=$VITE_SPACETIMEDB_URL
ENV VITE_MODULE_NAME=$VITE_MODULE_NAME
COPY client/package*.json ./
RUN npm ci
COPY client/ .
COPY --from=server-build /generated ./src/generated
RUN npm run build

# Stage 3: Production runtime
FROM node:22-slim
WORKDIR /app

# Copy spacetime CLI from build stage (launcher + actual binary)
COPY --from=server-build /root/.local/bin/spacetime /root/.local/bin/spacetime
COPY --from=server-build /root/.local/share/spacetime /root/.local/share/spacetime
ENV PATH="/root/.local/bin:$PATH"

# Node dependencies. Runtime only: the server arrives pre-bundled, so nothing here
# compiles or transpiles TypeScript.
COPY client/package*.json ./
RUN npm ci --omit=dev

# Frontend build output
COPY --from=client-build /app/dist ./dist

# The server, bundled from server.ts and everything it imports by
# client/vite.config.server.ts. One file, so there is no list of source modules to keep in
# step with the import graph — the bundler resolves it. Deps stay external and come from
# npm ci above. Landing, /wiki, /leaderboard and the 404 page are all inside it.
# Sits at /app/server.js so `import.meta.url` resolves .env the same way it always has.
COPY --from=client-build /app/dist-server/server.js ./server.js
COPY --from=client-build /app/dist-server/server.js.map ./server.js.map

# Pre-built WASM module
COPY --from=server-build /app/target/wasm32-unknown-unknown/release/server.wasm ./module.wasm

# Entrypoint script, and the minter it uses for the service token
COPY client/scripts/mint-service-token.mjs ./mint-service-token.mjs
COPY entrypoint.sh ./
RUN chmod +x entrypoint.sh

EXPOSE 8080
ENTRYPOINT ["./entrypoint.sh"]
