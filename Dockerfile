# Airin — one container: API, web dashboard, automation + task workers
# Build & run: ./scripts/docker-build-run.sh

# Keep image references literal so Dependabot can update all three pins.
# Use patch-version tags so new Bun patches produce version updates.
# Verify each proposed multi-arch digest with: docker buildx imagetools inspect <image>

# --- Build architecture-independent web and JavaScript bundles once ---
FROM --platform=$BUILDPLATFORM oven/bun:1.4.4-slim@sha256:1846adf22496bd711036aae8be147e57bdebbaea2e5264e3e0b5af1db187d9a4 AS web-builder
WORKDIR /app

COPY package.json bun.lock ./
# The frozen install needs every patch package.json lists.
COPY patches patches
COPY apps apps
COPY packages packages

# The desktop app has its own manual release (desktop-release.yml). Only its
# package.json is in the build context (.dockerignore), for the frozen lockfile;
# skipping it keeps Electron and its packaging tools out of this install.
RUN bun install --frozen-lockfile --ignore-scripts --filter '!@airin/desktop' \
  && bun run --filter @airin/web build \
  && bun run --filter @airin/server build \
  && bun run --filter @airin/automation build \
  && bun run --filter @airin/telegram build \
  && bun run --filter @airin/whatsapp build \
  && bun run --filter @airin/discord build \
  && bun run --filter @airin/slack build \
  && bun run --filter @airin/teams build

FROM scratch AS build-assets
COPY --from=web-builder /app/apps/web/dist /app/apps/web/dist
COPY --from=web-builder /app/apps/server/dist /app/apps/server/dist
COPY --from=web-builder /app/apps/platform/automation/dist /app/apps/platform/automation/dist
COPY --from=web-builder /app/apps/platform/telegram/dist /app/apps/platform/telegram/dist
COPY --from=web-builder /app/apps/platform/whatsapp/dist /app/apps/platform/whatsapp/dist
COPY --from=web-builder /app/apps/platform/discord/dist /app/apps/platform/discord/dist
COPY --from=web-builder /app/apps/platform/slack/dist /app/apps/platform/slack/dist
COPY --from=web-builder /app/apps/platform/teams/dist /app/apps/platform/teams/dist

# Production runtime dependencies are installed from a committed manifest and
# lockfile. Re-resolving version ranges at image build time let two builds of
# the same commit ship different transitive bytes, so the lockfile is the input.
FROM oven/bun:1.4.4-slim@sha256:1846adf22496bd711036aae8be147e57bdebbaea2e5264e3e0b5af1db187d9a4 AS runtime-deps
WORKDIR /runtime-deps

# The Codex, Claude Code and OpenCode binaries are about 900 MB, over half the
# image. The default image drops them; the -full tag keeps them. Without them,
# the ACP agents use CODEX_PATH / CLAUDE_CODE_EXECUTABLE / OPENCODE_PATH.
ARG INSTALL_CODING_AGENTS=false
COPY .docker/runtime-deps/package.json .docker/runtime-deps/bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts \
  # The runtime is Debian (glibc); the SDKs never pick their musl binaries here.
  # Keep OpenCode's x64 baseline build, not the AVX2 one: it also runs on CPUs
  # without AVX2 (older Xeons, QEMU, emulated x64 on Apple Silicon).
  && rm -rf node_modules/@anthropic-ai/claude-agent-sdk-linux-*-musl node_modules/opencode-linux-*-musl node_modules/opencode-linux-x64 \
  && if [ "$INSTALL_CODING_AGENTS" != "true" ]; then \
       rm -rf node_modules/@anthropic-ai/claude-agent-sdk-linux-* node_modules/@openai/codex-linux-* node_modules/opencode-linux-*; \
     fi

# Keep FFmpeg's video libraries out of the runtime image. These pinned static
# binaries cover both published architectures without Debian's GUI dependencies.
FROM --platform=$BUILDPLATFORM alpine:3.22 AS ffmpeg-binaries
ARG TARGETARCH
RUN set -eu; \
  case "$TARGETARCH" in \
    amd64) arch=x64; ffmpeg_sha=9eac5b2b5076db5ff853a6fa0dcd6b8de7d0cac8481eadda6c47cd935825f1ee; ffprobe_sha=065d3c56926052a76e884c4e4b51b7d95248da9391ab7effdcca6b94ceab98cf ;; \
    arm64) arch=arm64; ffmpeg_sha=6e7b1d7d1aa8c35e3fedd78a140aa0968717aeb7386ecfb0ee00773d9f0a4503; ffprobe_sha=fd2aca1456f0261cabef4514b6d97a70fa342003347f51b39c473dd364328089 ;; \
    *) echo "no FFmpeg build for $TARGETARCH" >&2; exit 1 ;; \
  esac; \
  base=https://github.com/shaka-project/static-ffmpeg-binaries/releases/download/n8.1.2-1; \
  wget -q -O /ffmpeg "$base/ffmpeg-linux-$arch"; \
  wget -q -O /ffprobe "$base/ffprobe-linux-$arch"; \
  echo "$ffmpeg_sha  /ffmpeg" | sha256sum -c -; \
  echo "$ffprobe_sha  /ffprobe" | sha256sum -c -; \
  chmod +x /ffmpeg /ffprobe

