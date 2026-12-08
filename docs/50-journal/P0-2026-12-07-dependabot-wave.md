# P0 · 2026-12-07 · one pull request green, `v0.26.3` pending on its merge

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** this
entry's own · **Outcome:** one Dependabot pull request integrated to green, none parked. Nothing was
cut: `main` holds no dependency work since `v0.26.2`. **`v0.26.3` (patch) is pending** on the merge
of #257 and is recorded under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order, stated before starting:** #257 alone (npm, a single patch bump of a transitive dependency).
No Docker pull request was open, so there was no pair to keep together.

**The skip rule did not skip it.** #257 was green, but its base was `6cd94e6` while `main`'s tip was
`b39ad3c`. One docs merge (#258) separated them.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #257 | `minimatch` 11.0.9 → 11.0.10 (lockfile only) | green | `501b57f` | merging `main` in, cleanly; lockfile unchanged beyond Dependabot's change; body filled in from the template |

The orchestrator read the subagent's green back itself: 17/17 checks on `501b57f`. It did not take
the subagent's word for it.

## Decisions taken

- **The bump needs no source change.** `minimatch` is a dev-only transitive dependency, reached
  through the lint toolchain. 11.0.10 sits inside the existing advisory override
  (`minimatch: '>=11.0.7'` in `pnpm-workspace.yaml`). The override is still needed, so it was left
  as it is.
- **Release: `v0.26.3`, a patch, pending.** `git log v0.26.2..origin/main --merges` lists only the
  merge of #258 (the `v0.26.2` record), and its branch has no `dependabot/` prefix. Nothing is waiting
  to be released, and a tag cut today would not contain the bump it names. Once #257 merges, the
  version is a **patch**: one dependency move, no new ADR, no `feat:` commit. The tag `v0.26.3` does
  not exist.
- **The green comment was added by the orchestrator.** The subagent filled in the pull request body
  but left no comment. The skill's green ending asks for one, so the orchestrator posted it, naming
  the commit read at.

## Surprises

- None. As in earlier runs, the subagent ran its local checks on Node 24 because Node 26 is not
  installed on this machine. CI on the pinned Node 26 is the authoritative read, and the pull request
  body says so.

## Follow-ups

- **Human:** merge #257.
- **Next scheduled run:** once #257 is on `main` and `main` is green, cut `v0.26.3` by following
  `/release` §3–§6, then remove the pending row from `STATUS.md`.
- No `ignore:` entry proposed for `.github/dependabot.yml`.

## Postscript, 2026-12-08

#257 merged on 2026-12-07, and `v0.26.3` was cut on its merge commit `8760b5b`. It has its GitHub
Release, and both images are in GHCR. The scheduled run of 2026-12-08 found the version already
existing. It therefore dropped the pending `v0.26.3` row this entry had added to `STATUS.md`, so
that merging this pull request cannot bring back a version that exists as "pending, unborn". The
obligation is met. The register row for the cut version rides that run's own pull request
(`P0-2026-12-08-dependabot-wave.md`), and this pull request no longer touches `STATUS.md`.

## Specs touched

none.
