import type { ReactNode } from 'react';
import { ArrowUpRight, Banknote, BookOpen, Building2, CircleCheck, Languages } from 'lucide-react';
import type { EuropeMatch } from '@career-radar/contracts';
import { EmployerMark } from '../components/employer-mark';
import { Licence, Quotes, workModel } from '../components/key-facts';
import { Posting } from '../components/posting';
import { places, shortPlace } from '../lib/places';
import { formatDate } from '../lib/presentation';
import { visaAnswer, visaFilters } from '../lib/visa';
import type { JobMatch } from './tracks';

const decided = { SAVE: 'Saved', VERIFY: 'Verify later', DISMISS: 'Dismissed' } as const;

function shortList(values: string[], empty: string, limit = 5): string {
  if (!values.length) return empty;
  return values.slice(0, limit).join(', ') + (values.length > limit ? ` and ${values.length - limit} more` : '');
}

function seen({ facts }: JobMatch): string {
  if (facts.postedAt) return `posted ${formatDate(facts.postedAt)}`;
  return facts.firstSeenAt ? `first seen ${formatDate(facts.firstSeenAt)}` : 'posting date unknown';
}

function visaSource({ visaOutlook, employerLicence }: EuropeMatch): string {
  if (visaOutlook.kind === 'UNKNOWN') return '';
  if (['SPONSORS', 'NO_SPONSORSHIP'].includes(visaOutlook.kind)) return 'From the posting text';
  return employerLicence?.registerDate ? `UK sponsor register of ${formatDate(employerLicence.registerDate)}` : 'UK sponsor register';
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: string }) {
  return <div><dt>{icon}{label}</dt><dd>{children}</dd></div>;
}

function Visa({ match }: { match: EuropeMatch }) {
  const visa = visaAnswer(match);
  const source = visaSource(match);
  return <div className="visa" data-answer={visa.answer}>
    <strong>{visaFilters[visa.answer]}</strong>
    <p>{visa.sentence}</p>
    {source && <p className="note">{source}</p>}
  </div>;
}

export function Reader({ match }: { match: JobMatch }) {
  const { facts, review } = match;
  // A visa matters only for a job abroad. An India job shows the posting's own words when it says you can work from India.
  const abroad = 'visaOutlook' in match ? match : null;
  const openToIndia = 'openToIndia' in match ? match.openToIndia : [];
  const licence = abroad?.employerLicence;
  const icon = { size: 16, strokeWidth: 1.6, 'aria-hidden': true } as const;
  return <>
    <header className="reader-head">
      <div className="reader-company">
        <EmployerMark employer={match.employer} large />
        <div><strong>{match.employer}</strong><p>{shortPlace(match, 2)}, {seen(match)}</p></div>
        {match.canonicalUrl && <a className="link" href={match.canonicalUrl} target="_blank" rel="noopener noreferrer">Company site<ArrowUpRight size={14} aria-hidden="true" /></a>}
      </div>
      <h2>{match.title}</h2>
      {review && <span className="badge">{decided[review.decision]}{review.origin === 'TRIAL' ? ' in the trial' : ''}</span>}
    </header>
    <div className="reader-scroll" tabIndex={0} role="region" aria-label={`${match.title} at ${match.employer}`}>
      <dl className="facts">
        <Fact icon={<Banknote {...icon} />} label="Pay">{facts.pay[0] ?? 'Not stated'}</Fact>
        <Fact icon={<Building2 {...icon} />} label="Working">{facts.workplace === 'UNKNOWN' ? 'Not stated' : workModel[facts.workplace]}</Fact>
        <Fact icon={<CircleCheck {...icon} />} label="You know">{shortList(facts.skills, 'None of your skills named')}</Fact>
        <Fact icon={<BookOpen {...icon} />} label="You’d learn">{shortList(facts.growth, 'None named')}</Fact>
        {facts.language[0] && <Fact icon={<Languages {...icon} />} label="Language">{facts.language[0]}</Fact>}
      </dl>
      {abroad && <Visa match={abroad} />}
      {openToIndia[0] && <div className="visa" data-answer="yes">
        <strong>Remote from India</strong>
        <p>The posting says: “{openToIndia[0]}”</p>
        <p className="note">Check the contract and work permission before you apply.</p>
      </div>}
      <details className="evidence">
        <summary>Where these facts come from</summary>
        <dl>
          {abroad ? <div><dt>Visa wording in the posting</dt><dd><Quotes values={facts.sponsorship.evidence} empty="None found" /></dd></div>
            : <div><dt>Wording about remote work from India</dt><dd><Quotes values={openToIndia} empty="None found" /></dd></div>}
          {licence && <div><dt>UK sponsor licence</dt><dd><Licence licence={licence} /></dd></div>}
          <div><dt>Pay wording</dt><dd><Quotes values={facts.pay} empty="None found" /></dd></div>
          <div><dt>Language wording</dt><dd><Quotes values={facts.language} empty="No other-language requirement found" /></dd></div>
          <div><dt>Locations</dt><dd>{places(match).join('; ') || 'Not provided'}</dd></div>
        </dl>
        <p className="note">Found by fixed rules in the posting text{licence ? ', except the licence, which comes from the employer register' : ''}. Check the posting before you rely on them.</p>
      </details>
      <Posting text={match.description} employer={match.employer} />
    </div>
  </>;
}
