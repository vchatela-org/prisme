// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderInto, typeInto } from '@/test-support/dom';
import { DateFieldEditor } from './date-field-editor';

const { saveDates } = vi.hoisted(() => ({ saveDates: vi.fn() }));
vi.mock('@/lib/actions', () => ({ saveDates }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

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
