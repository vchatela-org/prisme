# P0 · 2026-12-15 · two npm groups already green, the PostgreSQL 19 bump parked, `v0.27.4` pending

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** two Dependabot pull requests (#277, #279) were found green on current
`main`, so no subagent ran. One (#278, the local and CI PostgreSQL image 17 → 19) was **parked** on a
deployment decision. Nothing was cut, because no Dependabot merge has landed since `v0.27.3`.
**`v0.27.4` (patch) is pending** on the merge of #277 and #279, and is recorded under *Releases* in
[`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order, stated before starting:** #279 (npm production-minor-patch group: `hono` 5.0.2) → #277 (npm
dev-dependencies group: `@types/node` 26.6.12, `eslint` 10.17.0, `jsdom` 31.3.0) → #278 (the
`docker-compose` PostgreSQL image, `17-alpine` → `19-alpine`). No Docker pair this week, since
neither `apps/api` nor `apps/web` has an image bump open.

**The skip rule skipped #277 and #279.** Both heads were green (17/17 checks), and both merge bases
were `f08beef`, the tip of `main`. There was nothing to merge in and no lockfile to regenerate, so no
`dependabot-pr` subagent was spawned. The orchestrator ran the classification checks from the per-PR
contract that CI cannot run, then posted the green comment the skill's ending asks for.

**#278 was green too, but not done.** All 17 checks passed, but the branch changes only
`docker-compose.yml`. The `services.postgres` image in `ci.yml` still pins 17, while its comment says
"Same image and major version as docker-compose.yml". `.github/dependabot.yml` also says to copy the
new digest there when this ecosystem opens a pull request. Copying it would have made the branch
complete. It would also have decided which PostgreSQL major prisme is tested against, and that is the
decision this run cannot make (see below).

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #279 | production group, 1 update (`hono` 5.0.1 → 5.0.2) | green | `f8b3193` | nothing: already current. Classified routine, and no route uses a shape 5.0.2 rejects |
| #277 | dev group, 3 updates (`@types/node` 26.6.12, `eslint` 10.17.0, `jsdom` 31.3.0) | green | `17f38d3` | nothing: already current. Classified routine |
| #278 | `postgres` image 17-alpine → 19-alpine, `docker-compose.yml` | parked | — | `postgres-major-needs-deployment-decision` (see below) |

## Decisions taken

- **#279 is routine.** A patch of `hono`. Its release notes say two route shapes are now refused when
  the route is added: a regex parameter with a named group or a backreference, and a parameter named
  `__proto__`. `apps/api` and `apps/sync` use neither shape, and neither imports `hono/tiny`, the one
  preset where a named group used to work. `test` registers every route, and it passed.
- **#277 is routine.** `@types/node` stays inside the ADR-0023 Node 26 baseline. `eslint` and
  `jsdom` move by a minor each. None of the five patched `@radix-ui` packages moves, and the
  `postcss`/`esbuild` overrides and `allowBuilds` are untouched.
- **#277 and #279 do not conflict.** A `git merge-tree` of the two heads is clean, including
  `pnpm-lock.yaml`. Still, the second one to merge should have its checks read again against the new
  `main` first. Both pull requests say so.
- **#278 is parked, not integrated.** The PostgreSQL that `docker-compose.yml` and `ci.yml` run is
  pinned to match the target cluster's major ("the same shape as the target cluster
  (docs/15-runtime.md §3), so local and deployed agree"). The cluster's major lives in the
  deployment repository. So moving the tested major to 19 is a deployment decision, not a version
  move, the same reasoning the per-PR contract uses for base-image majors. Of the contract's
  conditions, this is "the fix is a product decision, not an adaptation". The park comment on #278
  gives the two ways out:
  - **A.** Upgrade the cluster to 19 first (with a backup, per ADR-0022), then integrate the pull
    request with `ci.yml` moved to the same digest.
  - **B.** Close it and ignore PostgreSQL majors for the `docker-compose` ecosystem.

  A volume that 17 initialised also does not start under 19, which would hit every local checkout.
- **Release: `v0.27.4`, a patch, pending.** `git log v0.27.3..origin/main --merges` contains no
  `dependabot/` branch. Nothing from Dependabot is waiting to be released, and a tag cut today would
  not contain the wave it would name.
  - Once #277 and #279 merge, the version is a **patch**: dependency moves only, no new ADR, no
    `feat:` commit since `v0.27.3`.
  - The radix-ui 1.8.4 move with its regenerated patches (#276, integrated by hand, not by
    Dependabot) is also on `main` without a tag, so it rides the same version.
  - The tag `v0.27.4` does not exist.

## Surprises

- Dependabot's own instruction (in `.github/dependabot.yml`) to copy the compose digest into
  `ci.yml` is only practical for a digest or minor move. For a major, the copy is the decision, so the
  comment does not cover the case that just arrived.

## Follow-ups

- **Human:** merge #279 and #277 one after the other, reading the second's checks back against the
  new `main` first (a re-run of `/dependabot` does that). Merge this pull request.
- **Human (the park):** decide #278: option A (move the cluster to PostgreSQL 19, then integrate) or
  option B (stay on 17 deliberately). The comment on #278 says what each costs.
- **Proposed, not applied:** if B is chosen, add to the `docker-compose` entry of
  `.github/dependabot.yml`:

  ```yaml
  ignore:
    - dependency-name: postgres
      update-types: ["version-update:semver-major"]
  ```

  The file changes only if the owner agrees.
- **Next scheduled run:** once #277 and #279 are on `main` and `main` is green, cut `v0.27.4` by
  following `/release` §3–§6, then replace the pending row in `STATUS.md` with the cut row.

## Specs touched

none.

## Addendum — 2026-12-16 — merged, cut and recorded

The next scheduled run (2026-12-16, 20:00 UTC) found no open Dependabot pull request. This
entry's pending version had been overtaken by events, so the run recorded that here instead of in
an entry of its own. This pull request had to change anyway. A second registry row would have
collided with this one, and a run that integrated nothing has nothing else to record.

- **The park was resolved by the owner, by option A in practice.** #277 merged at 06:12 UTC and #278
  at 06:18, with a commit (`20a8514`) that moves `ci.yml`'s service image to the same 19 digest as
  `docker-compose.yml`. #279 merged at 06:23 after `main` was merged into it. The tested major is now
  19 in both places. Whether the deployed database is on 19 is the deployment's to keep in step
  (`docs/15-runtime.md` §3). This repository cannot read it, and it says nothing more about it.
- **`v0.27.4` was never cut. `v0.28.0` replaces it.** A tag `v0.28.0` was pushed at 06:27 UTC on
  `d42c491`, the merge of #279 and the tip of `main`, outside this skill. Its message calls it a
  minor because the PostgreSQL major moved. The `/release` rule would have said patch: no `feat`,
  ADR or migration since `v0.27.3`. The field stays as cut, because a version is never re-pointed.
  It contains everything the pending line named (#276, #277, #279) and #278 besides. Both publish
  jobs were green.
- **The cut had stopped short of `/release` §6 and §8.** It had no GitHub Release and no register
  row. This run read both digests back from GHCR (they agree with the publish run's manifest
  lines), wrote the Release by the existing-tag path, checked it against the public and local
  deny-lists first, and replaced the pending line in `STATUS.md` with the cut row. The pin is the
  deployment's, and this run did not touch it.
- **Release decision for 2026-12-16: nothing to release.** `git log v0.28.0..origin/main` is empty.
  No `dependabot/` merge, or anything else, is waiting for a tag.
- **The proposed `ignore:` entry for PostgreSQL majors is withdrawn.** It belonged to option B, and
  the owner chose A.
