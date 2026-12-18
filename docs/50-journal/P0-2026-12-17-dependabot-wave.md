# P0 · 2026-12-17 · three pull requests already green, two npm groups that collide, `v0.28.1` pending

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** all three open Dependabot pull requests (#285, #284, #287) were already
green on current `main`, so no subagent ran. Nothing was parked. Nothing was cut, because no
Dependabot merge has landed since `v0.28.0`. **`v0.28.1` (patch) is pending** on the merge of #285,
and is recorded under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order, stated before starting:** #285 (npm production-minor-patch group) → #284 (npm
dev-dependencies group) → #287 (the `github/codeql-action` group, GitHub Actions). No Docker pair
this week, because neither `apps/api` nor `apps/web` has an image bump open.

**The skip rule skipped all three.** Every head was green (17/17 checks), and every merge base was
`6fb2eb3`, the tip of `main`. There was nothing to merge in and no lockfile to regenerate, so no
`dependabot-pr` subagent was spawned. The orchestrator ran the classification checks from the per-PR
contract that CI does not run, then posted the green comment the skill's ending asks for on each pull
request.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #285 | production group, 3 updates (`@hono/node-server` 2.1.11 → 2.1.13, `hono` 5.0.2 → 5.0.3, `lucide-react` 1.91.0 → 1.92.0) | green | `a4be200` | nothing: already current. Classified routine |
| #284 | dev group, 4 updates (`@types/react` 19.3.4, `prettier` 3.10.3, `typescript-eslint` 8.76.0, `vite` 8.4.4) | green | `ea372f7` | nothing: already current. Classified routine. **Conflicts with #285 on `pnpm-lock.yaml`** |
| #287 | `github/codeql-action` 4.39.6 → 4.39.7 (`init`, `analyze`) | green | `bb69d8b` | nothing: already current. Classified routine |

## Decisions taken

- **#285 is routine, and it carries security fixes.** `@hono/node-server` 2.1.13 closes eight
  advisories. Most of them concern `serveStatic`, the `websocket` option or `toSSG`, and the API uses
  none of these: it imports only `serve`. The ones that do apply are general hardening for an app
  behind a reverse proxy: the padded Host header is now refused, a `%2e` dot segment gets `400`, and
  a streaming error gets a fixed `500` body. `test` passed against them. Because the images ship
  this, it is the merge the release waits on.
- **#284 is routine.** Most of the large lockfile diff is peer-dependency suffixes rewritten for the
  new `@types/react`. No `@radix-ui` version moves, and `patchedDependencies` (the five strict-CSP
  patches) and `overrides` are byte-identical to `main`'s.
- **#285 and #284 conflict.** A `git merge-tree` of the two heads conflicts on `pnpm-lock.yaml`. So
  this week the npm block cannot merge back to back as Dependabot opened it. The order is #285 first,
  then #284 once `main` has been merged into it and its lockfile regenerated. That is step 4 of the
  skill (re-read the base between pull requests), and the next run does it. Both pull requests say
  so.
- **#287 is routine.** The new SHA is the commit that the annotated `v4.39.7` tag dereferences to
  (checked through the API, not taken from the comment). The SHA and the version comment move
  together on both lines. It touches `codeql.yml` only and changes neither image.
- **Release: `v0.28.1`, a patch, pending.** `git log v0.28.0..origin/main --merges` contains no
  `dependabot/` branch. Since `v0.28.0`, `main` has gained only the PostgreSQL-18 alignment of
  `docker-compose.yml` and `ci.yml` (#281) and a Dependabot grouping rule (#286), and neither changes
  an image. So a tag cut today would not contain the wave it would name.
  - Once #285 merges, the version is a **patch**: dependency moves only, with no new ADR, `feat:`
    commit or migration since `v0.28.0`.
  - The tag `v0.28.1` does not exist.

## Surprises

- Last week's two npm groups merged cleanly together. This week's do not. A `@types/react` bump
  rewrites peer suffixes across hundreds of lockfile lines, and that is enough to collide with any
  other lockfile change. Being green individually says nothing about merging both.
- `./scripts/privacy-scan.sh --history` reports two matches in this checkout, and neither is in
  `main`'s history. It walks `--all`, which includes local `refs/remotes/pr/*` refs fetched here, and
  `pr/6` is the W00 gate proof (#6, closed, "DO NOT MERGE"), which commits a deliberately fake leak
  to prove that the gate fires. That fake leak is the hit. No object under that path is reachable
  from this branch, and the worktree and staged scans are clean. On a fresh clone, the history scan
  would not see that ref.

## Follow-ups

- **Human:** merge #285, and #287 in any order. Do not merge #284 until a `/dependabot` run has
  re-integrated it against the `main` that contains #285. Merge this pull request.
- **Next scheduled run:** merge the new `main` into #284, regenerate its lockfile and read its checks
  back. Once #285 is on `main` and `main` is green, cut `v0.28.1` by following `/release` §3–§6, then
  replace the pending row in `STATUS.md` with the cut row.
- No `ignore:` entry is proposed for `.github/dependabot.yml`.

## Specs touched

none.

## Addendum — 2026-12-18: the wave merged, `v0.28.1` and `v0.28.2` cut

- Dependabot closed #285 as updatable in another way; #289 (the production-minor-patch group,
  including `next` 16.5.2) replaced it and merged first (0774a2b). #284 and #287 merged after it.
  The #285/#284 lockfile conflict therefore never had to be resolved by hand.
- `v0.28.1` (patch) was tagged on `0774a2b`; `publish.yml` run 50197547610 was green and both GHCR
  digests were read back (`prisme-api` `sha256:43fa79fe…a32673`, `prisme-web`
  `sha256:1b576782…6f4ee`). Its GitHub Release is still pending; the version was never pinned.
- Before `v0.28.1` was deployed, #290 moved both Node base images to Node 26.15.1 to close
  CVE-2026-143945. It merged as `757dfed` and `v0.28.2` (patch) was tagged on it; publish run
  50246472534 was green (`prisme-api` `sha256:28d4fb18…c3234`, `prisme-web`
  `sha256:161a6828…c939d`), the GitHub Release is published, and the deployment pins it through
  deployment-repository PR #3222 (merge 67929e07).
