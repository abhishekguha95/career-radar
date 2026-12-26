import type { EuropeMatch } from '@career-radar/contracts';
import { Licence, Quotes, workModel } from '../../components/key-facts';
import { places, shortPlace } from '../../lib/places';
import { postingBlocks } from '../../lib/posting-text';
import { formatDate } from '../../lib/presentation';
import { visaAnswer } from '../../lib/visa';

const decided = { SAVE: 'Saved', VERIFY: 'Verify later', DISMISS: 'Dismissed' } as const;

function shortList(values: string[], empty: string, limit = 5): string {
  if (!values.length) return empty;
  return values.slice(0, limit).join(', ') + (values.length > limit ? ` and ${values.length - limit} more` : '');
}

function employerAndPlace(match: EuropeMatch): string {
  const where = shortPlace(match, 2);
  return `${match.employer}${/^(remote|location not)/i.test(where) ? ', ' : ' in '}${where}`;
}

function seen({ facts }: EuropeMatch): string {
  if (facts.postedAt) return `Posted ${formatDate(facts.postedAt)}`;
  return facts.firstSeenAt ? `First seen ${formatDate(facts.firstSeenAt)}` : 'Posting date unknown';
}

function Fact({ label, children }: { label: string; children: string }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function Reader({ match }: { match: EuropeMatch }) {
  const { facts, employerLicence, review } = match;
  const visa = visaAnswer(match);
  return <div className="reader-scroll" data-answer={visa.answer} tabIndex={0} role="region" aria-label={`${match.title} at ${match.employer}`}>
    <div className="reader-title"><div className="reader-width">
      <p>{employerAndPlace(match)}. {seen(match)}{review && <span className="decided">{decided[review.decision]}{review.origin === 'TRIAL' ? ' in the trial' : ''}</span>}</p>
      <h2>{match.title}</h2>
    </div></div>
    <div className="reader-facts"><div className="reader-width">
      <p className="visa-line">{visa.sentence}</p>
      <dl>
        <Fact label="Pay">{facts.pay[0] ?? 'Not stated'}</Fact>
        <Fact label="Working">{facts.workplace === 'UNKNOWN' ? 'Not stated' : workModel[facts.workplace]}</Fact>
        <Fact label="You already know">{shortList(facts.skills, 'None of your skills named')}</Fact>
        <Fact label="You’d pick up">{shortList(facts.growth, 'None named')}</Fact>
        {facts.language[0] && <Fact label="Other languages">{facts.language[0]}</Fact>}
      </dl>
    </div></div>
    <div className="reader-width posting">
      <details className="evidence">
        <summary>Where these facts come from</summary>
        <dl>
          <div><dt>Visa wording in the posting</dt><dd><Quotes values={facts.sponsorship.evidence} empty="None found" /></dd></div>
          {employerLicence && <div><dt>UK sponsor licence</dt><dd><Licence licence={employerLicence} /></dd></div>}
          <div><dt>Pay wording</dt><dd><Quotes values={facts.pay} empty="None found" /></dd></div>
          <div><dt>Language wording</dt><dd><Quotes values={facts.language} empty="No other-language requirement found" /></dd></div>
          <div><dt>Locations</dt><dd>{places(match).join('; ') || 'Not provided'}</dd></div>
        </dl>
        <p>Found by fixed rules in the posting text{employerLicence ? ', except the licence, which comes from the employer register' : ''}. Check the posting before you rely on them.</p>
      </details>
      {match.description ? postingBlocks(match.description, match.employer).map((block, index) => block.kind === 'heading' ? <h3 key={index}>{block.text}</h3>
        : block.kind === 'list' ? <ul key={index}>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
        : <p key={index}>{block.text}</p>) : <p>No description supplied.</p>}
      {match.canonicalUrl && <p><a href={match.canonicalUrl} target="_blank" rel="noopener noreferrer">Read it on the company site</a></p>}
    </div>
  </div>;
}
