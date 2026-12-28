// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle } from '@/test-support/dom';
import { DependencyEditor } from './dependency-editor';

const { saveDependencies, refresh } = vi.hoisted(() => ({
  saveDependencies: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('@/lib/actions', () => ({ saveDependencies }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

const CANDIDATES = [
  { id: 'init-a', title: 'Passport renewed', status: 'next' },
  { id: 'init-b', title: 'Draught-proofing done', status: 'next' },
];

describe('DependencyEditor after a refresh', () => {
  it('saves the dependencies the server now has, not the ones it mounted with', async () => {
    saveDependencies.mockResolvedValue({ ok: true, message: 'Saved' });
    const { rerender } = renderInto(
      <DependencyEditor id="init-001" current={[]} candidates={CANDIDATES} />,
    );

    // Another tab added init-b; the page is refreshed with it.
    rerender(<DependencyEditor id="init-001" current={['init-b']} candidates={CANDIDATES} />);
    click(buttonStarting('Edit dependencies'));
    await settle();
    click(buttonStarting('Save'));
    await settle();

    expect(saveDependencies).toHaveBeenCalledWith({ id: 'init-001', dependsOn: ['init-b'] });
  });
});
