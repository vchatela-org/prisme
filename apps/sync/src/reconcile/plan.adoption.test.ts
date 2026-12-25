import { describe, expect, it } from 'vitest';
import {
  anchorOf,
  CONFIG,
  day,
  desiredOf,
  lastAppliedOf,
  observedOf,
  PROJECT,
  SECTION,
  taskOf,
} from '../test-support/builders.js';
import { applyInMemory, type World } from '../test-support/world.js';
import { plan } from './plan.js';
import { changesOf, type Action } from './types.js';

/**
 * **Adopting a task must not rewrite it** — the user guide's G1, G2 and G3.
 *
 * ADR-0010 says adoption creates nothing. Until this file, it could still
 * *erase*: adoption copied a task's title and area, set the initiative to
 * `inbox`, and the first writing pass after the link then treated every
 * difference as prisme stating its own value for the first time. On a task
 * somebody had carefully set up, that meant
 *
 *   - its deadline **cleared**, because the initiative had none;
 *   - its priority **reset to the lowest**, because `inbox` maps there;
 *   - the task **moved** to the area's first mapping, if it was filed in
 *     another location of the same area.
 *
 * Each is an `update` rather than a conflict, so it would have been applied
 * silently. The tests below run the planner over **two passes** — link, then
 * the pass after — because the damage was always in the second one.
 */

const ADOPTED = 'init-adopted';
const OTHER_PROJECT = 'project-0002';

/** A task as somebody left it: high priority, a deadline, in a second location of its area. */
function handMadeTask() {
  return taskOf({
    externalId: 'task-hand',
    projectId: OTHER_PROJECT,
    sectionId: undefined,
    content: 'Ship the first slice',
    labels: [],
    priority: 'high',
    deadline: day('2026-12-01'),
    description: { text: 'Notes somebody wrote', segments: [], urls: [] },
  });
}

function adoptedAnchor(overrides: Parameters<typeof anchorOf>[0] = {}) {
  return anchorOf({
    initiativeId: ADOPTED,
    origin: 'adopted',
    status: 'inbox',
    priority: 'lowest',
    locationSource: 'area',
    pendingExternalId: 'task-hand',
    ...overrides,
  });
}

/** `craft` maps to two locations: the home, and a second whole project. */
const AREAS = [
  [PROJECT, SECTION, 'craft'],
  [OTHER_PROJECT, undefined, 'craft'],
] as const;

function twoPasses(start: World): {
  readonly first: readonly Action[];
  readonly second: readonly Action[];
} {
  const firstPlan = plan(start.desired, start.observed, start.lastApplied, CONFIG);
  const world = applyInMemory(start, firstPlan);
  const secondPlan = plan(world.desired, world.observed, world.lastApplied, CONFIG);
  return { first: changesOf(firstPlan), second: changesOf(secondPlan) };
}

function patchedFields(actions: readonly Action[]): string[] {
  return actions
    .flatMap((action) => action.operations)
    .flatMap((operation) =>
      operation.type === 'update_task' ? Object.keys(operation.patch) : [operation.type],
    );
}

const COMPLETED_AT = new Date('2026-09-16T10:00:00Z');

describe('the pass that links an adopted task', () => {
  it('takes over the task’s deadline instead of leaving it to be cleared', () => {
    const result = plan(
      desiredOf([adoptedAnchor()], AREAS),
      observedOf([handMadeTask()]),
      new Map(),
      CONFIG,
    );
    const adopt = changesOf(result).find((action) => action.tag === 'adopt');
    expect(adopt?.operations).toEqual([
      { type: 'bind_ref', initiativeId: ADOPTED, externalId: 'task-hand' },
      { type: 'adopt_deadline', initiativeId: ADOPTED, deadline: '2026-12-01' },
    ]);
    // Still creates nothing, and writes nothing outward.
    expect(result.counts.create).toBe(0);
    expect(patchedFields(changesOf(result))).not.toContain('deadline');
  });

  it('keeps a deadline prisme already holds — that one is prisme’s decision', () => {
    const result = plan(
      desiredOf([adoptedAnchor({ deadline: day('2026-10-15') })], AREAS),
      observedOf([handMadeTask()]),
      new Map(),
      CONFIG,
    );
    const adopt = changesOf(result).find((action) => action.tag === 'adopt');
    expect(adopt?.operations.map((operation) => operation.type)).toEqual(['bind_ref']);
  });
});

