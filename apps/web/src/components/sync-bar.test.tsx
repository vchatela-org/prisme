// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle } from '@/test-support/dom';
import { SyncBar } from './sync-bar';
import type * as Nav from 'next/navigation';

const { forceSync, rescoreAll, refresh } = vi.hoisted(() => ({
  forceSync: vi.fn(),
  rescoreAll: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('@/lib/actions', () => ({ forceSync, rescoreAll }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof Nav>()),
  useRouter: () => ({ push: vi.fn(), refresh }),
}));

const NOW = '2026-12-26T08:00:00.000Z';

afterEach(() => {
  vi.clearAllMocks();
});

function renderBar() {
  return renderInto(<SyncBar lastRunAt={null} now={NOW} unresolvedConflicts={0} enabled={false} />);
}

describe('SyncBar re-score', () => {
  it('shows the failure and does not reload the page when no answer comes', async () => {
    rescoreAll.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderBar();

    click(buttonStarting('Re-score'));
    await settle();

    expect(document.body.textContent).toContain('No answer from prisme');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refreshes once when the server answers', async () => {
    rescoreAll.mockResolvedValueOnce({ ok: true, message: 'Re-scored 3 initiatives' });
    renderBar();

    click(buttonStarting('Re-score'));
    await settle();

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes once when the server answers with a refusal', async () => {
    rescoreAll.mockResolvedValueOnce({
      ok: false,
      title: 'Not now',
      description: 'The scores are frozen.',
    });
    renderBar();

    click(buttonStarting('Re-score'));
    await settle();

    expect(document.body.textContent).toContain('Not now');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
