import { describe, expect, it, vi } from 'vitest';
import type { Provenance, SourceConfig } from '../../packages/contracts/src/index.js';
import { FixtureAdapter, JobtechAdapter, normalizeJobtech, readFixture, redactContacts, swedishLikelyNeeded, swedishTime } from '../../packages/core/src/index.js';

const source: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Swedish Public Employment Service' };
const provenance: Provenance = { requestUrl: 'fixture://jobtech', observedAt: '2026-12-26T06:00:00.000Z', mappingVersion: 'jobtech-v1', mode: 'FIXTURE', page: 0 };
const minimal = { id: '90000009', headline: 'Backend Engineer', webpage_url: 'https://jobs.example.com/platsbanken/90000009', employer: { name: 'Harbor Fictional AB' } };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ad = (id: number) => ({ ...minimal, id: String(id) });

describe('JobTech normalization', () => {
  it('takes the employer from the ad and keeps absent attributes unknown', () => {
    expect(normalizeJobtech(minimal, source, provenance).job).toMatchObject({ externalId: '90000009', employer: 'Harbor Fictional AB', country: null, location: null,
      allLocations: [], workplace: 'UNKNOWN', employmentType: 'UNKNOWN', description: null, applyUrl: null, postedAt: null, sourceUpdatedAt: null });
  });

  it('maps the recorded shape without network access', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden'));
    try {
      const fixture = await readFixture('fixtures/jobtech/baseline.json');
      const adapter = new FixtureAdapter(fixture);
      const page = await adapter.fetchPage(fixture.source, 0);
      const records = page.items.map((item) => adapter.normalize(item, fixture.source, page.provenance));
      expect(records.map(({ job }) => [job.workplace, job.country, job.location])).toEqual([
        ['HYBRID', 'SE', 'Stockholm, Sweden'], ['REMOTE', 'SE', 'Stockholm, Sweden'], ['UNKNOWN', 'SE', 'Stockholm, Sweden'], ['UNKNOWN', null, null]]);
      expect(records[0]!.job).toMatchObject({ employmentType: 'FULL_TIME', postedAt: '2026-12-20T09:20:10.000Z' });
      expect(records.map(swedishLikelyNeeded)).toEqual([null, null, 'Lists Swedish as a required language', null]);
      expect(spy).not.toHaveBeenCalled();
    } finally { spy.mockRestore(); }
  });

  it('never keeps recruiter contacts or a sole trader identity number', async () => {
    const fixture = await readFixture('fixtures/jobtech/baseline.json');
    const adapter = new FixtureAdapter(fixture);
    const page = await adapter.fetchPage(fixture.source, 0);
    const stored = JSON.stringify(page.items.map((item) => adapter.normalize(item, fixture.source, page.provenance)));
    for (const secret of ['@example.com', '070-000', '+46 8', 'Fictional Recruiter', '8001010000', 'Fiktivgatan']) expect(stored).not.toContain(secret);
    expect(stored).toContain('5560000001');
  });

  it('drops a personal profile given as the employer site', () => {
    const { raw } = normalizeJobtech({ ...minimal, employer: { name: 'Harbor Fictional AB', url: 'https://linkedin.com/in/fictional-person' } }, source, provenance);
    expect(raw.employer).toMatchObject({ url: null });
  });

  it('removes phone numbers without touching years, versions, pay or organisation numbers', () => {
    expect(redactContacts('Ring 08-000 00 00, +46 (0)70-000 00 00 eller 0700-00 00 00.')).toBe('Ring [phone removed], [phone removed] eller [phone removed].');
    for (const text of ['Founded 2015-2020', 'Pay 45 000 - 60 000 SEK', 'Handles 1 000 000 000 events', '+24/7/365', '.NET 8.0 and Java 21', 'Org 556000-0001', '2027-01-31', 'ISO 27001']) expect(redactContacts(text)).toBe(text);
  });

  it('reads local Swedish time in winter and summer, and rejects times that do not exist', () => {
    expect(swedishTime('2026-12-20T10:20:10')).toBe('2026-12-20T09:20:10.000Z');
    expect(swedishTime('2026-07-01T10:20:10')).toBe('2026-07-01T08:20:10.000Z');
    expect(swedishTime('2026-03-29T02:30:00')).toBeNull();
    expect(swedishTime('yesterday')).toBeNull();
  });

  it('marks an ad written in Swedish even when no language is listed', () => {
    const record = (text: string) => normalizeJobtech({ ...minimal, description: { text } }, source, provenance);
    expect(swedishLikelyNeeded(record('Vi söker dig som har erfarenhet av att bygga tjänster och som är van att arbeta i team.'))).toBe('The ad is written in Swedish');
    expect(swedishLikelyNeeded(record('You will build services with our team and have a say in the design. Vi ses!'))).toBeNull();
  });

  it.each([{ ...minimal, id: '../x' }, { ...minimal, headline: ' ' }, { ...minimal, employer: {} }, { ...minimal, webpage_url: 'javascript:alert(1)' }, null])(
    'rejects malformed records without exposing the payload', (raw) => {
      expect(() => normalizeJobtech(raw, source, provenance)).toThrow('Posting does not satisfy the JobTech mapping contract');
    });
});

