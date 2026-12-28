import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation';
import { AUTH_UNAVAILABLE, NOT_AUTHENTICATED } from './gate-refusals';

/*
 * Why this exists. A server action called inside a transition that rejects
 * replaces the page with the error page, and whatever was typed on it is lost.
 * Next offers no hook for that rejection, and an error boundary would unmount
 * the form that holds the text. So every client call of a server action goes
 * through `settled`, which turns the rejection into an ordinary failure the
 * page can show next to the text. `settled-calls.test.ts` checks that no client
 * call is left bare.
 *
 * Next's own control-flow errors (redirect, notFound) are not failures and pass
 * through unchanged.
 *
 * The messages say what is known and no more. The last one must not claim the
 * change failed, because it may have happened: the request may have reached the
 * server before the connection was lost.
 */

export interface Unanswered {
  readonly ok: false;
  readonly unanswered: true;
  readonly title: string;
  readonly description: string;
}

export function settled<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result | Unanswered> {
  return async (...args) => {
    try {
      return await action(...args);
    } catch (error) {
      unstable_rethrow(error);
      return unanswered(error);
    }
  };
}

export function isUnanswered(result: unknown): result is Unanswered {
  return typeof result === 'object' && result !== null && 'unanswered' in result;
}

function unanswered(error: unknown): Unanswered {
  const message = error instanceof Error ? error.message : '';
  if (message === NOT_AUTHENTICATED) {
    return {
      ok: false,
      unanswered: true,
      title: 'You are signed out',
      description:
        'Your session ended, so nothing was changed. This page still holds what you typed. Sign in again in another tab, then try again here.',
    };
  }
  if (message === AUTH_UNAVAILABLE) {
    return {
      ok: false,
      unanswered: true,
      title: 'Your sign-in could not be checked',
      description:
        'Nothing was changed. This page still holds what you typed. Try again in a moment.',
    };
  }
  if (unstable_isUnrecognizedActionError(error)) {
    return {
      ok: false,
      unanswered: true,
      title: 'This page is out of date',
      description:
        'prisme was updated since you opened it, so nothing was changed. Copy what you typed, reload the page and try again.',
    };
  }
  return {
    ok: false,
    unanswered: true,
    title: 'No answer from prisme',
    description:
      'This may or may not have been done. This page still holds what you typed. Check your connection, then look in another tab before you try again.',
  };
}
