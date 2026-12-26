import Link from 'next/link';
import { readIndiaMatches } from '../../lib/api.server';
import { indiaPlaces } from '../../lib/places';
import { LoadProblem, ProfileNotice } from '../../review/notices';
import { isView, viewOf } from '../../review/views';
import { Workspace } from '../../review/workspace';

export const dynamic = 'force-dynamic';

export default async function IndiaPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { show } = await searchParams;
  const view = isView(show) ? show : 'review';
  let response;
  try { response = await readIndiaMatches(); }
  catch { return <LoadProblem title="India jobs" />; }
  if (response.profile !== 'READY') return <ProfileNotice state={response.profile} />;
  return <Workspace track="india" view={view} collectedAt={response.collectedAt}
    matches={response.matches.filter(match => viewOf(match) === view)}
    index={response.matches.map(match => ({ id: match.postingId, employer: match.employer, view: viewOf(match), places: indiaPlaces(match) }))}
    rules={<>Each job has a title from your profile. It is in India, or its posting clearly says you can do it remotely from India.
      Remote jobs that don’t say so are left out.</>}
    more={<Link className="link" href="/?market=INDIA&listing=current" prefetch={false}>See every job in India</Link>} />;
}
