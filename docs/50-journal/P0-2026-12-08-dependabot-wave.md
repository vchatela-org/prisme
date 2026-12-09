# P0 · 2026-12-08 · four pull requests already green, `v0.26.4` pending on their merge

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** four Dependabot pull requests found green on current `main`, so no
subagent ran and none was parked. Nothing was cut: `v0.26.3` already tags `main`'s tip. **`v0.26.4`
(patch) is pending** on the merge of the wave and is recorded under *Releases* in
[`STATUS.md`](../../STATUS.md#releases), together with the missing register row for `v0.26.3`.

## What was done

**Order, stated before starting:** #263 (npm production-minor-patch group) → #262 (npm
dev-dependencies group) → #260 + #261 (the `node:26.14-trixie-slim` builder, `apps/api` and
`apps/web`: one change in two pull requests).

**The skip rule skipped all four.** Each head was green (17/17 checks) and each merge base was
`8760b5b`, the tip of `main`. So there was nothing to merge in and no lockfile to regenerate, and no
`dependabot-pr` subagent was spawned. The orchestrator still ran the classification checks from the
per-PR contract that CI cannot run, and then posted the green comment the skill's ending asks for.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #263 | production group, 5 updates (`next` 16.5.0, `postgres` 4.2.0, `jose` 6.3.0, `lucide-react` 1.88.0, `tailwind-merge` 3.7.3) | green | `2d327f5` | nothing: already current; classified routine |
| #262 | dev group, 2 updates (`prettier` 3.10.2, `vite` 8.4.1) | green | `cf61798` | nothing: already current |
| #260 | `node` builder 26.13 → 26.14, `apps/api` | green | `ba8d6b9` | nothing: already current; the digest was checked against the registry |
| #261 | `node` builder 26.13 → 26.14, `apps/web` | green | `0d1ae68` | nothing: already current; the digest was checked against the registry |

## Decisions taken

- **The Docker pair is consistent and not ADR-sized.** Both halves land the same builder digest, and
  that digest is the one `node:26.14-trixie-slim` resolves to today. The runtime stage stays
  `distroless/nodejs26-debian13` in both. The builder and runtime majors still match (ADR-0023), and
  26.13 → 26.14 is a minor within the baseline. `.nvmrc` and `engines.node` describe the floor, not
  the image, and did not move for 26.13 either.
- **The production group is routine.** None of the five `patchedDependencies` packages moves. The
  `postcss` and `esbuild` forward pins stay. `dependency audit` is green with `next` 16.5.0, and a
  removal nobody tested is how a gate goes blunt.
- **#262 and #263 collide.** They edit adjacent lines of the root `package.json`. A
  `git merge-tree` of the two heads conflicts on that file, and the lockfile follows it. The second
  to merge needs `main` merged in and its lockfile regenerated, then its checks read back again. Both
  pull requests say so in a comment.
- **#259 was corrected, not left to rot.** The 2026-12-07 run recorded `v0.26.3` as pending on #257.
  #257 then merged, and `v0.26.3` was cut on its merge commit, with its Release and both images.
  #259 was still open with the pending row. This run removed that row from #259's branch and added a
  postscript, following the 2026-12-01 precedent. The checks were read back after that push.
- **`v0.26.3` gets its register row here.** `/release` §8 records a cut version in `STATUS.md`. No
  branch or pull request carried that row, so this pull request adds it. The digests were read back
  from GHCR in this run. Whether the deployment has pinned it is not recorded here.
- **Release: `v0.26.4`, a patch, pending.** `git log v0.26.3..origin/main` is empty, because the tag
  is `main`'s tip. Nothing is waiting to be released, and a tag cut today would not contain the wave
  it would name. Once the wave merges, the version is a **patch**: dependency moves only, no new
  ADR, no `feat:` commit. The tag `v0.26.4` does not exist.

## Surprises

- A version was cut without the register row `/release` §8 asks for, and a pending row for it was
  still open in #259. Neither caused harm, but the two together would have made `STATUS.md` say a
  published version was unborn.

## Follow-ups

- **Human:** merge #260 and #261 together. Merge #263 and #262 one after the other, refreshing the
  second's lockfile against `main` first (a re-run of `/dependabot` does that). Merge #259 and this
  pull request. They conflict only on adjacent `INDEX.md` rows.
- **Next scheduled run:** once the wave is on `main` and `main` is green, cut `v0.26.4` by following
  `/release` §3–§6, then remove the pending row from `STATUS.md`.
- No `ignore:` entry proposed for `.github/dependabot.yml`.

## Postscript, 2026-12-09

The wave merged (#260 and #261 at 00:17–00:23 UTC, #263 at 00:54), and `v0.26.4` was cut on #263's
merge commit `8d71ea3` at 01:00. Both images are in GHCR, and the GitHub Release was published on
2026-12-09. The pending `v0.26.4` row this entry added to `STATUS.md` is therefore replaced by the
cut row, so merging this pull request cannot bring back a version that exists as "pending,
unborn". The obligation is met; the deployment's pin remains its own pull request.

## Specs touched

none.
