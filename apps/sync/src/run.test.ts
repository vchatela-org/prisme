import { describe, expect, it } from 'vitest';
import { createRecordedTaskToolClient } from '@prisme/connectors/testing';
import { createFrozenWriter, createRecordingWriter } from '@prisme/connectors/write';
import { anchorOf, CONFIG, desiredOf, taskOf } from './test-support/builders.js';
import { createRecordingStore } from './test-support/store.js';
import { isFullPassDue, reconcile } from './run.js';

/**
 * The pass, end to end, over a recorded transport and an in-memory store.
 *
 * **No test may call a real external API** (docs/16-sync.md §8): the client
 * here is the real one, over a transport that cannot open a socket.
 */

const NOW = new Date('2026-09-17T09:00:00Z');

/** A synthetic sync response holding one labelled task in a mapped project. */
const FULL_SYNC = {
  sync_token: 'sync-token-0002',
  full_sync: true,
  items: [
    {
      id: 'task-0001',
      project_id: 'project-0001',
      section_id: 'section-0001',
      content: 'Renamed by hand',
      description: '',
      priority: 4,
      labels: ['prisme'],
      checked: false,
      is_deleted: false,
    },
  ],
  projects: [],
  sections: [],
  labels: [],
};

function optionsFor(overrides: Record<string, unknown> = {}) {
  const store = createRecordingStore(
    desiredOf([anchorOf({ externalAnchorId: 'task-0001' })]),
    new Map(),
  );
  const recorded = createRecordedTaskToolClient({ fullSync: FULL_SYNC });
  const writer = createRecordingWriter();

  return {
    store,
    recorded,
    writer,
    options: {
      mode: 'plan' as const,
      store,
      taskClient: recorded.client,
      writer: writer.writer,
      writeEnabled: true,
      createThreshold: 0,
      baseUrl: CONFIG.baseUrl,
      runId: 'run-0001',
      now: () => NOW,
      ...overrides,
    },
  };
}

describe('a `plan` pass', () => {
  it('writes nothing — not outward, not to the cursor', async () => {
    const { options, store, writer } = optionsFor();

    const result = await reconcile(options);

    expect(result.report).toContain('Plan:');
    expect(writer.writes).toHaveLength(0);
    expect(store.cursors).toHaveLength(0);
    expect(store.lastAppliedWrites).toHaveLength(0);
    // Including the outcome row the API republishes on `/metrics`: recording is
    // a side effect, and `plan` has none.
    expect(store.outcomes).toHaveLength(0);
  });

  it('does not advance the tool’s cursor either, because that is a side effect', async () => {
    const { options, recorded } = optionsFor();

    await reconcile(options);

    const tokens = recorded.transport.requests.map((request) =>
      new URLSearchParams(request.body ?? '').get('sync_token'),
    );
    expect(tokens).toEqual(['*']);
  });
});

describe('an `apply` pass', () => {
  it('applies, then advances the cursor it just acted on', async () => {
    const { options, store, writer } = optionsFor({ mode: 'apply' });

    const result = await reconcile(options);

    expect(result.applied?.applied).toBeGreaterThan(0);
    expect(writer.writes.length).toBeGreaterThan(0);
    expect(store.cursors[0]).toMatchObject({
      taskToolToken: 'sync-token-0002',
      lastFullPassAt: NOW,
    });
  });

  it('leaves the cursor alone when the plan was refused', async () => {
    const { options, store } = optionsFor({
      mode: 'apply',
      writeEnabled: false,
      writer: createFrozenWriter(),
    });

    const result = await reconcile(options);

    expect(result.applied?.refused).toMatch(/SYNC_WRITE_ENABLED/);
    expect(store.cursors).toHaveLength(0);
  });

  /**
   * The pass records what it did, because nothing else can.
   *
   * The CronJob pod is never scraped — no Service, seconds of life — so the two
   * metrics docs/15-runtime.md §5 specifies are only observable if the pass
   * leaves them in PostgreSQL for the API to republish. Recording it here
   * rather than in either entrypoint is what makes the scheduled pass and the
   * force-sync button record identically.
   */
  it('records its own outcome for the API to republish', async () => {
    const { options, store } = optionsFor({ mode: 'apply' });

    await reconcile(options);

    expect(store.outcomes).toEqual([{ at: NOW, succeeded: true, drift: 0, full: true }]);
  });

  it('records a refused pass as a measurement without a success', async () => {
    // The write freeze is the shipped default, so this is the state a fresh
    // deployment is in for as long as it takes to lift it. The drift it
    // measured is still a real measurement; the pass is still not a success,
    // and an absent `prisme_sync_last_success_timestamp` says so honestly
    // where a zero would fire the staleness alert for ever.
    const { options, store } = optionsFor({
      mode: 'apply',
      writeEnabled: false,
      writer: createFrozenWriter(),
    });

    await reconcile(options);

    expect(store.outcomes).toHaveLength(1);
    expect(store.outcomes[0]?.succeeded).toBe(false);
  });

  it('counts what the incremental view missed as drift', async () => {
    // The recorded incremental response reports nothing changed, while the
    // full view finds a task prisme must act on: that is exactly one object
    // the incremental path would have missed.
    const store = createRecordingStore(
      desiredOf([anchorOf({ externalAnchorId: 'task-0001' })]),
      new Map(),
      // A pass that has run before, so the incremental read has a cursor to
      // read from rather than falling back to everything.
      { taskToolToken: 'sync-token-0001', lastFullPassAt: new Date('2026-09-17T08:00:00Z') },
    );
    const recorded = createRecordedTaskToolClient({
      fullSync: FULL_SYNC,
      incrementalSync: { sync_token: 'sync-token-0002', items: [] },
    });
    const writer = createRecordingWriter();

    const result = await reconcile({
      mode: 'apply',
      store,
      taskClient: recorded.client,
      writer: writer.writer,
      writeEnabled: true,
      createThreshold: 0,
      baseUrl: CONFIG.baseUrl,
      runId: 'run-0001',
      now: () => NOW,
    });

    expect(result.drift).toBe(1);
    expect(result.report).toContain('drift=1');
  });
});

