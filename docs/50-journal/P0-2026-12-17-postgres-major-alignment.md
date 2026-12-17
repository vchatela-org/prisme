# P0 · 2026-12-17 · local and CI PostgreSQL back to the deployed major (18), Dependabot ignores majors

**Agent:** Claude (backlog worker, unattended) · **Duration:** one run · **PR:** this entry's own ·
**Outcome:** the local and CI PostgreSQL images are back on the deployed cluster's major
(PostgreSQL 18), pinned by digest in both `docker-compose.yml` and
`ci.yml`; Dependabot ignores `postgres` semver-major updates for `docker-compose`.

## What was done

- `docker-compose.yml` and `.github/workflows/ci.yml` now pin
  `postgres:18-alpine@sha256:5a7b763f…` (multi-arch index digest, PostgreSQL 18.7), replacing the
  `19-alpine` digest that PR #278 moved both to on 2026-12-16.
- `docker-compose.yml`'s volume now mounts `/var/lib/postgresql` instead of
  `/var/lib/postgresql/data`: the PostgreSQL 18 image moved `PGDATA` to `/var/lib/postgresql/18/docker`
  and its declared volume to the parent, so the old mount target sat outside the cluster directory.
  A compose smoke test confirms 18.7 starts with `data_directory=/var/lib/postgresql/18/docker` and
  the named volume holds `18/`.
- `.github/dependabot.yml` adds `ignore: [{dependency-name: postgres,
  update-types: ["version-update:semver-major"]}]` to the `docker-compose` entry.
- `docs/15-runtime.md` §3 now states that the local and CI images follow the deployed cluster's
  major, and why a major moves in the deployment repository first.

## Decisions taken

- **The tested major follows the deployment; it does not lead it.** PR #278 (17 → 19) was merged
  while the deployed database still ran 18.7. A PostgreSQL major is not compatible on disk, so a
  local or CI image ahead of the cluster tests against a shape that is not deployed and breaks a
  local volume initialised by the deployed major. The cluster stays at 18.7 deliberately; the
  alignment is reverted here rather than upgrading the deployment to 19 on this repository's
  schedule.
- **Matching the exact minor is not required, matching the major is.** `postgres:18-alpine`
  resolves to 18.7, the deployed version. Dependabot may still update the digest within the major.
- **The `v0.28.0` release is unaffected.** It was cut with the 19 bump, but the bump only touched the
  local and CI test database; the published `prisme-api` and `prisme-web` images do not contain
  PostgreSQL. No tag is re-pointed.
- **The PR #278 park is resolved.** The pull request is merged and closed; this change removes the
  mismatch it left behind. No Dependabot ignore existed yet, so it is added now.

## Surprises

- The `v0.28.0` release notes and the 2026-12-15 journal entry's addendum record the 17 → 19 move
  as a decision; that record stays as history. The journal is append-only, so this entry corrects
  the course rather than the earlier text.
- `postgres:19-alpine`'s tag now resolves to a different index digest than the one pinned in
  `v0.28.0`, confirming that the pin is a point-in-time digest, not a floating tag.

## Follow-ups

- **When the deployed cluster is deliberately upgraded to 19:** change both `docker-compose.yml`
  and `ci.yml` to the same `postgres:19-alpine` digest, update `docs/15-runtime.md` §3, and narrow or
  remove the Dependabot ignore.
- **Local checkouts** holding a `postgres-data` volume initialised by PostgreSQL 17 or 19 must run
  `pnpm dev:db:down` before `pnpm dev:db`.

## Specs touched

`docs/15-runtime.md` §3 — states the local/CI major follows the deployed cluster and why majors are
not bumped automatically.
