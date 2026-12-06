import { describe, expect, it } from 'vitest';
import { assessAll, assessEuropeSponsorship, normalizeLever } from '../../packages/core/src/index.js';

function record(description?: string) {
  return normalizeLever({
    id: 'sponsorship', text: 'Backend Engineer', descriptionPlain: description,
    hostedUrl: 'https://jobs.example.com/sponsorship', categories: { location: 'London' },
  }, { provider: 'LEVER', region: 'global', site: 'fixture-sponsorship', employer: 'Fictional Co' }, {
    mode: 'FIXTURE', page: 0, requestUrl: 'fixture://sponsorship', mappingVersion: 'lever-v1', observedAt: '2026-11-07T00:00:00.000Z',
  });
}
const assess = (text?: string) => assessEuropeSponsorship(record(text));

describe('Europe sponsorship statement signal', () => {
  it.each([
    'We can sponsor visas.', '✅ We can sponsor your visa', 'We offer visa sponsorship for this role.',
    'London | GBP 90,000 | ✅ Visa sponsorship & relocation available',
  ])('recognizes explicit sponsorship: %s', (text) => {
    const signal = assess(`Build payment services.\n${text}`);
    expect(signal).toMatchObject({ context: 'EUROPE_SPONSORSHIP', result: 'OFFERED', reasonCodes: ['EXPLICIT_SPONSORSHIP_OFFERED'], classifierVersion: 'europe-sponsorship-v2' });
    expect(signal.evidence).toHaveLength(1);
  });

  it('preserves exact evidence offsets into the stored description', () => {
    const description = 'Build services.\n✅ We can sponsor visas.';
    const [evidence] = assess(description).evidence;
    expect(description.slice(evidence!.start, evidence!.end)).toBe(evidence!.text);
    expect(evidence).toMatchObject({ field: 'description', sourceUrl: 'https://jobs.example.com/sponsorship', observedAt: '2026-11-07T00:00:00.000Z' });
  });

  it('treats visa support with relocation as indicated, not confirmed', () => {
    expect(assess('* A relocation package with visa support for those who need it.')).toMatchObject({ result: 'INDICATED', reasonCodes: ['VISA_SUPPORT_INDICATED'] });
  });

  it.each([
    ['We are unable to offer visa sponsorship for this role in any of the listed locations.', ['EXPLICIT_NO_SPONSORSHIP']],
    ['We are not able to sponsor a visa for this role', ['EXPLICIT_NO_SPONSORSHIP']],
    ['Visa sponsorship: We are unable to offer visa sponsorship for this role.', ['EXPLICIT_NO_SPONSORSHIP']],
    ['* You have the right to work in Germany', ['EXISTING_RIGHT_TO_WORK_REQUIRED']],
    ['Subject to having the right to work in the country of employment.', ['EXISTING_RIGHT_TO_WORK_REQUIRED']],
    ['Please note: We can hire on a hybrid set-up in any listed location but you will need to be physically based in the country of your choice with a valid right to work.', ['EXISTING_RIGHT_TO_WORK_REQUIRED']],
    ['Please note that this role requires candidates to possess a valid right to work in Ireland. We are unable to provide work visa sponsorship for this position in accordance with local rules.', ['EXPLICIT_NO_SPONSORSHIP', 'EXISTING_RIGHT_TO_WORK_REQUIRED']],
  ])('recognizes explicit non-support: %s', (text, reasonCodes) => {
    expect(assess(text)).toMatchObject({ result: 'NOT_OFFERED', reasonCodes });
  });

  it.each([
    [undefined, 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['Work from abroad for 15 days. *Subject to having the right to work in the country of choice', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['Familiarity with Visa and Mastercard interchange rules is helpful.', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['Make progress visible to executive sponsors.', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['Mentor and sponsor senior engineers.', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['Can you sponsor visas?', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['We can also accommodate remote workers elsewhere in Europe subject to compliance and right to work checks.', 'NO_EXPLICIT_SPONSORSHIP_EVIDENCE'],
    ['✈️ We can help you relocate to the UK', 'RELOCATION_WITHOUT_SPONSORSHIP_STATEMENT'],
    ['✅ We can sponsor visas for the UK (not Spain)', 'DESTINATION_SCOPED_SPONSORSHIP'],
    ['We can sponsor visas. You have the right to work in Germany.', 'CONFLICTING_SPONSORSHIP_EVIDENCE'],
    ['A relocation package with visa support for those who need it. We are not able to sponsor a visa for this role.', 'CONFLICTING_SPONSORSHIP_EVIDENCE'],
  ])('keeps unsupported, noisy, scoped or conflicting wording UNKNOWN: %s', (text, reason) => {
    const signal = assess(text);
    expect(signal).toMatchObject({ result: 'UNKNOWN', reasonCodes: [reason] });
    expect(signal.disclaimer).toContain('does not establish a legal visa route');
  });

  it('runs India-remote, Europe sponsorship and location market as independent contexts', () => {
    const signals = assessAll(record('This role may be performed remotely from India. We can sponsor visas.'));
    expect(signals.map((signal) => [signal.context, 'result' in signal ? signal.result : signal.markets])).toEqual([['INDIA_REMOTE', 'ELIGIBLE'], ['EUROPE_SPONSORSHIP', 'OFFERED'], ['LOCATION_MARKET', ['EUROPE']]]);
  });
});
