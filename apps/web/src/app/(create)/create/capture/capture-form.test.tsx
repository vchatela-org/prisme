// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { CaptureForm } from './capture-form';

const { captureThing } = vi.hoisted(() => ({ captureThing: vi.fn() }));
vi.mock('../../create-actions', () => ({ captureThing }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

function titleInput(): HTMLInputElement {
  const input = document.getElementById('capture-title');
  if (!(input instanceof HTMLInputElement)) throw new Error('no title input');
  return input;
}

describe('CaptureForm focus', () => {
  it('keeps the title input focusable while a capture is pending, and focused after it', async () => {
    let answer: (value: unknown) => void = () => {};
    captureThing.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderInto(<CaptureForm areas={[{ key: 'craft', name: 'Craft', mapped: true }]} />);

    typeInto(titleInput(), 'Fence to fix');
    click(buttonStarting('Capture'));
    await settle();

    expect(titleInput().disabled).toBe(false);
    expect(titleInput().readOnly).toBe(true);

    answer({ ok: true, title: 'Captured', description: '' });
    await settle();

    expect(titleInput().value).toBe('');
    expect(document.activeElement).toBe(titleInput());
  });
});
