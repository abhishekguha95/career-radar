import { describe, expect, it } from 'vitest';
import type { EuropeMatch, IndiaMatch, VisaOutlook } from '../../packages/contracts/src/index.js';
import { defaultSort, orderJobs } from '../../apps/web/src/review/order.js';
import type { MatchIndex } from '../../apps/web/src/review/views.js';
import { postingBlocks } from '../../apps/web/src/lib/posting-text.js';
import { indiaPlaces, places, shortPlace } from '../../apps/web/src/lib/places.js';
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
    expect(answer('LICENSED')).toMatchObject({ answer: 'yes', tag: 'Licensed' });
    for (const kind of ['CONFLICT', 'NOT_LICENSED', 'NO_SPONSORSHIP'] as const) expect(answer(kind).answer).toBe('check');
    expect(answer('UNKNOWN')).toMatchObject({ answer: 'silent', tag: 'Not mentioned' });
  });

  it('keeps an unconfirmed company match as a question', () => {
    expect(answer('LICENSED', true)).toMatchObject({ answer: 'check', tag: 'Check licence' });
  });

  it('never says that a licence covers the job itself', () => {
    expect(answer('LICENSED').sentence).toContain('Ask if this job qualifies');
  });
});

describe('orderJobs', () => {
  // Newest first: Orbit's newest job, then Quill, then two older Orbit jobs and Fennel.
  const job = (id: string, employer: string, answer: MatchIndex['answer'] = 'silent', view: MatchIndex['view'] = 'review') => ({ id, employer, answer, view, places: ['SE'] });
  const jobs = [job('o1', 'Orbit'), job('q1', 'Quill'), job('o2', 'Orbit', 'yes'), job('f1', 'Fennel', 'check'), job('o3', 'Orbit')];
  const ids = (list: MatchIndex[]) => list.map(item => item.id).join(' ');

  it('puts each company at its newest job and keeps its jobs newest first', () => {
    expect(ids(orderJobs(jobs, 'review', defaultSort, true))).toBe('o1 o2 o3 q1 f1');
    expect(ids(orderJobs(jobs, 'review', defaultSort, false))).toBe('o1 q1 o2 f1 o3');
  });

  it('keeps companies together in every other order', () => {
    expect(ids(orderJobs(jobs, 'review', 'posted', true))).toBe('o3 o2 o1 f1 q1');
    expect(ids(orderJobs(jobs, 'review', 'company', true))).toBe('f1 o1 o2 o3 q1');
    expect(ids(orderJobs(jobs, 'review', 'visa', true))).toBe('o2 o1 o3 f1 q1');
    expect(ids(orderJobs(jobs, 'review', 'visa', false))).toBe('o2 f1 o1 q1 o3');
  });

  it('holds a company’s place after its newest job is decided, and lists that job only where it was moved', () => {
    const decided = [job('o1', 'Orbit', 'silent', 'saved'), ...jobs.slice(1)];
    expect(ids(orderJobs(decided, 'review', defaultSort, true))).toBe('o2 o3 q1 f1');
    expect(ids(orderJobs(decided, 'saved', defaultSort, true))).toBe('o1');
  });

  it('orders a decided list by its own jobs, not by newer ones still to review', () => {
    const decided = [jobs[0]!, job('q1', 'Quill', 'silent', 'saved'), job('o2', 'Orbit', 'silent', 'saved')];
    expect(ids(orderJobs(decided, 'saved', defaultSort, true))).toBe('q1 o2');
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

  it('reads the old and new names of an Indian city as one place', () => {
    expect(shortPlace(at('Bangalore, IN', 'Bengaluru, Karnataka, India'))).toBe('Bangalore, IN');
    expect(shortPlace(at('Bengaluru', 'Bengaluru', 'India'))).toBe('Bengaluru');
    expect(shortPlace(at('Bangalore, India; Pune, India'))).toBe('Bangalore, India and 1 more');
    expect(shortPlace(at('Dublin', 'India'))).toBe('Dublin and 1 more');
  });
});

describe('indiaPlaces', () => {
  const at = (location: string | null, { workplace = 'UNKNOWN', inIndia = true, locations = [] as string[] } = {}) =>
    indiaPlaces({ location, inIndia, facts: { locations, workplace } } as unknown as IndiaMatch);

  it('counts a job under each city it names, and under Remote when the source says so', () => {
    expect(at('Bangalore, India', { locations: ['Bengaluru, Karnataka, India'] })).toEqual(['Bengaluru']);
    expect(at('Bangalore, India - Remote', { workplace: 'REMOTE' })).toEqual(['Bengaluru', 'Remote']);
    expect(at('Gurgaon; Pune')).toEqual(['Gurugram', 'Pune']);
  });

  it('never leaves a job out of the filter', () => {
    expect(at('Nagpur, India')).toEqual(['Other places in India']);
    expect(at('India', { workplace: 'REMOTE' })).toEqual(['Other places in India', 'Remote']);
    expect(at(null, { inIndia: false })).toEqual(['Remote']);
  });
});
