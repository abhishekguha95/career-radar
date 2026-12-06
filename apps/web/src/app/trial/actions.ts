'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reviewDecision } from '@career-radar/contracts';
import { apiOrigin } from '../../lib/api.server';

export async function saveDecision(_previous: string, data: FormData): Promise<string> {
  const requestHeaders = await headers();
  try {
    const url = new URL(requestHeaders.get('origin') ?? '');
    if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.host !== requestHeaders.get('host')) return 'Open this page on localhost to record decisions.';
  } catch { return 'Local review required.'; }
  const parsed = z.tuple([z.uuid(), z.uuid(), reviewDecision, z.string().regex(/^\d{1,5}$/).transform(Number).pipe(z.number().max(86400))])
    .safeParse(['trial','snapshot','decision','seconds'].map(key => data.get(key)));
  if (!parsed.success) return 'This decision could not be read. Reload the trial and retry.';
  try {
    const response = await fetch(`${apiOrigin()}/trial/${parsed.data.join('/')}`, {
      method: 'PUT', headers: { 'X-Career-Radar-Review': '1' }, cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return response.status === 409 ? 'This role was already judged. Refresh the page.' : 'Could not record this decision. Retry.';
  } catch { return 'The local API is unavailable. Retry when it is running.'; }
  revalidatePath('/trial');
  return '';
}
