# P0 · 2026-12-22 · four green pull requests, one bump Dependabot could not open, `v0.28.3` pending

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** all four open Dependabot pull requests (#294, #292, #293, #295) are green
against current `main`. Three needed nothing; #295 needed one more file. A fifth bump, `radix-ui`
1.9.1, had no pull request because Dependabot fails on it, so this run opened #296 by hand. Nothing
was parked and nothing was cut. **`v0.28.3` (patch) is pending** on the merge of #294, and is recorded
under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order:** #294 (npm production-minor-patch group) → #292 and #293 (the Node builder digest, one
change in two pull requests) → #295 (the local and CI PostgreSQL digest).

Every head was already green (17/17) on a merge base of `57a5b05`, the tip of `main`. The skip rule
therefore covered #294, #292 and #293: the orchestrator ran the classification checks that CI does not
run and posted the green comment. #295 was green but incomplete, so it got the run's one
`dependabot-pr` subagent.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #294 | production group, 2 updates (`next` 16.5.2 → 16.5.3, `lucide-react` 1.92.0 → 1.94.0) | green | `4147a56` | nothing: already current. Classified routine |
| #292 | Node builder digest in `apps/api` (`733cc44` → `a74d637`) | green | `cbae089` | nothing: already current. **Merge with #293** |
| #293 | the same digest in `apps/web` | green | `a65f2dd` | nothing: already current. **Merge with #292** |
| #295 | `postgres:18-alpine` digest in `docker-compose.yml` (`5a7b763` → `8b91ad9`) | green | `06f583a` | the same digest copied into `ci.yml`, which no Dependabot ecosystem reads |
| #296 | `radix-ui` 1.8.4 → 1.9.1, **not Dependabot's** | green | `943db08` | the five strict-CSP patches regenerated; contains #294 |

## Decisions taken

- **#294 is routine.** `next` 16.5.3 is a backport release whose one core change is to `@next/mcp`,
  which nothing here imports. The two `lucide-react` minors add icons. The lockfile moves nothing else.
- **#292 and #293 are a rebuild, not a Node move.** The old and new digests both carry Node 26.15.1,
  and `26.15-trixie-slim` resolves to the new one. The distroless runtime digest is unchanged and still
  current, so builder and runtime stay on the same major (ADR-0023).
- **#295 was not done, although it was green.** `ci.yml` says it runs the same image as
  `docker-compose.yml`, and `.github/dependabot.yml` says to copy the digest across. Merged as
  Dependabot opened it, local and CI would have pinned different digests, and no check compares them.
  This is a digest refresh within PostgreSQL 18.7, so the question that parked #278 does not arise. Of
  the published platforms only `riscv64` differs between the two digests; `amd64` is the same image.
- **`radix-ui` 1.9.1 is integrated by hand, in #296.** Dependabot's npm run on `main` failed with
  `dependency_file_not_resolvable`: the update would leave the five `patchedDependencies` pins without
  a package to apply to. No pull request appears when that happens. #276 is the precedent. Three of
  the five packages ship an identical `dist`; `radio-group` and `select` needed new hashes or offsets.
  Every substitution is the same, and none of the 46 Radix packages that moved adds an inline style.
- **#296 is stacked on #294** because `radix-ui` and `lucide-react` are adjacent lines of
  `packages/ui/package.json`, and two separate branches would conflict. Every other pair of open
  branches merges cleanly.
- **Release: `v0.28.3`, a patch, pending.** Since `v0.28.2`, `main` has gained only documentation, and
  `facts.sh` computes `none`. Once #294 merges the version is a **patch**: dependency moves only, with
  no `feat`, ADR or migration. The tag `v0.28.3` does not exist.

## Surprises

- **A bump can fail without leaving a trace on the pull request list.** This run starts from
  `gh pr list`, so it sees only what Dependabot managed to open. The `radix-ui` failure was visible
  only as a red Dependabot run on `main`.
- **That red run also lands on the commit a tag would point at.** `/release` §1 stops on any check
  that is not `success`, so cutting from `57a5b05` would have been refused for a reason unrelated to
  the code. It attaches to the commit that was `main`'s tip when Dependabot ran, so a new merge moves
  past it until the next weekly run. #296 removes the cause for 1.9.1.
