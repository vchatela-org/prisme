// @vitest-environment jsdom
import { statusLabel } from '@prisme/ui';
import { describe, expect, it, vi } from 'vitest';
import { anInitiative } from '@/lib/test-fixtures';
import { act } from 'react';
import { renderInto, settle } from '@/test-support/dom';
import { StatusMenu } from './status-menu';

const { transitionInitiative, refresh } = vi.hoisted(() => ({
  transitionInitiative: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('@/lib/actions', () => ({ transitionInitiative }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

function chipLabel(): string {
  const trigger = document.querySelector<HTMLButtonElement>('button[aria-label^="Status of"]');
  return trigger?.getAttribute('aria-label') ?? '';
}

describe('StatusMenu after a successful move', () => {
  it('shows the status the server sends next, not the one it wrote', async () => {
    transitionInitiative.mockResolvedValue({ ok: true, message: 'Moved' });
    const { host, rerender } = renderInto(
      <StatusMenu initiative={anInitiative({ status: 'next' })} />,
    );

    // Open the list from the keyboard, then choose Waiting.
    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label^="Status of"]');
    if (!trigger) throw new Error('no status trigger');
    act(() => {
      trigger.focus();
    });
    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (item) => item.textContent === statusLabel('waiting'),
    );
    if (!option) throw new Error('Waiting is not offered');
    act(() => {
      option.focus();
    });
    act(() => {
      option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await settle();
    expect(transitionInitiative).toHaveBeenCalledWith({ id: 'init-001', to: 'waiting' });
    expect(refresh).toHaveBeenCalled();

    // A bulk move elsewhere: the server now sends Later for this initiative.
    rerender(<StatusMenu initiative={anInitiative({ status: 'later' })} />);

    expect(chipLabel()).toContain(statusLabel('later'));
    expect(chipLabel()).not.toContain(statusLabel('waiting'));
  });
});
