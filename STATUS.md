# STATUS

*Where prisme is, in one screen. Updated by hand — agents update their own row on completion.*

**Last updated:** 2026-09-26 · **Current phase:** P0 **frozen** — **every workstream has landed** and
the follow-up wave has closed what they recorded. Waves 3 and 4 completed with W09
([#30](https://github.com/vchatela-org/prisme/pull/30)), W10
([#31](https://github.com/vchatela-org/prisme/pull/31)), W11
([#32](https://github.com/vchatela-org/prisme/pull/32)) and W13
([#33](https://github.com/vchatela-org/prisme/pull/33)), and **W15 closes wave 5** as
[#34](https://github.com/vchatela-org/prisme/pull/34). W00–W15 are all 🟢. **What stands between the
repository and the functional phase is no longer a workstream but the rows below marked 🟡**, found
by reading the journal entries rather than by any check; what remains beyond them is a human's: the
gate before the first outward write, and the open decisions below

---

## Phases

| Phase | What it delivers | Exit criteria | State |
|---|---|---|---|
| **P0** | Data model, ownership matrix, scoring contract, workstream briefs | Model reviewed and frozen; every field singly owned; both rituals map onto surfaces | 🟢 **frozen 2026-09-15** |
| P1 | Foundations + read-only ingest + Focus & Areas | prisme answers "what now?" from real data, writing nothing | ⚪ not started |
| P2 | Initiative ownership + reconciler write-back | A week of reviews with no manual copying and no drift | ⚪ not started |
| P3 | Reviews in-app (weekly → yearly) | Weekly review runs entirely in prisme | ⚪ not started |
| P4 | KPI & history | Balance chart changes at least one decision a month | ⚪ not started |
| P5 | Timeline / Gantt & dependencies | Moving one initiative correctly replans its dependents | ⚪ not started |
| P6 | MCP + API hardening | An agent can run a review end to end | ⚪ not started |
| P7 | Objectives / OKR + write-back | OKRs authored in prisme, reported in the document tool | ⚪ not started |
| P8 | Readings, Rituals, Signals lanes | Lanes measured, backlog uncontaminated | ⚪ not started |
| P9 | Capture, PWA, notifications | Capture from a phone in under 10 seconds | ⚪ not started |

Detail and rationale: [`docs/30-roadmap.md`](docs/30-roadmap.md).

## Workstreams

| # | Workstream | Depends on | Wave | State | PR |
|---|---|---|---|---|---|
| [W00](docs/40-workstreams/W00-foundations.md) | Foundations: monorepo, CI, images, DB, migrations, observability | — | 1 | 🟢 | [#5](https://github.com/vchatela-org/prisme/pull/5) merged |
| [W01](docs/40-workstreams/W01-domain-scoring.md) | Domain model + pluggable scoring registry | — | 1 | 🟢 | [#17](https://github.com/vchatela-org/prisme/pull/17) merged |
| [W02](docs/40-workstreams/W02-schedule-engine.md) | Schedule & dependency engine | W01 | 2 | 🟢 | [#19](https://github.com/vchatela-org/prisme/pull/19) merged |
| [W03](docs/40-workstreams/W03-connectors.md) | Connectors, read path | — | 1 | 🟢 | [#18](https://github.com/vchatela-org/prisme/pull/18) merged |
| [W04](docs/40-workstreams/W04-reconciler.md) | Reconciler: plan/apply, conflicts, intent channel | W01, W03 | 2 | 🟢 | [#21](https://github.com/vchatela-org/prisme/pull/21) merged |
| [W05](docs/40-workstreams/W05-api.md) | REST API + OpenAPI | W01, W03 | 2 | 🟢 | [#22](https://github.com/vchatela-org/prisme/pull/22) merged |
| [W06](docs/40-workstreams/W06-mcp.md) | MCP server + dry-run write guards | W05 | 3 | 🟢 | [#26](https://github.com/vchatela-org/prisme/pull/26) merged |
| [W07](docs/40-workstreams/W07-design-system.md) | Design system & app shell | W00 | 1 | 🟢 | [#20](https://github.com/vchatela-org/prisme/pull/20) merged, [#28](https://github.com/vchatela-org/prisme/pull/28) |
| [W08](docs/40-workstreams/W08-ui-focus.md) | UI: Focus, Backlog, Inbox | W05, W07 | 3 | 🟢 | [#27](https://github.com/vchatela-org/prisme/pull/27) merged |
| [W09](docs/40-workstreams/W09-ui-areas-kpi.md) | UI: Areas, Balance, KPI dashboard | W05, W07 | 4 | 🟢 | [#30](https://github.com/vchatela-org/prisme/pull/30) |
| [W10](docs/40-workstreams/W10-ui-timeline.md) | UI: Timeline / Gantt | W02, W05, W07 | 4 | 🟢 | [#31](https://github.com/vchatela-org/prisme/pull/31) |
| [W11](docs/40-workstreams/W11-ui-objectives-reviews.md) | UI: Objectives, KRs, Review wizard | W05, W07 | 4 | 🟢 | [#32](https://github.com/vchatela-org/prisme/pull/32) |
| [W12](docs/40-workstreams/W12-adoption.md) | Adoption queue & migration, no-duplicate guards | W03, W04 | 3 | 🟢 | [#29](https://github.com/vchatela-org/prisme/pull/29) merged |
| [W13](docs/40-workstreams/W13-backfill.md) | History backfill → capacity actuals | W03 | 4 | 🟢 | [#33](https://github.com/vchatela-org/prisme/pull/33) |
| [W14](docs/40-workstreams/W14-security.md) | Security: assertion verifier, token store, CSP, CI gates | W00 | 2 | 🟢 | [#23](https://github.com/vchatela-org/prisme/pull/23) merged |
| [W15](docs/40-workstreams/W15-creation-flows.md) | Creation flows: capture, initiative, project | W04, W05, W07 | 5 | 🟢 | [#34](https://github.com/vchatela-org/prisme/pull/34) |

⚪ not started · 🟡 in progress · 🟢 done · 🔴 blocked · **PR** is the pull request carrying the
workstream, `—` until one is open, and the one that landed it once the row is 🟢.

**Every workstream lands as a pull request on a `ws/<id>` branch, and stops only when it is green** —
green read back from the pull request after the last push, not assumed from a local run.
The agent fills in [the template](.github/pull_request_template.md) — features, specs, every check by
name and result, privacy position, what it did not do. **A human merges**; no agent merges its own
PR. `main` is protected: a pull request is required, the checks below are required, and `enforce
admins` is on, so the bypass an agent used to have through the owner's token is gone.

Required on every PR, as of W00 (#5):

`privacy deny-list` · `gitleaks` · `security gate self-test` · `internal links` ·
`dependency review` · `typecheck` · `lint` · `test` · `build` · `dependency audit` ·
`golden fixtures` · `images` · `CodeQL (actions)` · `CodeQL (javascript-typescript)` ·
`CodeQL (python)`

✅ **Both are now enforced on `main`.** W14 found, on 2026-09-18, that the required-check list did
**not** include `golden fixtures` — despite this file claiming it since W01 (#17) — and that
`security gate self-test` had never been added. Branch protection is a setting a human makes, not
an agent silently, so W14 listed it rather than changing it; it was closed the same day, by hand,
and read back from the API to confirm — [the W14 entry](docs/50-journal/W14-2026-09-18-security.md).
A list of required checks that nobody reads back is how a gate stops being required without anybody
deciding it should.

`security gate self-test` (W14) is the negative control for the two secret scanners: it plants a
generated secret and a generated deny-list hit in a throwaway worktree and fails if either scanner
accepts them — or if a clean tree is rejected, because a deny-list that refuses everything is not a
working one. W00 watched both fail by hand once; this is that, on every pull request, because a
`paths:` filter or a bad merge turns a gate into decoration and the build stays green either way.

`images` builds all three images, Trivy-scans them, and asserts what is only checkable on a real
container: that `prisme-api` and `prisme-sync` are the same digest, that neither runs as root, that
`/healthz` answers with an unreachable database while `/readyz` returns 503, and that a missing
required variable stops the process with the variable named. `dependency audit` runs
[`scripts/dependency-audit.py`](scripts/dependency-audit.py), which runs
`pnpm audit --audit-level=moderate` and **fails closed** when the advisory database does not answer —
naming which of the three outcomes it saw, so *unchecked* is never read as *vulnerable*
([ADR-0027](docs/20-decisions/0027-audit-gate-fails-closed.md), Accepted). `golden fixtures` (W01, #17) refuses a change to a scoring
golden file that does not bump the method's `version` — without it, two runs of "version 1" can mean
two different things and every stored score becomes unattributable (ADR-0006). Each became required
from the commit that added it. W14 still owns its own additions. Rules, and what to do at each
ending:
[`docs/40-workstreams/README.md#checks`](docs/40-workstreams/README.md#checks).

Both security gates have been **watched fail** and are not taken on trust —
[the W00 entry](docs/50-journal/W00-2026-09-15-foundations.md) records how, and the two things that
surprised us while doing it. As of W14 that is no longer a memory: `security gate self-test` watches
them fail on every pull request, so a gate that quietly stops firing is a red build rather than a
green one.

**W00–W05, W07 and W14 have landed — wave 2 is complete.** Nothing any of them depends on is open.
W07 (#20) closed wave 1; W04 (#21) landed the reconciler, so `plan` and `apply` are real and the
write freeze is the only thing standing between prisme and an outward write — which unblocks
**W12**. W05 (#22) landed the API contract, so **W08–W11 have everything they compose from** and
**W06 is unblocked**: its tools wrap the same service layer rather than the routes, and W14 has
already built the diff-bound confirmation mechanism they need.

**W06 is the first of wave 3** ([#26](https://github.com/vchatela-org/prisme/pull/26)): seventeen MCP
tools on one stateless endpoint, wrapping the same service layer the REST routes call. Every write
tool is a dry run returning a diff and a token bound to it, verified against a plan **re-derived at
execution time** — so a confirmation cannot authorise a diff nobody saw, and goes stale the moment
the world moves. The endpoint reads the *tool's* scope before it authenticates and hands that to the
authorizer, which is what makes W14's kill switch reach a tool written today with nothing in W06
noticing. The MCP protocol is implemented against its specification rather than taken from the
reference SDK — [ADR-0024](docs/20-decisions/0024-mcp-without-the-sdk.md), which accepts out loud
that conformance is now ours.

**W08 is the second** ([#27](https://github.com/vchatela-org/prisme/pull/27)): Focus, Backlog, Inbox
and initiative detail — the screens prisme is actually used from. Every decision they make is a pure
function in `apps/web/src/lib`, tested without a browser, and nothing above it computes a score: the
ranking and its explanation are displayed exactly as the API returns them. Driven against a
fixture-derived dataset through a throwaway local identity provider, because `packages/auth` has no
development bypass and the middleware resolves a real JWKS before any route renders — which is
correct, and which every remaining UI workstream will have to solve again.

That run surfaced one cross-workstream defect, and it is now **closed**
([#28](https://github.com/vchatela-org/prisme/pull/28)): W14's CSP refuses every server-rendered
`style` attribute, a nonce cannot authorise one, and `<AreaBadge>` and `<BalanceMeter>` painted
their colour that way — about a hundred violations per page, and no area colour until hydration.
The policy did not move. Colour now reaches HTML as a literal utility class and SVG as a `fill`
attribute, both derived from the area's slot, and the balance meter's fill is an SVG `rect` because
a length that comes from data is exact as an attribute. The repository's first component test
renders the design system and asserts the markup carries no `style=`, so this cannot come back
unseen. What was left on the gallery was twelve violations from Radix's own markup, recorded in
[the entry](docs/50-journal/W07-2026-09-19-csp-inline-style.md) with its options — two of them made
a hidden native control visible, which is what made them a rendering defect rather than console
noise. **They are closed to zero**: five patches in `patches/`,
each naming a class the token sheet generates, with four render cases that fail **by name** if a
dependency bump invalidates one ([#41](https://github.com/vchatela-org/prisme/pull/41)).

**W09 opens wave 4** ([#30](https://github.com/vchatela-org/prisme/pull/30)): Areas, area detail,
the Year Review and the KPI dashboard — declared versus observed capacity, which is the view that
exists in no other tool and the reason prisme allocates before it ranks. The rule the workstream is
really about is the year boundary, and it is a lookup rather than a convention: weights are held per
year, a bucket resolves its own, and writing 2027's allocation leaves 2026's target line exactly
where it was — proved against a live instance, not only in a test. Cycle time is **deliberately not
drawn**: prisme records no moment at which an initiative started, and reconstructing one from the
event log is aggregation the API owns.

Two defects it found matter to everyone. **Every write from `apps/web` was being answered `403`** —
W14's CSRF check requires an `Origin` on the assertion path, `apiFetch` sent none, and that silently
broke W08's status and estimate writes and W12's three adoption decisions. Reads were unaffected,
which is why four screens shipped without anyone seeing it. And **`packages/ui`'s charts could not be
rendered from a server component at all**, because `format` is a function prop and a function cannot
cross that boundary — a `500` on first open, after every check had passed. Both are fixed here, the
second additively, so **W10 and W11 will not hit either**. What is *not* fixed, and is now the most
visible thing left: area colour collides on every screen, because the pinning map `packages/ui`
provides is mounted nowhere but the gallery —
[the entry](docs/50-journal/W09-2026-09-19-ui-areas-kpi.md).

**W10 is the second of wave 4** ([#31](https://github.com/vchatela-org/prisme/pull/31)): the
Timeline — bars, dependency edges, the critical path, deadline markers and drag-to-replan. Nothing
on the screen computes a date: the plan comes from `/timeline`, a drag asks what a move would do and
renders the answer, and committing writes `earliest_start` — the only scheduling date a human owns.
No deadline is written from this screen and there is nowhere for it to be.

It found the same shape of missing dependency W12 did, and closed it: **W02 built `replan` and W05
never exposed it**, so the drag had nothing to ask. `GET /timeline/replan` is that endpoint, and it
is a `GET` on `read:timeline` deliberately — a preview writes nothing, and behind a write scope it
would go dark exactly when W14's kill switch is pulled, which is the moment somebody most wants to
know what they are about to be unable to do. A move is a *request*: a dependency or a full area can
refuse the day a bar was dropped on, and the panel says so rather than drawing the bar somewhere
else. Five defects no check could see, including a bar whose hit area was the width of the plot,
and the **left-edge mirror** of the axis-clipping bug W09 fixed on the right — writing one test and
not its mirror is the mistake worth remembering. The harness was built and thrown away for the
fourth time, and the entry now carries the three details that cost the most time —
[the entry](docs/50-journal/W10-2026-09-19-ui-timeline.md).

**W11 is the third of wave 4** ([#32](https://github.com/vchatela-org/prisme/pull/32)): Objectives,
key results and the four cadence reviews — the screens where decisions are actually made. The wizard
encodes the cadence map's step *shapes* row for row and never a concrete checklist, which is instance
data; each step renders the data it is about, because a checklist that merely lists steps is no
better than the paper one. Resume is the **first unticked step**, not the furthest reached, and every
tick is a read-merge-write: `PATCH /reviews/:id` replaces the checklist wholesale, so sending only
the steps this build knows would delete an instance's own. Closing is its own action, because it
takes the capacity snapshot and the API never retakes it.

It found two defects older than itself. **`areaListSchema` has never parsed a real `/areas`
response** — the endpoint is not paged and the schema has demanded `total`, `limit` and `offset`
since W08 — so Focus, Backlog, Inbox, Adoption and initiative detail have all been showing the area
*key* where they meant the name, quietly, because `health` instead of `Health` reads as a styling
choice. And **`fixtures/objectives.json` was loaded by nothing**: listed in the fixtures README,
written with coverage notes naming this workstream, and never once put in a database — so it had
drifted to three statuses the schema's CHECK constraint forbids. `seedFixtures` now loads it. Both
are fixed here. What was **not** fixed here: `fixtures/` carried no task mirror, so
`progressComputed` was null on every key result from a plain seed and ADR-0013's divergence — the
behaviour this workstream exists to surface — could only be reached by hand-seeding rows inside a
test, which is a test of the hand-seeding rather than of the divergence. `fixtures/task-mirror.json`
now carries one, six divergence cases among its rows
([#36](https://github.com/vchatela-org/prisme/pull/36)).
The harness was built and thrown away for the **fifth** time —
[the entry](docs/50-journal/W11-2026-09-20-ui-objectives-reviews.md).

**W13 closes wave 4** ([#33](https://github.com/vchatela-org/prisme/pull/33)): completion history
turned into per-area capacity actuals, ritual adherence and materialised weeks. Until now the only
completions prisme held were in `task_mirror` — the *anchor subtree* — so the balance factor was
computed from whatever fraction of a life happened to sit under an anchor in the last four weeks.

The decision the rest of it hangs off is that **`completion_history` stores the external location
and not an area**. Attribution is re-made from `area_mapping` on every pass, so adding a mapping for
a project that has existed for years re-attributes years of history without fetching a page — proved
live: one mapping row took a corpus from 68 unattributable completions to zero, with **zero windows
fetched**. Idempotence is likewise structural rather than careful: `(external_task_id, completed_at)`
is the identity of a completion, so a re-run cannot double-count whatever the caller does.

One defect only a real second run could find, and it is the instructive kind. The materialised weeks
and the covered instants are **not the same range** — bucketing is by Monday, so a backfill starting
on a Sunday writes a row for the week before it — and the delete missed it while the insert did not.
The in-memory store had the *identical* off-by-one, so the unit suite agreed with the SQL and both
were wrong, and every fixture started on a Monday, which is the one case that cannot fail. A new
table with a foreign key also turned **106 tests red in two suites nobody had touched**, which is
the deliberate absence of `truncate … cascade` working as designed.

What was **not** done: `capacity_week` had no reader — `/areas` and `/kpi` still aggregated
`task_mirror` — and the **document tool was not read**. Both were follow-up rows rather than gaps in
W13, and **both are closed**: the dashboard reads the materialised weeks in preference to the anchor
subtree ([#38](https://github.com/vchatela-org/prisme/pull/38)), and the role bindings load so both
tools are read ([#39](https://github.com/vchatela-org/prisme/pull/39)). What the second closure does
**not** buy is the declared-duration tier: it needs a bound `processes_db` *and* a named duration
property, and an instance with neither leaves the preference order two-tier and says so rather than
passing a two-tier estimate off as a three-tier one — the **rituals row below** names what is left.
[The entry](docs/50-journal/W13-2026-09-20-backfill.md).

**W15 closes wave 5, and the project's sixteen workstreams**
([#34](https://github.com/vchatela-org/prisme/pull/34)): quick capture, new initiative, new project,
and the ledger that makes a multi-tool creation survivable. There is **no transaction spanning two
SaaS APIs**, so the intention is committed before anything outward is attempted: a project is a
prisme row, a task-tool project, one section per subtopic and perhaps a page, and a failure partway
through leaves a screen saying which parts exist rather than a workspace to go and audit.

Two things in it are worth knowing before reading the diff. **The idempotency key is stored on the
row, not derived per pass** — the opposite of the reconciler's rule, and deliberately: a creation is
one logical write that outlives a pass, so every retry carries the same key forever and the tool
recognises the second send as the first. That is what closes the window the whole ledger exists for,
the writer succeeding and the process dying before the id is recorded. And **promotion satisfies
ADR-0010 guard 2 rather than re-implementing it**: the initiative is inserted with
`external_anchor_id` already set, so the planner is structurally unable to emit a create for it —
proved by running the *real* planner over the promoted initiative, with a control that removes the
anchor and watches the same planner emit one.

Six defects only running found, and one that is everybody's. **`GET /areas?limit=200` answers
`400`** — `noQuery` is strict and refuses an unrecognised key rather than ignoring it — so Focus,
Backlog, Inbox, Adoption and initiative detail have each been taking their area list's failure path
on every load since W08. W11 recorded it as harmless; it was not. Fixed in all five. The other five
include a route group that served every new screen at the wrong URL, `sql.json()` failing on the
Drizzle-wrapped client the API actually runs with — **invisible to an integration suite that builds
a bare one**, which is now a follow-up in its own right — and a frozen deployment recording every
intent as failed, so a correctly-configured instance showed a red CronJob every fifteen minutes.

What was **not** done, and it was a decision rather than a gap: **ADR-0011's *Create page* could not
be implemented** — no role key named where a narrative page would live, none was a template, and the
least-privilege table granted the document-tool token no capability that would cover it. W15 recorded
the intent, the converge pass blocked it with the reason on the line, and *Link existing page* worked.
**The decision is taken and the gap closed.**
[ADR-0025](docs/20-decisions/0025-page-creation-needs-a-role-vocabulary.md) is **Accepted 2026-09-21**,
implemented in the pull request that accepted it — two role keys, two template bindings, and a
`create` capability narrower than `write` — and
[ADR-0028](docs/20-decisions/0028-capture-pages-get-a-role-pair.md) **Accepted 2026-09-24** gave a
capture the pair it was missing. *Create page* works for an initiative, a project and a capture
([#40](https://github.com/vchatela-org/prisme/pull/40),
[#69](https://github.com/vchatela-org/prisme/pull/69)).
[ADR-0030](docs/20-decisions/0030-page-stores-are-databases-with-native-templates.md) **Accepted
2026-09-26** then made each store a database and its templates the database's own, removing the
template roles and the block copy; the block reasons left are an unbound store and a store holding
no template, each named on Settings → Notion
([#103](https://github.com/vchatela-org/prisme/pull/103)).
[The entry](docs/50-journal/W15-2026-09-20-creation-flows.md).

**W12 closed wave 3** ([#29](https://github.com/vchatela-org/prisme/pull/29)): the adoption path,
which is the highest-risk workstream in the project and the one thing standing between prisme and
years of existing work. It is `plan`-only by shape rather than by a flag — `adopt` takes two *read*
clients and a store whose only write is a candidate mirror, so there is no outward door for a caller
to find. The scan is level-triggered like every other pass: the whole external world in, the whole
queue out, and `adoption_candidate` replaced wholesale. Decisions live in `entity_link` and
`adoption_ignore`, which a scan never touches.

Two things in it are worth knowing before reading the diff. **Rule 4 needed more than a threshold**:
pure Sørensen–Dice scores `Review the 2026 budget` against `Review the 2027 budget` at 0.90, and no
threshold separates that pair without rejecting every real near-match too — so a fuzzy proposal now
requires the score *and* a word-level agreement test, and a ten-pair near-miss corpus is refused even
at a threshold of zero. And **the queue holds only what would become an entity**: a loose task, a
principle and a signal are counted and reported, never queued, because nobody works a queue of four
thousand. A 4 020-object corpus produces a queue of five, asserted rather than hoped.

The document-tool half of the classifier was built and unit-tested but **not reachable** when W12
landed: nothing in this repository loaded the role bindings, so `createDocToolClient` had no caller
and the scan ran on the task tool alone — saying `document tool   not read` in its header rather than
pretending otherwise. That was a missing dependency rather than a gap in W12, and it is closed: the
bindings load, the adoption scan is handed a document-tool client
([#39](https://github.com/vchatela-org/prisme/pull/39)), and an instance that has bound only some of
the roles scans what it has and reports which role it did not read.
[The entry](docs/50-journal/W12-2026-09-19-adoption.md).

**The API now has a caller.** Until W14, every route declared a scope and no authorizer was
installed, so the API answered `401` to everything. #23 installs the mechanism: a verified identity-
provider assertion for humans, Argon2id-hashed scoped tokens for agents, deny-by-default on every
route, an API-level kill switch that withholds write scopes, and a strict CSP on the web tier. Its
two settings follow-ups — the required-check list and secret scanning — were closed by hand the
same day, [#24](https://github.com/vchatela-org/prisme/pull/24). **Wave 3 (W06, W08, W12) is now
fully unblocked**, and **W13** was already. W00's
remaining follow-ups —
including the Docker build fix its first publish found, and the re-tag that has to follow it — are in
[the close-out entry](docs/50-journal/W00-2026-09-15-close-out.md). Scheduling guidance, and the one
wave that will conflict:
[`docs/30-roadmap.md#scheduling-the-agents`](docs/30-roadmap.md#scheduling-the-agents).

## Follow-up wave

The sixteen workstreams landed and each recorded what it deliberately did not do. This wave closes
those gaps. It is not a workstream: there is no brief, and each row is a follow-up recorded in a
journal entry rather than a unit of planned work.

| Gap | Recorded by | State | PR |
|---|---|---|---|
| The integration suite builds a bare DB client, so a whole class of serializer defect is invisible to it | W15 (W11 predicted the shape) | 🟢 | [#35](https://github.com/vchatela-org/prisme/pull/35) merged |
| `fixtures/` carries no task mirror, so `progressComputed` is null on every key result from a plain seed | W11 | 🟢 | [#36](https://github.com/vchatela-org/prisme/pull/36) |
| Area colour collides on every screen — the pinning map exists and nothing mounts it | W09 (W10, W11 confirmed) | 🟢 | [#37](https://github.com/vchatela-org/prisme/pull/37) |
| `capacity_week` has no reader: the dashboard still aggregates the anchor subtree | W13 | 🟢 | [#38](https://github.com/vchatela-org/prisme/pull/38) |
| **The document tool is not read at all** — nothing loads the role bindings, gating W12, W13 and W15 | W12, W13, W15, W03 | 🟢 | [#39](https://github.com/vchatela-org/prisme/pull/39) |
| ADR-0011's and ADR-0019's *Create page* is unimplementable: no role key names where a page would go | W15 | 🟢 | [#40](https://github.com/vchatela-org/prisme/pull/40) |
| Twelve CSP violations from Radix's own markup | W07 | 🟢 | [#41](https://github.com/vchatela-org/prisme/pull/41) |
| W00 close-out: the publish path had never been exercised, and `v0.0.1`'s images do not exist | W00 | 🟢 (run; `v0.0.1` left alone) | [#42](https://github.com/vchatela-org/prisme/pull/42) |
| `DOCTOOL_BASE_URL` / `TASKTOOL_BASE_URL` in `@prisme/config`: the outward path could not be pointed anywhere without patching a constant by hand | W15, repeated by W03's and W15's follow-ups | 🟢 (does **not** unblock *Open page* — see below) | [#43](https://github.com/vchatela-org/prisme/pull/43) |
| **The reconciler's own metrics are invisible in a deployment** — a CronJob pod is never scraped, so the API serves both sync gauges as a constant `0`: the staleness alert fires permanently and the drift alert can never fire | Found while deploying (nobody had recorded it) | 🟢 | [#44](https://github.com/vchatela-org/prisme/pull/44) |
| **The task tool's entire API was removed** — every read, completion and write returned `410 Gone`, and no test in this repository may call a real API, so nothing here could have seen it | found while preparing the deployment (nobody had recorded it) | 🟢 | [#45](https://github.com/vchatela-org/prisme/pull/45) |
| **ADR-0021's first deployment obligation is undeliverable** — the proxy provider cannot be given a durable asymmetric signing keypair, by the identity provider's design, so a verified-assertion forward-auth path cannot be stood up | found while deploying (nobody had recorded it) | 🟢 [ADR-0026](docs/20-decisions/0026-human-auth-via-oidc.md) **Accepted**; login flow implemented, the client **registered and deployed**, and the forward-auth arrangement it replaced removed — [the entry](docs/50-journal/FUP-2026-09-23-oidc-in-the-cluster.md) | [#55](https://github.com/vchatela-org/prisme/pull/55), [#56](https://github.com/vchatela-org/prisme/pull/56), [#60](https://github.com/vchatela-org/prisme/pull/60) |
| **Opening a Radix `Select` logs two CSP violations** — **not** the popper's runtime inline style, as this row first said: both were `style-src-elem`, two `<style>` *elements* (Radix's select viewport and the scroll lock underneath a popup), which no nonce reached and the server-render guard in `packages/ui` cannot see | the OIDC follow-up, found by driving a write in a real browser | 🟢 | [#67](https://github.com/vchatela-org/prisme/pull/67) |
| A popup's injected stylesheets carry the page nonce — the middleware's `x-nonce` reaches the root layout, and from there Radix's `SelectViewport` and `get-nonce` | FUP-2026-09-24 (this wave) | 🟢 | [#67](https://github.com/vchatela-org/prisme/pull/67) |
| `middleware.ts` → `proxy.ts`, **after** a check that a response still carries the CSP and every other security header | FUP-2026-09-23-repo-hygiene | 🟢 | [#67](https://github.com/vchatela-org/prisme/pull/67) |
| Nothing asserted the web tier sends its security headers: `/healthz` is excluded from the matcher and was the only thing the `images` probe read | FUP-2026-09-23-repo-hygiene | 🟢 | [#67](https://github.com/vchatela-org/prisme/pull/67) |
| No logout control in the UI — `POST /auth/logout` exists, is origin-checked and verified end to end, and nothing called it | FUP-2026-09-22-oidc-human-auth | 🟢 | [#67](https://github.com/vchatela-org/prisme/pull/67) |
| The committed fixture harness — gitignored, stale, rebuilt and thrown away nine times | W07, W08, W10, W11, W15, FUP-radix-inline-styles, FUP-tool-base-urls, FUP-doc-tool-api-version, FUP-2026-09-24 (the tenth session to run without one) | 🟢 [committed](harness/README.md) as `harness/` — a fake identity provider, an idempotent seeder and a login driver. Verified by running it, which found two defects: the seeder truncated the migration ledger under the wrong name (so the API was never ready), and the provider had no `/token` route | [#70](https://github.com/vchatela-org/prisme/pull/70) |
| `is_archived` / `is_locked` are returned by the document tool and unread — undocumented booleans, and mapping one would be a guess | FUP-2026-09-22-doc-tool-api-version | ⏸ **settled, not outstanding** — the tool documents neither field, so mapping one is the guess `packages/connectors/CLAUDE.md` refuses. There is no fix to make; it stays unread | — |
| The initiative detail screen's **Open page** — needs a browser-facing base and a page-id → URL shape, and the tool's own page URL is deliberately unread because it identifies the workspace | FUP-2026-09-21-tool-base-urls, FUP-2026-09-21-page-creation | 🟢 decided: an operator-supplied **URL template** (`DOCTOOL_PAGE_URL_TEMPLATE`) rather than a base, so no vendor path shape enters the repository | [#70](https://github.com/vchatela-org/prisme/pull/70) |
| A capture's page has no role key — ADR-0025's vocabulary names an initiative's page and a project's page, and a capture is neither | FUP-2026-09-21-page-creation, FUP-2026-09-21-tool-base-urls | 🟢 [ADR-0028](docs/20-decisions/0028-capture-pages-get-a-role-pair.md) **Accepted**; the pair exists and the plan's second block reason is gone | [#69](https://github.com/vchatela-org/prisme/pull/69) |
| **The document tool's API version predated the endpoints prisme calls** — the client pinned `2022-06-28` (the era of `/v1/databases/`) while calling `/v1/data_sources/query`, so every query returned `400 invalid_request_url` and the scan printed "document tool not read" | found while preparing the deployment (nobody had recorded it) | 🟢 | [#54](https://github.com/vchatela-org/prisme/pull/54) |
| **Two settings that had stopped doing anything, and a tracked file `.gitignore` already refused** — the `eslint` key in `apps/web/next.config.mjs` is rejected with a warning on every build because Next 16 dropped the option *and* the lint step it controlled, and `.cache_ggshield` was committed before the ignore rule covering it existed | W07, W08, W14 | 🟢 | [#57](https://github.com/vchatela-org/prisme/pull/57) |
| **The deny-list missed camelCase id positions** — `\b(id\|…)` never reaches the `Id` inside `projectId`, so the `v1` id shape went uncovered wherever a TS or JSON body would be pasted; a separator-only rule matches the destructuring rename `projectId: parentExternalId`, which is code rather than data | FUP-todoist-api-v1 (found while migrating to the `v1` API) | 🟢 | [#58](https://github.com/vchatela-org/prisme/pull/58) |
| **No CI gate typechecked test files** — `pnpm typecheck` builds `tsconfig.build.json`, which excludes `*.test.ts`, so **43** type errors had accumulated in five packages, including `apps/sync` fakes that had drifted from the interfaces they stand in for (no `createPage` since ADR-0025, a `Transport` still the pre-seam `{ send }` object) | W06 (which recorded **two** — the gate found 43) | 🟢 | [#59](https://github.com/vchatela-org/prisme/pull/59) |
| **`dependency audit` failed having learned nothing when npm's advisory endpoint was unreachable** — a required check whose red meant *could not check* and *found a vulnerability* at once, blocking merges on branches that changed no dependency | W10's entry, tracked as **OQ-10** | 🟢 (the gate fails closed and says which of the three outcomes it saw; [ADR-0027](docs/20-decisions/0027-audit-gate-fails-closed.md) **Accepted** 2026-09-24) | [#66](https://github.com/vchatela-org/prisme/pull/66) |
| **The decision count was wrong in two files at once** — `STATUS.md` said 7 open while `OPEN.md` held 8, and nothing reads either | found while working the open decisions (nobody had recorded it) | 🟢 (both say 8; the deferred questions now carry checkable triggers) | [#66](https://github.com/vchatela-org/prisme/pull/66) |
| **The skill's own *Scheduling* section prescribed the failure it was meant to prevent** — it told the reader to schedule the wave with `CronCreate` and `recurring: true`, which is **deleted after seven days**, so the schedule expired silently; the installed firings also left three weekdays uncovered, doubled one day, and put the earliest of them inside the inference provider's weekday peak-pricing window for the whole daylight-saving half of the year | found while checking the installed schedule against the provider's own pricing (nobody had recorded it) | 🟢 the section now names four requirements — off the hour, off-peak (outside **12:00–18:00 UTC on weekdays**, converted for both DST states), a durable host scheduler, and a dedicated worktree with a lock — and keeps *weekly is enough*: the cadence was never wrong, the mechanism was | [#71](https://github.com/vchatela-org/prisme/pull/71) |
| **Nothing loads areas, weights or their mappings from the seed path** — `parseBindingsFile` reads only the `documentTool` key and silently ignores `areaMappings`, `seed/areas.json` has no loader, and `pnpm seed:load`, which `seed.example/README.md` documents, exists in no `package.json`; `POST /areas` and `PUT /areas/:key/mappings` have no UI caller and no CLI, so a live instance's areas and mappings can only be set by hand-written calls, while [`docs/17-privacy.md`](docs/17-privacy.md) claims they load from `seed/` | FUP-2026-09-21-role-bindings, met again preparing the functional phase | 🟢 `prisme-sync areas --from` and `bindings --from` loaded them; **superseded** once Settings → Areas and Settings → Notion covered the same tables, and the file path was then removed — the UI and the API are the only way in | [#74](https://github.com/vchatela-org/prisme/pull/74), [#102](https://github.com/vchatela-org/prisme/pull/102) |
| `AREA_COLOR_PINS` must be set by hand and **nothing generates it**, so an instance that pins nothing keeps the collision — `areaColorCollisions` can report the clash and only the gallery calls it | FUP-2026-09-21-area-colour-pinning | 🟢 the **Areas** screen names the colliding areas and prints the line to set, keeping what is already pinned and dealing only the gaps — proved in a browser both with the variable unset and with the proposed map applied. **The operator-facing half was still missing**, and running the deployment's bootstrap on 2026-09-25 is what showed it: configuring every other piece of instance data pins nothing, so the first thing such an instance paints is a collision. The step now exists — the deployment repository's runbook §6e (its PR #1266) — and `docs/13-migration.md` §5's read-path pass checks for it, because no pass, job or gate goes red over it · **superseded**: colours are chosen in Settings → Areas, and the variable is removed | [#75](https://github.com/vchatela-org/prisme/pull/75) |
| **Nothing schedules the backfill** — `capacity_week` stops being refreshed the day the operator stops running the command, and the balance then reads stale weeks while naming them `capacity_week` | FUP-2026-09-21-capacity-week-reader | 🟢 the **daily full pass** re-materialises the trailing `CAPACITY_WINDOW_WEEKS` window; history beyond it is left to `prisme-sync backfill`, and the refresh needs no outward read with no bound document-tool store, so it runs with the write freeze on — **but it fetched nothing**, so the history it re-materialised still stopped at the last backfill; closed by *The balance was frozen at the last backfill* below | [#76](https://github.com/vchatela-org/prisme/pull/76) |
| `review/year` and the area detail call `minutesCaveat` without its source, so two of the three minutes charts do not say which record they are reading | FUP-2026-09-21-capacity-week-reader | 🟢 the three sentences are composed by one pure function (`minutesChartCaveat`) and every chart drawn from attributed minutes now names the record it reads; the test asserts the property over **every** combination rather than one string, which is the shape the defect had | [#78](https://github.com/vchatela-org/prisme/pull/78) |
| The deployment's drift alert was **removed rather than repaired**, and `last_drift_full` is recorded with no reader; `apps/sync/src/main.ts` still sets in-process gauges a CronJob pod can never have scraped | FUP-2026-09-22-sync-metrics | 🟡 **this repository's half is built**; the deployment's is not · the shape decided 2026-09-24 is implemented: `sync_run_state.last_drift_full_objects` (migration 0010) and the **`prisme_sync_drift_full_objects`** gauge, written **only** by a full pass and held across the incremental passes in between by a `coalesce`, so §5's *"above 0 on two consecutive daily full passes"* is now exactly `min_over_time(prisme_sync_drift_full_objects[48h]) > 0`. §5 gained the row and the expression, §16 the pointer, and the three properties that matter are asserted: an incremental pass does not move the series, a measured zero is a sample, and no full pass is an absence. The migration's reversal was **rehearsed on a throwaway database**, not asserted. **What remains is the deployment repository's**: its alert was removed rather than repaired, and re-pointing it at the new series is that side's change. The in-process gauges in `main.ts` stay — vestigial, since the API republishes from the row, and recorded rather than removed because removing them is a separate decision | [#87](https://github.com/vchatela-org/prisme/pull/87) |
| **"Not read" cannot distinguish an unbound role from a refused read** — the privacy reason for the swallow stands; the diagnostic gap is real | FUP-2026-09-22-doc-tool-api-version | 🟢 the swallow stands and the **failure kind** comes back in its place: `unread.ts` keeps vendor vocabulary (never the message, which names the binding) and both reports count it — `not read — 3 refused, 1 unbound_role` | [#79](https://github.com/vchatela-org/prisme/pull/79) |
| `fixtures/` carries no `area_mapping` rows and its task mirror covers only the initiatives that serve a key result, so attribution and computed progress are exercised only partly by a plain seed | FUP-2026-09-21-fixture-task-mirror | 🟢 `fixtures/area-mappings.json` covers the locations the connector fixtures report — one of them refining a section, so the precedence is exercised — and three initiatives that serve no key result carry subtrees, dated **outside** the four-week window so the detail screen is filled without moving every suite's balance numbers | [#80](https://github.com/vchatela-org/prisme/pull/80) |
| Cycle time is drawn nowhere — prisme records no moment at which an initiative started, and reconstructing one from the event log is aggregation the API owns | W09, W10 | ⏸ **deliberate, not outstanding** — an absence a reader would otherwise re-derive | — |
| **The deployment's bootstrap runbook has no step for areas, weights or mappings**, and none for the one-time backfill — so a freshly deployed instance is configured by hand-written calls and serves an empty balance chart | found preparing the functional phase (nobody had recorded it) | 🟢 (deployment repository, and applied there) · **confirmed by measurement 2026-09-24**: the deployed instance's database holds the schema, the role bindings and a populated adoption queue, and **zero** areas, weights and mappings — so the empty balance chart is not a risk, it is the state. **Root cause found 2026-09-25, and it is wider than the runbook**: `prisme-sync areas` exists in no tag before `v0.2.0`, and no earlier tag parses `areaMappings` either — so the instance could not have been configured by command at all, and the bindings Job the runbook *does* document (`v0.0.2`) would have loaded the bindings while silently ignoring the mappings. Steps written, and the pin moved, in the deployment repository's PR #1262. **Run 2026-09-25, and running them turned up a second gap in the same section**: §6 loads prisme's own model into its database and never touches the area colour pinning, which is web-tier configuration ([`15-runtime.md`](docs/15-runtime.md) §2) — so an instance configured completely by that section still painted several areas in one hue, with no job red and nothing saying so. The step is **§6e**, written in the deployment repository's PR #1266, and **applied 2026-09-25**: the map was taken from the screen's own pure function rather than composed, written to the web tier's Vault entry with every other key still present, confirmed byte-identical in the Kubernetes Secret **by hash and never printed**, and the web tier **rolled to it** — a new ReplicaSet and pod reading that secret, on VSO's own hourly refresh rather than a hurried `kubectl patch`. Nothing on this row is left open. The measurement now reads: 10 areas, 8 year weights summing to 100, 36 mappings, 5 role bindings, 16 capacity weeks, and the screens drawn from them — area *names* never keys, a real declared-against-observed balance, and no CSP violation in the console. [The entry](docs/50-journal/FUP-2026-09-25-live-read-path-and-six-e.md) | [#90](https://github.com/vchatela-org/prisme/pull/90) |
| **Nine obligations were missing from this table**, and the file's own rule says a row here is an obligation rather than a note — eight lived in a journal entry, one in nothing at all | found reading the entries while preparing the functional phase (nobody had recorded it) | 🟢 every one of the nine is a row above | [#73](https://github.com/vchatela-org/prisme/pull/73) |
| **Nothing loads rituals** — `prisme-sync` has no `rituals` subcommand, `seed/` carries no ritual file, and `POST /rituals` (behind `write:ritual`) has **no UI caller**: `apps/web` reads `/rituals` in one place and creates none. A live instance's rituals can therefore only be set by hand-written calls — the shape [#74](https://github.com/vchatela-org/prisme/pull/74) closed for areas, weights and mappings. It is the **second precondition of the declared-duration tier**: naming `DOCTOOL_DURATION_PROPERTY` alone flips the report to *read* and still yields **zero** declared durations, because the tier joins a ritual's page to the recurring task it binds and both sides are empty — and ritual adherence is measured *over* rituals, so it is empty for the same reason | found running §7's restore rehearsal against the live instance (nobody had recorded it) | 🟢 **`/rituals` defines and edits them** ([the entry](docs/50-journal/FUP-2026-09-26-rituals-dependencies-conflicts.md)); no seed format by design (configuration is UI-only), and adherence is still recorded rather than computed · [the first entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md) | [#91](https://github.com/vchatela-org/prisme/pull/91), [#97](https://github.com/vchatela-org/prisme/pull/97) |
| **§7's rehearsal prints one figure, and on a fresh instance that figure is empty** — `entity_link` is the number the procedure names as the one that matters, and it is `0` until the adoption queue is worked, so the readout cannot distinguish *restored correctly* from *restored nothing*. The **deployment repository's** half is done: its Job now prints the table count and an exact per-table row count beside `entity_link` — exact counts deliberately, since `n_live_tup` reads 0 for a table nothing has queried yet — and its header no longer says §6e is unapplied. Verified by extracting the Job from the runbook and running it: 35 tables restored, 11 non-empty | found running §7 against the live instance (nobody had recorded it) | 🟢 deployment-repository PR #1273, merged · [the entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md) | [#92](https://github.com/vchatela-org/prisme/pull/92) |
| **The planned instance reset is on no dashboard, and three open items take their timing from it** — the 2026-09-25 session recorded that the instance is *"expected to be reset before real data is loaded"*, and it lived in that entry's follow-up list alone. The **area keys** are the sharpest case: an area's `key` is **immutable** — `PATCH /areas/:key` carries no key — so a key is settled the moment anything references it — and the mappings and the capacity weeks already do — which makes the reset the only cheap moment to choose them. The **restore rehearsal's meaningful run** and the **queue's first real work** follow from the same reset | found working the area-keys item (nobody had recorded it as an obligation) | 🟡 open — owner: the instance's operator · [the entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md) | [#92](https://github.com/vchatela-org/prisme/pull/92) |
| **A follow-up that closes a recorded gap also owes the paragraph above it** — the wave updated this table and left five workstream narratives still asserting the gap in the present tense, so the page's prose and its own register disagreed for five days: W07's twelve CSP violations on the gallery, W11's missing fixture task mirror, W12's callerless `createDocToolClient`, W13's readerless `capacity_week` beside an unread document tool, and W15's *"ADR-0025 … is **Proposed, not Accepted**"* — the last describing an **Accepted** ADR as undecided, which invites a reader to re-open a question that was settled. Nothing sees this class, and the reason is structural: a register row has a PR column to check it against, and a paragraph has nothing | found answering *what decisions remain* (nobody had recorded it) | 🟢 all five corrected in place, in the past tense, each naming the pull request that closed it — and the **journal entries deliberately still say *Proposed***, because they are dated records and a journal is append-only · [the entry](docs/50-journal/FUP-2026-09-26-status-prose-vs-register.md) | [#93](https://github.com/vchatela-org/prisme/pull/93) |
| **Areas, colours, mappings and Notion bindings could only be set from a gitignored file and a CLI Job**, and nothing showed what a role or a mapping pointed at — the API had the area writes and no screen called them | the owner, asking why none of it was in the UI | 🟢 `/settings` overview and editors; migration 0011 · [the entry](docs/50-journal/FUP-2026-09-26-settings-screens.md) | [#94](https://github.com/vchatela-org/prisme/pull/94) |
| **Adopting a task would rewrite it on the first writing pass** — its deadline cleared, its priority reset to the lowest, the task moved to its area's first mapping, each a silent first-time `update` | found writing the user guide (nobody had recorded it) | 🟢 deadline taken into prisme at the link; priority and location left alone until prisme has a decision · [the entry](docs/50-journal/FUP-2026-09-26-adoption-keeps-task-fields.md) | [#95](https://github.com/vchatela-org/prisme/pull/95) |
| **The adoption queue refreshed only when somebody ran a Job, and no takeaway ever reached the Inbox** — the scan had no schedule and no button; the takeaway-type property was never passed and nothing wrote `takeaway` | found writing the user guide (G6, G9, G10) | 🟢 daily scan in the full pass, *Rescan* on `/adoption`, `DOCTOOL_TAKEAWAY_TYPE_PROPERTY`, takeaway mirror · [the entry](docs/50-journal/FUP-2026-09-26-adoption-scan-and-takeaways.md) | [#96](https://github.com/vchatela-org/prisme/pull/96) |
| **Dependencies and conflicts had API writes and no screen** — the initiative screen named dependencies by identifier, and the review's ledger step could not close a conflict | found writing the user guide (G8) | 🟢 dependency editor on the initiative screen; resolve buttons in the review · [the entry](docs/50-journal/FUP-2026-09-26-rituals-dependencies-conflicts.md) | [#97](https://github.com/vchatela-org/prisme/pull/97) |
| **There was no guide to using prisme** — the only draft explained how to deploy and seed it, not what to do with it, and writing it exposed the gaps #94–#97 closed | the owner, asking for a usage guide | 🟢 [`docs/18-user-guide.md`](docs/18-user-guide.md), linked from the README; G5 and G7 left open on purpose (an Accepted ADR, and a P7 decision) · [the entry](docs/50-journal/FUP-2026-09-26-user-guide.md) | [#98](https://github.com/vchatela-org/prisme/pull/98) |
| **A private repository's name was linked from this public page** — the §7 row carried its deployment-repository pull request as a full URL. The **local** deny-list caught it; CI cannot, because that supplement is gitignored by design — which is exactly why the local scan exists. The corollary is worth keeping: a green `privacy deny-list` check was never evidence that nothing private is in a diff | found by the local scan on the first commit of the row above | 🟡 **the worktree is clean and the history is not** — redacted to the prose form every other row in this file uses, but the name is still in `main`'s history ([#92](https://github.com/vchatela-org/prisme/pull/92), merged 2026-09-26). A rewrite is a force-push, which is the owner's call and not an agent's · [the entry](docs/50-journal/FUP-2026-09-26-status-prose-vs-register.md) | [#93](https://github.com/vchatela-org/prisme/pull/93) |
| **Configuration had three ways in** — Settings (UI and API), the web tier's `AREA_COLOR_PINS` from Vault, and the file-and-command seed path (`prisme-sync areas` / `bindings --from`, `pnpm seed:load`, `seed.example/`) wrote the same tables, and a file load silently replaced what the screen had set | owner decision 2026-09-26 | 🟢 the seed path is removed, and so is `AREA_COLOR_PINS` (a Vault-rendered colour map beneath the Settings choice); the UI and the API are the only way in, and the sync side only reads the bindings · [the entry](docs/50-journal/FUP-2026-09-26-configuration-is-ui-only.md) | [#102](https://github.com/vchatela-org/prisme/pull/102) |
| **A page store was a parent page and a template a page prisme copied block by block**, while the owner keeps a database per kind with the document tool's own templates — every store binding checked `refused` on the live instance, and the tool now applies a database's templates itself | the owner, binding the stores ([ADR-0030](docs/20-decisions/0030-page-stores-are-databases-with-native-templates.md), accepted 2026-09-26) | 🟢 stores are databases; template roles and the block copy removed; one template used, several offered, none blocks with its own reason; migration 0012 · [the entry](docs/50-journal/FUP-2026-09-26-page-stores-are-databases.md) | [#103](https://github.com/vchatela-org/prisme/pull/103) |
| **Nothing recorded what prisme sent to either tool** — `event_log` kept a success-only `sync_action` row with no tool and no payload, creations left no trace, and nothing was pruned anywhere; the owner asked for an audit view with filters and a configurable retention before lifting the freeze | the owner, 2026-09-27 ([ADR-0031](docs/20-decisions/0031-outward-writes-are-audited-and-pruned.md)) | 🟢 `external_write` (migration 0013), audited writers at construction, daily prune to a window set in Settings, `/audit` with filters · [the entry](docs/50-journal/FUP-2026-09-27-write-audit.md) | [#105](https://github.com/vchatela-org/prisme/pull/105) |
| **The balance was frozen at the last backfill, and an area's share could not be taken apart** — the daily refresh re-materialised `completion_history` without ever adding to it, so #76's 🟢 above kept the weeks current with a history nothing had fetched since the last `prisme-sync backfill`; and nothing below the weekly sums survived, so no screen could say which tasks made a share | the owner, 2026-09-27 ([ADR-0032](docs/20-decisions/0032-completed-task-titles-are-recorded.md)) | 🟢 the full pass fetches the trailing window before it materialises; completed-task titles are recorded read-only; `capacity_completion` (migration 0014) itemises what `capacity_week` sums; the area page lists it · [the entry](docs/50-journal/FUP-2026-09-27-area-completions.md) | [#106](https://github.com/vchatela-org/prisme/pull/106) |
| **The adoption queue named its candidates without linking them** — a title alone was not enough to decide on, and the page behind it had to be found in Notion by hand, although the link templates and `pageUrl` already served four other screens | the owner, 2026-09-27 | 🟢 a candidate's title opens its page in Notion (or its project in Todoist) in a new tab; a task has no link, since no template exists for one · [the entry](docs/50-journal/FUP-2026-09-27-adoption-open-links.md) | [#108](https://github.com/vchatela-org/prisme/pull/108) |
| **A review that was started could not be abandoned** — an open session stayed open until closed, and closing it would record a review that never happened | the owner, 2026-09-27 | 🟢 *Discard* on the wizard and on the hub deletes an open session after a confirmation that counts what goes; a closed one is refused (409), because a closed review is history · found on the way and **open**: every Radix dialog on a page long enough to scroll trips a CSP inline-style violation, the command palette included · [the entry](docs/50-journal/FUP-2026-09-27-review-discard.md) | [#111](https://github.com/vchatela-org/prisme/pull/111) |
| **The adoption queue could not tell a finished entry from a current one** — an objective for a year long gone is finished, not archived, so it sat in the queue beside this year's, and the only way out was a permanent *ignore*; nor could the queue be narrowed by source or date | the owner, 2026-09-27 | 🟢 a store's *date column* is chosen on Settings → Notion; the queue hides an entry whose period has ended (counted, one click to show) and filters by date, source and area · **open, for the owner:** choose the columns (after *Check again*), then *Rescan* · found on the way: a Notion candidate can only be linked or ignored, never adopted — the mapping-vocabulary question the 2026-09-26 re-scan recorded · [the entry](docs/50-journal/FUP-2026-09-27-adoption-dates-and-filters.md) | [#112](https://github.com/vchatela-org/prisme/pull/112) |
| **A Notion entry never carried an area** — `area_mapping` names only Todoist locations, so every Notion candidate sat outside every area: an action takeaway could not be adopted, an objectives row was never proposed against a key result, and the Area filter never reached one (the *mapping vocabulary* question of 2026-09-26) | the owner, 2026-09-27 ([ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md)) | 🟢 a store's *area column* — one of its relation properties — is chosen on Settings → Notion (migration 0016), each area picks its own page from the Life areas store on Settings → Areas, and the scan gives an entry the area whose page is the one page the relation names; a takeaway's area is Notion's, an objective's and a ritual's are prisme's and only seeded · **open, for the owner:** *Check again*, choose the columns, give each area its page, then *Rescan* · found on the way: adopting a takeaway from the queue and promoting it from the Inbox do not know about each other · [the entry](docs/50-journal/FUP-2026-09-27-adoption-area-column.md) | [#115](https://github.com/vchatela-org/prisme/pull/115) |
| **Ended adoption candidates could only be hidden, so the queue never reached zero** — #112's row above chose "hidden, not ignored"; a hidden row is still undecided, and each *Ignore* went row by row behind its own confirmation. **This reverses that stance**: the owner decided ended rows should be ignored, since reviving a past objective by extending its date almost never happens | the owner, 2026-09-27 | 🟢 `POST /adoption/ignore-ended` ignores every ended candidate under the queue's filters in one transaction — the set computed by the server with the *Ended* filter's own predicate, and refused (409) unless it still matches the digest the view was drawn with; **Ignore all N ended** on the *Ended* view, behind one confirmation · **open, for the owner:** close out the ended rows · [the entry](docs/50-journal/FUP-2026-09-27-ignore-ended.md) | [#114](https://github.com/vchatela-org/prisme/pull/114) |
| **Adopting an action takeaway made an initiative that could never get its task** — #115 gave Notion entries an area, so the queue's *Adopt* reached action takeaways for the first time; it made an `adopted` initiative bound to a page link the reconciler never binds, alongside whatever the Inbox's promotion made — the gap #115's row records as *found on the way* | found on #115, 2026-09-28 | 🟢 *Adopt* refuses a document-tool page proposed as an initiative, before any insert, and points at the Inbox; *Merge* onto the promoted initiative stays open; [ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md) point 5 amended · follow-ups: leave already-promoted takeaways out of the queue; hide *Adopt* where the server will refuse · [the entry](docs/50-journal/FUP-2026-09-28-takeaway-promoted-not-adopted.md) | [#116](https://github.com/vchatela-org/prisme/pull/116) |
| **An objectives page could not be adopted, and the refusal read as an outage** — the scan proposed every objectives page as a key result, which *Adopt* refuses and nothing could be merged onto, so the store had no way into prisme; and the screen worded the API's `400` as "the API did not answer", dropping its reason | the owner, 2026-09-28 | 🟢 an objectives page is proposed and adopted as an **objective**, seeded once — title, area, and `annual`/`monthly` from dates that are exactly one calendar year or month, anything else refused (migration 0017); `adoptRefusal` in `@prisme/domain` is the one rule the write applies and each queue row carries, so a refused row shows why instead of an *Adopt* button, and a `400`/`409`/`422` now reads as *Refused* on every screen; [ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md) point 5 amended · closes #116's *hide Adopt* follow-up · **open, for the owner:** *Rescan* after it rolls · follow-up: *Merge* onto an objective does not set its page link · [the entry](docs/50-journal/FUP-2026-09-28-adopt-objectives.md) | [#118](https://github.com/vchatela-org/prisme/pull/118) |
| **An objective's date could be changed nowhere** — its period was fixed at authoring by a rule in code and copy, Notion's dates are read only at adoption, and nothing writes an objective outward, so a date set wrongly or a plan that moved could not be corrected in either tool | the owner, 2026-09-28 ([ADR-0034](docs/20-decisions/0034-an-open-objective-moves-and-its-page-follows.md)) | 🟢 an **open** objective (draft or active) moves in prisme — **Move period** on its page, `PATCH /objectives/:id` with `type`/`period` — and each move is a `period_changed` event; every pass sets each linked Notion page's date column to the whole year or month, through an *edit* capability only `objectives_db` holds, and a hand edit there is put back as a conflict; Todoist carries no objective period, so nothing is written there (migration 0018) · **open, for the owner:** read `prisme-sync plan`'s objective-pages lines before the first `apply` after it rolls · [the entry](docs/50-journal/FUP-2026-09-28-objective-period.md) | [#120](https://github.com/vchatela-org/prisme/pull/120) |
| **Objectives for a period that has not started showed as active, at the top** — adoption hard-coded `active` while an objective written by hand starts as a `draft`, and the Objectives screen sorts newest period first, so a future year led the page, its counts and its orphans, and the review's progress step | the owner, 2026-09-28 | 🟢 *Adopt* makes an objective a **draft** while its period has not started, in the instance's timezone, and `active` once it has; the Objectives screen folds every period not started under **Upcoming**, whatever the status, and leaves it out of its counts and orphans, as the review's progress and orphan steps do; it comes back on its first day; [ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md) point 5 amended · **open, for the owner:** mark *draft* on the future objectives already adopted, if the badge matters · follow-up: KPI and Year Review attainment ignore the window · [the entry](docs/50-journal/FUP-2026-09-28-future-objectives.md) | [#122](https://github.com/vchatela-org/prisme/pull/122) |
| **Work not under way was still prioritized and measured** — selection read neither `earliest_start` nor a project's status, so work that could not start before a later day, or sat in a paused project, could take a `now` slot and was queued in *Up next*; the Backlog ranked it; KPI and Year Review attainment listed every objective whatever the window | the owner, 2026-09-28 ([ADR-0035](docs/20-decisions/0035-only-what-is-under-way-is-prioritized-or-measured.md)) | 🟢 `notUnderWay` and `objectiveCountsIn` in `@prisme/domain`: selection neither offers nor queues an initiative before its `earliest_start` or in a project that is not active (reasons `not_started`, `project_inactive`), and work in flight keeps its slot; it is scored but not ranked, and the Backlog says why; `GET /kpi` counts only objectives overlapping the window and not draft, and the Year Review keeps its year; the in-flight orphans leave it out; nothing is stored, and each item comes back on its day · follow-up: `propose_now_set` does not warn about it · [the entry](docs/50-journal/FUP-2026-09-28-ongoing-only.md) | [#123](https://github.com/vchatela-org/prisme/pull/123) |
| **Linking a processes row to a ritual left the ritual without its page** — *Link* wrote only `entity_link`, nothing binds a page link for a ritual, and `ritual.external_page_id` was set by the Rituals form alone; so a ritual brought in through the queue kept no page and the declared-duration tier had nothing to read, while the guide said *Link* "joins them" | the owner, 2026-09-28 | 🟢 *Link* of a page onto a ritual sets its process page in the same transaction, compared through `docIdKey` and stored as given; a ritual already naming another page is refused (`409`, worded on screen) and nothing is written, by `ritualPageLink` in `@prisme/domain` · follow-ups: *Merge* onto an objective still sets no page (it would start ADR-0034's outward writes); adopting a processes row as a ritual is offered, not decided · [the entry](docs/50-journal/FUP-2026-09-28-ritual-link-page.md) | [#125](https://github.com/vchatela-org/prisme/pull/125) |
| **A ritual could not recur less often than monthly** — its cadence was daily, weekly or monthly, so quarterly and yearly processes could not be rituals and had no way through the queue | the owner, 2026-09-29 | 🟢 migration 0019 widens the cadence to `quarterly` and `yearly`; adherence is bucketed by calendar quarter or year, one opportunity each; the form, API and specs follow · not done: adopting a processes row as a ritual · [the entry](docs/50-journal/FUP-2026-09-29-ritual-quarterly-yearly.md) | [#127](https://github.com/vchatela-org/prisme/pull/127) |
| **API tokens could not be minted from the UI** — the threat model, ADR-0015 and the W14 brief say they are, but only the API half shipped, so a token (a `write:ritual` one, here) meant a hand-written call carrying the owner's own session; and `POST /tokens` would give a token `admin:tokens`, the scope that mints tokens | the owner, 2026-09-29 | 🟢 *Settings → API tokens* mints (shown once), lists and revokes one or all; `GET /tokens/scopes` supplies the vocabulary; `admin:tokens` is refused at mint (`HUMAN_ONLY_SCOPES`), while the owner's session keeps every scope · not done: a token minted with `admin:tokens` before this keeps working until revoked · [the entry](docs/50-journal/FUP-2026-09-29-token-screen.md) | [#128](https://github.com/vchatela-org/prisme/pull/128) |
| **The API could not be scripted from the docs alone** — bringing a Processes database in as rituals worked, but the `/api/v1` prefix, the scopes a workflow needs, that *Link* is `POST /adoption/decisions`, that a rescan's `ran: false` is a held lock, and the store's area column were all found by reading source | the owner, 2026-09-29 | 🟢 the user guide carries the recipe (read, create, rescan, link, ignore) · not done: the two route descriptions that would say the same at the route · [the entry](docs/50-journal/FUP-2026-09-29-scripting-adoption-recipe.md) | [#136](https://github.com/vchatela-org/prisme/pull/136) |
| **No functional map of the product** — the user guide is organised by screen and the specs by entity, so which object a thing should become, which door it comes in by, and how the loop fits together were nowhere in one place; walking a real setup through the model also surfaced fifteen structural gaps | the owner, 2026-10-26 | 🟢 `docs/19-how-it-works.md` (objects, doors, loop, cadences) with findings S1–S15, all closed · S1 closed in three steps, S2 to S15 in one each (rows below) · [the entry](docs/50-journal/FUP-2026-10-26-how-it-works.md) | [#172](https://github.com/vchatela-org/prisme/pull/172) |
| **An objective or key result kept as a task was never read as one** (S1) — the classifier reads no titles and identity resolution compared a task only with initiatives, so such a task was left in place or offered as an initiative, beside the objective adopted from its page | the owner, 2026-10-28 | 🟢 the adoption scan compares an unlabelled task with key results and objectives on an exact or normalised title in the same area: a key-result match is proposed for *Link*, an objective match is queued as a key result to write first; a linked key result is no longer offered again · not done: the `prisme`-label path and *convert to key result* (S1's other items) · [the entry](docs/50-journal/FUP-2026-10-28-s1-cross-kind-match.md) | [#180](https://github.com/vchatela-org/prisme/pull/180) |
| **Focus shows a proposal as work in flight** — initiatives set to `next` appeared under *Now* when a slot was free, the header counted them as in flight, and their own slot made the area look full | the owner, 2026-10-28 | 🟡 `GET /focus` and `focus_now` split `now` (in flight) from `suggested`; slots count in-flight only; Focus gains *Suggested* with a Start button; Review's refill step lists suggestions first · not done: no change to selection or to any stored status · [the entry](docs/50-journal/FUP-2026-10-28-focus-suggested.md) | [#181](https://github.com/vchatela-org/prisme/pull/181) |
| **A labelled goal became an initiative and nothing said so** (S1) — the `prisme` label makes an `inbox` initiative on the next pass, with no queue row, so the adoption scan's cross-kind match never reaches a goal brought in that way | the owner, 2026-10-28 | 🟢 an open initiative whose deadline is more than six weeks after it can start, or whose title is an open objective's in its area, is marked *Looks like a key result*, with the reason, on the Inbox and its page (`keyResultHints` in `@prisme/domain`, on the initiative DTO and MCP brief); it changes no score or slot · not done: *convert to key result*; the hint on Backlog and Focus rows · [the entry](docs/50-journal/FUP-2026-10-28-s1-key-result-hint.md) | [#182](https://github.com/vchatela-org/prisme/pull/182) |
| **Finished work could get a new task** — the planner exempted only `inbox` and `later` from anchor creation, so an initiative created in prisme and dropped (or done, or in review) before it reached `next` was planned a `create` | found while designing S1's conversion, 2026-10-28 | 🟢 an unanchored initiative in `review`, `done` or `dropped` is a skip, with the reason; one that had an anchor keeps it; `waiting` still gets one · [the entry](docs/50-journal/FUP-2026-10-28-no-anchor-for-finished-work.md) | [#183](https://github.com/vchatela-org/prisme/pull/183) |
| **A goal brought in as an initiative could not become what it is** (S1) — once the `prisme` label made a goal an initiative, the only way to a key result was to drop it and retype it, and the task stayed the dropped initiative's anchor, still written to | the owner, 2026-10-28 | 🟢 *Convert to key result* on the initiative's page (`POST /initiatives/:id/convert-to-key-result`, needs `write:objective` too): the key result is created under an open objective, the task moves to it, and the initiative is dropped with a reason, in one transaction; the reconciler treats a task held by a non-initiative as taken, so its label is not a request · S1 closed · not done: the refusal sentence on screen, an MCP tool, and S15's writes to a key result's task · [the entry](docs/50-journal/FUP-2026-10-28-s1-convert-to-key-result.md) | [#184](https://github.com/vchatela-org/prisme/pull/184) |
| **A ritual could not be tied to its recurring task, so no ritual was ever measured** (S2) — Rituals set only the process page; a queue *Link* of a task to a ritual wrote `entity_link` and nothing ever bound it (the reconciler binds initiatives alone), and an unlabelled recurring task never reached the queue | the owner, 2026-10-28 | 🟢 *Its recurring task* on Rituals, picked from the task tool's open recurring tasks (`GET /task-tool/recurring-tasks`), binds it through `PATCH /rituals/:id`; a queue *Link* binds it too, refused while the ritual has another; a ritual with no task gets *Done* / *Undo* for its current period (`ritualPeriodOf` in `@prisme/domain`), and recording by hand is refused for one with a task · S2 closed · not done: adherence of a newly tied task fills in from the next daily refresh, not at once; no MCP tool · [the entry](docs/50-journal/FUP-2026-10-28-s2-ritual-task.md) | [#185](https://github.com/vchatela-org/prisme/pull/185) |
| **The review did not count as the review ritual** (S3) — closing a review session recorded a snapshot and nothing else, so a *weekly review* ritual could be measured only through a mirroring task or by hand | the owner, 2026-10-28 | 🟢 migration 0020 adds `ritual.fulfilled_by_review`; *Measured from* on Rituals offers *Closing the weekly review in prisme*; each close rebuilds the ritual's adherence from every closed session of its cadence (`reviewAdherence` in `@prisme/domain`); one source per ritual — a task beside it, a daily cadence and a period by hand are refused · S3 closed · not done: no MCP tool · [the entry](docs/50-journal/FUP-2026-10-28-s3-review-ritual.md) | [#188](https://github.com/vchatela-org/prisme/pull/188) |
| **The review's narrative had no destination** (S4) — the last step says *push the narrative*, the *Reviews* role can be bound, and nothing wrote or linked anything, so a review history kept in the document tool meant two records | the owner, 2026-10-28 | 🟢 a session links the page it was written in, on its last step or in *Review history* (`externalPageId`, also after the close), and *Copy summary* copies its artefact as Markdown · nothing is written outward · S4 closed · not done: an automatic push to `reviews_db` (needs an ADR: prisme writing a page body, and a duplicate guard for a write-only store); no MCP tool · [the entry](docs/50-journal/FUP-2026-10-28-s4-review-page.md) | [#189](https://github.com/vchatela-org/prisme/pull/189) |
| **Adopted initiatives all scored the same, and nothing said so** (S5) — adoption and the label's capture write 3 for all four estimates, so they tied, and the placeholder size passed the readiness gate | the owner, 2026-10-28 | 🟢 migration 0021 adds `initiative.estimated` (backfilled for adopted 3/3/3/3); both writers set it false, any estimate written sets it true; *Unestimated* with *Keep these estimates* on Inbox, Backlog, Focus and the initiative page; selection holds it back (`unestimated`), a hand move to `now` warns · S5 closed · not done: estimate edits still write no event · [the entry](docs/50-journal/FUP-2026-10-28-s5-unestimated.md) | [#190](https://github.com/vchatela-org/prisme/pull/190) |
| **An objective without a key result could never be served, and nothing said so** (S6) — work serves key results, so an objective adopted from a page is an orphan by construction; the orphans step listed it with no reason and no way forward | the owner, 2026-10-28 | 🟢 the rule is kept and stated (`docs/10-model.md` §7, the objective's page, the Objectives list); the monthly *find orphans* step says *no key result yet — add one*, linking to the objective's *Add a key result*, or *nothing linked to its key results* · web only · S6 closed · [the entry](docs/50-journal/FUP-2026-10-28-s6-objective-needs-a-key-result.md) | [#191](https://github.com/vchatela-org/prisme/pull/191) |
| **A freshly adopted instance had an empty Focus with no pointer** (S7) — adopted work lands in `inbox`, only `next` and `later` are candidates, and nothing on Focus said why it was empty | the owner, 2026-10-28 | 🟢 when nothing is in flight, suggested or queued, Focus names the Inbox count, gives the reason and links to the Inbox (to Adoption when the Inbox is empty too) · web only · S7 closed · [the entry](docs/50-journal/FUP-2026-10-28-s7-empty-focus.md) | [#192](https://github.com/vchatela-org/prisme/pull/192) |
| **Deployment settings silently switched features off** (S8) — an unset takeaway property turned the reading pipeline off with no sign, and a create threshold of 0 refused every pass once one initiative needed a task, visible only in a pod log | the owner, 2026-10-28 | 🟢 *Settings → Features* (on/off, what it does, the variable that turns it on; `GET /settings` `features`); migration 0022 records each apply pass's refusal in `sync_run_state`, `GET /sync` reports `lastRefusal`, and Focus and Settings show a refusal for creations until a pass is not refused · S8 closed · not done: no app-wide banner · [the entry](docs/50-journal/FUP-2026-10-28-s8-features-panel.md) | [#193](https://github.com/vchatela-org/prisme/pull/193) |
| **A project mapped only by section left its root tasks in no area, silently** (S9) — attribution is section first, then project, so a root task matched nothing and the share chart left it out | the owner, 2026-10-28 | 🟢 `GET /areas/unattributed` (the balance's window and record, by location, `partlyMapped`); Areas lists them with *Map the rest of this project to…* / *Map this project to…*, which adds the project-level mapping · no migration · S9 closed · not done: counts from the next daily refresh; no MCP read · [the entry](docs/50-journal/FUP-2026-10-28-s9-unattributed.md) | [#194](https://github.com/vchatela-org/prisme/pull/194) |
| **Multi-area general projects were offered as Projects** (S10) — every project with sections was proposed as a `Project`, which has one area (ADR-0029), so a project split across areas could only be ignored, unexplained | the owner, 2026-10-28 | 🟢 the scan counts the areas a project's sections' tasks land in (`sectionAreaCount`, attribution's rule); at two or more it is left in place and not queued · S10 closed · [the entry](docs/50-journal/FUP-2026-10-28-s10-multi-area-projects.md) | [#195](https://github.com/vchatela-org/prisme/pull/195) |
| **The task tool's own inbox had no home in prisme** (S11) — what sat unsorted in the task tool's Inbox belonged to no area, counted toward nothing, and no surface showed it | the owner, 2026-10-28 | 🟢 the connector reads `inbox_project`; `GET /task-tool/inbox` lists its open tasks; *Unsorted in Todoist* on the Inbox and a count in weekly triage; **Make it an initiative** (`POST /task-tool/inbox/:id/initiative`) adopts and links it, and the next pass moves it into the area · a plain task is never moved (its location is the task tool's) · S11 closed · not done: field name not verified live; no MCP tool · [the entry](docs/50-journal/FUP-2026-10-28-s11-task-tool-inbox.md) | [#196](https://github.com/vchatela-org/prisme/pull/196) |
| **The link from work to key results was examined monthly but chosen weekly** (S12) — the weekly refill picked the next `now` without showing which key result each candidate served | the owner, 2026-10-28 | 🟢 every Backlog row and refill candidate names the key result it serves, or says it serves none (open objectives only) · web only · S12 closed · [the entry](docs/50-journal/FUP-2026-10-28-s12-served-key-result.md) | [#197](https://github.com/vchatela-org/prisme/pull/197) |
| **There was no map of the objects** (S13) — the guide is by screen, the model by entity; nothing on a screen pointed to `docs/19-how-it-works.md` | the owner, 2026-10-28 | 🟢 Settings and Adoption link *How prisme works* at the running image's tag; the user guide's introduction names it · S13 closed · [the entry](docs/50-journal/FUP-2026-10-28-s13-map-link.md) | [#198](https://github.com/vchatela-org/prisme/pull/198) |
| **The specs disagreed on whether Signals count toward capacity** (S14) — `12-scoring.md` §4 and `10-model.md` §3 said they do; ADR-0014 and the code say they do not | the owner, 2026-10-28 | 🟢 both specs corrected to ADR-0014 (Run counts, Signals do not) · docs only · S14 closed · [the entry](docs/50-journal/FUP-2026-10-28-s14-signals-capacity.md) | [#199](https://github.com/vchatela-org/prisme/pull/199) |
| **Key results had no anchor task** (S15) — ADR-0012 says every key result gets one; the reconciler managed initiatives' anchors only, and a *Link as key result* was never bound | the owner, 2026-10-28 | 🟢 key results of objectives under way get anchors: bound ones converged (statement, period-end deadline, `prisme:kr` label, backlink — never priority), linked ones bound, the rest created at the area's home under the create threshold; a hand edit is a review · S15 closed · not done: no subtree mirror; **first writing pass wants one task per such key result** · [the entry](docs/50-journal/FUP-2026-10-28-s15-key-result-anchors.md) | [#200](https://github.com/vchatela-org/prisme/pull/200) |
| **The work-in-progress caps were a hard-coded candidate (OQ-2)** — one `now` per area and five overall, changed only by a release, shown as deployment configuration; a blocked item filled its area, and the owner's objectives run all year | the owner, 2026-10-29 | 🟢 [ADR-0036](docs/20-decisions/0036-work-in-progress-limits-are-soft-and-chosen-on-settings.md) closes OQ-2: soft caps chosen on *Settings → Work in progress* (`selection_setting`, migration 0023; `GET`/`PUT /settings/wip-limits`), default two per area and seven overall; `waiting` frees a slot and every cap warning says so; `/settings` drops `selection` · not done: nothing new keeps objectives out of slots, because none was ever counted · [the entry](docs/50-journal/FUP-2026-10-29-wip-limits.md) | [#202](https://github.com/vchatela-org/prisme/pull/202) |
| **Objectives never moved on their own** — a draft stayed a draft into its period, an objective switched on early stayed active, and nothing closed a period's objectives, while the year's are judged in January | the owner, 2026-10-29 | 🟢 [ADR-0037](docs/20-decisions/0037-an-objective-follows-its-window.md): every pass moves an open objective to its window's status — active from the first day, a review window after the period (to 31 January; seven days for a month), then `missed` if unjudged, with the reason in `event_log`; the DTO carries `window`; Objectives says *judge it by …* · not done: no review step lists *to judge* · [the entry](docs/50-journal/FUP-2026-10-29-objective-windows.md) | [#203](https://github.com/vchatela-org/prisme/pull/203) |
| **Objectives kept as tasks were initiatives, and their key results' tasks would have been duplicated** — the label made each objective's own task an initiative, offered a `now` slot; S15 would have created one top-level task per key result beside objective tasks that already hold them | the owner, 2026-10-29 | 🟢 [ADR-0038](docs/20-decisions/0038-an-objective-holds-its-task.md): an exact-title initiative's task goes to its objective every pass, the initiative dropped with a reason; the objective's task gets its deadline, `prisme:objective` and a backlink; a key result's task is an exact-title subtask taken, else a subtask created, none without an objective task · not done: no screen shows or undoes the match · [the entry](docs/50-journal/FUP-2026-10-29-objective-task.md) | [#204](https://github.com/vchatela-org/prisme/pull/204) |
| **OQ-3's trigger fired** — a month of use, and three attributions traced to the mapping rather than the work | the owner's alignment review, 2026-10-29 | 🟡 answered in part: no weights in section names, the inbox in no area, a re-map, a Signals label (ADR-0041); alignment to one area list not chosen and still deferred, with a narrower trigger · OQ-11 and OQ-12 opened · [the entry](docs/50-journal/FUP-2026-10-29-oq3-triggered.md) | [#210](https://github.com/vchatela-org/prisme/pull/210) |
| **The core loop was not fed** (S16) — areas with a high balance factor held nothing queued, so the lift acted on nothing; no initiative served a key result; no review had been closed; every screen was correct and none said what to do | the owner, 2026-10-29 | 🟢 `GET /focus` carries `starvedAreas` (`starvedWithNothingQueued`, factor ≥ 1.5, nothing queued and under way) and `lastReviewClosedAt`; Focus and this year's Areas show a notice per area linking a pre-filled *New initiative*; key results of open objectives offer *Create an initiative that serves this*; the form's **Serves** adds the link (`POST /key-results/:id/served-by`, 409 for another area); Focus points at the weekly review until one is closed · no migration · not done: the wholesale `PATCH` still accepts another area's initiative; no MCP tool · [the entry](docs/50-journal/FUP-2026-10-29-starved-area-nudges.md) | [#208](https://github.com/vchatela-org/prisme/pull/208) |
| **The first writing pass duplicated hand-kept key-result tasks** — ADR-0038 searched direct subtasks by exact title; key results kept one level down under sub-objectives, in the tool's markup, were missed and a copy of each was created, plus open tasks for key results already at 100% | the owner's alignment review, 2026-10-29 | 🟢 [ADR-0039](docs/20-decisions/0039-a-key-result-may-sit-under-a-sub-objective.md): whole-subtree search with markup set aside, a review instead of a create beside unmatched `KR`-shaped tasks, no task for a key result at 100%, `key_result.sub_objective` (migration 0024) placing a new task beneath its sub-objective's subtask · not done: completed subtasks are not searched; no screen edits an existing key result · [the entry](docs/50-journal/FUP-2026-10-29-key-result-subtree.md) | [#206](https://github.com/vchatela-org/prisme/pull/206) |
| **The objectives store's success percentage competed with prisme's status, and had no owner** — a page could read 100% while prisme held the objective `active`, and the window would close it `missed` | the owner's alignment review, 2026-10-29 | 🟡 [ADR-0042](docs/20-decisions/0042-the-document-tools-success-figure-is-shown-not-owned.md): read and shown at judgement, never written or scored, no status change; migration 0025; the ownership rows added · **open for the owner:** hold an objective the document marks 100% past its window? (ADR-0037 unchanged) · [the entry](docs/50-journal/FUP-2026-10-29-document-success.md) | [#214](https://github.com/vchatela-org/prisme/pull/214) |
| **The activity log's ids were refused by an integer check** — the first backfill after v0.21.0 read no completions; every page failed `too_big` and nothing was written | the first backfill after the v0.21.0 pin, 2026-10-29 | 🟢 the id is opaque and unread, so it is no longer validated as an integer; a regression test at the live scale · patch v0.21.1 · [the entry](docs/50-journal/FUP-2026-10-29-activity-id-range.md) | [#214](https://github.com/vchatela-org/prisme/pull/214) |
| **The task tool's Inbox was mapped as an area's home** (D7) — contradicting S11 (the Inbox belongs to no area): its completions counted as that area's, and prisme-created work for the area landed in the Inbox | the owner, 2026-10-29 | 🟢 a mapping naming the Inbox is refused (`422`), as home or otherwise; `GET /task-tool/locations` marks it, `GET /task-tool/inbox` names any area still mapping it (`mappedTo`); Settings greys it out and flags an existing one, the Inbox shows a warning, Areas offers no *Map…* for it · not done: the live mapping is the owner's to remove; the sync is unchanged · [the entry](docs/50-journal/FUP-2026-10-29-inbox-is-no-area.md) | [#211](https://github.com/vchatela-org/prisme/pull/211) |
| **Automations' tasks counted as their area's work** (D6) — digests, change alerts and appliance reminders are written into ordinary area sections, `area_mapping` is location-only, and the Signals lane had no mapping at all | the owner, 2026-10-29 | 🟢 [ADR-0041](docs/20-decisions/0041-a-label-can-put-a-task-in-the-signals-lane.md): a label chosen on *Settings → Signals lane label* puts a task, open or completed, in the Signals lane it names, wherever it sits; migration 0026 records completions' labels and the setting; unset changes nothing · not done: history fetched before 0026 keeps its location until re-fetched · [the entry](docs/50-journal/FUP-2026-10-29-lane-label.md) | [#209](https://github.com/vchatela-org/prisme/pull/209) |
| **Recurring work was never counted** (D2) — completions were read from the task tool's completion history, which lists checked tasks, and a recurring task is never checked; about half of the owner's completions were missing, so area shares, the balance factor and every ritual's adherence were built on biased data | the alignment review, 2026-10-29 | 🟢 [ADR-0040](docs/20-decisions/0040-completions-are-read-from-the-activity-log.md): the backfill and the capacity refresh read the activity log (completed and uncompleted items) and pair it with the history, latest first within a day, keeping the history's key, so a re-run adds only the occurrences; no schema change, migration 0025 unused · **after merge: one `backfill` re-run with a `--from` before the cursor's start** · not done: no screen shows the log's reach; un-completions are not retracted across windows · [the entry](docs/50-journal/FUP-2026-10-29-completions-activity-log.md) | [#207](https://github.com/vchatela-org/prisme/pull/207) |

Detail: [`docs/50-journal/`](docs/50-journal/INDEX.md), entries prefixed **FUP**.

**A row here is an obligation, not a note.** Four of them lived only inside journal entry tables
until 2026-09-24, which is exactly the rediscovery the journal rules exist to prevent — a follow-up
inside an append-only entry explains a gap rather than holding one, and the next person reads the
dashboard first. **The two rows that were `⏳ human decision — pending` are both closed now, on
2026-09-24**: the owner decided, and each decision turned out to be a small change rather than a
large one — which is what a recorded decision usually looks like once it is made.

**The register can be silently *un*-updated, and one row was.** [#75](https://github.com/vchatela-org/prisme/pull/75)
set the `AREA_COLOR_PINS` row 🟢; then [#76](https://github.com/vchatela-org/prisme/pull/76) — whose
branch was cut **before** #75 and merged **after** — merged `main` into itself and resolved the
`STATUS.md` conflict **toward the branch**, which still carried the old row, so the 🟢 became 🟡
again with `—` in the PR column, and #76 merged green. Nothing here reads this file, so the only
tell was the shape the rules above describe: a 🟡 row naming no pull request, beside a journal entry
naming one. The correction is a one-line revert, in
[the entry](docs/50-journal/FUP-2026-09-24-register-revert.md), and the rule it leaves is for whoever
resolves the next registry conflict — take **both** sides, and re-read every row the incoming `main`
had changed, because the conflict markers disappearing is not the same as the resolution being
right. Same file, same class of failure as the count that drifted for five days.

**The sweep was not finished the first time, and the count is the evidence.** The same day, working
the open decisions and then preparing the functional phase, **eight further rows were found that
each lived in a journal entry and nowhere on this page** — the seed path, the ungenerated
`AREA_COLOR_PINS`, the unscheduled backfill, the missing `minutesCaveat` source, the deployment's
withdrawn drift alert, "not read" against a refused read, the fixtures' missing attribution rows and
the undrawn cycle time — and a **ninth that had no record anywhere at all**: the deployment's
bootstrap runbook has no step for areas, weights or mappings. Nine rows, found by reading the
entries rather than by any check, which is why the rule above is a rule and not a preference.

✅ **Two journal entries said `DOCTOOL_BASE_URL` would unblock the initiative screen's *Open page*
button, and both were wrong.** That variable is the **API host** — the one that serves JSON — and a
person cannot open a page at it. The button needs a *browser-facing* address **and** a path shape
that turns a page id into a link, and the tool's own page URL cannot supply either:
`packages/connectors/src/doc-tool` deliberately does not read it, because it identifies the
workspace. The decision was the owner's and is recorded: an operator-supplied **template**
(`DOCTOOL_PAGE_URL_TEMPLATE`, with a literal `{id}`) supplies the shape, prisme supplies the id, and
neither a vendor's URL layout nor the workspace enters the repository — one row above, and
[the entry](docs/50-journal/FUP-2026-09-24-open-page.md).

## Releases

The tag **is** the release: `publish.yml` fires on a `v*` tag, pushes both images to GHCR (Harbor
until 2026-10-14) tagged without the `v`, and the deployment side pins that version. Nothing is published from a push to `main`. From `v0.8.0` on, a
version is cut with [`/release`](.claude/skills/release/SKILL.md), and each tag has a
[GitHub Release](https://github.com/vchatela-org/prisme/releases) whose notes say what it contains
and what deploying it asks. This table stays the one-line register.

| Version | Cut | Contains | State |
|---|---|---|---|
| [`v0.26.2`](https://github.com/vchatela-org/prisme/releases/tag/v0.26.2) | 2026-12-07, on `6cd94e6` (the merge of [#256](https://github.com/vchatela-org/prisme/pull/256)) | a patch: both runtime images take the rebuilt `nodejs26-debian13` distroless base with Debian's `libssl3t64 3.5.10-1~deb13u1`, closing two HIGH OpenSSL CVEs (`CVE-2026-107494`, a QUIC frame-queueing DoS, and `CVE-2026-124709`, a QUIC stream memory-leak DoS; a HIGH/CRITICAL Trivy scan of the new base reports 0) ([#254](https://github.com/vchatela-org/prisme/pull/254)); the API integration harness retries its `truncate … restart identity` reset on `40P01 deadlock detected` instead of failing the suite ([#255](https://github.com/vchatela-org/prisme/pull/255)); the 2026-12-01 Dependabot wave journal and the `v0.26.1` release records ([#252](https://github.com/vchatela-org/prisme/pull/252), [#253](https://github.com/vchatela-org/prisme/pull/253), [#256](https://github.com/vchatela-org/prisme/pull/256)). No migration, no variable, no decision | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:0bb3de17…b98fa0f`, `prisme-web sha256:e06a320e…62d63eb`). **Pinned** by the deployment (deployment-repository PR #2852, merge dc00aad): the api pod runs the new digest and `/healthz` answers 200, and the web image answered (401, auth required) |
| [`v0.26.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.26.1) | 2026-12-02, on `1a2d37a` (the merge of [#249](https://github.com/vchatela-org/prisme/pull/249)) | a patch: both builder images take the current `node:26.13-trixie-slim` digest (`abe7e5a…`, the tag unchanged) ([#246](https://github.com/vchatela-org/prisme/pull/246), [#247](https://github.com/vchatela-org/prisme/pull/247)); the dev-dependencies group (8 updates, [#248](https://github.com/vchatela-org/prisme/pull/248)) and the production-minor-patch group (`hono` 4.13.23, whose release fixes three router/middleware security issues, and `lucide-react` 1.84.0, [#249](https://github.com/vchatela-org/prisme/pull/249)). No migration, no variable, no decision | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:a4865d9b…e0fc094`, `prisme-web sha256:671d6b11…2da8b4fcea`). **Pinned** by the deployment (deployment-repository PR #2839, merge 281e6a9d): the migrate Job `prisme-migrate-36d95758` completed, the api pod runs the new digest and `/healthz` answers 200, and the web image was woken through Sablier, runs the new digest and answered (401, auth required) |
| [`v0.26.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.26.0) | 2026-12-01, on `5eb52b7` (the merge of [#250](https://github.com/vchatela-org/prisme/pull/250)) | a minor: an initiative's detail page can now change its `deadline` and `earliestStart` in place, with a Save shown only when the value changed and a Clear that writes `null` — both are prisme-owned fields, so no `due` is written and the schedule, score and feasibility flag stay the API's to compute ([#250](https://github.com/vchatela-org/prisme/pull/250)); the same pull request pins two dev-only dependencies (`cross-spawn`, `minimatch`) past new advisories so the required `dependency audit` passes. No migration, no variable, no decision | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:499668b3…e821bf69`, `prisme-web sha256:cb0adb17…5706aba4`). **Pinned** by the deployment (deployment-repository PR #2764, merge db8e7d2f): the migrate Job `prisme-migrate-f7e980f0` completed, the api pod runs the new digest and `/healthz` answers 200, and the web image was woken through Sablier, runs the new digest and answered (401, auth required) |
| [`v0.25.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.25.1) | 2026-11-26, on `89b3c4a` (the merge of [#242](https://github.com/vchatela-org/prisme/pull/242)) | a patch: both runtime images take the current Node 26 distroless digest, whose `libzstd1` carries Debian's fix for CVE-2026-124851 — the `images` check failed on the old digest on `main` as well as on the branch, so the base image moved rather than the check being silenced ([#242](https://github.com/vchatela-org/prisme/pull/242)); the production-minor-patch group (`jose` 6.2.18, `@hono/node-server` 2.1.11, `hono` 4.13.20, `lucide-react` 1.77.0, `tailwind-merge` 3.7.1, [#242](https://github.com/vchatela-org/prisme/pull/242)) and the dev-dependencies group (`vitest` 5.1.1, `@vitest/coverage-v8` 5.1.1, `typescript-eslint` 8.73.0, [#241](https://github.com/vchatela-org/prisme/pull/241)). No migration, no variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:0003398d…01eea5f`, `prisme-web sha256:2136bf94…826ef37c`). **Pinned** by the deployment (deployment-repository PR #2593, merge 94bbc9a3): the migrate Job `prisme-migrate-bd9ce8dd` completed, the api pod runs the new digest and `/healthz` answers 200, and the web image was woken through Sablier |
| [`v0.25.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.25.0) | 2026-11-23, on `984256e` (the merge of [#239](https://github.com/vchatela-org/prisme/pull/239)) | a minor: both images take the Node 26.13.1 distroless digest, which clears the advisories fixed in that patch release (CERTFR-2026-AVI-1531, [#239](https://github.com/vchatela-org/prisme/pull/239)); the dependency audit now fails a stale acceptance, so the `picomatch` entry `v0.24.0` added is deleted ([#237](https://github.com/vchatela-org/prisme/pull/237)); the register caught up ([#238](https://github.com/vchatela-org/prisme/pull/238)). No migration, no variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:c0772834…c2561a7`, `prisme-web sha256:fb2e2e1b…ea03cbc8`). **Pinned** by the deployment (deployment-repository PR #2483): the migrate Job completed, the api pod runs the new digest and reads v26.13.1, and the web image was woken through Sablier and reads v26.13.1 (401, auth required). **Superseded `v0.24.0`** the same day |
| [`v0.24.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.24.0) | 2026-11-18, on `6e0e8f8` (the merge of [#235](https://github.com/vchatela-org/prisme/pull/235)) | a minor: the dependency audit may accept one dev-only advisory by name and until a date ([#236](https://github.com/vchatela-org/prisme/pull/236), ADR-0043; `picomatch` until 2026-12-18, and [#237](https://github.com/vchatela-org/prisme/pull/237) makes the lift-off fail the check); the Node 26 distroless digest for both images ([#232](https://github.com/vchatela-org/prisme/pull/232), [#233](https://github.com/vchatela-org/prisme/pull/233)); the dev-dependency group ([#234](https://github.com/vchatela-org/prisme/pull/234)); the production-minor-patch group ([#235](https://github.com/vchatela-org/prisme/pull/235)). No migration, no variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:39603ca9…80831f0d`, `prisme-web sha256:f022dfed…30d91922`). **Pinned** by the deployment (deployment-repository PR #2300), replacing v0.21.1 directly; the migrate Job completed, the api pod runs the new digest, and the web image was woken through Sablier and answered (401, auth required). **Superseded by v0.25.0** on 2026-11-23 |
| [`v0.23.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.23.0) | 2026-11-11, on `55be09e` (the merge of [#231](https://github.com/vchatela-org/prisme/pull/231)) | a patch: the distroless runtime base takes Debian's `zlib1g` fix for CVE-2026-76844 and CVE-2026-85091, plus the Node 26.13 builder digest and the dependency wave ([#223](https://github.com/vchatela-org/prisme/pull/223)–[#231](https://github.com/vchatela-org/prisme/pull/231)). No application code, migration or variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:e5fd8867…15335cee`, `prisme-web sha256:ed1097b5…b308c71b76`). **Never pinned**: the pin stayed on v0.21.1 until v0.24.0 replaced it directly |
| [`v0.22.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.22.0) | 2026-11-04, on `a929d4b` (the merge of [#222](https://github.com/vchatela-org/prisme/pull/222)) | a minor: `postgres` 3.4.9 → 4.0.0, with the token mint moved to the array v4 prescribes; Node 26.13 and newer distroless digests for both images; the dev and production groups; `minimatch` pinned forward for GHSA-g3hv-75wg-m249 ([#215](https://github.com/vchatela-org/prisme/pull/215)–[#222](https://github.com/vchatela-org/prisme/pull/222)). No migration, no variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:79fc59f8…601645`, `prisme-web sha256:1a584233…d2333f`). **Never pinned**: the pin stayed on v0.21.1 until v0.24.0 replaced it directly |
| [`v0.21.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.21.1) | 2026-10-29, on `031b1a9` (the merge of [#214](https://github.com/vchatela-org/prisme/pull/214)) | a patch: the activity log's ids are read as opaque identifiers, because v0.21.0's completion read refused every page ([#214](https://github.com/vchatela-org/prisme/pull/214)). No migration, no decision | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:07afe9ed…3683c`, `prisme-web sha256:f05c75eb…559404`). **Pinned** by the deployment (deployment-repository PR #1898), pods on the new digests and ready. The completions backfill re-run then read 579 completions from 28 August, 285 of them only in the activity log. **Superseded by v0.24.0** on 2026-11-18 |
| [`v0.21.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.21.0) | 2026-10-29, on `126244b` (the merge of [#213](https://github.com/vchatela-org/prisme/pull/213)) | completions from the activity log ([#207](https://github.com/vchatela-org/prisme/pull/207), ADR-0040); a label puts a task in Signals ([#209](https://github.com/vchatela-org/prisme/pull/209), ADR-0041); the Inbox belongs to no area ([#211](https://github.com/vchatela-org/prisme/pull/211)); starved-area nudges ([#208](https://github.com/vchatela-org/prisme/pull/208)); the document's success figure shown, never owned ([#213](https://github.com/vchatela-org/prisme/pull/213), ADR-0042). Minor: three ADRs, migrations 0025 and 0026 | 🟡 both images published, digests read back from GHCR (`prisme-api sha256:51a1e18d…2bea`, `prisme-web sha256:cebe8590…1980c`). **Pinned** by the deployment (deployment-repository PR #1897), then superseded by v0.21.1 the same day: its completion read refused every page of the activity log, so the backfill read nothing. The fix is [v0.21.1](https://github.com/vchatela-org/prisme/releases/tag/v0.21.1) |
| [`v0.20.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.20.0) | 2026-10-29, on `ed3a801` (the merge of [#206](https://github.com/vchatela-org/prisme/pull/206)) | the fix for v0.19.0's first writing pass, which created a copy of every key-result task kept by hand under a sub-objective: whole-subtree search with markup set aside, a review instead of a create beside unmatched `KR`-shaped tasks, no task for a key result at 100%, and an optional sub-objective on key results ([#206](https://github.com/vchatela-org/prisme/pull/206), ADR-0039, migration 0024); the v0.19.0 record ([#205](https://github.com/vchatela-org/prisme/pull/205)). Minor: one ADR, one `feat`, one migration | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:87633d28…a22901c`, `prisme-web sha256:91950c6a…ae754d4`). **Pinned** until v0.21.0 replaced it the same day (deployment-repository PR #1886), pods on the new digests with its migrate Job complete; the instance's key results were then re-pointed and a live `plan` pass read `create 0 · adopt 24 · review 0` |
| [`v0.19.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.19.0) | 2026-10-29, on `44e5f53` (the merge of [#204](https://github.com/vchatela-org/prisme/pull/204)) | the owner's review of 2026-10-29: soft work-in-progress caps chosen on Settings, closing OQ-2 ([#202](https://github.com/vchatela-org/prisme/pull/202), ADR-0036); objectives follow their window ([#203](https://github.com/vchatela-org/prisme/pull/203), ADR-0037); an objective holds its own task and its key results' tasks go beneath it ([#204](https://github.com/vchatela-org/prisme/pull/204), ADR-0038); the register caught up ([#201](https://github.com/vchatela-org/prisme/pull/201)). Minor: three ADRs, three `feat`, migration 0023 | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:8e8be558…4399fe`, `prisme-web sha256:78813b71…d19f52b`). **Pinned** until v0.20.0 replaced it the same day, by the deployment (deployment-repository PR #1881, which also sets the create threshold to 40 for the first writing pass), running from the pods since 03:52 UTC with its migrate Job complete; a `plan` pass on the live instance read 2 objectives back to draft and 6 objective tasks to give, as expected ([the entry](docs/50-journal/FUP-2026-10-29-v0190-cut.md)) |
| [`v0.18.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.18.0) | 2026-10-28, on `0f0f438` (the merge of [#200](https://github.com/vchatela-org/prisme/pull/200)) | S3 to S15 of the model review ([#188](https://github.com/vchatela-org/prisme/pull/188)–[#200](https://github.com/vchatela-org/prisme/pull/200)): a ritual fulfilled by its review, a review's page, *unestimated* work held out of `now`, empty-state and *Features* explanations, unattributed completions, the task tool's Inbox, the served key result on the refill, and key-result anchor tasks (ADR-0012). Minor: `feat`s and migrations 0020–0022 | 🟡 both images published, digests read back from GHCR (`prisme-api sha256:ec237c6e…2c9b40`, `prisme-web sha256:45f3b919…e91749`). **Never pinned**: its first writing pass would create a top-level task per key result, which the create threshold of `0` refuses whole; `v0.19.0` replaced it before any pin |
| [`v0.17.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.17.0) | 2026-10-28, on `6828b53` (the merge of [#185](https://github.com/vchatela-org/prisme/pull/185)) | S1 and S2 of the model review: adoption reads a task kept as a key result or objective ([#180](https://github.com/vchatela-org/prisme/pull/180)), an initiative that looks like a key result is marked ([#182](https://github.com/vchatela-org/prisme/pull/182)) and converts into one ([#184](https://github.com/vchatela-org/prisme/pull/184)), a ritual is tied to its recurring task or recorded by hand ([#185](https://github.com/vchatela-org/prisme/pull/185)); Focus shows proposals as *Suggested* ([#181](https://github.com/vchatela-org/prisme/pull/181)); no anchor for finished work ([#183](https://github.com/vchatela-org/prisme/pull/183)); the web image's `node` digest ([#179](https://github.com/vchatela-org/prisme/pull/179)). Minor: four `feat`; no ADR, migration or variable | 🟢 both images published, digests read back from GHCR (`prisme-api sha256:feca81d4…a1b1a2`, `prisme-web sha256:0af0fa24…b05eea1`). **Pinned** by the deployment (deployment-repository PR #1869) from 17:03 UTC the same day until `v0.19.0` replaced it on 2026-10-29 with its migrate Job complete; it moved from `0.15.5`, which ran from 2026-10-14 — `v0.15.6` to `v0.16.1` were never pinned ([the entry](docs/50-journal/FUP-2026-10-28-v0170-cut.md)) |
| [`v0.16.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.16.1) | 2026-10-28 (commit date), on `eb015f4` | the wave [#173](https://github.com/vchatela-org/prisme/pull/173)–[#178](https://github.com/vchatela-org/prisme/pull/178): distroless `96455ba` in both images, the API's `node` digest, `hono` 4.13.14 and `next` 16.4.3, `docker/login-action` 4.7.0; and [#172](https://github.com/vchatela-org/prisme/pull/172), *How prisme works*. Patch: dependency moves and docs | ⚪ published; digests read back from GHCR (`prisme-api sha256:093bb0a9…57cf64`, `prisme-web sha256:6bae9969…68f249`). Cut outside `/release`; row and GitHub Release written after the fact on 2026-10-28. **Never pinned** |
| [`v0.16.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.16.0) | 2026-10-23 (commit date), on `c8758d0` | [#163](https://github.com/vchatela-org/prisme/pull/163) clears the dependency audit, then Vite 8 and Vitest 5 ([#169](https://github.com/vchatela-org/prisme/pull/169)–[#171](https://github.com/vchatela-org/prisme/pull/171), development only), distroless `3a6f4e6` ([#165](https://github.com/vchatela-org/prisme/pull/165), [#166](https://github.com/vchatela-org/prisme/pull/166)), both npm groups ([#167](https://github.com/vchatela-org/prisme/pull/167), [#168](https://github.com/vchatela-org/prisme/pull/168)), and a two-day Dependabot cooldown ([#164](https://github.com/vchatela-org/prisme/pull/164)). Minor by the hand that cut it; patch by today's rule, since no `feat`, ADR or migration | ⚪ published; digests read back from GHCR (`prisme-api sha256:00e99e1e…64e961`, `prisme-web sha256:849d1b34…f244e`). Cut outside `/release`; row and GitHub Release written after the fact on 2026-10-28. **Never pinned** |
| [`v0.15.7`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.7) | 2026-10-20 (tag date), on `a2ccef8` (the merge of [#160](https://github.com/vchatela-org/prisme/pull/160)) | the wave [#155](https://github.com/vchatela-org/prisme/pull/155)–[#160](https://github.com/vchatela-org/prisme/pull/160): the two Docker pairs (distroless `bf14c9d` and `node` 26.12 for `apps/api` and `apps/web`) and the two npm groups (dev-dependencies, production-minor-patch). Patch: dependency moves only; no ADR, migration or behaviour change ([the entry](docs/50-journal/P0-2026-10-20-dependabot-wave.md)) | ⚪ published; digests read back from GHCR on 2026-10-28 (`prisme-api sha256:6603adc7…91d658a`, `prisme-web sha256:3e01cdf9…7c034e167`). GitHub Release written after the fact on 2026-10-28. **Never pinned**: the deployment went from `0.15.5` to `v0.17.0` |
| [`v0.15.6`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.6) | 2026-10-14 (commit date), on `40df1c1` | the Dependabot merges [#149](https://github.com/vchatela-org/prisme/pull/149)–[#154](https://github.com/vchatela-org/prisme/pull/154) (the distroless and `node` 26.11 pairs, the production and dev groups) | ⚪ published; digests read back from GHCR on 2026-10-28 (`prisme-api sha256:6177789a…dc1164c`, `prisme-web sha256:5b7d7348…8d681f2`). GitHub Release written after the fact on 2026-10-28. **Never pinned** |
| [`v0.15.5`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.5) | 2026-10-14 (commit date), on `0b3d92d` | publishing moves to GHCR on a GitHub-hosted runner ([the 2026-10-14 entry](docs/50-journal/FUP-2026-10-14-ghcr-migration.md)) | 🟢 published to GHCR (`prisme-api sha256:1a9cca04…206b91`, `prisme-web sha256:f3565bd3…7490bc`). GitHub Release written after the fact on 2026-10-28. **Pinned** by the deployment on 2026-10-14 with the move to GHCR, and run until `v0.17.0` |
| [`v0.15.4`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.4) | 2026-10-07, on `fe6064e` | [#141](https://github.com/vchatela-org/prisme/pull/141) + [#142](https://github.com/vchatela-org/prisme/pull/142): **both images run on the distroless digest `2ee7b2c`, which ships Debian's fixed OpenSSL, and the two `.trivyignore` entries are gone**, eight days before they would have expired. With them, [#143](https://github.com/vchatela-org/prisme/pull/143): three dev-only tooling patches. Cut by a scheduled `/dependabot` run that found nothing left to integrate ([#147](https://github.com/vchatela-org/prisme/pull/147)). Patch: three dependency merges and docs; no ADR, migration or behaviour change | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:d549a575…0bdab9`, `prisme-web sha256:dd366ebf…d790ca`). **Never pinned**: the deployment went from `v0.15.3` to `0.15.5` |
| [`v0.15.3`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.3) | 2026-10-07, on `64baed0` | [#144](https://github.com/vchatela-org/prisme/pull/144): the production-minor-patch group (`next` 16.3.8, `hono` 4.13.12, `@hono/node-server` 2.1.3, `lucide-react` 1.51.0), with **`sharp` 0.35.5 and `source-map-js` 1.2.2 by lockfile refresh for the two high advisories of 2026-10-06** that turned `main`'s `dependency audit` red (the run is recorded in [#145](https://github.com/vchatela-org/prisme/pull/145)). The runtime base is still `afc6657`, so the `.trivyignore` waiver stays until 2026-10-15. Patch: one dependency merge; no ADR, migration or behaviour change. #141–#143 are not in it | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:26c683e8…4047f5`, `prisme-web sha256:1d79dc4e…79d0e3`). **Pinned** by the deployment (deployment-repository PR #1435), running from the pods since 09:39 UTC the same day |
| [`v0.15.2`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.2) | 2026-10-01, on `39ed4c5` | the Dependabot wave [#130](https://github.com/vchatela-org/prisme/pull/130)–[#134](https://github.com/vchatela-org/prisme/pull/134): **both images build on `node` 26.10 and run on the distroless digest `afc6657` (Node v26.10.0)**, and four dev-only tooling patches. `afc6657` still ships the vulnerable `libssl3t64`, so the `.trivyignore` waiver stays until 2026-10-15 ([entry](docs/50-journal/P0-2026-10-01-dependabot-wave.md)). Patch: five dependency merges and docs; no behaviour change | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:17033e8a…627610`, `prisme-web sha256:78a61f7d…ef580f`). **Pinned** by the deployment (deployment-repository PR #1351), running from the pods since 16:07 UTC the same day |
| [`v0.15.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.1) | 2026-10-01, on `72924a1` | [#135](https://github.com/vchatela-org/prisme/pull/135): **`next` 16.3.6 for a critical `next/og` advisory** (not imported by prisme), the production-minor-patch group, `brace-expansion` 5.0.12 by lockfile refresh, and a `.trivyignore` accepting two OpenSSL findings in the distroless base until 2026-10-15 ([entry](docs/50-journal/P0-2026-10-01-dependabot-wave.md)). Patch: one dependency merge and docs; no behaviour change. #130–#134 were not in it: they wait on `main` merged in again | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:47da1eff…20f84a`, `prisme-web sha256:bcf19282…466ba8`). **Pinned** by the deployment (deployment-repository PR #1347), running from the pods since 15:31 UTC the same day |
| [`v0.15.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.15.0) | 2026-09-29, on `ff2ace1` | [#127](https://github.com/vchatela-org/prisme/pull/127): **a ritual can be quarterly or yearly** (migration 0019), and [#128](https://github.com/vchatela-org/prisme/pull/128): **API tokens are minted, listed and revoked from Settings, and `admin:tokens` can no longer be granted to a token**. Minor: two `feat` commits, one migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:a91b010e…405b1e`, `prisme-web sha256:7d58a573…225586`). **Pinned** by the deployment (deployment-repository PR #1317), running from the pods since 08:19 UTC the same day |
| [`v0.14.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.14.0) | 2026-09-28, on `d99e589` | [#125](https://github.com/vchatela-org/prisme/pull/125): **linking a processes row to a ritual sets that ritual's process page**, and a ritual that already names another page is refused rather than repointed. Minor: one `feat` commit. Its row was missed when it was cut and added on 2026-10-01 from its tag, its Release and the deployment's history | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:7a73655e…a2ed38`, `prisme-web sha256:5b169b6a…8577b2`). **Pinned** by the deployment (deployment-repository PR #1308, merged 19:36 UTC the same day) |
| [`v0.13.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.13.0) | 2026-09-28, on `5c488bc` | [#122](https://github.com/vchatela-org/prisme/pull/122): **an objective adopted for a period not started comes in as a draft, not active**, and [#123](https://github.com/vchatela-org/prisme/pull/123): **selection, ranking and KPI attainment count only work that is under way** ([ADR-0035](docs/20-decisions/0035-only-what-is-under-way-is-prioritized-or-measured.md)). Minor: one ADR, two `feat` commits | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:864035f5…2ef97c`, `prisme-web sha256:49fb0598…164d77`). **Pinned** by the deployment (deployment-repository PR #1306, merged 18:27 UTC the same day) |
| [`v0.12.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.12.0) | 2026-09-28, on `951b74e` | [#120](https://github.com/vchatela-org/prisme/pull/120): **an open objective's period can move, and its linked page's date column follows** ([ADR-0034](docs/20-decisions/0034-an-open-objective-moves-and-its-page-follows.md); migration 0018). Minor: one ADR, one `feat` commit, one migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:21637570…52c469`, `prisme-web sha256:b0a857cc…4842f0`). **Pinned** by the deployment (deployment-repository PR #1302), running from the pods since 17:12 UTC the same day |
| [`v0.11.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.11.0) | 2026-09-28, on `a15a26e` | [#118](https://github.com/vchatela-org/prisme/pull/118): **an objectives-store page is adopted as an objective, and a refusal says so** ([ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md) point 5 amended; migration 0017). Minor: one `feat` commit, one migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:58e8795f…044ff9`, `prisme-web sha256:cb09cdde…ba26cb`). **Pinned** by the deployment (deployment-repository PR #1300), running from the pods since 13:58 UTC the same day |
| [`v0.10.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.10.0) | 2026-09-28, on `8c981cc` | [#115](https://github.com/vchatela-org/prisme/pull/115): **a Notion entry's area comes from its store's area column** ([ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md); migration 0016), [#114](https://github.com/vchatela-org/prisme/pull/114): **every ended adoption candidate can be ignored in one confirmed action**, and [#116](https://github.com/vchatela-org/prisme/pull/116): **a takeaway is promoted from the Inbox, never adopted**. Minor: one ADR, two `feat` commits and a `fix`, one migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:4d8b0ce7…5159c`, `prisme-web sha256:ddcb2abd…c588f`). **Pinned** by the deployment (deployment-repository PR #1292), running from the pods since 07:26 UTC 2026-09-28 |
| [`v0.9.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.9.0) | 2026-09-27, on `7fa3c5a` | [#111](https://github.com/vchatela-org/prisme/pull/111): **an open review can be discarded**, and [#112](https://github.com/vchatela-org/prisme/pull/112): **the adoption queue hides what has ended, and filters by date, source and area** (migration 0015 gives a bound Notion store an optional date column). Minor: two `feat` commits, no ADR, one migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:9b291955…0e6aa`, `prisme-web sha256:b6827d5b…5ef91`). **Pinned** by the deployment (deployment-repository PR #1288), running from the pods since 19:40 UTC the same day |
| [`v0.8.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.8.0) | 2026-09-27, on `b5b7ab8` | [#108](https://github.com/vchatela-org/prisme/pull/108): **a candidate's title in the adoption queue opens what it names**, and [#109](https://github.com/vchatela-org/prisme/pull/109): **Settings shows the version each tier runs**. This is the first release whose images carry their own tag (`APP_VERSION`). Minor: two `feat` commits, no ADR, no migration | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:768ff27a…77436`, `prisme-web sha256:407ac3c8…43d99`), each carrying `APP_VERSION=v0.8.0` in its config. **Pinned** by the deployment at 12:52 UTC the same day, verified running from the pods at 13:05 UTC — Settings reads `v0.8.0` for both tiers |
| [`v0.7.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.7.0) | 2026-09-27, on `59b235c` | [#106](https://github.com/vchatela-org/prisme/pull/106): **a completed task's title is recorded, read-only** ([ADR-0032](docs/20-decisions/0032-completed-task-titles-are-recorded.md)) — `completion_history` keeps a title beside the location, the duration and the instant, `capacity_completion` holds the per-completion rows `capacity_week` sums, and the area page lists what made up its observed share. The daily refresh now fetches the trailing window before it materialises, fixing a freshness bug that had frozen the balance at the last backfill | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:d9e1a5f5…c00c0`, `prisme-web sha256:12e1a637…473d1`). **Pinned** by the deployment at 12:07 UTC the same day. Both tiers were verified running these digests from the pods, not from the workflow ([the entry](docs/50-journal/FUP-2026-09-27-v070-and-the-area-drilldown.md)) |
| [`v0.6.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.6.0) | 2026-09-27, on `444bac6` | [#105](https://github.com/vchatela-org/prisme/pull/105): **every outward write is audited, and the audit is pruned** ([ADR-0031](docs/20-decisions/0031-outward-writes-are-audited-and-pruned.md)). Each call to either tool is one row, failures included, read on `/audit`. The daily full pass deletes rows older than a window chosen on Settings (default 90 days). It was the precondition set for lifting the write freeze | 🟢 both images published, digests read back from Harbor (`prisme-api sha256:6e49a900…6591c`, `prisme-web sha256:776e5fe0…7d349`). **Pinned** by the deployment at 09:14 UTC the same day. The write freeze was lifted after it, at 09:43 (`SYNC_WRITE_ENABLED=true`, create threshold left at 0), and `v0.7.0` replaced it at 12:07. The row was added late, with `v0.8.0`'s, because none was written at the cut |
| [`v0.5.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.5.0) | 2026-09-27, on `ab6970a` | the wave over [#102](https://github.com/vchatela-org/prisme/pull/102)–[#103](https://github.com/vchatela-org/prisme/pull/103): **a page store is a database, and its templates are the document tool's own** ([ADR-0030](docs/20-decisions/0030-page-stores-are-databases-with-native-templates.md)) — the three template roles and prisme's block copy are gone, a new page is an entry made from a template the tool applies itself, and a store holding several templates is offered as a choice — and **configuration is the screen's**, the file-and-command seed path and the Vault-rendered colour map removed | 🟢 both images published, a digest recorded per image. **Pinned** by the deployment at 07:14 UTC the same day, and replaced by `v0.6.0` at 09:16. It was the first release in which the environment's colour pin is **inert**: the pin moved before the colours were chosen, so the areas wore their key hash for about two hours, until the recorded map was written onto them and the Vault key removed ([the entry](docs/50-journal/FUP-2026-09-27-v050-and-the-page-store-is-a-database.md)) |
| [`v0.4.2`](https://github.com/vchatela-org/prisme/releases/tag/v0.4.2) | 2026-09-26, on `35f0f48` | the wave over [#89](https://github.com/vchatela-org/prisme/pull/89)–[#100](https://github.com/vchatela-org/prisme/pull/100): **the screens an instance was missing** — Settings (areas, colours, task-tool locations, document-tool bindings), an adoption path that no longer erases a deadline, a priority or an anchor and a queue that refreshes itself, screens for rituals, dependencies and conflict resolution — and [a user guide](docs/18-user-guide.md) written for the person using prisme. It is the **surviving name** for the wave `v0.4.0` first named: `v0.4.0` and `v0.4.1` no longer exist, each having pointed into history a rewrite replaced, and a version is never re-pointed | 🟢 both images published, digests read back from Harbor, and **the deployment runs it** — both tiers, verified from the pods on 2026-09-27 ([the entry](docs/50-journal/FUP-2026-09-26-v040-and-the-screens-an-instance-was-missing.md)) |
| [`v0.3.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.3.0) | 2026-09-25, on `66b910e` | the follow-up wave over [#84](https://github.com/vchatela-org/prisme/pull/84)–[#88](https://github.com/vchatela-org/prisme/pull/88): an Accepted ADR (0029, *a project has one area*) and the drift alert's series, and **the session that could not end** — an expired login now reaches the login flow instead of a `401` with no way out | 🟢 both images published, digests read back from Harbor. **The pin has since moved on** — it was pinned to this version for a time and the deployment now runs `v0.4.2`, which contains this wave, so the expired-session fix stays live ([the entry](docs/50-journal/FUP-2026-09-25-v030-and-the-session-that-could-not-end.md)) |
| [`v0.2.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.2.0) | 2026-09-25, on `846743a` | the follow-up wave over [#71](https://github.com/vchatela-org/prisme/pull/71)–[#83](https://github.com/vchatela-org/prisme/pull/83), and the seed path — **the first tag that can load areas, weights and mappings at all** | 🟢 both images published, digests read back from Harbor. Pinned by the deployment in deployment-repository PR #1262 |
| [`v0.1.0`](https://github.com/vchatela-org/prisme/releases/tag/v0.1.0) | 2026-09-24, on `ddbf481` | two Accepted ADRs — the audit gate fails closed (0027) and a capture's page gets its own role pair (0028) — and the *Open page* work, over [#65](https://github.com/vchatela-org/prisme/pull/65)–[#70](https://github.com/vchatela-org/prisme/pull/70) | 🟢 both images published (the API image on a re-run — the first attempt failed on the cluster, [the entry](docs/50-journal/FUP-2026-09-24-release-v0.1.0.md)) |
| [`v0.0.6`](https://github.com/vchatela-org/prisme/releases/tag/v0.0.6) | 2026-09-23, on `52db733` | the eight-pull-request Dependabot wave (#50–#53, #46–#49) | 🟢 both images published |
| [`v0.0.5`](https://github.com/vchatela-org/prisme/releases/tag/v0.0.5) | 2026-09-22 | human login in-app over OIDC (ADR-0026) | 🟢 |
| [`v0.0.1`](https://github.com/vchatela-org/prisme/releases/tag/v0.0.1) | 2026-09-15 | the skeleton — **its images were never built**, see the W00 close-out | ⚠ names nothing |

**A pending release is an open item, and it lives here.** A `/dependabot` run never merges, so a run
that integrates the wave to green may still be unable to cut its tag; when that happens it records the
version and the one merge that unblocks it in this table — not in a journal entry alone, because an
append-only journal explains an obligation rather than holding one. `v0.0.6` was the first to need
that: green at 17:48 on 2026-09-23, merged between 18:23 and 19:04, and cut once the merges landed —
[the entry](docs/50-journal/P0-2026-09-23-dependabot-wave.md#addendum--2026-09-23--the-release-cut).

## P0 is frozen

Checked on 2026-09-15, against the exit criteria in
[`docs/30-roadmap.md`](docs/30-roadmap.md#p0--model-and-specification):

- [x] **Every field in the matrix has exactly one owner.** One cell read as two (`T / ∂`); it is a
      task-tool field prisme *propagates* under the overwrite guard, so owner and flow are now
      separate columns — [`docs/11-ownership.md#1-legend`](docs/11-ownership.md#1-legend)
- [x] **Both rituals map onto surfaces and entities, nothing left over** — the map was missing and is
      now written: [`docs/10-model.md#cadences-and-where-each-step-happens`](docs/10-model.md#cadences-and-where-each-step-happens)
- [x] **The spec set is internally consistent** — every internal link and anchor resolves, now
      enforced by the `docs` workflow; the open questions are numbered identically everywhere
- [x] 16 workstream briefs, 22 ADRs, synthetic fixtures, privacy machinery — all present

**What frozen means:** the model no longer changes because a workstream finds it inconvenient.
Changing anything in [`docs/10-model.md`](docs/10-model.md) or
[`docs/11-ownership.md`](docs/11-ownership.md) now takes an ADR. The previous attempt at this system
failed on an ambiguous model, and code written against an unfrozen model is code written twice.

## Decisions

**41 accepted** · **1 superseded** · **0 proposed** · **6 open** — index:
[`docs/20-decisions/`](docs/20-decisions/README.md)

Open questions and what each one blocks: [`docs/20-decisions/OPEN.md`](docs/20-decisions/OPEN.md).
None blocks P0. **OQ-1 and OQ-4 closed on 2026-09-25** — the owner decided both in review, on the
evidence the read path produced against the live instance: a project has one area and multi-area work
is mapped by section ([ADR-0029](docs/20-decisions/0029-one-area-per-project.md)), and *learning by
building* is an initiative when it has an outcome you would put in a review and Run otherwise.
**OQ-2 closed on 2026-10-29** ([ADR-0036](docs/20-decisions/0036-work-in-progress-limits-are-soft-and-chosen-on-settings.md)):
the work-in-progress caps are soft and chosen on Settings. What is left is four deferred by choice.

**The open count was wrong once, and nothing reads either file to notice.** Until 2026-09-24 this
line said **7** while `OPEN.md` held **8** — OQ-1, 2, 3, 4, 10 in its first section and OQ-5, 6, 7 in
the second — and it had been wrong since **2026-09-19**, the commit that recorded OQ-10 in `OPEN.md`
without moving the number (it said *22 accepted · 7 open*; the 2026-09-22 rewrite corrected the
records and carried the stale figure forward). It became **eight** that morning and **seven** the
same day, when OQ-10 was closed — the first figure this file has held that a reader can check against
`OPEN.md` in one look. All three agree now: this line, `OPEN.md`'s own header, and `README.md`'s
27 accepted · 1 superseded · 0 proposed beside the index. OQ-3 also moved *within* `OPEN.md` from
*Blocking future phases* to *Deferred by choice*, which is what its own `Blocks: nothing —
deliberately deferred` line had said since it was written, and the four deferred questions (OQ-3, 5,
6, 7) each carry a **trigger written as an observable fact** rather than a date, because "not yet" is
re-argued every time it has no end.

✅ **OQ-10 is closed** — [ADR-0027](docs/20-decisions/0027-audit-gate-fails-closed.md), **accepted by
the owner on 2026-09-24**, the day after it was written. The gate fails closed; the three outcomes —
*checked-clean*, *vulnerable*, *unchecked* — are named in the job summary so an npm outage is never
read as a CVE; `--ignore-registry-errors`, which reports an unreachable registry as a clean audit and
exits 0, is refused and controlled against. It landed **Proposed and implemented**, and the
distinction is worth keeping: an agent does not accept its own ADR, so the record waited a day while
the gate it describes was already strict — the acceptance is what makes the decision binding, not
what makes the gate work ([#66](https://github.com/vchatela-org/prisme/pull/66)). **No repository
setting changes and none is needed** — the negative controls run as steps inside the existing required
`dependency audit` check, so branch protection needs no edit, and the reasoning is the one
[FUP-2026-09-23-typecheck-tests](docs/50-journal/FUP-2026-09-23-typecheck-tests.md) recorded: a new
check *name* is a context nobody reads until a human adds it.

✅ **OQ-9 is closed** — [ADR-0026](docs/20-decisions/0026-human-auth-via-oidc.md), which **supersedes**
[ADR-0021](docs/20-decisions/0021-verified-forward-auth-assertion.md) on one point and keeps the rest
of it: humans authenticate in-app over OIDC, and the ID token is **verified** with the same verifier
against the same key set as before. What moved is where the login happens — the proxy's forward-auth
assertion could not be given a durable signing keypair (below). **W14 is unblocked**, and no open
question now blocks a workstream. OQ-2 blocks P2; the rest are deferred by choice, and OQ-1 and OQ-4
closed on 2026-09-25 (above).

✅ **The OIDC client is registered, the login is wired up in the cluster, and a real account has
completed the round trip.** The code was verified end to end against a local fake provider; the
registration on the deployment's provider, the configuration, and the removal of the forward-auth
arrangement it replaces are **done and checked against the live provider** — the authorize endpoint
accepts the exact callback with an `S256`
challenge and refuses a near-miss, and the key set went from empty to one asymmetric key, which is
the check that would have caught the arrangement this replaced
([the entry](docs/50-journal/FUP-2026-09-23-oidc-in-the-cluster.md)). The deployment repository's
half — the image pin, the forward-auth middleware removal and the callback-route deletion — merged
and applied, so both tiers run the version that logs humans in, and a browser follows the app into
the provider's sign-in form correctly scoped to this client. **The sign-in itself has since
completed, on a real account:** the callback exchanged the code, verified the ID token against the
live key set — the subject allow-list included, which nothing earlier can test — and issued the
session, after which the edge's request log shows `/` and every screen answering `200` where they
had answered `303` to `/auth/login` before
([the entry](docs/50-journal/FUP-2026-09-23-oidc-signin-completes.md)). **What is left is a human's,
and it is no longer the login:** the write freeze below, and the open decisions.

✅ **Database backups are not a prisme task** —
[ADR-0022](docs/20-decisions/0022-backups-belong-to-the-deployment-repository.md): a dump CronJob in
the GitOps deployment repository, beside its other databases. **Nothing in this repository builds,
schedules or checks a backup**, and no workstream is waiting on one. It gates a single moment, below.

## P1 — prove the read path first

The five steps of
[`docs/13-migration.md`](docs/13-migration.md#proving-the-read-path--p1s-exit-criterion).
**All of them write nothing outward**, and all of them are worth doing before the gate below is
reached: a read path that has never been run against the live instance is the one thing every check
in this repository cannot see — which is how a wrong API pin and a withdrawn API both shipped green.

**Run on 2026-09-24, locally, against the live tools** — the whole list, on an instance that had
never had any of it. What the run found is worth reading before trusting a tick:
[the entry](docs/50-journal/FUP-2026-09-24-p1-read-path.md).

- [x] Role bindings set (then by `prisme-sync bindings --from <path>`, since removed; now Settings → Notion) — **without them, "not read" and
      "broken" are the same message.** Five of twelve bound, and the seven unbound are the ones the
      instance does not use
- [x] Area mappings set, and this year's weights (then by the since-removed `prisme-sync areas` and
      `bindings` commands; now Settings → Areas and the Year Review).
      The areas and weights were **derived from the tool's own vocabulary**, which already carried
      them; the two blocks that had no home among the areas were OQ-1 in the flesh, and the owner
      closed it on 2026-09-25 — folded into the existing areas, no ninth area —
      [ADR-0029](docs/20-decisions/0029-one-area-per-project.md)
- [x] One full pass run by hand, and its report read, for **both** tools — the task tool through
      `plan`, the document tool through the adoption scan, which is the only read of it
- [x] `/focus`, `/areas` and `/kpi` opened against real data — area *names*, never keys. Driven in a
      real browser, with the console read back: one `favicon.ico` 404 and no CSP violation
- [x] Adoption queue worked and link coverage recorded — the queue is populated, readable and
      `Would create: 0`; **no candidate has been decided**, which is the owner's step and not a gap
      in the read path
- [x] `prisme-sync plan` read by hand — **`create: 0` on a clean instance**, which is ADR-0010
      guard 3 answered by measurement rather than by argument

## Before the first outward write

The one-time gate on [`docs/13-migration.md`](docs/13-migration.md#5-sequence) step 8 — lifting the
write freeze (`SYNC_WRITE_ENABLED=true`). Not enforced by code; a human owns each line.

- [ ] Backup CronJob deployed for prisme's database — **deployment repository**, ADR-0022.
      **Evidenced 2026-09-25, and deliberately still unticked**: the CronJob exists on the cluster,
      is scheduled daily in the instance's timezone, and has **three completed runs**. The tick
      itself stays a human's, which is what this section says it is
- [ ] **A restore rehearsed at least once**, not merely scheduled. **Evidenced 2026-09-26, and
      deliberately still unticked**: the deployment runbook's §7 ran against the live instance — a
      throwaway database on the same server, `pg_restore --no-owner`, the table list read back, the
      test database dropped — and **35 tables came back with eleven of them non-empty**, so the
      restore carried the judgement data (capacity weeks, area mappings, year weights, role
      bindings, completion history). The figure the procedure prints is `entity_link`, and it is
      **0** here because no adoption decision has been made yet — so the run that *counts* is the
      one **after** the queue is worked, and this tick stays a human's until then, as the backup row
      above it does ([the entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md))
- [ ] `plan` read by hand, `create: 0` confirmed (ADR-0010 guard 3)
- [ ] Adoption queue worked; link coverage reported (W12). **Re-scanned 2026-09-26**: the queue holds
      **94 candidates** and **12 of them carry an area** across six areas. Before the re-scan none did
      — its only scan was from **2026-09-22**, three days before any area existed, so `area_key` was
      null for a reason that had nothing to do with the mappings. The scan runs under
      `prisme-sync adopt --plan` and nowhere else (the daily pass is `apply`), so the queue does **not**
      refresh itself, and that command is also the gate line below — it is the first action, not the
      last. **79 of the 94 can never be labelled**: `area_mapping`'s only location columns are
      task-tool vocabulary, so a document-tool page has no location a mapping can name, and the
      queue's own *"one area at a time"* holds for the fifteen task-tool candidates only
      ([the entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md)). **Settled 2026-09-27 by
      [ADR-0033](docs/20-decisions/0033-a-store-area-column-names-an-entry-area.md)**: a page takes
      its area from its store's *area column* once one is chosen and each area has its page — a
      *Rescan* after that is what labels the 79
- [ ] `prisme-sync adopt --plan` **run against the live instance** and read by hand. W12 built it and
      deliberately recorded no output: the plan carries real titles and cannot enter this repository
      (`apps/sync/CLAUDE.md`). **The scan has been run (2026-09-26)** — the queue above is its result —
      but **its report was deliberately not read**, because it prints real titles; the counts came from
      the database instead. Reading the plan, confirming `Would create: 0` and agreeing with it is
      still a human's, and this tick stays theirs

**These lines have an order the list does not read in.** `prisme-sync adopt --plan` — the *last* line —
is the **first** action: it is the queue's only writer, so it is what labels the queue with areas and
produces the `Would create: 0` readout. Then the queue is worked, and that is what fills `entity_link`.
Then the restore rehearsal means something, because `entity_link` is the figure it reads. An instance
can therefore be completely configured, have run §7, and still be in the first-run state
([the entry](docs/50-journal/FUP-2026-09-26-restore-rehearsal.md)).

**From the first outward write, every call is on `/audit`** — sent, failed or refused, kept for the
window chosen in Settings (default 90 days) — so step 9's week of watching has a record of *calls* beside
the conflict ledger ([ADR-0031](docs/20-decisions/0031-outward-writes-are-audited-and-pruned.md)).

## Before the repository goes public

Swept 2026-09-15; the repository is public as of that date.

- [x] `gitleaks` over the **entire history**, not just the working tree
- [x] Privacy deny-list scan over the entire history
- [x] `docs/17-privacy.md` reviewed and agreed
- [x] GitHub settings enabled — see [`docs/17-privacy.md#4-github-settings-checklist`](docs/17-privacy.md#4-github-settings-checklist).
      ✅ The one partial is closed: CodeQL now covers `actions`, `javascript-typescript` and
      `python` with the `security-extended` suite, as a workflow in git rather than the repository
      default — which could never have covered TypeScript before it merged (W00, #5)
- [x] Licence chosen — MIT ([`LICENSE`](LICENSE))

History was redacted and force-pushed before publication, and the pre-rewrite Dependabot branches
were retired with it — see [`the sweep entry`](docs/50-journal/P0-2026-09-15-publication-sweep.md).
