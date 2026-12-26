'use client';

import { ErrorState } from '@prisme/ui';

/**
 * The safety net for an error while a page renders. A reload, not `reset`: a
 * full page load also sends a person whose session ended to the sign-in page,
 * and picks up a new version if one was deployed.
 */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="p-6">
      <ErrorState
        title="This page stopped working"
        description="Reload it to go on. What was saved is safe; text you had typed and not saved is gone."
        {...(error.digest ? { detail: error.digest } : {})}
        onRetry={() => {
          window.location.reload();
        }}
      />
    </main>
  );
}
