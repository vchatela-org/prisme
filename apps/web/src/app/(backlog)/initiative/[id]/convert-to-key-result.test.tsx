// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { ConvertToKeyResult } from './convert-to-key-result';

const { convertToKeyResult, push } = vi.hoisted(() => ({
  convertToKeyResult: vi.fn(),
  push: vi.fn(),
}));
vi.mock('@/lib/actions', () => ({ convertToKeyResult }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const OBJECTIVES = [{ id: 'obj-001', title: 'Home in order', period: '2026-Q4', areaName: 'Home' }];

function input(id: string): HTMLInputElement {
  const found = document.getElementById(id);
  if (!(found instanceof HTMLInputElement)) throw new Error(`no input ${id}`);
  return found;
}

describe('ConvertToKeyResult target', () => {
  it('reads a French decimal and sends it as a number', async () => {
    convertToKeyResult.mockResolvedValue({ ok: true, message: 'Converted' });
    renderInto(
      <ConvertToKeyResult
        id="init-001"
        title="Passport renewed"
        hasTask={false}
        objectives={OBJECTIVES}
      />,
    );
    click(buttonStarting('Convert to key result'));

    typeInto(input('convert-target'), '1,5');
    typeInto(input('convert-unit'), 'hours');
    click(buttonStarting('Convert'));
    await settle();

    expect(convertToKeyResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'init-001', objectiveId: 'obj-001', target: 1.5 }),
    );
  });
});
