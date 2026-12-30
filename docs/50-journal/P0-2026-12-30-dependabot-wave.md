# P0 · 2026-12-30 · an advisory Dependabot could not fix, `v0.28.5` recorded, `v0.28.6` pending

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** #298,
which already holds the two previous records · **Outcome:** no Dependabot pull request was open, so no
subagent ran and nothing was parked. A new advisory on `minimatch` is fixed by hand in #310, and #296
(`radix-ui`) is refreshed on top of it. `v0.28.5` had been cut without #296 and without a GitHub
Release; this run wrote the Release and the register row. **`v0.28.6` (patch) is pending** on the merge
of #296, and is recorded under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

| PR | Change | Result | Read at | What it took |
|---|---|---|---|---|
| #310 | `minimatch` 11.0.10 → 11.0.28, **not Dependabot's** | green | `5146c63` | the lockfile, and removing an override that had served its purpose |
| #296 | `radix-ui` 1.8.4 → 1.10.1, **not Dependabot's** | green | `b8e645c` | merging current `main` and #310 in, without conflict |
| #311 | an integration test that failed with split database roles | green | `7953dfc` | running the test's DDL as the schema owner |

## Decisions taken

- **#310 merges first.** GHSA-p9q2-3w37-w9wr (moderate, `minimatch >=11.0.0 <11.0.25`) was published at
  00:40 UTC, 24 minutes after `main`'s last CI run started. `main` still shows a green
  `dependency audit`, but any branch without the fix fails that required check as soon as it runs CI.
- **It is a real finding with little exposure.** `minimatch` is reached only through eslint and
  typescript-eslint, on patterns this repository writes. No image contains it.
- **11.0.28, not the latest 11.0.31.** It is the newest release past the 2-day cooldown
  `.github/dependabot.yml` applies to npm. Resolving with pnpm's `minimum-release-age` set to two days
  applies the same rule to the packages that move with it.
- **The `minimatch` override is deleted, not raised.** Its comment says to delete it once a parent admits
  11, and all three parents now ask for `^11`. The lockfile holds the patched version without it.
- **#296 and this branch are stacked on #310**, because a push to either re-runs the audit. Merging #296
  alone therefore brings #310 in with it.
- **`v0.28.5` was cut outside this skill**, on `1928e5c`, the merge of #309, with #308 and #309 and
  without #296. The 2026-12-29 entry allowed for that. Like `v0.28.0` and `v0.28.3`, the cut stopped
  before `/release` §6 and §8. Both digests were read back from GHCR and agree with the publish run, and
  the notes passed the public and local deny-lists.
- **Release: nothing to cut today.** `git log v0.28.5..origin/main` is empty. The next version is
  `v0.28.6`, a **patch**: dependency moves only, with no `feat`, ADR or migration. The tag does not
  exist. #310 alone reaches no image, so it does not need a version of its own.

## Surprises

- **Dependabot can fail on a security update too.** Its `minimatch` job ended in
  `dependency_file_not_resolvable`: the package is transitive, and pnpm resolved 11.0.31 where the
  updater had asked for 11.0.30. As with `radix-ui`, no pull request appears and the only trace is a
  failed run on `main`. #297 makes this skill look for those runs.
- **That failed run also sits on `main`'s tip**, where `/release` §1 reads it as a red check. The next
  merge moves past it.
- **CI cannot see a test that needs more rights than the application has.** Its service database has one
  role. The test fixed in #311 had failed under the documented two-role setup since it was written.

## Follow-ups

- **Human:** merge #310, then #296 and #311 in either order. Close #299, which is superseded and
  conflicts with `main`. Review #297. Then merge #298, which carries this entry.
- **Next scheduled run:** once #296 is on `main` and `main` is green, cut `v0.28.6` by following
  `/release` §3–§6, name in it whatever else has merged, and replace the pending row in `STATUS.md`. If
  another version is cut first, #296 takes the next patch number.
- No `ignore:` entry is proposed for `.github/dependabot.yml`.

## Specs touched

none.
