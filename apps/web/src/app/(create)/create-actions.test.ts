import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitiative, type InitiativeInput } from './create-actions';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const INPUT: InitiativeInput = {
  title: 'Passport renewed',
  areaKey: 'home',
  value: 8,
  timeCriticality: 5,
  risk: 3,
  size: 5,
  page: { mode: 'create' },
  keyResultId: 'kr-001',
};

/** The API answers: the initiative is created, the page is refused, the link works. */
function answer(options: { pageRefused: boolean; linkRefused?: boolean }): void {
  apiFetch.mockImplementation((call: { path: string }) => {
    if (call.path === '/initiatives') return { ok: true, data: { id: 'init-new' } };
    if (call.path.endsWith('/page')) {
      return options.pageRefused
        ? { ok: false, kind: 'unavailable', correlationId: null, status: 409 }
        : { ok: true, data: { id: 'init-new' } };
    }
    if (call.path.endsWith('/served-by')) {
      return options.linkRefused
        ? { ok: false, kind: 'unavailable', correlationId: null, status: 409 }
        : { ok: true, data: { id: 'kr-001', objectiveId: 'obj-001' } };
    }
    throw new Error(`unexpected call ${call.path}`);
  });
}

function callsTo(path: string): number {
  return apiFetch.mock.calls.filter(([call]) => (call as { path: string }).path === path).length;
}

describe('createInitiative when its page is refused', () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  it('still links the key result and reports success, creating one initiative only', async () => {
    answer({ pageRefused: true });

    const result = await createInitiative(INPUT);

    expect(result).toMatchObject({
      ok: true,
      title: 'Created, but the page was not arranged',
      href: '/initiative/init-new',
    });
    expect(callsTo('/initiatives')).toBe(1);
    expect(callsTo('/key-results/kr-001/served-by')).toBe(1);
  });

  it('says so in the title when the key result is refused too', async () => {
    answer({ pageRefused: true, linkRefused: true });

    const result = await createInitiative(INPUT);

    expect(result).toMatchObject({
      ok: true,
      title: 'Created, but neither its page nor its key result was arranged',
      href: '/initiative/init-new',
    });
  });
});
