import { redirect } from 'next/navigation';

/**
 * The backlink path prisme used to write, kept alive.
 *
 * Until the fix in `apps/sync/src/reconcile/description.ts`, the reconciler put
 * `/initiatives/:id` — the API's collection path — in the first line of every
 * anchor task's description. No such web page exists, so every backlink prisme
 * wrote landed on Next's 404. The reconciler now writes `/initiative/:id`, and
 * its next apply replaces the old line wherever it still sits, but a link that
 * was copied, bookmarked or pasted into a comment before that is not something
 * the pass can reach. Redirect it rather than leaving it broken.
 */
export default async function LegacyInitiativeLink({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/initiative/${encodeURIComponent(id)}`);
}
