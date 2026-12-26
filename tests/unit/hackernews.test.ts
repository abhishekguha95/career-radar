import { describe, expect, it, vi } from 'vitest';
import type { Provenance, SourceConfig } from '../../packages/contracts/src/index.js';
import { companyIdentity, FixtureAdapter, HackerNewsAdapter, isHiringPost, jobBoard, normalizeHackerNews, placesNamed, readFixture, redactContacts, UNNAMED_ROLES } from '../../packages/core/src/index.js';

const source: SourceConfig = { provider: 'HACKERNEWS', region: 'global', site: 'who-is-hiring', employer: 'Hacker News hiring threads' };
const provenance: Provenance = { requestUrl: 'fixture://hackernews', observedAt: '2026-12-26T06:00:00.000Z', mappingVersion: 'hackernews-v1', mode: 'FIXTURE', page: 0 };
const post = (text: string, id = '90000001') => normalizeHackerNews({ id, thread: '90000000', text, created_at: '2026-12-01T16:05:00Z' }, source, provenance);
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

async function fixtureRecords() {
  const fixture = await readFixture('fixtures/hackernews/baseline.json');
  const adapter = new FixtureAdapter(fixture);
  const pages = await Promise.all(fixture.pages.map((_, page) => adapter.fetchPage(fixture.source, page)));
  return pages.flatMap((page) => page.items.map((item) => adapter.normalize(item, fixture.source, page.provenance)));
}

describe('Hacker News normalization', () => {
  it('maps the recorded shape without network access', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden'));
    try {
      const jobs = (await fixtureRecords()).map((record) => record.job);
      expect(jobs[0]).toMatchObject({ externalId: '90000101', employer: 'Harbor Fictional', title: 'Senior Backend Engineer, Senior Frontend Engineer', workplace: 'HYBRID',
        employmentType: 'FULL_TIME', allLocations: ['Stockholm, Sweden', 'US', 'EU'], canonicalUrl: 'https://news.ycombinator.com/item?id=90000101',
        applyUrl: 'https://jobs.ashbyhq.com/harbor-fictional/0001', postedAt: '2026-12-01T16:05:00.000Z' });
      expect(jobs[1]).toMatchObject({ title: UNNAMED_ROLES, location: 'Berkeley, CA, United States', workplace: 'ON_SITE', applyUrl: null });
      expect(jobs[2]).toMatchObject({ employer: 'Lumen Fictional', title: 'Staff Platform Engineer', location: 'Berlin', workplace: 'REMOTE' });
      expect(spy).not.toHaveBeenCalled();
    } finally { spy.mockRestore(); }
  });

  it('never keeps contact details or personal profiles', async () => {
    const stored = JSON.stringify(await fixtureRecords());
    for (const secret of ['anna.fiktiv', '[dot]', 'linkedin.com/in']) expect(stored).not.toContain(secret);
    for (const text of ['a.b [at] c [dot] com', 'a.b[at]c.example', 'write to ab at c dot com', 'a.b@c.example']) expect(redactContacts(text)).toMatch(/^(write to )?\[email removed\]$/);
    for (const text of ['Look at our dot plots', 'Meet us at noon', 'arr[at] index', 'https://www.linkedin.com/company/harbor']) expect(redactContacts(text)).toBe(text);
    expect(redactContacts('See www.linkedin.com/in/fictional-person now')).toBe('See [profile removed] now');
  });

  it.each(['Location: Fictional City\nRemote: yes', 'SEEKING WORK | Remote | Python', 'Is anyone else seeing fewer posts?', 'CLOSED | Harbor Fictional | Stockholm'])(
    'does not treat other comments as openings', (text) => { expect(isHiringPost(text)).toBe(false); expect(() => post(text)).toThrow('mapping contract'); });

  it('reads places without guessing', () => {
    expect(placesNamed('HYBRID (Berlin) or REMOTE (US/EU)')).toEqual(['Berlin', 'US', 'EU']);
    expect(placesNamed('REMOTE (CET ±2h)')).toEqual([]);
    expect(placesNamed('SF Bay Area, ONSITE')).toEqual(['San Francisco, ONSITE']);
    expect(placesNamed('Moorpark, CA')).toEqual(['Moorpark, CA, United States']);
    expect(placesNamed('Berlin, DE')).toEqual(['Berlin, DE']);
  });

  it('identifies a company only by a site or board that carries its name', () => {
    expect(companyIdentity(post('Harbor Fictional | Stockholm | https://news.example.org/x | https://harborfictional.com/jobs'))).toMatchObject({ domain: 'harborfictional.com', board: null, orgNumber: null });
    expect(companyIdentity(post('Harbor Fictional | Stockholm | harborfictional.com'))).toMatchObject({ domain: 'harborfictional.com' });
    expect(companyIdentity(post('Harbor Fictional | Stockholm\nhttps://jobs.ashbyhq.com/harbor-fictional/1'))).toMatchObject({ domain: null, board: 'ashby:harbor-fictional' });
    expect(companyIdentity(post('Harbor Fictional | Stockholm\nhttps://jobs.ashbyhq.com/quill/1 https://quill.com'))).toBeNull();
    expect(companyIdentity(post('Consumer app | Stockholm\nhttps://apps.apple.com/x'))).toBeNull();
  });

  it('reads board names from known job boards only', () => {
    expect(['https://job-boards.eu.greenhouse.io/Quill/jobs/1', 'https://jobs.lever.co/quill/1', 'https://quill.teamtailor.com/jobs/1', 'https://apply.workable.com/quill/'].map((url) => jobBoard(url)))
      .toEqual(['greenhouse', 'lever', 'teamtailor', 'workable'].map((provider) => ({ provider, name: 'quill' })));
    for (const url of [null, 'https://boards.greenhouse.io/embed/job_app?token=1', 'https://jobs.ashbyhq.com/', 'https://jobs.ashbyhq.com/%E0%A4%A', 'https://example.com/quill']) expect(jobBoard(url)).toBeNull();
  });
});