- **A fresh worktree scans with half the deny-list.** The instance's patterns are gitignored, so the first
  scans of this run covered the public ones only. Every branch it pushed was re-scanned with the full list and is
  clean. With that list, `--history` also matches older blobs, none of them in `main`'s history: they
  are on the pull-request refs that [`docs/17-privacy.md`](../17-privacy.md) §3 already records as the
  residual of the 2026-09-26 rewrite.

## Follow-ups

- **Human:** merge #294 first, then #296. Merge #292 and #293 together, and #295, in any order. Then
  merge this pull request.
- **Next scheduled run:** once #294 is on `main` and `main` is green, cut `v0.28.3` by following
  `/release` §3–§6, name in it whatever else of this wave has merged, and replace the pending row in
  `STATUS.md` with the cut row.
- **Human:** review #297, in any order. It makes `/dependabot` read Dependabot's own failed runs on `main`,
  so that a bump it could not open is found on purpose, and gives each new worktree the instance's
  deny-list. The next `radix-ui` release that moves one of the five patched packages will fail the same
  way.
- No `ignore:` entry is proposed for `.github/dependabot.yml`.

## Specs touched

none.

## Addendum — 2026-12-23 — `main` went red on pnpm itself

The next scheduled run found nothing merged. All four Dependabot heads were unchanged, with every
check green and the merge base still the tip of `main`, so the skip rule covered them and no subagent
ran.

**Those greens had aged overnight without a commit moving.** GHSA-jg5c-8mvg-5wph (critical, pnpm
`>=12.0.0 <12.10.0`) was published on 2026-12-22 at 18:44 UTC. The lockfile records pnpm as a package,
the pin was 12.4.2, and a `ci` run on `main` on 2026-12-23 failed `dependency audit`. Any branch that
re-ran its checks would have failed the same way.