describe('the pass after it', () => {
  it('leaves the deadline, the priority and the location exactly as they were', () => {
    const { second } = twoPasses({
      desired: desiredOf([adoptedAnchor()], AREAS),
      observed: observedOf([handMadeTask()]),
      lastApplied: new Map(),
    });

    const fields = patchedFields(second);
    expect(fields).not.toContain('deadline');
    expect(fields).not.toContain('priority');
    expect(fields).not.toContain('move_task');
    // What an anchor always carries, and nothing else: prisme's label and the
    // backlink line above the notes, which are kept.
    expect(fields.sort()).toEqual(['description', 'labels']);
  });

  it('does the same for a task labelled by hand in the task tool', () => {
    const labelled = taskOf({
      externalId: 'task-hand',
      projectId: OTHER_PROJECT,
      sectionId: undefined,
      labels: [CONFIG.anchorLabel],
      priority: 'high',
      deadline: day('2026-12-01'),
    });
    const { first } = twoPasses({
      desired: desiredOf([], AREAS),
      observed: observedOf([labelled]),
      lastApplied: new Map(),
    });
    const capture = first.flatMap((action) => action.operations)[0];
    expect(capture).toMatchObject({ type: 'capture_initiative', deadline: '2026-12-01' });
  });
});

describe('from `next` on, the anchor is prisme’s', () => {
  it('asserts the priority the ranking gives', () => {
    const result = plan(
      desiredOf(
        [
          adoptedAnchor({
            status: 'next',
            priority: 'medium',
            pendingExternalId: undefined,
            externalAnchorId: 'task-hand',
            deadline: day('2026-12-01'),
          }),
        ],
        AREAS,
      ),
      observedOf([handMadeTask()]),
      new Map(),
      CONFIG,
    );
    expect(patchedFields(changesOf(result))).toContain('priority');
  });

  it('lowers a demoted anchor whose priority it had written', () => {
    const result = plan(
      desiredOf(
        [
          adoptedAnchor({
            status: 'later',
            pendingExternalId: undefined,
            externalAnchorId: 'task-hand',
            deadline: day('2026-12-01'),
          }),
        ],
        AREAS,
      ),
      observedOf([handMadeTask()]),
      lastAppliedOf([['anchor', 'task-hand', 'priority', 'high']]),
      CONFIG,
    );
    expect(patchedFields(changesOf(result))).toContain('priority');
  });
});

describe('where a linked anchor lives', () => {
  it('moves a task that has left its area', () => {
    const result = plan(
      desiredOf(
        [adoptedAnchor({ pendingExternalId: undefined, externalAnchorId: 'task-hand' })],
        AREAS,
      ),
      observedOf([{ ...handMadeTask(), projectId: 'project-elsewhere' }]),
      new Map(),
      CONFIG,
    );
    expect(patchedFields(changesOf(result))).toContain('move_task');
  });

  it('holds an initiative’s project as a claim, even within the same area', () => {
    const result = plan(
      desiredOf(
        [
          adoptedAnchor({
            pendingExternalId: undefined,
            externalAnchorId: 'task-hand',
            locationSource: 'project',
          }),
        ],
        AREAS,
      ),
      observedOf([handMadeTask()]),
      new Map(),
      CONFIG,
    );
    expect(patchedFields(changesOf(result))).toContain('move_task');
  });
});

/**
 * S1's *convert to key result*: the initiative is dropped and the key result
 * takes over the task it was anchored to. The task keeps prisme's label — it
 * was an anchor — so without these rules the next pass would read the label as
 * a request and make the initiative all over again.
 */
