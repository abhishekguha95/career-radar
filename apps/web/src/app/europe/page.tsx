import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { EuropeMatch } from '@career-radar/contracts';
import { KeyFacts, VisaTag } from '../../components/key-facts';
import { readEuropeMatches } from '../../lib/api.server';
import { MatchActions } from './match-actions';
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

const decisionLabel = { SAVE: ['Saved', 'positive'], VERIFY: ['Needs verification', 'caution'], DISMISS: ['Dismissed', 'neutral'] } as const;

const setup = {
  MISSING: 'No search profile was found at .local/search-profile.json. The matches use its destinations, roles and skills.',
  UNREVIEWED: 'Your search profile is still a draft. Mark it reviewed to see matches drawn from it.',
  INVALID: 'Your search profile could not be read. Check it against the example in fixtures/profiles.',
} as const;

function MatchCard({ match }: { match: EuropeMatch }) {
  const review = match.review && decisionLabel[match.review.decision];
  return <article className="match-card" aria-label={`${match.title} at ${match.employer}`}>
    <div className="match-heading">
      <div><h2>{match.title}</h2><p>{match.employer} · {match.location ?? 'Location not provided'}</p><VisaTag value={match.visaOutlook} /></div>
      {review && <span className={`badge badge-${review[1]}`}>{review[0]}{match.review?.origin === 'TRIAL' ? ' in trial' : ''}</span>}
    </div>
    <KeyFacts facts={match.facts} licence={match.employerLicence} />
    <details className="match-posting"><summary>Full posting</summary><div className="trial-description">{match.description || 'No description supplied.'}</div></details>
    <div className="match-footer">
      <MatchActions match={match} />
      {match.canonicalUrl && <a className="button button-green" href={match.canonicalUrl} target="_blank" rel="noopener noreferrer">View original posting<ArrowUpRight size={16} aria-hidden="true" /></a>}
    </div>
  </article>;
}

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const view: View = show && show in views ? show as View : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <section role="alert"><h1>Europe matches unavailable</h1><p>Check that the local API is running, then reload.</p></section>; }
  if (response.profile !== 'READY') return <section className="europe-view"><h1>Europe matches</h1><p>{setup[response.profile]}</p></section>;
  const shown = response.matches.filter(views[view].keep);
  return <section className="europe-view">
    <h1>Europe matches</h1>
    <p>{response.matches.length} roles pass your Europe filter: a destination in your profile, a matching title and no refusal of sponsorship.
      Newest first by posting date. Copies of one role in several countries appear once ({response.duplicateCopies} merged).
      {response.collectedAt && <> Latest collection {response.collectedAt.slice(0, 10)}.</>}</p>
    <nav className="match-tabs" aria-label="Review state">{(Object.keys(views) as View[]).map(key =>
      <Link key={key} href={key === 'review' ? '/europe' : `/europe?show=${key}`} prefetch={false} aria-current={key === view ? 'page' : undefined}
        className={key === view ? 'active' : ''}>{views[key].label} <span>{response.matches.filter(views[key].keep).length}</span></Link>)}</nav>
    {shown.length ? shown.map(match => <MatchCard key={match.postingId} match={match} />)
      : <p className="match-empty">{response.matches.length ? `Nothing in “${views[view].label}”.` : 'No stored role passes the filter yet. Collect again later.'}</p>}
    <p className="small-note">Facts come from fixed rules over the posting text (D036); confirm them in the posting. The list is not ranked by profile fit (D037).
      The completed comparison is at <Link href="/trial" prefetch={false}>the shortlist trial</Link>.</p>
  </section>;
}
