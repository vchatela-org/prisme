# P0 · 2026-12-29 · two green pull requests, `radix-ui` moved on to 1.10.1, `v0.28.5` pending

**Agent:** Claude (orchestrator, scheduled and unattended) · **Duration:** one run · **PR:** #298,
which already holds the previous wave's record · **Outcome:** both open Dependabot pull requests (#309, #308) are green on current
`main` and needed nothing. The bump Dependabot cannot open, `radix-ui`, moves from 1.9.1 to 1.10.1 in
#296. Nothing was parked and nothing was cut. **`v0.28.5` (patch) is pending** on the merge of #296, and
is recorded under *Releases* in [`STATUS.md`](../../STATUS.md#releases).

## What was done

**Order:** #309 (npm production-minor-patch group) → #308 (npm dev-dependencies group). #296 follows
#309, because it contains it.

| PR | Bump | Result | Read at | What it took |
|---|---|---|---|---|
| #309 | production group, 4 updates (`hono` 5.0.3 → 5.0.6, `@hono/node-server` 2.1.13 → 2.2.0, `postgres` 4.3.0 → 4.4.0, `lucide-react` 1.94.0 → 1.96.0) | green | `79a955c` | nothing: already current. Classified routine |
| #308 | dev group, 2 updates (`typescript-eslint` 8.76.0 → 8.77.0, `vite` 8.4.4 → 8.4.6) | green | `162ff0e` | nothing: already current. Classified routine |
| #296 | `radix-ui` 1.8.4 → 1.10.1, **not Dependabot's** | green | `dd0c7f7` | the five strict-CSP patches regenerated again; contains #309 |

Both Dependabot heads were already 17/17 on a merge base of `af0c13c`, the tip of `main`, so the skip
rule covered them and no subagent ran.

## Decisions taken

- **#309 is routine, and not urgent.** `hono` 5.0.5 fixes three security issues. They need a streaming
  `GET` body, `validator()` or `hono/jsx`, and the API uses none of them. `@hono/node-server` 2.2.0
  only drops Node 20. The `postgres` changes are fixes, mostly to cursors, cancellation and
  subscriptions, which nothing here calls.
- **#308 reaches no image.** Vite only runs the tests here; Next.js builds the web application.
- **#296 moves to 1.10.1 instead of merging at 1.9.1.** The previous run kept it at 1.9.1 because
  1.10.1 was inside the 2-day cooldown. That ended before this run, and Dependabot failed on
  `radix-ui` again the same day. #296 was still unmerged, so moving it on saves a second round on the
  same five patches.
- **The substitutions are the same; one patch had to be rewritten.** `roving-focus` no longer applied,
  because the event handlers beside the patched line changed. The line itself did not. The other four
  applied with offsets. Compared across every Radix package, the new style code in 1.10.1 sets
  properties from script, which `style-src` does not restrict. The one possible exception is
  `navigation-menu`, which prisme does not use.
- **#296 is stacked on #309** because `lucide-react` and `radix-ui` are adjacent lines of
  `packages/ui/package.json`, and the two branches conflicted. Every other pair of open branches
  merges cleanly.
- **Release: nothing to cut today.** Since `v0.28.4`, `main` has gained one documentation row, and
  `facts.sh` computes `none`. Once #296 merges the version is a **patch**: dependency moves only, with
  no `feat`, ADR or migration. The tag `v0.28.5` does not exist.

## Surprises

- **`main` shows a red check that is not about the code.** Dependabot's failed npm run sits on
  `af0c13c`, and `/release` §1 refuses a commit with any failed check. The next merge moves `main` past
  it. Merging #296 removes the cause until Radix next moves one of the five packages.

## Follow-ups

- **Human:** merge #309, then #296. Merging #296 alone brings #309 in with it. Merge #308 at any time,
  close #299 (superseded, and it conflicts with `main`), and review #297. Then merge #298.
- **Next scheduled run:** once #296 is on `main` and `main` is green, cut `v0.28.5` by following
  `/release` §3–§6, name in it whatever else of this wave has merged, and replace the pending row in
  `STATUS.md` with the cut row. If only #309 has merged, cut `v0.28.5` with that, and leave #296 for the
  next patch.
- No `ignore:` entry is proposed for `.github/dependabot.yml`.

## Specs touched

none.