describe('a task a key result now holds', () => {
  const converted = taskOf({
    externalId: 'task-goal',
    labels: [CONFIG.anchorLabel],
    priority: 'high',
  });

  it('is not made an initiative again by the label it kept', () => {
    const result = plan(
      desiredOf([], undefined, ['task-goal']),
      observedOf([converted]),
      new Map(),
      CONFIG,
    );
    expect(changesOf(result)).toEqual([]);
    expect(result.counts.adopt).toBe(0);
  });

  it('is not written to: nothing anchors it to an initiative any more', () => {
    const result = plan(
      desiredOf(
        [
          anchorOf({
            initiativeId: 'init-converted',
            status: 'dropped',
            externalAnchorId: undefined,
          }),
        ],
        undefined,
        ['task-goal'],
      ),
      observedOf([converted]),
      new Map(),
      CONFIG,
    );
    expect(changesOf(result)).toEqual([]);
  });

  it('ends the converted initiative’s old link quietly, since that work is finished', () => {
    const result = plan(
      desiredOf(
        [
          anchorOf({
            initiativeId: 'init-converted',
            status: 'dropped',
            externalAnchorId: undefined,
            pendingExternalId: 'task-goal',
          }),
        ],
        undefined,
        ['task-goal'],
      ),
      observedOf([converted]),
      new Map(),
      CONFIG,
    );
    expect(changesOf(result)).toEqual([]);
    expect(result.counts.skip).toBe(1);
    expect(result.counts.review).toBe(0);
  });

  it('asks a human when an open initiative’s decided link names it', () => {
    const result = plan(
      desiredOf(
        [anchorOf({ status: 'next', externalAnchorId: undefined, pendingExternalId: 'task-goal' })],
        undefined,
        ['task-goal'],
      ),
      observedOf([converted]),
      new Map(),
      CONFIG,
    );
    expect(result.actions.flatMap((action) => action.operations)).toEqual([]);
    expect(result.counts.review).toBe(1);
  });

  it('skips a decided link whose task was completed before it could be bound', () => {
    // The task left the active view because it finished, not because it
    // vanished. Binding finished work would adopt it; recreating it is refused
    // by guard 2. Nothing is left to do, and the object is not drift.
    const result = plan(
      desiredOf([
        anchorOf({ status: 'next', externalAnchorId: undefined, pendingExternalId: 'task-goal' }),
      ]),
      { tasks: [], completedTasks: new Map([['task-goal', COMPLETED_AT]]) },
      new Map(),
      CONFIG,
    );

    expect(result.actions.flatMap((action) => action.operations)).toEqual([]);
    expect(result.counts.skip).toBe(1);
    expect(result.counts.review).toBe(0);
  });
});

describe('a task prisme made and could not record', () => {
  // The tool applied the create; the answer, or the binding after it, was lost.
  const unrecorded = anchorOf({ status: 'next', priority: 'medium' });
  const orphan = taskOf({ externalId: 'task-orphan', priority: 'medium' });

  it('is linked back by its backlink: no second task, and no second initiative', () => {
    const result = plan(desiredOf([unrecorded]), observedOf([orphan]), new Map(), CONFIG);

    expect(changesOf(result)).toHaveLength(1);
    expect(result.counts.create).toBe(0);
    expect(changesOf(result)[0]?.operations).toEqual([
      {
        type: 'bind_ref',
        initiativeId: 'init-001',
        externalId: 'task-orphan',
        match: 'own_backlink',
      },
    ]);
  });

  it('is not looked for once the initiative is over', () => {
    // Converting an initiative drops it and gives its task away. A copy of that
    // task still opens with the initiative's backlink, and it is the owner's.
    for (const status of ['review', 'done', 'dropped'] as const) {
      const result = plan(
        desiredOf([{ ...unrecorded, status }]),
        observedOf([{ ...orphan, labels: [] }]),
        new Map(),
        CONFIG,
      );
      expect(changesOf(result)).toHaveLength(0);
    }
  });

  it('is never claimed for an adopted initiative, nor from another entity', () => {
    const adopted = plan(
      desiredOf([{ ...unrecorded, origin: 'adopted' }]),
      observedOf([orphan]),
      new Map(),
      CONFIG,
    );
    expect(adopted.actions.flatMap((action) => action.operations)).not.toContainEqual(
      expect.objectContaining({ type: 'bind_ref' }),
    );

    const taken = plan(
      desiredOf([unrecorded], undefined, ['task-orphan']),
      observedOf([orphan]),
      new Map(),
      CONFIG,
    );
    expect(taken.counts.create).toBe(1);
  });
});
