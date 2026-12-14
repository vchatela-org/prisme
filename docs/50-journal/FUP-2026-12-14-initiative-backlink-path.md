# FUP · 2026-12-14 · Every backlink prisme wrote to an initiative was a 404

**Agent:** Claude · **Duration:** one run · **PR:** pending · **Outcome:** the managed line in an
anchor's description now names the page route, and the old plural path redirects to it.

## What was found

- The first line of every anchor task's description is prisme's: a backlink to the initiative, then
  the managed-fields marker. `managedLine` built it as `${base}/initiatives/:id`.
- `/initiatives` is the **API's** collection path. The web page is `/initiative/:id` — singular, the
  route directory `apps/web/src/app/(backlog)/initiative/[id]`. No plural web route ever existed.
- So every backlink prisme has written since the planner landed (`feeb606`, W04) lands on Next's
  *This page could not be found*. Found from a link the owner had in the task tool on a mirror task.

## What was done

- `managedLine` writes `/initiative/:id`, with a comment naming the confusion — every other
  `/initiatives` reference in the repository is an `apiFetch` or a server action, i.e. the API.
- A regression test asserts the line contains `/initiative/` and does **not** contain
  `/initiatives/`; the other two assertions on the line follow the singular path.
- A thin route at `apps/web/src/app/(backlog)/initiatives/[id]/page.tsx` redirects `307` to
  `/initiative/:id`.

## Decisions taken

**Fix the generator, not the route name.** Renaming the page route to `/initiatives` would have
touched every href in the web tree and the API's own vocabulary to accommodate one wrong string.
The backlink is one line; the routes are fifteen links and a convention.

**Keep a redirect for the links already out.** The reconciler replaces a managed first line on its
next apply, so an active anchor heals by itself. A link that was copied, bookmarked or pasted into a
comment is not a description line and the pass cannot reach it, so the legacy path resolves rather
than staying broken. It can be deleted once no one holds a pre-fix link.

**No data repair.** Nothing is stored that holds the wrong URL: the description is reconciled from
the desired state, and the redirect covers the gap between deploy and the next successful apply.

## Checks

- `vitest --project unit apps/sync/src` — 41 files, 538 tests, green.
- `tsc --noEmit` for `apps/sync` and `apps/web` — green.
- `eslint` and `prettier --check` on the three touched files — green.
- CI on the pull request — see the PR.

## Follow-ups

- The first apply after deploy rewrites the first line of every bound anchor. Existing links heal
  there; the redirect is only for copies.
- No other web-facing path is built outside `apps/web` except the objective and key-result lines,
  and both name routes that exist (`/objectives/:id`).
