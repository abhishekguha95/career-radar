import { describe, expect, it } from 'vitest';
import { collectionState, dayLabel, jobsHref, lastChange, marketSignal, parseFilters, sourceBrowseHref, sourceLabel, sponsorshipSignal } from '../../apps/web/src/lib/presentation.js';
import { readSort } from '../../apps/web/src/lib/url-state.js';

describe('dashboard URL state', () => {
  it('labels sources from their stored purpose rather than site names or collection mode', () => {
    expect(sourceLabel({ purpose: 'PROVIDER_DEMO' })).toBe('Provider demo');
    expect(sourceLabel({ purpose: 'EMPLOYER' })).toBe('Employer feed');
    expect(sourceLabel({ purpose: 'SAMPLE' })).toBe('Sample data');
    expect(sourceLabel({ purpose: 'DISCOVERY' })).toBe('Company discovery');
  });
  it('defaults to real employer data and maps dataset choices to the API', () => {
    expect(parseFilters({})).toMatchObject({ query: { dataset: 'REAL' }, filters: { dataset: 'real' }, sourcesQuery: { dataset: 'REAL' } });
    expect(parseFilters({ dataset: 'demo' })).toMatchObject({ query: { dataset: 'DEMO' }, sourcesQuery: { dataset: 'DEMO' } });
    const all = parseFilters({ dataset: 'all' });
    expect(all.query).not.toHaveProperty('dataset');
    expect(all.sourcesQuery).toEqual({});
  });
  it('maps a relative observation window to the API without sending UI-only selection fields', () => {
    const result = parseFilters({ freshness: 'new-7', title: 'Backend', job: '5cde694d-a1bf-4a08-8143-ea617fd34484' }, new Date('2026-10-21T12:00:00Z'));
    expect(result.query).toEqual({ page: 1, limit: 20, title: 'Backend', dataset: 'REAL', firstSeenSince: '2026-10-14T12:00:00.000Z' });
    expect(parseFilters({ freshness: 'changed-30' }, new Date('2026-10-31T00:00:00Z')).query).toMatchObject({ changedSince: '2026-10-01T00:00:00.000Z' });
    expect(result.selectedId).toBe('5cde694d-a1bf-4a08-8143-ea617fd34484');
  });
  it.each([{ page: '0' }, { dataset: 'fake' }, { dataset: 'REAL' }, { mode: 'LIVE' }, { title: ['One', 'Two'] }, { job: '../private' }, { unknown: '1' }, { freshness: '999' }, { freshness: '7' }, { listing: 'closed' }])('rejects malformed URL state %s', (params) => {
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
  it('shows every stored posting by default and maps listing choices', () => {
    expect(parseFilters({}).query).not.toHaveProperty('listing');
    expect(parseFilters({ listing: 'current' }).query).toMatchObject({ listing: 'CURRENT' });
    expect(parseFilters({ listing: 'not-seen' }).query).toMatchObject({ listing: 'NOT_SEEN' });
    expect(jobsHref(parseFilters({ listing: 'all' }).filters)).toBe('/');
  });
  it('labels content changes rather than re-collection', () => {
    const now = '2026-11-08T00:00:00.000Z';
    expect(lastChange({ revision: 1, firstSeenAt: '2026-11-06T00:00:00.000Z', contentChangedAt: '2026-11-06T00:00:00.000Z' }, now)).toEqual({ what: 'First seen', when: '2d ago' });
    expect(lastChange({ revision: 3, firstSeenAt: '2026-10-01T00:00:00.000Z', contentChangedAt: '2026-11-07T00:00:00.000Z' }, now)).toEqual({ what: 'Updated', when: '1d ago' });
  });
  it('calls a source up to date only after a complete, healthy collection', () => {
    const at = '2026-12-19T06:00:00.000Z';
    const state = (status: 'RUNNING' | 'SUCCEEDED' | 'PARTIAL' | 'FAILED' | 'ABORTED', complete = true, health: 'HEALTHY' | 'DEGRADED' = 'HEALTHY', lastSuccessfulRunAt: string | null = at) =>
      collectionState({ health, lastSuccessfulRunAt, latestRun: { id: 'r', status, complete, startedAt: at, finishedAt: at } });
    expect(state('SUCCEEDED')).toEqual({ label: 'Up to date', tone: 'ok', note: '' });
    expect(state('SUCCEEDED', false).label).toBe('Incomplete');
    expect(state('SUCCEEDED', true, 'DEGRADED')).toMatchObject({ label: 'Needs attention', tone: 'warn' });
    expect(state('PARTIAL', false)).toMatchObject({ label: 'Incomplete', note: 'Some open jobs may be missing.' });
    expect(state('FAILED', false)).toEqual({ label: 'Failed', tone: 'bad', note: 'It last worked on 19 Dec 2026.' });
    expect(state('ABORTED', false, 'DEGRADED', null)).toEqual({ label: 'Interrupted', tone: 'warn', note: 'It hasn’t worked yet.' });
    expect(collectionState({ health: 'UNKNOWN', lastSuccessfulRunAt: null, latestRun: null })).toMatchObject({ label: 'Not run yet', tone: 'none' });
  });
  it('names the year of a date from another year', () => {
    expect(dayLabel('2026-12-23T10:00:00.000Z', '2026-12-27T00:00:00.000Z')).toBe('23 Dec');
    expect(dayLabel('2026-12-23T10:00:00.000Z', '2027-01-02T00:00:00.000Z')).toBe('23 Dec 2026');
  });
  it('keeps a sort from the address only when its column exists', () => {
    expect(readSort('-jobs', ['jobs', 'company'], 'company')).toBe('-jobs');
    for (const value of [null, '', '--jobs', 'constructor', 'jobs-']) expect(readSort(value, ['jobs'], '-posted')).toBe('-posted');
  });
  it('browses demonstration sources inside the demo dataset', () => {
    expect(sourceBrowseHref({ id: 'a', purpose: 'EMPLOYER' })).toBe('/?source=a');
    expect(sourceBrowseHref({ id: 'd', purpose: 'DISCOVERY' })).toBe('/?source=d&dataset=all');
    expect(sourceBrowseHref({ id: 'b', purpose: 'SAMPLE' })).toBe('/?source=b&dataset=demo');
    expect(sourceBrowseHref({ id: 'c', purpose: 'PROVIDER_DEMO' })).toBe('/?source=c&dataset=demo');
  });
});