describe('bounded JobTech fetching', () => {
  const options = (pages: unknown[]) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    for (const page of pages) fetch.mockResolvedValueOnce(response(page));
    return { fetch, sleep: async () => {} };
  };

  it('pages the fixed query until every listed ad was seen', async () => {
    const first = Array.from({ length: 25 }, (_, index) => ad(index + 1));
    const http = options([{ total: { value: 26 }, hits: first }, { total: { value: 26 }, hits: [ad(26)] }]);
    const adapter = new JobtechAdapter(http);
    expect(await adapter.fetchPage(source, 0)).toMatchObject({ hasMore: true });
    expect(await adapter.fetchPage(source, 1)).toMatchObject({ hasMore: false });
    const url = new URL(String(http.fetch.mock.calls[1]![0]));
    expect([url.origin + url.pathname, url.searchParams.get('offset'), url.searchParams.get('limit')]).toEqual(['https://jobsearch.api.jobtechdev.se/search', '25', '25']);
    // Recruiter contact fields are not even requested.
    expect(new Headers(http.fetch.mock.calls[1]![1]!.headers).get('x-fields')).not.toMatch(/email|phone|contact/);
  });

  it('reports ads skipped by shifting pages as incomplete, never as success', async () => {
    const first = Array.from({ length: 25 }, (_, index) => ad(index + 1));
    const adapter = new JobtechAdapter(options([{ total: { value: 27 }, hits: first }, { total: { value: 27 }, hits: [ad(25), ad(26)] }, { total: { value: 27 }, hits: [] }]));
    await adapter.fetchPage(source, 0);
    expect(await adapter.fetchPage(source, 1)).toMatchObject({ hasMore: true });
    await expect(adapter.fetchPage(source, 2)).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
  });

  it('refuses unapproved queries, other providers and offsets the API does not serve, before any request', async () => {
    const http = options([]);
    const adapter = new JobtechAdapter(http);
    await expect(adapter.fetchPage({ ...source, site: 'anything-else' }, 0)).rejects.toMatchObject({ code: 'SOURCE_NOT_FOUND' });
    await expect(adapter.fetchPage({ ...source, provider: 'LEVER' }, 0)).rejects.toMatchObject({ code: 'SOURCE_MISMATCH' });
    await expect(adapter.fetchPage(source, 81)).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
    expect(http.fetch).not.toHaveBeenCalled();
  });

  it.each([{}, [], { total: { value: 1 } }, { total: { value: -1 }, hits: [] }])('rejects malformed envelopes', async (payload) => {
    await expect(new JobtechAdapter(options([payload])).fetchPage(source, 0)).rejects.toMatchObject({ code: 'MALFORMED_PAYLOAD' });
  });
});
