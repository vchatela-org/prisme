// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle } from '@/test-support/dom';
import { CaptureDialog } from './capture-dialog';
import type * as Nav from 'next/navigation';

const { loadAreasForCapture } = vi.hoisted(() => ({ loadAreasForCapture: vi.fn() }));
vi.mock('./capture-areas', () => ({ loadAreasForCapture }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof Nav>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const AREAS = [{ key: 'home', name: 'Home', mapped: true }];

describe('CaptureDialog when the areas cannot be read', () => {
  it('says so, and loads again on Try again', async () => {
    loadAreasForCapture.mockResolvedValueOnce(null).mockResolvedValueOnce(AREAS);
    renderInto(<CaptureDialog open onOpenChange={() => {}} />);
    await settle();

    expect(document.body.textContent).toContain('could not be read');
    expect(document.body.textContent).not.toContain('No area is mapped');

    click(buttonStarting('Try again'));
    await settle();

    expect(loadAreasForCapture).toHaveBeenCalledTimes(2);
    expect(document.querySelector('#capture-title')).not.toBeNull();
  });

  it('says so when the read is rejected', async () => {
    loadAreasForCapture.mockRejectedValueOnce(new Error('network'));
    renderInto(<CaptureDialog open onOpenChange={() => {}} />);
    await settle();

    expect(document.body.textContent).toContain('could not be read');
  });
});
