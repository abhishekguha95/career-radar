import type { ReactNode } from 'react';
import type { EmployerLicence, PostingFacts, VisaOutlook } from '@career-radar/contracts';

const regions = new Intl.DisplayNames(['en'], { type: 'region' });
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function country(code: string): string {
  try { return regions.of(code) ?? code; } catch { return code; }
}

const workModel = { REMOTE: 'Remote', HYBRID: 'Hybrid', ON_SITE: 'On-site', UNKNOWN: 'Not stated by the source' } as const;
const sponsorship = {
  OFFERED: ['Sponsorship offered', 'positive'],
  INDICATED: ['Visa support indicated', 'positive'],
  NOT_OFFERED: ['Not offered, or right to work required', 'negative'],
  UNKNOWN: ['Not stated in the posting', 'neutral'],
} as const;

const registerLink = 'https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers';

// D038: an employer fact from the GOV.UK register, shown apart from the posting's own statement.
function Licence({ licence }: { licence: EmployerLicence }) {
  const on = licence.registerDate ? ` of ${dates.format(new Date(licence.registerDate))}` : '';
  const unconfirmed = licence.mapping === 'PROPOSED' && <small>The employer's register name is a proposed match, not yet confirmed.</small>;
  if (licence.status === 'LISTED') return <>
    <span className="badge badge-positive">Licensed UK sponsor</span>
    {licence.organisations.map(item => <small key={item.name}>{item.name}{item.town ? `, ${item.town}` : ''}: {item.ratings.join(', ')}. Routes: {item.routes.join('; ')}.</small>)}
    <small>On the <a href={registerLink} target="_blank" rel="noopener noreferrer">GOV.UK register</a>{on}. A licence lets the employer sponsor; the role must still qualify.</small>
    {unconfirmed}
  </>;
  if (licence.status === 'NOT_LISTED') return <>
    <span className="badge badge-caution">Not on the register{on}</span>
    {licence.lastListedOn && <small>Last listed on the register of {dates.format(new Date(licence.lastListedOn))}.</small>}
    {licence.organisations.length === 0 && !licence.lastListedOn && <small>No register entry is known for this employer.</small>}
    {unconfirmed}
  </>;
  if (licence.status === 'NOT_MAPPED') return <span className="fact-muted">No register name recorded for this employer</span>;
  return <span className="fact-muted">Register not downloaded yet. Run <code>npm run sponsors:refresh</code>.</span>;
}

// D039: the one tag a card leads with. Each says what it rests on; the facts below hold the evidence.
export const outlook = {
  NO_SPONSORSHIP: ['Says no sponsorship', 'negative', 'The posting refuses sponsorship or requires an existing right to work.'],
  SPONSORS: ['Sponsors visas', 'positive', 'The posting itself offers or indicates visa support.'],
  CONFLICT: ['Check sponsorship', 'caution', 'The posting offers visa support, but the employer is not on the UK register.'],
  LICENSED: ['Licensed UK sponsor', 'positive', 'The employer can sponsor. The posting does not say whether this role will, so ask.'],
  NOT_LICENSED: ['Not on the UK register', 'caution', 'The employer has no current UK sponsor licence, and the posting is silent.'],
  UNKNOWN: ['Sponsorship unknown', 'neutral', 'The posting is silent, and no employer register covers this role.'],
} as const;

export function VisaTag({ value }: { value: VisaOutlook }) {
  const [label, tone, meaning] = outlook[value.kind];
  return <p className="visa-tag"><span className={`badge badge-${value.proposedMapping ? 'caution' : tone}`}>{label}{value.proposedMapping && ' · provisional'}</span>
    <small>{meaning}{value.proposedMapping ? ' (Register match not yet confirmed.)' : ''}</small></p>;
}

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
export function KeyFacts({ facts, licence, inReader = false }: { facts: PostingFacts; licence?: EmployerLicence | null; inReader?: boolean }) {
  const [label, tone] = sponsorship[facts.sponsorship.result];
  const posted = facts.postedAt ? dates.format(new Date(facts.postedAt))
    : `Not stated${facts.firstSeenAt ? ` · first seen ${dates.format(new Date(facts.firstSeenAt))}` : ''}`;
  return <section className="key-facts" aria-label="Key facts">
    {!inReader && <h3>Key facts</h3>}
    <dl>
      <Row label="Your production skills"><Chips values={facts.skills} empty="None of your listed production skills named" /></Row>
      <Row label="Country">{facts.countries.length ? facts.countries.map(country).join(' · ') : <span className="fact-muted">Not recognised</span>}
        {facts.locations.length > 0 && <small>{facts.locations.slice(0, 6).join('; ')}{facts.locations.length > 6 ? ` and ${facts.locations.length - 6} more` : ''}</small>}</Row>
      {!inReader && <><Row label="Work model">{workModel[facts.workplace]}</Row>
      <Row label="Posted">{posted}</Row></>}
      <Row label="Visa sponsorship"><span className={`badge badge-${tone}`}>{label}</span>
        {facts.sponsorship.evidence.map(text => <q key={text} className="fact-quote">{text}</q>)}</Row>
      {licence && <Row label="UK sponsor licence"><Licence licence={licence} /></Row>}
      <Row label="Your growth interests"><Chips values={facts.growth} empty="None named" /></Row>
      <Row label="Pay"><Quotes values={facts.pay} empty="Not stated" /></Row>
      <Row label="Other languages"><Quotes values={facts.language} empty="No other-language requirement found" /></Row>
    </dl>
    <p className="fact-note">Found by fixed rules in the posting text. Confirm in the full posting.{licence ? ' The licence comes from the employer register, not the posting.' : ''}</p>
  </section>;
}
