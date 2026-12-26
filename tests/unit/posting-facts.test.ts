import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { searchProfileSchema } from '../../packages/contracts/src/index.js';
import { languageLines, payLines, postingFacts } from '../../packages/core/src/posting-facts.js';

const profile = searchProfileSchema.parse(JSON.parse(await readFile('fixtures/profiles/example.json','utf8')));

it('finds salary lines and ignores funding, volumes and small benefits', () => {
  const text = [
    'We raised $200 million in funding from fictional investors.',
    'We process US$130bn+ annually.',
    '* Learning budget of £1,000 a year.',
    '📍London | 💰 £105,000 - £135,000 + Equity | Engineering',
    '💰 £105,000 - £135,000 + Equity',
    'In Germany, the base compensation range for this role is EUR 90,000 - EUR 110,000.',
    '€5.722—€7.152 EUR',
  ].join('\n');
  expect(payLines(text)).toEqual([
    '📍London | 💰 £105,000 - £135,000 + Equity | Engineering',
    'In Germany, the base compensation range for this role is EUR 90,000 - EUR 110,000.',
    '€5.722—€7.152 EUR',
  ]);
});

it('reads pay in rupees and ignores insurance cover', () => {
  const text = [
    'Medical: INR 5,00,000 floater cover for you and up to 5 dependents.',
    'Accident & Life: 2x Annual Base Pay (minimum INR 10L, maximum INR 50L).',
    'Wellness Benefit: INR 10,000/year for gym or yoga.',
    'Salary: ₹40,00,000 a year',
    'We offer 25-40 LPA for this role.',
  ].join('\n');
  expect(payLines(text)).toEqual(['Salary: ₹40,00,000 a year', 'We offer 25-40 LPA for this role.']);
});

it('reports other-language requirements, not markets that happen to name a language', () => {
  const text = 'Fictional Co serves German and French SMEs.\n* Fluent in German.\n* Additional language is a plus: French/German preferred\nWork with French partners.';
  expect(languageLines(text)).toEqual(['Fluent in German.', 'Additional language is a plus: French/German preferred']);
});

it('builds the same kind of facts for any card from the posting and the private profile', () => {
  const facts = postingFacts({
    id: 'one', snapshotId: 'a', title: 'Backend Engineer', employer: 'Fictional Co', countries: ['DK'], indiaRemote: null,
    description: 'We use Python, PostgreSQL and Kubernetes. Salary: DKK 50,000 - DKK 60,000 a month.',
    sponsorship: 'INDICATED', sponsorshipEvidence: [{ text: 'Relocation package with visa support' }],
    postedAt: '2026-12-01T10:00:00Z', firstSeenAt: new Date('2026-12-02T00:00:00Z'), allLocations: ['Copenhagen'], workplace: 'HYBRID',
  }, profile);
  expect(facts).toEqual({
    countries: ['DK'], locations: ['Copenhagen'], workplace: 'HYBRID', postedAt: '2026-12-01T10:00:00.000Z', firstSeenAt: '2026-12-02T00:00:00.000Z',
    sponsorship: { result: 'INDICATED', evidence: ['Relocation package with visa support'] },
    skills: ['Python', 'PostgreSQL'], growth: ['Kubernetes'], pay: ['Salary: DKK 50,000 - DKK 60,000 a month.'], language: [],
  });
});
