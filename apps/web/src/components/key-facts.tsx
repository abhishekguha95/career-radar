import type { ReactNode } from 'react';
import type { PostingFacts } from '@career-radar/contracts';

const regions = new Intl.DisplayNames(['en'], { type: 'region' });
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function country(code: string): string {
  try { return regions.of(code) ?? code; } catch { return code; }
}

const workModel = { REMOTE: 'Remote', HYBRID: 'Hybrid', ON_SITE: 'On-site', UNKNOWN: 'Not stated by the source' } as const;
const sponsorship = {
  OFFERED: ['Sponsorship offered', 'positive'],
  INDICATED: ['Visa support indicated', 'positive'],
  NOT_OFFERED: ['Not offered, or right to work required', 'negative'],
  UNKNOWN: ['Not stated in the posting', 'neutral'],
} as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="fact-row"><dt>{label}</dt><dd>{children}</dd></div>;
}

function Chips({ values, empty }: { values: string[]; empty: string }) {
  return values.length ? <span className="fact-chips">{values.map(value => <span key={value} className="fact-chip">{value}</span>)}</span>
    : <span className="fact-muted">{empty}</span>;
}

function Quotes({ values, empty }: { values: string[]; empty: string }) {
  return values.length ? <>{values.map(value => <q key={value} className="fact-quote">{value}</q>)}</> : <span className="fact-muted">{empty}</span>;
}

// The same facts for every card. They point into the posting; the description below is the evidence.
export function KeyFacts({ facts }: { facts: PostingFacts }) {
  const [label, tone] = sponsorship[facts.sponsorship.result];
  const posted = facts.postedAt ? dates.format(new Date(facts.postedAt))
    : `Not stated${facts.firstSeenAt ? ` · first seen ${dates.format(new Date(facts.firstSeenAt))}` : ''}`;
  return <section className="key-facts" aria-label="Key facts">
    <h3>Key facts</h3>
    <dl>
      <Row label="Country">{facts.countries.length ? facts.countries.map(country).join(' · ') : <span className="fact-muted">Not recognised</span>}
        {facts.locations.length > 0 && <small>{facts.locations.slice(0, 6).join('; ')}{facts.locations.length > 6 ? ` and ${facts.locations.length - 6} more` : ''}</small>}</Row>
      <Row label="Work model">{workModel[facts.workplace]}</Row>
      <Row label="Posted">{posted}</Row>
      <Row label="Visa sponsorship"><span className={`badge badge-${tone}`}>{label}</span>
        {facts.sponsorship.evidence.map(text => <q key={text} className="fact-quote">{text}</q>)}</Row>
      <Row label="Your production skills"><Chips values={facts.skills} empty="None of your listed production skills named" /></Row>
      <Row label="Your growth interests"><Chips values={facts.growth} empty="None named" /></Row>
      <Row label="Pay"><Quotes values={facts.pay} empty="Not stated" /></Row>
      <Row label="Other languages"><Quotes values={facts.language} empty="No other-language requirement found" /></Row>
    </dl>
    <p className="fact-note">Found by fixed rules in the posting text. Confirm in the description below.</p>
  </section>;
}
