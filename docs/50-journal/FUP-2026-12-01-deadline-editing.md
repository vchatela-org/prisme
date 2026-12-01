# FUP · 2026-12-01 · A deadline is editable on the initiative page

**Agent:** Claude · **Duration:** one run · **PR:** pending · **Outcome:** the initiative detail
screen's *Dates* section is writable for the two dates prisme owns; `due` still has no control.

## What was found

- The API could already change both dates. `PATCH /initiatives/:id` accepts `deadline` and
  `earliestStart`, each `nullable` so `null` clears it, and the Postgres store distinguishes
  *absent* from *null* — the write a clear needs was there.
- The UI could not. The *Dates* section rendered all four dates through one read-only `Field`, so a
  deadline that moved could only be changed through MCP or the API. Creation had a date input; the
  detail page did not.

## What was done

- A server action `saveDates` (`apps/web/src/lib/actions.ts`) parses the date(s) as `YYYY-MM-DD` or
  `null`, names each field into the PATCH body (no spread), and revalidates the initiative and the
  timeline — a deadline moves a marker, an earliest start moves the plan.
- A client component `DateFieldEditor` (`initiative/[id]/date-field-editor.tsx`) gives each date a
  native date input, a *Save* shown only when the value differs, and a *Clear*. A refused write puts
  the control back to the API's value rather than leaving a change that reads as saved.
- The *Dates* section uses it for **deadline** and **earliest start**; *planned start* and *planned
  end* stay read-only, because the schedule engine owns them.

## Decisions taken

**Both prisme-owned dates, not deadline alone.** `docs/11-ownership.md` marks `deadline` and
`earliest_start` as prisme's (`P`); they sat read-only in the same section for the same reason and
are the same editor. Editing one and not the other would have implied a difference in ownership that
the contract does not draw.

**No `due` control, deliberately.** The task tool owns `due`; a field for it here would be prisme
quietly taking ownership (ADR-0003, Rule 2). The section's description says so where the reader is.

**Nothing is computed in the browser.** The new value is written and the page is asked again; the
plan, the score and the feasibility flag are the API's, unchanged from before.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` all green locally. Driven in the harness:
set a deadline, read it back from the database; clear it, read back null; set an earliest start,
read it back. The one harness check that fails (`an expired token → 401`) fails on `main` too and is
outside this change.

The required `dependency audit` was red on arrival, on a lockfile identical to `main`: two
advisories (`cross-spawn`, critical; `minimatch`, high) were published after `main`'s last green run.
Both are dev-only under eslint and both have patches, so they are pinned forward in
`pnpm-workspace.yaml` (`cross-spawn` to 7.1.x, `minimatch` to ≥11.0.7) with the reason beside them
— not waived. An acceptance entry would have been refused anyway: ADR-0043 excludes a critical
advisory.

## Privacy

Fixtures only. The entry names no real initiative, date or host. No screenshots committed.
