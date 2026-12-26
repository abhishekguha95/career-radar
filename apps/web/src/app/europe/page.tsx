import type { ReactNode } from 'react';
import { readEuropeMatches } from '../../lib/api.server';
import { visaAnswer } from '../../lib/visa';
import { Sidebar } from './sidebar';
import { isView, viewOf } from './views';
import { Workspace } from './workspace';

export const dynamic = 'force-dynamic';

const setup = {
  MISSING: 'No search profile was found at .local/search-profile.json. Add one with your destinations, roles and skills to see matching jobs.',
  UNREVIEWED: 'Your search profile is still a draft. Mark it reviewed to see matching jobs.',
  INVALID: 'Your search profile could not be read. Check it against the example in fixtures/profiles.',
} as const;

function Notice({ title, alert = false, children }: { title: string; alert?: boolean; children: ReactNode }) {
  return <div className="review-app"><Sidebar /><section className="review-notice" role={alert ? 'alert' : undefined}><h1>{title}</h1><p>{children}</p></section></div>;
}

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { show } = await searchParams;
  const view = isView(show) ? show : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <Notice title="Jobs abroad couldn’t be loaded" alert>Check that the local API is running, then refresh.</Notice>; }
  if (response.profile !== 'READY') return <Notice title="Set up your search profile">{setup[response.profile]}</Notice>;
  return <Workspace view={view} collectedAt={response.collectedAt} merged={response.duplicateCopies}
    matches={response.matches.filter(match => viewOf(match) === view)}
    index={response.matches.map(match => ({ view: viewOf(match), countries: match.facts.countries, answer: visaAnswer(match).answer }))} />;
}
