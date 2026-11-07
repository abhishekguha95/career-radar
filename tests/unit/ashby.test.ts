import { describe, expect, it, vi } from 'vitest';
import type { Provenance, SourceConfig } from '../../packages/contracts/src/index.js';
import { sourceConfigSchema } from '../../packages/contracts/src/index.js';
import { AshbyAdapter, FixtureAdapter, GreenhouseAdapter, normalizeAshby, readFixture } from '../../packages/core/src/index.js';

const source: SourceConfig = { provider: 'ASHBY', region: 'global', site: 'fixture.harbor', employer: 'Fictional Employer' };
const provenance: Provenance = { requestUrl: 'fixture://ashby/fixture.harbor', observedAt: '2026-11-07T04:00:00.000Z', mappingVersion: 'ashby-v1', mode: 'FIXTURE', page: 0 };
const minimal = { id: '6f1c2a7e-0009-4f00-9a00-000000000009', title: 'Backend Engineer', jobUrl: 'https://jobs.example.com/harbor/9' };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('Ashby normalization and provider contracts', () => {
  it('uses the job id and keeps absent attributes unknown', () => {
    const record = normalizeAshby(minimal, source, provenance);
    expect(record.job).toMatchObject({ externalId: minimal.id, employer: 'Fictional Employer', country: null, workplace: 'UNKNOWN', workplaceRaw: null,
      employmentType: 'UNKNOWN', employmentTypeRaw: null, description: null, location: null, allLocations: [], postedAt: null, sourceUpdatedAt: null,
      canonicalUrl: minimal.jobUrl, applyUrl: minimal.jobUrl });
  });

  it('never treats the latest publication time as the original posting date', () => {
    const record = normalizeAshby({ ...minimal, publishedAt: '2026-11-05T09:00:00.000+05:30' }, source, provenance);
    expect(record.job).toMatchObject({ postedAt: null, sourceUpdatedAt: '2026-11-05T03:30:00.000Z' });
  });

  it('maps only documented workplace and employment values, preserving raw values', () => {
    expect(normalizeAshby({ ...minimal, workplaceType: 'Hybrid', employmentType: 'FullTime' }, source, provenance).job)
      .toMatchObject({ workplace: 'HYBRID', workplaceRaw: 'Hybrid', employmentType: 'FULL_TIME', employmentTypeRaw: 'FullTime' });
    expect(normalizeAshby({ ...minimal, workplaceType: 'Anywhere', employmentType: 'constructor' }, source, provenance).job)
      .toMatchObject({ workplace: 'UNKNOWN', workplaceRaw: 'Anywhere', employmentType: 'UNKNOWN', employmentTypeRaw: 'constructor' });
  });

  it('collects stated locations and keeps address and compensation only as raw evidence', () => {
    const raw = { ...minimal, location: 'London, United Kingdom', secondaryLocations: [{ location: 'Manchester, United Kingdom' }, { location: 'London, United Kingdom' }, { location: null }],
      address: { postalAddress: { addressCountry: 'United Kingdom' } }, compensation: { compensationTierSummary: 'GBP 80K' } };
    const record = normalizeAshby(raw, source, provenance);
    expect(record.job).toMatchObject({ location: 'London, United Kingdom', allLocations: ['London, United Kingdom', 'Manchester, United Kingdom'], country: null });
    expect(record.raw).toMatchObject({ address: raw.address, compensation: raw.compensation });
  });

  it('renders HTML descriptions as inert text and falls back to plain text', () => {
    const html = normalizeAshby({ ...minimal, descriptionHtml: '<p>Build services.</p><script>run tools</script>', descriptionPlain: 'ignored' }, source, provenance);
    expect(html.job.description).toBe('Build services.');
    expect(normalizeAshby({ ...minimal, descriptionPlain: '  Plain text.  ' }, source, provenance).job.description).toBe('Plain text.');
  });

  it.each([null, { ...minimal, id: undefined }, { ...minimal, id: 42 }, { ...minimal, id: '../x' }, { ...minimal, title: '' },
    { ...minimal, jobUrl: 'javascript:alert(1)' }, { ...minimal, applyUrl: 'https://user:secret@example.com' }, { ...minimal, publishedAt: 'yesterday' },
  ])('rejects malformed records without exposing the payload', (raw) => {
    expect(() => normalizeAshby(raw, source, provenance)).toThrow('Posting does not satisfy the Ashby mapping contract');
  });

  it('allows single dots only in Ashby board names and requires the global endpoint', () => {
    expect(sourceConfigSchema.safeParse(source).success).toBe(true);
    for (const site of ['fixture..harbor', 'fixture.', '.fixture', 'fixture/harbor', 'fixture harbor']) expect(sourceConfigSchema.safeParse({ ...source, site }).success).toBe(false);
    expect(sourceConfigSchema.safeParse({ ...source, provider: 'GREENHOUSE' }).success).toBe(false);
    expect(sourceConfigSchema.safeParse({ ...source, region: 'eu' }).success).toBe(false);
  });

  it('replays fictional Ashby records without network requests', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden'));
    try {
      const fixture = await readFixture('fixtures/ashby/baseline.json');
      const adapter = new FixtureAdapter(fixture);
      const page = await adapter.fetchPage(fixture.source, 0);
      expect(page.provenance).toMatchObject({ mode: 'FIXTURE', mappingVersion: 'ashby-v1' });
      expect(page.items.map((item) => adapter.normalize(item, fixture.source, page.provenance).job.workplace)).toEqual(['HYBRID', 'ON_SITE', 'REMOTE']);
      expect(spy).not.toHaveBeenCalled();
    } finally { spy.mockRestore(); }
  });
});

