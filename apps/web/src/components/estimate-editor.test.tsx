// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { anInitiative } from '@/lib/test-fixtures';
import { renderInto } from '@/test-support/dom';
import { EstimateEditor } from './estimate-editor';

const { saveEstimates } = vi.hoisted(() => ({ saveEstimates: vi.fn() }));
vi.mock('@/lib/actions', () => ({ saveEstimates }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

describe('EstimateEditor after a refresh', () => {
  it('shows the estimates the server now has', () => {
    const { host, rerender } = renderInto(
      <EstimateEditor initiative={anInitiative({ value: 8 })} />,
    );
    const summary = () => host.querySelector('button[aria-label^="Estimates for"]')?.textContent;
    expect(summary()).toContain('V8');

    rerender(<EstimateEditor initiative={anInitiative({ value: 13 })} />);

    expect(summary()).toContain('V13');
  });
});
