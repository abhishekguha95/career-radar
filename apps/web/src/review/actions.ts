'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { matchReviewAction, matchTrack } from '@career-radar/contracts';
import type { MatchTrack } from '@career-radar/contracts';
import { apiOrigin } from '../lib/api.server';

// Records Save, Verify later, Dismiss or an undo for one job in a review list. Same local-only rules as the trial.
export async function reviewMatch(track: MatchTrack, data: FormData): Promise<string> {
  const requestHeaders = await headers();
  try {
    const url = new URL(requestHeaders.get('origin') ?? '');
    if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.host !== requestHeaders.get('host')) return 'Open this page on localhost to record decisions.';
  } catch { return 'Local review required.'; }
  const parsed = z.tuple([matchTrack, z.uuid(), z.uuid(), matchReviewAction]).safeParse([track, ...['posting','snapshot','action'].map(key => data.get(key))]);
  if (!parsed.success) return 'This decision could not be read. Reload the page and retry.';
  try {
    const response = await fetch(`${apiOrigin()}/matches/${parsed.data.join('/')}`, {
      method: 'PUT', headers: { 'X-Career-Radar-Review': '1' }, cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return response.status === 409 ? 'This posting changed since the page loaded. Reload and retry.' : 'Could not record this decision. Retry.';
  } catch { return 'The local API is unavailable. Retry when it is running.'; }
  revalidatePath(`/${parsed.data[0]}`);
  return '';
}
