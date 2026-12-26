// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { AddKeyResultForm } from './add-key-result-form';

const { addKeyResult } = vi.hoisted(() => ({ addKeyResult: vi.fn() }));
vi.mock('../objective-actions', () => ({ addKeyResult }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

function field(id: string): HTMLInputElement {
  const input = document.getElementById(id);
  if (!(input instanceof HTMLInputElement)) throw new Error(`no input ${id}`);
  return input;
}

describe('AddKeyResultForm target', () => {
  it('reads a decimal comma as the decimal point', async () => {
    addKeyResult.mockResolvedValue({ ok: true, title: 'Added', description: '' });
    renderInto(<AddKeyResultForm objectiveId="obj-001" />);

    typeInto(field('kr-statement'), 'Spare room painted');
    typeInto(field('kr-target'), '1,5');
    typeInto(field('kr-unit'), 'rooms');
    click(buttonStarting('Add key result'));
    await settle();

    expect(addKeyResult).toHaveBeenCalledWith(expect.objectContaining({ target: 1.5 }));
  });

  it('refuses a target that is not a number, and says so', () => {
    renderInto(<AddKeyResultForm objectiveId="obj-001" />);

    typeInto(field('kr-statement'), 'Spare room painted');
    typeInto(field('kr-target'), 'abc');
    typeInto(field('kr-unit'), 'rooms');

    expect(buttonStarting('Add key result').disabled).toBe(true);
    expect(document.body.textContent).toContain('Write one number, such as 12.5 or 12,5.');
  });
});
