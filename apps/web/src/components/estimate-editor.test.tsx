// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { anInitiative } from '@/lib/test-fixtures';
import { click, renderInto, settle } from '@/test-support/dom';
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

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function radioGroup(label: string): HTMLElement {
  const group = document.querySelector<HTMLElement>(`[role="radiogroup"][aria-label="${label}"]`);
  if (!group) throw new Error(`no group ${label}`);
  return group;
}

function radio(label: string, text: string): HTMLElement {
  const found = [...radioGroup(label).querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!found) throw new Error(`no ${text} in ${label}`);
  return found;
}

function checkedIn(label: string): string | undefined {
  return radioGroup(label)
    .querySelector('[role="radio"][aria-checked="true"]')
    ?.textContent?.trim();
}

describe('EstimateEditor while writes are in flight', () => {
  it('keeps every select usable while a write is pending', async () => {
    const write = deferred<{ ok: boolean; title: string; description: string }>();
    saveEstimates.mockReturnValueOnce(write.promise);
    const { host } = renderInto(
      <EstimateEditor initiative={anInitiative({ value: 8 })} variant="panel" />,
    );

    click(radio('Value', '13'));
    await settle();

    expect(saveEstimates).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('button[role="radio"][disabled]')).toHaveLength(0);
    write.resolve({ ok: true, title: 'Saved', description: '' });
    await settle();
  });

  it('keeps the newer choice when an older write is refused afterwards', async () => {
    const first = deferred<{ ok: boolean; title: string; description: string }>();
    const second = deferred<{ ok: boolean; title: string; description: string }>();
    saveEstimates.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderInto(<EstimateEditor initiative={anInitiative({ value: 8 })} variant="panel" />);

    click(radio('Value', '13'));
    click(radio('Value', '5'));
    second.resolve({ ok: true, title: 'Saved', description: '' });
    await settle();
    first.resolve({ ok: false, title: 'Refused', description: 'No.' });
    await settle();

    expect(checkedIn('Value')).toBe('5');
  });

  it('puts back what the server confirmed when every write is refused', async () => {
    const first = deferred<{ ok: boolean; title: string; description: string }>();
    const second = deferred<{ ok: boolean; title: string; description: string }>();
    saveEstimates.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderInto(<EstimateEditor initiative={anInitiative({ value: 8 })} variant="panel" />);

    click(radio('Value', '13'));
    click(radio('Value', '5'));
    first.resolve({ ok: false, title: 'Refused', description: 'No.' });
    await settle();
    second.resolve({ ok: false, title: 'Refused', description: 'No.' });
    await settle();

    expect(checkedIn('Value')).toBe('8');
  });
});