- **Integrated by hand, in [#299](https://github.com/vchatela-org/prisme/pull/299).** Dependabot
  has never moved `packageManager`, which had not changed since the monorepo was created. The pin goes
  to 12.30.1, the current `latest-12` and past the 2-day cooldown. No workspace dependency moves, and
  both image builders follow, because they derive the version from that field (ADR-0023).
- **Not a waiver.** ADR-0043 never accepts a critical finding, and the fix existed. This repository
  does not enable the global virtual store the attack needs.
- **The dependency branches were not touched.** All of them merge cleanly on top of #299, and the
  combined tree installs with `--frozen-lockfile` and audits clean.
- **This branch is stacked on #299**, because a push here re-runs the audit.
- **Release: still `v0.28.3`, still a patch, still pending**, now on two merges: #299, then #294.
  `/release` refuses a red `main`, so #294 alone no longer unblocks it.

**Follow-ups.** *Human:* merge #299 first, then follow the order above. *Next scheduled run:* cut
`v0.28.3` once #299 and #294 are on `main` and `main` is green.

## Addendum — 2026-12-24 — merged, cut and recorded

The next scheduled run (2026-12-24, 20:07 UTC) found no open Dependabot pull request, so no subagent
ran and nothing was parked. The pending version above had been overtaken by events. This pull request
had to change anyway, so the run is recorded here, as on 2026-12-16.

- **The wave is merged.** #292, #293, #294 and #295 merged between 00:14 and 00:46 UTC. The advisory
  was cleared by a commit on #292 (`8c83908`) that moves pnpm to **12.10.0**, not by #299.
- **`v0.28.3` was cut outside this skill**, at 00:52 UTC on `7fae53d`, the merge of #295 and the tip of
  `main`. It is the patch this entry decided on, and its message matches what it contains. #296 is not
  in it, which the pending line allowed for. Every check on `7fae53d` and both publish jobs were green.
- **The cut had stopped short of `/release` §6 and §8**, like `v0.28.0`: no GitHub Release and no
  register row. This run read both digests back from GHCR (they agree with the publish run's manifest
  lines), checked the notes against the public and local deny-lists, published the Release by the
  existing-tag path, and replaced the pending line in `STATUS.md`. The pin is the deployment's, and this
  run did not touch it.
- **#299 is superseded, and left open for the owner.** 12.10.0 is the first release with the fix, so
  the audit is green without it. It now conflicts with `main`, and all it still offers is a newer pnpm.
  The recommendation, written on the pull request, is to close it.
- **#296 was refreshed**, because its green predated the new `main`. The merge had no conflict, and it
  now carries only the `radix-ui` move.
- **This branch is no longer stacked on #299.** It takes `main`'s pnpm pin and holds documents only.
- **Release decision for 2026-12-24: nothing to release yet.** `git log v0.28.3..origin/main` is empty.
  **`v0.28.4` (patch) is pending** on the merge of #296: `radix-ui` reaches the web image, and nothing
  about it is a `feat`, an ADR or a migration.

**Follow-ups.** *Human:* merge #296, close #299, review #297 in any order, then merge this pull request.
*Next scheduled run:* cut `v0.28.4` once #296 is on `main` and `main` is green, by following `/release`
§3–§6, and replace the pending row.

## Addendum — 2026-12-25 — nothing to integrate, `v0.28.4` still pending

The next scheduled run found no open Dependabot pull request, so no subagent ran and nothing was
parked. #296, #297, #298 and #299 were all still open.

- **`main` gained one merge, #300**, a set of fixes to the connectors and the reconciler. It is not
  dependency work, but it changes what the pending version contains.
- **Release decision for 2026-12-25: nothing cut.** No dependency merge follows `v0.28.3`, and that is
  the only work this skill releases by itself. Releasing #300 without waiting for #296 is the owner's
  call, through `/release`.
- **`v0.28.4` is still a patch and still waits on one merge, #296.** It will now carry the sync fixes
  as well as `radix-ui`, so the row in `STATUS.md` no longer calls it a dependency move only. If #300
  is released on its own first, `v0.28.4` is taken and #296 goes into the next patch.
- **#296 was refreshed on the new `main`.** The merge had no conflict, and the two changes share no
  file.

**Follow-ups.** Unchanged. *Human:* merge #296, close #299, review #297 in any order, then merge this
pull request. *Next scheduled run:* cut the pending version once #296 is on `main` and `main` is green.
Its notes must cover #300, including the behaviour changes that pull request lists.

## Addendum — 2026-12-28 — `v0.28.4` went out without #296, `v0.28.5` pending

The next scheduled run found no open Dependabot pull request, so no subagent ran and nothing was
parked. #296, #297, #298 and #299 were all still open.

- **`v0.28.4` is taken.** It was cut on 2026-12-27 on `13a7235`, with the fixes of #300 to #305 and
  without #296. The 2026-12-25 addendum allowed for this. That version has its GitHub Release and its
  register row, so this run had nothing to repair.
- **The pending version is now `v0.28.5`**, still a patch and still waiting on one merge, #296. It
  holds the `radix-ui` move only: `v0.28.4` already carries the sync fixes. The row in `STATUS.md` is
  renumbered, and `v0.28.3` keeps the row that only this branch has.
- **Release decision for 2026-12-28: nothing to release.** Since `v0.28.4`, `main` has gained one
  documentation row, and `facts.sh` computes `none`.
- **#296 was refreshed on the new `main`**, because its last green predated #301 to #306. No conflict,
  and the diff is still the `radix-ui` move alone.
- **#296 stays at 1.9.1, although 1.10.1 is out.** 1.10.1 was published on 2026-12-27 and is inside the
  2-day cooldown `.github/dependabot.yml` applies to npm. It moves the same five patched packages, so
  the patches have to be regenerated again and Dependabot is expected to fail on it in the same way.

**Follow-ups.** *Human:* merge #296, close #299, review #297 in any order, then merge this pull
request. *Next scheduled run:* cut `v0.28.5` once #296 is on `main` and `main` is green, by following
`/release` §3–§6, and replace the pending row. Then integrate `radix-ui` 1.10.x by hand, as in #296,
once it is past the cooldown.
