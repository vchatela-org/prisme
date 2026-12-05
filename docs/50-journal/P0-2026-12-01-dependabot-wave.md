# P0 · 2026-12-01 · four pull requests green, `v0.26.1` pending on their merge

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** four Dependabot pull requests integrated to green, serially, none parked.
Nothing was cut: `main` holds no dependency work since `v0.26.0`. **`v0.26.1` (patch) is pending**
on the merge of the wave and is recorded under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order, stated before starting:** #249 (npm production-minor-patch group) → #248 (npm
dev-dependencies group) → #246 + #247 (the `node:26.13-trixie-slim` builder digest, `apps/api` and
`apps/web`: one change in two pull requests).

**The skip rule skipped none.** All four were based before `main`'s tip `e25794d`. #248 was green but
one docs merge behind. #249, #246 and #247 were red on `dependency audit`.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #249 | `hono` 4.13.20 → 4.13.23, `lucide-react` 1.77.0 → 1.84.0 | green | `a281f60` | merging `main` in, which cleared the red audit; no source change |
| #248 | dev group, 8 updates (`vitest` 5.1.2, `eslint` 10.16.0, `typescript-eslint` 8.74.0, `vite` 8.4.0, …) | green | `2228f2d` | merging `main` in; lockfile unchanged |
| #246 | `node` builder digest `e6bedef` → `abe7e5a`, `apps/api` | green | `a733521` | merging `main` in, which cleared the red audit |
| #247 | `node` builder digest `e6bedef` → `abe7e5a`, `apps/web` | green | `f6560cf` | merging `main` in, which cleared the red audit |

Every subagent's green was read back by the orchestrator (17/17 checks on each head) rather than
taken on its word.

## Decisions taken

- **The red audit was `main`'s fix, not the branches' fault.** The failing job named one critical
  finding, `cross-spawn` GHSA-ghv9-86vm-4v8m. #250 had already pinned it past the advisory on `main`,
  so merging `main` in was the whole fix. No override was added and no acceptance was written.
- **The Docker pair is consistent.** Both halves land the same builder digest, and that digest is the
  one `node:26.13-trixie-slim` resolves to today. The runtime stage is the same distroless
  `nodejs26-debian13` digest in both, and the builder and runtime majors match (ADR-0023). Merged
  alone, either half would leave the two images on different builds of one tag.
- **#248 and #249 conflict on `pnpm-lock.yaml`.** Both merge `main` cleanly on their own. A
  `git merge-tree` of the two heads conflicts on the lockfile only; the manifests merge cleanly. The
  second one to merge needs `main` merged in and the lockfile regenerated, then its checks read back
  again. Both pull requests say so in a comment.
- **Release: `v0.26.1`, a patch, pending.** `git log v0.26.0..origin/main --merges` lists only the
  merge of the `v0.26.0` record (#251), and none of its branches carries the `dependabot/` prefix. So
  nothing is waiting to be released, and a tag today would not contain the wave it would name. Once
  the wave merges, the version is a **patch**: dependency moves only, no new ADR, no `feat:` commit.
  The tag `v0.26.1` does not exist.
- **Two green comments were added by the orchestrator.** The #248 and #249 subagents put their
  results in the pull request bodies but left no comment. The skill's green ending asks for one, so
  the orchestrator posted it, naming the commit read at and the lockfile merge order.

## Surprises

- None in the bumps. Every subagent ran its local checks on Node 24 because Node 26 is not
  installed on this machine; CI on Node 26 is the authoritative read, and each pull request body says
  so. This is the same as earlier runs.

## Follow-ups

- **Human:** merge #246 and #247 together. Merge #248 and #249 one after the other, refreshing the
  second's lockfile against `main` first (a re-run of `/dependabot` does that).
- **Next scheduled run:** once the wave is on `main` and `main` is green, cut `v0.26.1` by following
  `/release` §3–§6, then remove the pending row from `STATUS.md`.
- No `ignore:` entry proposed for `.github/dependabot.yml`.

## Postscript, 2026-12-03

The wave merged on 2026-12-02, and `v0.26.1` was cut that day on `1a2d37a`, the merge of #249. It
has its GitHub Release, and #253 records it under *Releases*. The scheduled run of 2026-12-03 found
no Dependabot pull request open and nothing on `main` since the tag. It therefore dropped the
pending `v0.26.1` row this entry had added to `STATUS.md`, so that merging this pull request cannot
bring back a version that already exists as "pending, unborn". The obligation is met, and this
pull request no longer touches `STATUS.md`.

## Specs touched

none.
