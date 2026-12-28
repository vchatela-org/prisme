// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { DecisionRecorder } from './decision-recorder';
import type * as Nav from 'next/navigation';

const { recordDecision, closeReview } = vi.hoisted(() => ({
  recordDecision: vi.fn(),
  closeReview: vi.fn(),
}));
vi.mock('./review-actions', () => ({ recordDecision, closeReview }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof Nav>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const WARNING = 'Record the decision typed above, or clear it, before closing.';

describe('DecisionRecorder closing', () => {
  it('will not close over a typed, unrecorded decision', () => {
    const { host } = renderInto(
      <DecisionRecorder reviewId="rev-1" cadence="monthly" canClose remaining={0} />,
    );
    const input = host.querySelector<HTMLInputElement>('input#decision');
    if (!input) throw new Error('no decision input');

    typeInto(input, 'Keep the ledger monthly');

    expect(buttonStarting('Close this review').disabled).toBe(true);
    expect(document.body.textContent).toContain(WARNING);
  });

  it('closes when nothing is typed', () => {
    renderInto(<DecisionRecorder reviewId="rev-1" cadence="monthly" canClose remaining={0} />);

    expect(buttonStarting('Close this review').disabled).toBe(false);
    expect(document.body.textContent).not.toContain(WARNING);
  });
});

describe('DecisionRecorder when the session has ended', () => {
  it('keeps the typed decision and says the reader is signed out', async () => {
    recordDecision.mockRejectedValueOnce(new Error('not authenticated'));
    const { host } = renderInto(
      <DecisionRecorder reviewId="rev-1" cadence="monthly" canClose={false} remaining={1} />,
    );
    const input = host.querySelector<HTMLInputElement>('input#decision');
    if (!input) throw new Error('no decision input');

    typeInto(input, 'Keep the ledger monthly');
    click(buttonStarting('Record'));
    await settle();

    expect(host.querySelector<HTMLInputElement>('input#decision')?.value).toBe(
      'Keep the ledger monthly',
    );
    expect(document.body.textContent).toContain('You are signed out');
  });
});
