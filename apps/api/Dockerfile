# prisme-api — and prisme-sync, which is the same build.
#
# docs/15-runtime.md §1: "prisme-api and prisme-sync share one build. The
# reconciler is a library called from two entrypoints, so the scheduled run and
# the force-sync button are provably the same code path — not two
# implementations that drift." One Dockerfile, one image, three commands:
#
#   node /app/dist/main.js                                 the API  (default)
#   node /app/sync/main.js                                 one reconciler pass
#   node /app/node_modules/@prisme/db/dist/bin/migrate.js   the pre-rollout Job
#
# The migration entrypoint is a *Job command*, never something a starting
# application calls. Two replicas booting together would race on DDL.
#
# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t prisme-api .

# ---------------------------------------------------------------------------
# Builder — the only stage with a toolchain. Nothing here reaches the runtime.
# ---------------------------------------------------------------------------
FROM node:26.14-trixie-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS builder

ENV CI=true
WORKDIR /build

# Manifests first: these layers are cached until a dependency actually changes.
# The root manifest also has to arrive before pnpm is installed, because that is
# where pnpm's version comes from.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

# `pnpm-workspace.yaml` names the patched dependencies and `patches/` holds the
# patches themselves, so both are part of the install inputs. Without them
# `--frozen-lockfile` fails with "Failed to read patch file … No such file or
# directory" — which is what the `images` check is for: nothing else in this
# repository builds a container.
COPY patches/ patches/

# Node stopped shipping corepack at v25 (ADR-0023), so pnpm is installed from
# npm instead. The version is *derived* from `packageManager` in the root
# manifest rather than written here, so the Dockerfile and the manifest cannot
# drift; the optional `+sha512…` integrity suffix is stripped.
RUN pnpm_version="$(node -p "require('/build/package.json').packageManager.split('@').pop().split('+')[0]")" \
 && npm install --global "pnpm@${pnpm_version}" \
 && pnpm --version
COPY apps/api/package.json          apps/api/
COPY apps/sync/package.json         apps/sync/
COPY apps/web/package.json          apps/web/
COPY packages/auth/package.json     packages/auth/
COPY packages/config/package.json   packages/config/
COPY packages/db/package.json       packages/db/
COPY packages/observability/package.json packages/observability/
COPY packages/domain/package.json   packages/domain/
COPY packages/connectors/package.json packages/connectors/
COPY packages/ui/package.json       packages/ui/

# --frozen-lockfile: a build that silently resolves a new version is not a
# reproducible build. Lifecycle scripts stay off except for the allow-list in
# pnpm-workspace.yaml.
RUN pnpm install --frozen-lockfile --filter "@prisme/api..." --filter "@prisme/sync..."

COPY tsconfig.base.json tsconfig.json ./
COPY packages/ packages/
COPY apps/api/ apps/api/
COPY apps/sync/ apps/sync/

RUN pnpm --filter "@prisme/api..." --filter "@prisme/sync..." run build

# A self-contained tree with production dependencies only: no pnpm, no
# TypeScript, no test runner, no source.
#
# `allowUnusedPatches` because `patchedDependencies` is a *workspace-wide*
# setting while this deploy is one application's subgraph: the API and the
# sync entrypoint contain no Radix at all, so the patches `packages/ui` needs
# are genuinely unused here, and pnpm refuses the deploy without being told
# that is expected. It is not a suppression — the patches are used, by the
# image that has the dependency (`prisme-web`) — and `images` is what proves
# it: this build failed on exactly this step before the setting was added.
RUN PNPM_CONFIG_ALLOW_UNUSED_PATCHES=true pnpm deploy --filter @prisme/api --prod --legacy /out \
 && cp -r apps/sync/dist /out/sync

# ---------------------------------------------------------------------------
# Runtime — distroless. No shell, no package manager, nothing to exec into.
#
# Debian 13 rather than 12: the debian12 variant is behind on openssl and Trivy
# flags fixed HIGH/CRITICAL CVEs in it. This one has none. Pinned by digest, and
# Dependabot watches it.
#
# Digest refreshed 2026-11-26: the previous one shipped libzstd1 1.5.7+dfsg-1,
# which Trivy reports as CVE-2026-124851 (HIGH, fixed in 1.5.7+dfsg-1+deb13u1).
# A newer build of the same tag has it. The tag itself is what Dependabot tracks,
# so the digest below is only ever the tag's current index.
#
# Digest refreshed 2026-12-06: the previous one shipped libssl3t64
# 3.5.9-1~deb13u1, which Trivy reports as CVE-2026-107494 (QUIC frame-queueing
# DoS) and CVE-2026-124709 (QUIC stream memory-leak DoS), both HIGH and both
# fixed in 3.5.10-1~deb13u1. A newer build of the same tag carries it. The tag
# itself is unchanged.
#
# Digest refreshed 2026-12-12: the previous one shipped libc6 2.41-12+deb13u5,
# which Trivy reports as CVE-2026-136270 (HIGH; the OUTPUT_CHARSET environment
# variable is not sanitized before it is used), fixed in 2.41-12+deb13u6. A
# newer build of the same tag carries it. The tag itself is unchanged.
#
# nodejs26 to match the builder's major version (ADR-0023). A runtime on a
# different major than the one the code was compiled and type-checked against is
# a difference nothing in CI would catch.
# ---------------------------------------------------------------------------
FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:98f3e55809fbef854a14bbcfc7a83e70906ff818643b60ff1c997a1c9ff49ac9 AS runtime

WORKDIR /app

# uid 65532, and the files are owned by root so the process cannot rewrite its
# own code. Combined with a read-only root filesystem, /tmp is the only thing
# this container can write to.
COPY --from=builder --chown=root:root /out /app

# The tag this image is published under (`publish.yml` passes `github.ref_name`
# on a `v*` push). `dev` everywhere else — CI's `images.yml` build included — so
# `dev` beside a deployment's own pin is what an unpublished image looks like.
# `@prisme/config` reads it back as `APP_VERSION`; there is no way for a running
# process to discover its own tag on its own.
ARG VERSION=dev
ENV NODE_ENV=production \
    PORT=3000 \
    APP_VERSION=${VERSION}

EXPOSE 3000
USER nonroot

# The base image's entrypoint is /nodejs/bin/node, so CMD is just the script.
# prisme-sync is this same image with the command overridden by the CronJob.
CMD ["/app/dist/main.js"]
