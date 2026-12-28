// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { DateFieldEditor } from './date-field-editor';
import type * as Nav from 'next/navigation';

const { saveDates, refresh } = vi.hoisted(() => ({ saveDates: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/actions', () => ({ saveDates }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof Nav>()),
  useRouter: () => ({ push: vi.fn(), refresh }),
}));

function field(node: HTMLElement): HTMLInputElement {
  const input = node.querySelector<HTMLInputElement>('input[type="date"]');
  if (!input) throw new Error('no date input');
  return input;
}

describe('DateFieldEditor after a refresh', () => {
  it('shows the new server value when the reader has not typed', () => {
    const { host, rerender } = renderInto(
      <DateFieldEditor
        id="init-001"
        field="deadline"
        label="Deadline"
        hint="When it must land."
        value="2026-09-01"
      />,
    );

    rerender(
      <DateFieldEditor
        id="init-001"
        field="deadline"
        label="Deadline"
        hint="When it must land."
        value="2026-10-01"
      />,
    );

    expect(field(host).value).toBe('2026-10-01');
  });

  it('keeps a date the reader typed when the server value changes underneath', () => {
    const { host, rerender } = renderInto(
      <DateFieldEditor
        id="init-001"
        field="deadline"
        label="Deadline"
        hint="When it must land."
        value="2026-09-01"
      />,
    );
    typeInto(field(host), '2026-11-11');

    rerender(
      <DateFieldEditor
        id="init-001"
        field="deadline"
        label="Deadline"
        hint="When it must land."
        value="2026-10-15"
      />,
    );

    expect(field(host).value).toBe('2026-11-11');
  });
});

describe('DateFieldEditor when no answer comes', () => {
  it('keeps the typed date and says no answer came', async () => {
    saveDates.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { host } = renderInto(
      <DateFieldEditor
        id="init-001"
        field="deadline"
        label="Deadline"
        hint="When it must land."
        value="2026-09-01"
      />,
    );
    typeInto(field(host), '2026-11-11');
    click(buttonStarting('Save'));
    await settle();

    expect(field(host).value).toBe('2026-11-11');
    expect(document.body.textContent).toContain('No answer from prisme');
    expect(refresh).not.toHaveBeenCalled();
  });
});
