import Link from 'next/link';
import { RefreshButton } from '../../components/navigation';
import type { EuropeMatch } from '@career-radar/contracts';
import { PageHeading } from '../../components/shared';
import { formatDate } from '../../lib/presentation';
import { readEuropeMatches } from '../../lib/api.server';
import { MatchQueue } from './match-queue';
import './europe.css';

export const dynamic = 'force-dynamic';

const views = {
  review: { label: 'To review', keep: (match: EuropeMatch) => !match.review },
  saved: { label: 'Saved', keep: (match: EuropeMatch) => match.review?.decision === 'SAVE' },
  verify: { label: 'Needs verification', keep: (match: EuropeMatch) => match.review?.decision === 'VERIFY' },
  dismissed: { label: 'Dismissed', keep: (match: EuropeMatch) => match.review?.decision === 'DISMISS' },
  all: { label: 'All', keep: () => true },
} as const;
type View = keyof typeof views;

const setup = {
  MISSING: 'No search profile was found at .local/search-profile.json. The matches use its destinations, roles and skills.',
  UNREVIEWED: 'Your search profile is still a draft. Mark it reviewed to see matches drawn from it.',
  INVALID: 'Your search profile could not be read. Check it against the example in fixtures/profiles.',
} as const;

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const view: View = typeof show === 'string' && Object.hasOwn(views, show) ? show as View : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <section className="empty-panel" role="alert"><h1>Europe matches unavailable</h1><p>Check that the local API is running, then reload.</p><RefreshButton /></section>; }
  if (response.profile !== 'READY') return <section className="empty-panel"><h1>Europe matches</h1><p>{setup[response.profile]}</p></section>;
  const shown = response.matches.filter(views[view].keep);
  const total = response.matches.length;
  const collection = response.collectedAt ? ` Last collected ${formatDate(response.collectedAt)}.` : '';
  return <section className="europe-view">
    <PageHeading title="Europe matches"
      description={`${total} ${total === 1 ? 'role passes' : 'roles pass'} your Europe filter. Newest posting dates first.${collection}`} />
    <details className="match-info">
      <summary>How roles are selected</summary>
      <p>Each role matches a destination and title in your profile. Roles that refuse sponsorship are excluded.
        Copies across countries appear once ({response.duplicateCopies} merged).</p>
      <p>Check the posting to confirm the extracted facts. Skills shown here don’t affect the order.</p>
    </details>
    <nav className="match-tabs" aria-label="Review state">{(Object.keys(views) as View[]).map(key =>
      <Link key={key} href={key === 'review' ? '/europe' : `/europe?show=${key}`} prefetch={false} aria-current={key === view ? 'page' : undefined}
        className={key === view ? 'active' : ''}>{views[key].label} <span>{response.matches.filter(views[key].keep).length}</span></Link>)}</nav>
    <MatchQueue key={view} matches={shown} view={view} label={views[view].label} total={total} />
    <p className="small-note">See how profile ordering compared with recency in <Link href="/trial" prefetch={false}>the shortlist trial</Link>.</p>
  </section>;
}
