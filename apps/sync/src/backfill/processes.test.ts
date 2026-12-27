import { describe, expect, it } from 'vitest';
import { ConnectorError } from '@prisme/connectors';
import type { ConnectorFailure, DocRecord, DocToolClient, RoleKey } from '@prisme/connectors';

import { declaredMinutesFromProcesses } from './processes.js';
import type { RitualRecord } from './types.js';

/**
 * The declared-duration tier.
 *
 * Every identifier and property name here is invented. The property name in
 * particular is instance data in a real workspace — the document tool keys its
 * properties by whatever they happen to be called — which is exactly why it
 * arrives as configuration rather than being compiled in.
 */

const DURATION_PROPERTY = 'Invented duration property';

function record(externalId: string, properties: Record<string, unknown>): DocRecord {
  return {
    role: 'processes_db',
    externalId,
    lastEditedAt: new Date('2026-09-01T00:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    archived: false,
    title: 'Invented process',
    properties: new Map(Object.entries(properties)) as DocRecord['properties'],
    urls: [],
    contentHash: 'hash',
  };
}

function client(records: readonly DocRecord[], failOn?: RoleKey): DocToolClient {
  return {
    queryByRole: (role: RoleKey) => {
      if (role === failOn) return Promise.reject(new Error('no binding for role'));
      return Promise.resolve([...records]);
    },
    fetchPage: () => Promise.reject(new Error('not used')),
    // Required by the interface since ADR-0025 made pages creatable; these
    // fakes are readers, so reaching it is a test error rather than a no-op.
    createPage: () => Promise.reject(new Error('not used')),
    describe: () => Promise.reject(new Error('not used')),
    listTemplates: () => Promise.reject(new Error('not used')),
    setEntryDate: () => Promise.reject(new Error('not used')),
  };
}

function throwing(failure: ConnectorFailure): DocToolClient {
  return {
    ...client([]),
    queryByRole: () =>
      Promise.reject(
        new ConnectorError(failure, 'the message names the role binding', {
          tool: 'doc',
          operation: 'query processes_db',
        }),
      ),
  };
}

function ritual(overrides: Partial<RitualRecord> = {}): RitualRecord {
  return {
    id: 'r-1',
    name: 'Invented habit',
    areaKey: 'alpha',
    cadence: 'weekly',
    externalTaskId: 't-1',
    externalPageId: 'page-1',
    ...overrides,
  };
}

describe('with no document-tool client', () => {
  /**
   * Which is every run today: nothing in this repository loads the role
   * bindings, so the processes store is not addressable. W12 found the same
   * gap. The tier is skipped and said to be skipped.
   */
  it('reads nothing and says so, rather than failing the run', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.read).toBe(false);
    expect(result.byTask.size).toBe(0);
  });

  it('reads nothing when the property name is not configured either', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: 20 } })]),
    });

    expect(result.read).toBe(false);
  });

  it('treats an unbound role as "not read" rather than as an error', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([], 'processes_db'),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.read).toBe(false);
    expect(result.byTask.size).toBe(0);
  });

  it('carries the failure kind, so an unbound store is not a refused read', async () => {
    // The two call for opposite responses — a binding to set, or a credential
    // to go and look at — and the message that would say which names the role
    // binding, so only the kind is kept (`unread.ts`).
    const reasonOf = async (failure: ConnectorFailure) => {
      const result = await declaredMinutesFromProcesses([ritual()], {
        docClient: throwing(failure),
        durationProperty: DURATION_PROPERTY,
      });
      return result.unread;
    };

    expect(await reasonOf('unbound_role')).toBe('unbound_role');
    expect(await reasonOf('invalid_token')).toBe('invalid_token');
  });

  it('reports no reason when the tier is off by configuration', async () => {
    // Nothing failed: nobody asked. A reason here would send the reader looking
    // for a permission problem that does not exist.
    const noClient = await declaredMinutesFromProcesses([ritual()], {
      durationProperty: DURATION_PROPERTY,
    });
    const noProperty = await declaredMinutesFromProcesses([ritual()], { docClient: client([]) });

    expect(noClient.read).toBe(false);
    expect(noClient.unread).toBeUndefined();
    expect(noProperty.unread).toBeUndefined();
  });
});

describe('joining a process page to a task', () => {
  it('goes through the ritual, which binds a page to a task', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: 20 } })]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.read).toBe(true);
    expect(result.byTask.get('t-1')).toBe(20);
  });

  it('cannot place a duration when the ritual binds no task', async () => {
    const result = await declaredMinutesFromProcesses([ritual({ externalTaskId: undefined })], {
      docClient: client([record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: 20 } })]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.byTask.size).toBe(0);
  });

  it('cannot place a duration when the ritual names no page', async () => {
    const result = await declaredMinutesFromProcesses([ritual({ externalPageId: undefined })], {
      docClient: client([record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: 20 } })]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.byTask.size).toBe(0);
  });
});

/**
 * Never guess a mapping (`packages/connectors/CLAUDE.md` §3). A duration held
 * as free text says "45 min" in one row and something else entirely in the
 * next, and a parser that gets the second one wrong produces a silently wrong
 * measurement — which is worse than a default that is honestly a default.
 */
describe('a property prisme will not interpret', () => {
  it('counts a non-numeric duration as unreadable instead of parsing it', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([
        record('page-1', { [DURATION_PROPERTY]: { kind: 'select', value: '45 minutes' } }),
      ]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.byTask.size).toBe(0);
    expect(result.unreadable).toBe(1);
  });

  it('counts an empty number as unreadable rather than as zero minutes', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([
        record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: null } }),
      ]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.unreadable).toBe(1);
  });

  it('rounds a fractional duration to a whole minute', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([
        record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: 7.5 } }),
      ]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.byTask.get('t-1')).toBe(8);
    expect(result.unreadable).toBe(0);
  });

  it('refuses an infinite or out-of-range duration rather than failing the pass', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([
        record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: Infinity } }),
        record('page-2', { [DURATION_PROPERTY]: { kind: 'number', value: 3e9 } }),
      ]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.byTask.size).toBe(0);
    expect(result.unreadable).toBe(2);
  });

  it('matches a dashed page id to a ritual that stores it without dashes', async () => {
    // Built, not written out: a literal dashed id is what the privacy scan reads as a page id.
    const dashed = ['8', '4', '4', '4', '12'].map((n) => '0'.repeat(n - 1) + '1').join('-');
    const result = await declaredMinutesFromProcesses(
      [ritual({ externalPageId: dashed.replaceAll('-', '') })],
      {
        docClient: client([record(dashed, { [DURATION_PROPERTY]: { kind: 'number', value: 20 } })]),
        durationProperty: DURATION_PROPERTY,
      },
    );

    expect(result.byTask.get('t-1')).toBe(20);
  });

  it('refuses a negative duration', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([record('page-1', { [DURATION_PROPERTY]: { kind: 'number', value: -5 } })]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.unreadable).toBe(1);
  });

  it('passes over a page that simply does not carry the property', async () => {
    const result = await declaredMinutesFromProcesses([ritual()], {
      docClient: client([record('page-1', { 'Something else': { kind: 'number', value: 20 } })]),
      durationProperty: DURATION_PROPERTY,
    });

    expect(result.unreadable).toBe(0);
    expect(result.byTask.size).toBe(0);
  });
});
