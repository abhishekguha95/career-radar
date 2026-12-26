import { readEuropeMatches } from '../../lib/api.server';
import { visaAnswer } from '../../lib/visa';
import { isView, viewOf } from './views';
import { Workspace } from './workspace';

export const dynamic = 'force-dynamic';

const setup = {
  MISSING: 'No search profile was found at .local/search-profile.json. Add one with your destinations, roles and skills to see matching jobs.',
  UNREVIEWED: 'Your search profile is still a draft. Mark it reviewed to see matching jobs.',
  INVALID: 'Your search profile could not be read. Check it against the example in fixtures/profiles.',
} as const;

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { show } = await searchParams;
  const view = isView(show) ? show : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <section className="card fill notice" role="alert"><h1>Jobs abroad couldn’t be loaded</h1><p>Check that the local API is running, then refresh.</p></section>; }
  if (response.profile !== 'READY') return <section className="card fill notice"><h1>Set up your search profile</h1><p>{setup[response.profile]}</p></section>;
  return <Workspace view={view} collectedAt={response.collectedAt} merged={response.duplicateCopies}
    matches={response.matches.filter(match => viewOf(match) === view)}
    index={response.matches.map(match => ({ id: match.postingId, employer: match.employer, view: viewOf(match), countries: match.facts.countries, answer: visaAnswer(match).answer }))} />;
}
