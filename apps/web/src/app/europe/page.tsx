import Link from 'next/link';
import { ArrowUpRight, ChevronDown, MapPin } from 'lucide-react';
import type { EuropeMatch } from '@career-radar/contracts';
import { EmployerMark, PageHeading, Workplace } from '../../components/shared';
import { formatDate } from '../../lib/presentation';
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
  const { facts } = match;
  return <article className="match-card" aria-label={`${match.title} at ${match.employer}`}>
    <div className="match-heading">
      <EmployerMark employer={match.employer} />
      <div>
        <h2>{match.title}</h2>
        <p>{match.employer}</p>
      </div>
      {review && <span className={`badge badge-${review[1]}`}>{review[0]}{match.review?.origin === 'TRIAL' ? ' in trial' : ''}</span>}
    </div>
    <div className="job-meta">
      <span><MapPin size={14} aria-hidden="true" />{match.location ?? 'Location not provided'}</span>
      <Workplace location={match.location} workplace={facts.workplace} />
      <span>{facts.postedAt ? `Posted ${formatDate(facts.postedAt)}`
        : facts.firstSeenAt ? `First seen ${formatDate(facts.firstSeenAt)}` : 'Posting date unknown'}</span>
    </div>
    <VisaTag value={match.visaOutlook} />
    {facts.skills.length > 0 && <div className="fact-chips">
      {facts.skills.slice(0, 5).map(skill => <span key={skill} className="fact-chip">{skill}</span>)}
      {facts.skills.length > 5 && <span className="fact-chip">+{facts.skills.length - 5} more</span>}
    </div>}
    <details className="match-details">
      <summary><ChevronDown size={16} aria-hidden="true" /><span>Key facts</span>
        {facts.pay.length > 0 && <small>Pay mentioned</small>}
        {facts.language.length > 0 && <small>Language mentioned</small>}
      </summary>
      <KeyFacts facts={facts} licence={match.employerLicence} />
    </details>
    <details className="match-details">
      <summary><ChevronDown size={16} aria-hidden="true" />Full posting</summary>
      <div className="match-description">{match.description || 'No description supplied.'}</div>
    </details>
    <div className="match-footer">
      <MatchActions match={match} />
      {match.canonicalUrl && <a className="button button-green" href={match.canonicalUrl} target="_blank" rel="noopener noreferrer">View original posting<ArrowUpRight size={16} aria-hidden="true" /></a>}
    </div>
  </article>;
}

export default async function EuropePage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const view: View = typeof show === 'string' && Object.hasOwn(views, show) ? show as View : 'review';
  let response;
  try { response = await readEuropeMatches(); }
  catch { return <section className="empty-panel" role="alert"><h1>Europe matches unavailable</h1><p>Check that the local API is running, then reload.</p></section>; }
  if (response.profile !== 'READY') return <section className="empty-panel"><h1>Europe matches</h1><p>{setup[response.profile]}</p></section>;
  const shown = response.matches.filter(views[view].keep);
  return <section className="europe-view">
    <PageHeading title="Europe matches" description={`${response.matches.length === 1 ? '1 role passes' : `${response.matches.length} roles pass`} your Europe filter. Newest posting dates first.${response.collectedAt ? ` Latest collection ${formatDate(response.collectedAt)}.` : ''}`} />
    <details className="match-info">
      <summary>How roles are selected</summary>
      <p>Each role matches a destination and title in your profile. Roles that refuse sponsorship are excluded.
        Copies across countries appear once ({response.duplicateCopies} merged).</p>
      <p>Check the posting to confirm the extracted facts. Skills shown here don’t affect the order.</p>
    </details>
    <nav className="match-tabs" aria-label="Review state">{(Object.keys(views) as View[]).map(key =>
      <Link key={key} href={key === 'review' ? '/europe' : `/europe?show=${key}`} prefetch={false} aria-current={key === view ? 'page' : undefined}
        className={key === view ? 'active' : ''}>{views[key].label} <span>{response.matches.filter(views[key].keep).length}</span></Link>)}</nav>
    {shown.length ? shown.map(match => <MatchCard key={match.postingId} match={match} />)
      : <div className="empty-panel">
        <h2>{response.matches.length ? `Nothing in “${views[view].label}”` : 'No matches yet'}</h2>
        {response.matches.length
          ? <Link className="button button-green" href="/europe?show=all" prefetch={false}>View all matches</Link>
          : <p>No stored role passes the filter yet. Check source coverage or collect again later.</p>}
      </div>}
    <p className="small-note">See how profile ordering compared with recency in <Link href="/trial" prefetch={false}>the shortlist trial</Link>.</p>
  </section>;
}
