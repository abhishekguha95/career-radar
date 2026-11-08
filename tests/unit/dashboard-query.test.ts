import { describe, expect, it } from 'vitest';
import { jobsHref, marketSignal, parseFilters, sourceBrowseHref, sourceLabel, sponsorshipSignal } from '../../apps/web/src/lib/presentation.js';

describe('dashboard URL state', () => {
  it('labels sources from their stored purpose rather than site names or collection mode', () => {
    expect(sourceLabel({ purpose: 'PROVIDER_DEMO' })).toBe('Provider demo');
    expect(sourceLabel({ purpose: 'EMPLOYER' })).toBe('Employer feed');
    expect(sourceLabel({ purpose: 'SAMPLE' })).toBe('Sample data');
  });
  it('defaults to real employer data and maps dataset choices to the API', () => {
    expect(parseFilters({})).toMatchObject({ query: { dataset: 'REAL' }, filters: { dataset: 'real' }, sourcesQuery: { dataset: 'REAL' } });
    expect(parseFilters({ dataset: 'demo' })).toMatchObject({ query: { dataset: 'DEMO' }, sourcesQuery: { dataset: 'DEMO' } });
    const all = parseFilters({ dataset: 'all' });
    expect(all.query).not.toHaveProperty('dataset');
    expect(all.sourcesQuery).toEqual({});
  });
  it('maps a relative observation window to the API without sending UI-only selection fields', () => {
    const result = parseFilters({ freshness: '7', title: 'Backend', job: '5cde694d-a1bf-4a08-8143-ea617fd34484' }, new Date('2026-10-21T12:00:00Z'));
    expect(result.query).toEqual({ page: 1, limit: 6, title: 'Backend', dataset: 'REAL', observedSince: '2026-10-14T12:00:00.000Z' });
    expect(result.selectedId).toBe('5cde694d-a1bf-4a08-8143-ea617fd34484');
  });
  it.each([{ page: '0' }, { dataset: 'fake' }, { dataset: 'REAL' }, { mode: 'LIVE' }, { title: ['One', 'Two'] }, { job: '../private' }, { unknown: '1' }, { freshness: '999' }])('rejects malformed URL state %s', (params) => {
    expect(() => parseFilters(params)).toThrow();
  });
  it('preserves filters and encodes literal text while changing pagination/selection, omitting the default dataset', () => {
    expect(jobsHref(parseFilters({ title: 'Go & Node', dataset: 'demo' }).filters, { page: 2, job: 'id' })).toBe('/?title=Go+%26+Node&dataset=demo&page=2&job=id');
    expect(jobsHref(parseFilters({ title: 'Go' }).filters)).toBe('/?title=Go');
  });
  it('passes the market filter to the API and labels multi-market postings', () => {
    expect(parseFilters({ market: 'INDIA' })).toMatchObject({ query: { market: 'INDIA' }, filters: { market: 'INDIA' } });
    expect(() => parseFilters({ market: 'ABROAD' })).toThrow();
    expect(jobsHref(parseFilters({ market: 'EUROPE' }).filters)).toBe('/?market=EUROPE');
    const market = { context: 'LOCATION_MARKET' as const, countries: [], reasonCodes: [], evidence: [], classifierVersion: 'v', disclaimer: 'd' };
    expect(marketSignal({ market: { ...market, markets: ['INDIA', 'EUROPE'] } }).label).toBe('India · UK & Europe');
    expect(marketSignal({ market: { ...market, markets: [] } }).label).toBe('Market unknown');
    expect(marketSignal({ market: null }).label).toBe('Market not assessed');
  });
  it.each([
    ['OFFERED', [], 'Sponsorship offered', true],
    ['NOT_OFFERED', [], 'No sponsorship / right to work required', true],
    ['UNKNOWN', ['CONFLICTING_SPONSORSHIP_EVIDENCE'], 'Conflicting sponsorship statements', true],
    ['UNKNOWN', ['DESTINATION_SCOPED_SPONSORSHIP'], 'Sponsorship for some locations only', true],
    ['UNKNOWN', ['RELOCATION_WITHOUT_SPONSORSHIP_STATEMENT'], 'Relocation help, visa not stated', true],
    ['UNKNOWN', ['NO_EXPLICIT_SPONSORSHIP_EVIDENCE'], 'Sponsorship not stated', false],
  ] as const)('labels sponsorship %s %s distinctly', (result, reasonCodes, label, informative) => {
    const sponsorship = { context: 'EUROPE_SPONSORSHIP' as const, result, reasonCodes: [...reasonCodes], evidence: [], classifierVersion: 'v', disclaimer: 'd' };
    expect(sponsorshipSignal({ sponsorship })).toMatchObject({ label, informative });
    expect(sponsorshipSignal({ sponsorship: null })).toMatchObject({ informative: false });
  });
  it('passes workplace sets in canonical order so the select keeps its value', () => {
    expect(parseFilters({ workplace: 'UNKNOWN,REMOTE' })).toMatchObject({ query: { workplace: ['REMOTE', 'UNKNOWN'] }, filters: { workplace: 'REMOTE,UNKNOWN' } });
    expect(() => parseFilters({ workplace: 'REMOTE,ANYWHERE' })).toThrow();
  });
  it('browses demonstration sources inside the demo dataset', () => {
    expect(sourceBrowseHref({ id: 'a', purpose: 'EMPLOYER' })).toBe('/?source=a');
    expect(sourceBrowseHref({ id: 'b', purpose: 'SAMPLE' })).toBe('/?source=b&dataset=demo');
    expect(sourceBrowseHref({ id: 'c', purpose: 'PROVIDER_DEMO' })).toBe('/?source=c&dataset=demo');
  });
});
