import { UnrecognizedActionError } from 'next/dist/client/components/unrecognized-action-error';
import { notFound, redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { AUTH_UNAVAILABLE, NOT_AUTHENTICATED } from './gate-refusals';
import { isUnanswered, settled } from './settled';

function failing(error: Error) {
  return settled((): Promise<{ ok: true }> => Promise.reject(error));
}

describe('settled', () => {
  it('passes arguments and the answer through unchanged', async () => {
    const action = vi.fn((a: number, b: string) => Promise.resolve({ ok: true as const, a, b }));

    await expect(settled(action)(1, 'x')).resolves.toEqual({ ok: true, a: 1, b: 'x' });
    expect(action).toHaveBeenCalledWith(1, 'x');
  });

  it('passes an ok:false answer through, and it is not unanswered', async () => {
    const answer = { ok: false as const, title: 'Refused', description: 'Not allowed.' };
    const result = await settled(() => Promise.resolve(answer))();

    expect(result).toEqual(answer);
    expect(isUnanswered(result)).toBe(false);
  });

  it('turns a network failure into an unanswered result', async () => {
    const result = await failing(new TypeError('Failed to fetch'))();

    expect(isUnanswered(result)).toBe(true);
    expect(result).toMatchObject({ ok: false, title: 'No answer from prisme' });
    expect(result).toHaveProperty('description', expect.stringContaining('may or may not'));
  });

  it('says the session ended when the gate refused as not authenticated', async () => {
    const result = await failing(new Error(NOT_AUTHENTICATED))();

    expect(result).toMatchObject({ unanswered: true, title: 'You are signed out' });
  });

  it('says the sign-in could not be checked when the gate was unavailable', async () => {
    const result = await failing(new Error(AUTH_UNAVAILABLE))();

    expect(result).toMatchObject({ unanswered: true, title: 'Your sign-in could not be checked' });
  });

  it('says the page is out of date when the action is no longer known', async () => {
    const result = await failing(new UnrecognizedActionError('gone'))();

    expect(result).toMatchObject({ unanswered: true, title: 'This page is out of date' });
  });

  it('lets notFound() through', async () => {
    const action = settled(async (): Promise<never> => {
      await Promise.resolve();
      notFound();
    });

    await expect(action()).rejects.toThrow();
  });

  it('lets redirect() through', async () => {
    const action = settled(async (): Promise<never> => {
      await Promise.resolve();
      redirect('/x');
    });

    await expect(action()).rejects.toThrow();
  });
});
