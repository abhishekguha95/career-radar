import { describe, expect, it } from 'vitest';
import type { EuropeMatch, VisaOutlook } from '../../packages/contracts/src/index.js';
import { postingBlocks } from '../../apps/web/src/lib/posting-text.js';
import { places, shortPlace } from '../../apps/web/src/lib/places.js';
import { visaAnswer } from '../../apps/web/src/lib/visa.js';

describe('postingBlocks', () => {
  it('collapses uneven gaps and calms capital headings without losing names', () => {
    expect(postingBlocks('ABOUT ORBIT\n\n\n\nWe run GraphQL services.\n\n\nYOUR GRAPHQL TOOLKIT AND I\n\n * Five years\n\n * Two GraphQL APIs\n', 'Orbit')).toEqual([
      { kind: 'heading', text: 'About Orbit' }, { kind: 'paragraph', text: 'We run GraphQL services.' },
      { kind: 'heading', text: 'Your GraphQL toolkit and I' }, { kind: 'list', items: ['Five years', 'Two GraphQL APIs'] },
    ]);
  });

  it('joins a lone bullet or a wrapped line to its text and drops empty bullets', () => {
    expect(postingBlocks(' * \n   \n   Improve reliability\n   and cost\n\n * Own tooling\n * \n')).toEqual([
      { kind: 'list', items: ['Improve reliability and cost', 'Own tooling'] },
    ]);
  });

  it('reads short lines before a list, or ending in a colon, as headings', () => {
    expect(postingBlocks('Nice to have\n\n * Go\n\nAbout you:\nYou like tests.\nAnd docs.')).toEqual([
      { kind: 'heading', text: 'Nice to have' }, { kind: 'list', items: ['Go'] },
      { kind: 'heading', text: 'About you' }, { kind: 'paragraph', text: 'You like tests.\nAnd docs.' },
    ]);
  });

  it('leaves pay lines, hashtags, dashes inside text and markup as plain text', () => {
    expect(postingBlocks('€5.776—€7.220 EUR\n\n#LI-AP1\n\nWell-known - and small\n\n<b>Bold</b>')).toEqual([
      '€5.776—€7.220 EUR', '#LI-AP1', 'Well-known - and small', '<b>Bold</b>',
    ].map(text => ({ kind: 'paragraph', text })));
    expect(postingBlocks('  \n ')).toEqual([]);
  });
});

describe('visaAnswer', () => {
  const answer = (kind: VisaOutlook['kind'], proposedMapping = false, result = 'UNKNOWN') =>
    visaAnswer({ visaOutlook: { kind, proposedMapping }, facts: { sponsorship: { result, evidence: [] } } } as unknown as EuropeMatch);

  it('is positive only for stated support or a confirmed licence', () => {
    expect(answer('SPONSORS', false, 'OFFERED').answer).toBe('yes');
    expect(answer('SPONSORS', false, 'INDICATED').sentence).toContain('suggests');
    expect(answer('LICENSED')).toMatchObject({ answer: 'yes', tag: 'Licensed UK sponsor' });
    for (const kind of ['CONFLICT', 'NOT_LICENSED', 'NO_SPONSORSHIP'] as const) expect(answer(kind).answer).toBe('check');
    expect(answer('UNKNOWN')).toMatchObject({ answer: 'silent', tag: '' });
  });

  it('keeps an unconfirmed company match as a question', () => {
    expect(answer('LICENSED', true)).toMatchObject({ answer: 'check', tag: 'Licence unconfirmed' });
  });

  it('never says that a licence covers the job itself', () => {
    expect(answer('LICENSED').sentence).toContain('Ask if this job qualifies');
  });
});

describe('shortPlace', () => {
  const at = (location: string | null, ...locations: string[]) => ({ location, facts: { locations } }) as unknown as EuropeMatch;

  it('counts other offices once, whatever the spelling, and keeps every source value', () => {
    expect(shortPlace(at('Dublin', 'Dublin, Ireland'))).toBe('Dublin');
    expect(shortPlace(at('Sofia, Sofiya, Bulgaria; Berlin, Germany', 'Sofia, Bulgaria'))).toBe('Sofia, Sofiya, Bulgaria and 1 more');
    expect(shortPlace(at('Dublin, Ireland; Dublin, United States'))).toBe('Dublin, Ireland and 1 more');
    expect(places(at('Dublin', 'Dublin, Ireland'))).toEqual(['Dublin', 'Dublin, Ireland']);
  });

  it('does not invent a missing location', () => expect(shortPlace(at(null))).toBe('Location not provided'));
});