describe('bounded Ashby fetching', () => {
  it('fetches the documented fixed-host board once, encoding the board name', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response({ apiVersion: '1', jobs: [minimal] }));
    const page = await new AshbyAdapter({ fetch, sleep: async () => {}, now: () => new Date(provenance.observedAt) }).fetchPage(source, 0);
    expect(String(fetch.mock.calls[0]?.[0])).toBe('https://api.ashbyhq.com/posting-api/job-board/fixture.harbor?includeCompensation=true');
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: 'GET', redirect: 'error' });
    expect(page).toMatchObject({ items: [minimal], hasMore: false, provenance: { mappingVersion: 'ashby-v1', observedAt: provenance.observedAt, mode: 'LIVE' } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('excludes unlisted jobs and flags duplicate identities as incomplete', async () => {
    const unlisted = { ...minimal, id: 'unlisted-1', isListed: false };
    const listed = await new AshbyAdapter({ fetch: async () => response({ jobs: [minimal, unlisted] }), sleep: async () => {} }).fetchPage(source, 0);
    expect(listed).toMatchObject({ items: [minimal], hasMore: false });
    const duplicate = await new AshbyAdapter({ fetch: async () => response({ jobs: [minimal, minimal] }), sleep: async () => {} }).fetchPage(source, 0);
    expect(duplicate.hasMore).toBe(true);
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(new AshbyAdapter({ fetch }).fetchPage(source, 1)).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects mismatched providers and invalid board names before any request', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(new AshbyAdapter({ fetch }).fetchPage({ ...source, site: '../private' }, 0)).rejects.toThrow();
    await expect(new AshbyAdapter({ fetch }).fetchPage({ ...source, provider: 'LEVER', site: 'fixture-harbor' }, 0)).rejects.toMatchObject({ code: 'SOURCE_MISMATCH' });
    await expect(new GreenhouseAdapter({ fetch }).fetchPage({ ...source, site: 'fixture-harbor' }, 0)).rejects.toMatchObject({ code: 'SOURCE_MISMATCH' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([{}, [], { jobs: {} }, { jobs: null }])('rejects malformed envelopes', async (payload) => {
    await expect(new AshbyAdapter({ fetch: async () => response(payload), sleep: async () => {} }).fetchPage(source, 0)).rejects.toMatchObject({ code: 'MALFORMED_PAYLOAD' });
  });

  it('shares bounded transport: terminal 404s are not retried and oversized bodies fail', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response({}, 404));
    await expect(new AshbyAdapter({ fetch, sleep: async () => {} }).fetchPage(source, 0)).rejects.toMatchObject({ code: 'SOURCE_NOT_FOUND' });
    expect(fetch).toHaveBeenCalledTimes(1);
    await expect(new AshbyAdapter({ fetch: async () => new Response('x'.repeat(100)), sleep: async () => {}, maxResponseBytes: 90 }).fetchPage(source, 0)).rejects.toMatchObject({ code: 'RESPONSE_TOO_LARGE' });
  });
});