describe('bounded Hacker News fetching', () => {
  const stories = { hits: [{ objectID: '30', title: 'Ask HN: Who wants to be hired? (December 2026)' }, { objectID: '20', title: 'Ask HN: Who is hiring? (December 2026)' }, { objectID: '10', title: 'Ask HN: Who is hiring? (November 2026)' }, { objectID: '5', title: 'Ask HN: Who is hiring? (October 2026)' }] };
  const comment = (id: number, thread: number, text: string | null, parent = thread) => ({ objectID: String(id), parent_id: parent, comment_text: text, created_at: '2026-12-01T16:05:00Z' });
  const http = (...bodies: unknown[]) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    for (const body of bodies) fetch.mockResolvedValueOnce(response(body));
    return { fetch, sleep: async () => {} };
  };

  it('reads top-level hiring posts from the two newest threads and counts what it skipped', async () => {
    const options = http(stories, { nbHits: 4, hits: [comment(21, 20, 'Harbor Fictional | Stockholm'), comment(22, 20, 'Great thread!'), comment(23, 20, 'Reply | here', 21), comment(24, 20, null)] },
      { nbHits: 1, hits: [comment(11, 10, 'Quill Fictional | Berlin')] });
    const adapter = new HackerNewsAdapter(options);
    expect(await adapter.fetchPage(source, 0)).toMatchObject({ hasMore: true, items: [{ id: '21', thread: '20' }] });
    expect(await adapter.fetchPage(source, 1)).toMatchObject({ hasMore: false, items: [{ id: '11', thread: '10' }] });
    expect(adapter.skipped).toBe(1);
    expect(options.fetch).toHaveBeenCalledTimes(3);
    const [url, init] = options.fetch.mock.calls[1]!;
    expect(new URL(String(url)).searchParams.get('tags')).toBe('comment,story_20');
    // Neither the poster's user name nor the owner's identity is part of the exchange.
    expect(new URL(String(url)).searchParams.get('attributesToRetrieve')).not.toContain('author');
    expect(new Headers(init!.headers).get('user-agent')).toBe('job-ad-reader/0.1');
  });

  it('reports a truncated thread, a missing thread and an unreadable format as failures', async () => {
    await expect(new HackerNewsAdapter(http(stories, { nbHits: 2, hits: [comment(21, 20, 'Harbor | Stockholm')] })).fetchPage(source, 0)).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
    await expect(new HackerNewsAdapter(http({ hits: stories.hits.slice(0, 2) })).fetchPage(source, 0)).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
    const chatter = Array.from({ length: 20 }, (_, index) => comment(100 + index, 20, 'New format without separators'));
    await expect(new HackerNewsAdapter(http(stories, { nbHits: 20, hits: chatter })).fetchPage(source, 0)).rejects.toMatchObject({ code: 'MALFORMED_PAYLOAD' });
    await expect(new HackerNewsAdapter(http({ nope: 1 })).fetchPage(source, 0)).rejects.toMatchObject({ code: 'MALFORMED_PAYLOAD' });
  });

  it('stops at a refusal instead of retrying or working around it', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response({}, 403));
    await expect(new HackerNewsAdapter({ fetch, sleep: async () => {} }).fetchPage(source, 0)).rejects.toMatchObject({ code: 'ACCESS_RESTRICTED' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('refuses other sources and pages before any request', async () => {
    const options = http();
    const adapter = new HackerNewsAdapter(options);
    await expect(adapter.fetchPage({ ...source, site: 'other' }, 0)).rejects.toMatchObject({ code: 'SOURCE_NOT_FOUND' });
    await expect(adapter.fetchPage({ ...source, provider: 'LEVER' }, 0)).rejects.toMatchObject({ code: 'SOURCE_MISMATCH' });
    await expect(adapter.fetchPage(source, 2)).rejects.toMatchObject({ code: 'PAGE_LIMIT' });
    expect(options.fetch).not.toHaveBeenCalled();
  });
});
