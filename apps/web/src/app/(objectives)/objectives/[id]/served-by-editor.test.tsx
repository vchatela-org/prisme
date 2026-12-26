// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle } from '@/test-support/dom';
import { ServedByEditor } from './served-by-editor';

const { setServedBy, refresh } = vi.hoisted(() => ({ setServedBy: vi.fn(), refresh: vi.fn() }));
vi.mock('../objective-actions', () => ({ setServedBy }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

const CHOICES = [
  { id: 'init-a', title: 'Passport renewed', status: 'next' },
  { id: 'init-b', title: 'Draught-proofing done', status: 'next' },
];

describe('ServedByEditor after a refresh', () => {
  it('saves the links the server now has, not the ones it mounted with', async () => {
    setServedBy.mockResolvedValue({ ok: true, title: 'Linked', description: 'Saved' });
    const { rerender } = renderInto(
      <ServedByEditor keyResultId="kr-001" objectiveId="obj-001" servedBy={[]} choices={CHOICES} />,
    );

    // Another tab linked init-b; the page is refreshed with it.
    rerender(
      <ServedByEditor
        keyResultId="kr-001"
        objectiveId="obj-001"
        servedBy={['init-b']}
        choices={CHOICES}
      />,
    );
    click(buttonStarting('Change what serves it'));
    await settle();
    // Link init-a on top of what the server has.
    const boxes = document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    const first = boxes[0];
    if (!first) throw new Error('no checkbox');
    click(first);
    click(buttonStarting('Save links'));
    await settle();

    expect(setServedBy).toHaveBeenCalledWith({
      keyResultId: 'kr-001',
      objectiveId: 'obj-001',
      servedBy: ['init-b', 'init-a'],
    });
  });
});