# --- Production runtime (server + workspace packages + built static assets) ---
FROM oven/bun:1.4.4-slim@sha256:1846adf22496bd711036aae8be147e57bdebbaea2e5264e3e0b5af1db187d9a4 AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl python3 python3-venv \
  && rm -rf /var/lib/apt/lists/*
COPY --from=ffmpeg-binaries /ffmpeg /ffprobe /usr/local/bin/

# Chrome is not installed by default. INSTALL_CHROMIUM=true adds Chromium for
# agent PDF export (services/html-pdf.ts). INSTALL_MEET_DEPS is the old name and
# still works. Docker's default seccomp profile blocks Chromium's sandbox for the
# non-root Airin user, so run this image with AIRIN_CHROME_NO_SANDBOX=true.
ARG INSTALL_CHROMIUM=false
ARG INSTALL_MEET_DEPS=false
RUN if [ "$INSTALL_CHROMIUM" = "true" ] || [ "$INSTALL_MEET_DEPS" = "true" ]; then \
      apt-get update && apt-get install -y --no-install-recommends \
        chromium fonts-liberation \
      && rm -rf /var/lib/apt/lists/*; \
    fi

# A named volume copies this owner on first mount, so uid 1000 can write
# backups and upgrade requests there.
RUN mkdir -p /airin/data /airin/backups \
  && if getent group 1000 >/dev/null; then \
       G=$(getent group 1000 | cut -d: -f1); \
       [ "$G" = airin ] || groupmod -n airin "$G"; \
     else groupadd --system --gid 1000 airin; fi \
  && if getent passwd airin >/dev/null; then \
       usermod -d /airin/data airin; \
     elif getent passwd 1000 >/dev/null; then \
       U=$(getent passwd 1000 | cut -d: -f1); \
       usermod -l airin -g airin -d /airin/data "$U"; \
     else useradd --system --uid 1000 --gid airin --home-dir /airin/data --create-home airin; fi \
  && chown airin:airin /airin/data /airin/backups

COPY --chown=1000:1000 package.json ./
COPY --chown=1000:1000 apps/server apps/server
COPY --chown=1000:1000 packages packages
COPY --chown=1000:1000 --from=build-assets /app/apps/web/dist apps/web/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/server/dist apps/server/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/automation/dist apps/platform/automation/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/telegram/dist apps/platform/telegram/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/whatsapp/dist apps/platform/whatsapp/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/discord/dist apps/platform/discord/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/slack/dist apps/platform/slack/dist
COPY --chown=1000:1000 --from=build-assets /app/apps/platform/teams/dist apps/platform/teams/dist
COPY --chown=1000:1000 --from=runtime-deps /runtime-deps/node_modules node_modules

RUN test -f apps/server/src/services/javascript-tool-runner.js \
  && test -f apps/server/src/services/plugin-runner.js \
  && test -f node_modules/pm2/bin/pm2-runtime \
  && test -f node_modules/@electric-sql/pglite/dist/pglite.wasm \
  && test -f node_modules/@electric-sql/pglite/dist/pglite.data

# The database is Postgres. This default file: URL selects embedded PGlite in
# /airin/data/sqlite/airin.pgdata; an old airin.sqlite beside it is imported
# once on first start. Set DATABASE_URL=postgres://... to use a Postgres server.
# PGlite loads its .wasm/.data files from node_modules at run time, so the
# server bundle keeps @electric-sql/pglite external (apps/server/package.json)
# and .docker/runtime-deps installs it.
ENV NODE_ENV=production \
    AIRIN_HOST=0.0.0.0 \
    AIRIN_PORT=4310 \
    AIRIN_CONFIG_DIR=/airin/data \
    DATABASE_URL=file:/airin/data/sqlite/airin.sqlite \
    BUN_INSTALL_BIN=/airin/data/.bun/bin \
    BUN_INSTALL_GLOBAL_DIR=/airin/data/.bun/install/global

EXPOSE 4310

VOLUME ["/airin/data"]

USER 1000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:4310/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["bun", "run", "apps/server/dist/index.js"]
