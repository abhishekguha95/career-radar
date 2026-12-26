import Link from 'next/link';
import { readEuropeMatches } from '../../lib/api.server';
import { visaAnswer } from '../../lib/visa';
import { LoadProblem, ProfileNotice } from '../../review/notices';
import { isView, viewOf } from '../../review/views';
import { Workspace } from '../../review/workspace';

export const dynamic = 'force-dynamic';

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { show } = await searchParams;
  const view = isView(show) ? show : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <LoadProblem title="Jobs abroad" />; }
  if (response.profile !== 'READY') return <ProfileNotice state={response.profile} />;
  return <Workspace track="europe" view={view} collectedAt={response.collectedAt}
    matches={response.matches.filter(match => viewOf(match) === view)}
    index={response.matches.map(match => ({ id: match.postingId, employer: match.employer, view: viewOf(match), places: match.facts.countries, answer: visaAnswer(match).answer }))}
    rules={<>Each job has a location in one of your European destinations and a title from your profile. Jobs that refuse sponsorship are left out.
      Copies of one job, with the same title and description, appear once ({response.duplicateCopies} merged).</>}
    more={<Link className="link" href="/trial" prefetch={false}>See the test behind that</Link>} />;
}