describe('when a full pass is due', () => {
  it('is due on the first run and once a day after that', () => {
    expect(isFullPassDue(undefined, NOW)).toBe(true);
    expect(isFullPassDue(new Date('2026-09-17T08:00:00Z'), NOW)).toBe(false);
    expect(isFullPassDue(new Date('2026-09-16T08:00:00Z'), NOW)).toBe(true);
  });
});

describe('the observed state', () => {
  it('is the whole task tool, because the planner compares full state to full state', async () => {
    const { options, recorded } = optionsFor({ mode: 'apply' });

    await reconcile(options);

    // Two reads: the incremental one that measures drift, and the full one the
    // planner actually decides from.
    const tokens = recorded.transport.requests.map((request) =>
      new URLSearchParams(request.body ?? '').get('sync_token'),
    );
    expect(tokens).toEqual(['*', '*']);
    expect(taskOf().externalId).toBe('task-0001');
  });
});

describe('a task that left the active view', () => {
  /** A full view in which nothing is active: every referenced task has gone. */
  const EMPTY_FULL_SYNC = { sync_token: 'sync-token-0002', full_sync: true, items: [] };

  function passWith(overrides: {
    readonly status: 'review' | 'now';
    readonly completed: readonly string[];
  }) {
    const store = createRecordingStore(
      desiredOf([anchorOf({ externalAnchorId: 'task-0001', status: overrides.status })]),
      new Map(),
      { taskToolToken: 'sync-token-0001', lastFullPassAt: new Date('2026-09-17T08:00:00Z') },
      new Map(overrides.completed.map((id) => [id, new Date('2026-09-16T10:00:00Z')])),
    );
    const recorded = createRecordedTaskToolClient({
      fullSync: EMPTY_FULL_SYNC,
      incrementalSync: { sync_token: 'sync-token-0002', items: [] },
    });
    const writer = createRecordingWriter();
    return {
      store,
      writer,
      options: {
        mode: 'apply' as const,
        store,
        taskClient: recorded.client,
        writer: writer.writer,
        writeEnabled: true,
        createThreshold: 0,
        baseUrl: CONFIG.baseUrl,
        runId: 'run-0001',
        now: () => NOW,
      },
    };
  }

  it('is completion, not drift, once prisme knows it was completed', async () => {
    // A completed task leaves the tool's active view exactly as a deleted one
    // does. The completion history is the fact that tells them apart, and it is
    // what stops the same object being reviewed as "not returned" — and counted
    // as drift — on every pass forever.
    const { options, store } = passWith({ status: 'review', completed: ['task-0001'] });

    const result = await reconcile(options);

    expect(result.drift).toBe(0);
    expect(store.statuses).toHaveLength(0);
    expect(result.plan.actions).toContainEqual(
      expect.objectContaining({ tag: 'skip', externalId: 'task-0001' }),
    );
    expect(result.report).not.toContain('will not recreate');
  });

  it('moves an initiative still under way to review, and only once', async () => {
    const { options, store } = passWith({ status: 'now', completed: ['task-0001'] });

    const result = await reconcile(options);

    expect(store.statuses).toEqual([{ initiativeId: 'init-001', to: 'review' }]);
    expect(result.report).toContain('anchor completed in the task tool');
    // A completion the incremental feed never mentioned is a real change on the
    // pass it is first acted on; the next pass skips it and drift is zero.
    expect(result.drift).toBe(1);
  });

  it('stays a review — and real drift — when the task was never completed', async () => {
    // A referenced task that is neither active nor completed did not finish; it
    // vanished. prisme must never recreate it, and the anomaly must keep being
    // reported rather than being repaired away.
    const { options } = passWith({ status: 'review', completed: [] });

    const result = await reconcile(options);

    expect(result.drift).toBe(1);
    expect(result.report).toContain('will not recreate');
  });
});

describe('a subtask completed in the task tool', () => {
  it('becomes progress on the pass whose incremental read reports it', async () => {
    const [task] = FULL_SYNC.items;
    const child = { ...task, id: 'task-0002', parent_id: 'task-0001' };
    const store = createRecordingStore(
      desiredOf([
        anchorOf({
          externalAnchorId: 'task-0001',
          rollup: { progress: 0, openTaskCount: 2 },
          mirroredSubtasks: ['task-0002', 'task-0003'].map((externalId) => ({
            externalId,
            completed: false,
            observedAt: new Date('2026-09-17T08:00:00Z'),
          })),
        }),
      ]),
      new Map(),
      { taskToolToken: 'sync-token-0001', lastFullPassAt: new Date('2026-09-17T08:00:00Z') },
    );
    const recorded = createRecordedTaskToolClient({
      fullSync: { ...FULL_SYNC, items: [task, child] },
      incrementalSync: {
        sync_token: 'sync-token-0002',
        items: [
          { ...child, id: 'task-0003', checked: true, completed_at: '2026-09-17T08:40:00.000000Z' },
        ],
      },
    });
    const { options } = optionsFor({ mode: 'apply', store, taskClient: recorded.client });

    await reconcile(options);

    expect(store.rollups).toEqual([
      {
        initiativeId: 'init-001',
        rollup: {
          progress: 50,
          openTaskCount: 1,
          lastActivity: new Date('2026-09-17T08:40:00Z'),
        },
      },
    ]);
  });
});
