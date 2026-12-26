import { describe, expect, it, vi } from 'vitest';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { careerSiteHost, careerSiteOf, companyIdentity, findCareerSites, FixtureAdapter, matchOpenings, normalizeTeamtailor, readFixture, robotsAllow, softwareTitle, TeamtailorAdapter } from '../../packages/core/src/index.js';

const host = 'careers.harborfictional.example';
const source: SourceConfig = { provider: 'TEAMTAILOR', region: 'global', site: host, employer: 'Harbor Fictional' };
const site = { host, organizationNumber: '5560000001', adUrl: 'https://ads.example.com/1' };
const item = (id: number, title = 'Backend Engineer') => ({ id: `job-${id}`, title, url: `https://${host}/jobs/${1000000 + id}-x`, _jobposting: {} });
const feed = (items: unknown[], next_url?: string) => JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: ' Harbor Fictional ', items, next_url });
// Teamtailor's own rules, as published on every career site.
const robots = 'User-Agent: aihitdata\nDisallow: /\n\nUser-Agent: *\nDisallow: /app/\nDisallow: /messages/\nDisallow: /jobs/internal/\n';

function open(reply: (url: URL) => Response | Promise<Response>, { target = 'EXT.teamtailor.com.', at = site } = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => reply(new URL(String(input))));
  const resolveCname = vi.fn(async () => { if (!target) throw Object.assign(new Error('no record'), { code: 'ENODATA' }); return [target]; });
  const adapter = new TeamtailorAdapter(at, { fetch, resolveCname, sleep: async () => {}, now: () => new Date('2026-12-27T06:00:00Z') });
  return { adapter, fetch, resolveCname, urls: () => fetch.mock.calls.map(([url]) => String(url)) };
}
const serve = (jobs: (url: URL) => string, rules = robots) => (url: URL) => new Response(url.pathname === '/robots.txt' ? rules : jobs(url));

describe('career site addresses', () => {
  it('accepts plain public host names only', () => {
    expect(['Careers.Harbor.example', 'https://harbor.teamtailor.com/jobs', 'harbor.na.teamtailor.com'].map(careerSiteHost)).toEqual(['careers.harbor.example', 'harbor.teamtailor.com', 'harbor.na.teamtailor.com']);
    for (const value of ['localhost', '127.0.0.1', '2130706433', '0x7f.1', '[::1]', 'https://harbor.example:8443/', 'https://user:pw@harbor.example/', 'ftp://harbor.example', 'file:///etc/passwd', 'app.teamtailor.com', 'www.teamtailor.com', '', 'a b.example']) expect(careerSiteHost(value), value).toBeNull();
  });

  it('suggests a site only from an address shaped like a Teamtailor job', () => {
    expect(careerSiteOf('https://jobs.harbor.example/jobs/8919218-engineer?promotion=1-x')).toBe('jobs.harbor.example');
    expect(careerSiteOf('https://harbor.teamtailor.com')).toBe('harbor.teamtailor.com');
    for (const value of ['https://harbor.example/careers', 'https://harbor.example/jobs/12', 'jobs.harbor.example/jobs/8919218-x', null, undefined]) expect(careerSiteOf(value)).toBeNull();
  });
});

describe('robots.txt', () => {
  it('follows the general rules, the longest match, and ignores other clients', () => {
    expect([robotsAllow(robots, '/jobs.json'), robotsAllow(robots, '/app/x'), robotsAllow('', '/jobs.json')]).toEqual([true, false, true]);
    for (const rules of ['User-agent: *\nDisallow: /', 'User-agent: other\nUser-agent: *\nDisallow: /jobs', 'user-agent: * # all\ndisallow: /*.json$ # feeds', 'User-agent: *\nAllow: /\nDisallow: /jobs.json']) expect(robotsAllow(rules, '/jobs.json'), rules).toBe(false);
    for (const rules of ['User-agent: *\nDisallow:', 'User-agent: *\nDisallow: /\nAllow: /jobs', 'User-agent: *\nDisallow: /jobs.json/x', 'User-agent: *\nDisallow: /a\n\nUser-agent: other\nDisallow: /']) expect(robotsAllow(rules, '/jobs.json'), rules).toBe(true);
  });
});

describe('Teamtailor adapter', () => {
  it('reads robots.txt, then every page, and keeps software jobs only', async () => {
    const { adapter, urls, fetch } = open(serve((url) => url.searchParams.get('page') === '2' ? feed([item(3), item(1)]) : feed([item(1), item(2, 'Sales Manager')], 'https://evil.example/steal')));
    expect(await adapter.open()).toMatchObject({ name: 'Harbor Fictional', jobs: 3, software: [{ id: 'job-1' }, { id: 'job-3' }] });
    const page = await adapter.fetchPage(source, 0);
    expect(page).toMatchObject({ hasMore: false, items: [{ _employer: { organization_number: '5560000001', ad_url: 'https://ads.example.com/1' } }, {}], provenance: { requestUrl: `https://${host}/jobs.json` } });
    // The feed's own "next" address is never requested, and nothing is read twice.
    expect(urls()).toEqual([`https://${host}/robots.txt`, `https://${host}/jobs.json`, `https://${host}/jobs.json?page=2&per_page=100`]);
    expect(fetch.mock.calls[1]![1]).toMatchObject({ redirect: 'error' });
    expect(new Headers(fetch.mock.calls[1]![1]!.headers).get('user-agent')).toBe('job-ad-reader/0.1');
  });

  it('sends nothing to a domain that DNS does not tie to Teamtailor', async () => {
    for (const options of [{ target: '' }, { target: 'evil.example' }, { target: 'next.teamtailor.com' }, { target: 'app.teamtailor.com' }, { target: 'ext.teamtailor.com.evil.example' }, { at: { ...site, host: '127.0.0.1' } }, { at: { ...site, host: 'harbor.example/../x' } }]) {
      const { adapter, fetch } = open(serve(() => feed([])), options);
      await expect(adapter.open()).rejects.toMatchObject({ code: 'NOT_TEAMTAILOR' });
      expect(fetch).not.toHaveBeenCalled();
    }
    await expect(open(serve(() => feed([])), { target: '2qeaq45cuq9mw.ext.teamtailor.com' }).adapter.open()).resolves.toMatchObject({ jobs: 0 });
    const known = open(serve(() => feed([])), { target: '', at: { ...site, host: 'harbor.teamtailor.com' } });
    await expect(known.adapter.open()).resolves.toMatchObject({ jobs: 0 });
    expect(known.resolveCname).not.toHaveBeenCalled();
  });

  it('tries a failed lookup again, and never takes it for an answer', async () => {
    const failure = Object.assign(new Error('timeout'), { code: 'ETIMEOUT' });
    const once = open(serve(() => feed([])));
    once.resolveCname.mockRejectedValueOnce(failure);
    await expect(once.adapter.open()).resolves.toMatchObject({ jobs: 0 });
    const always = open(serve(() => feed([])));
    always.resolveCname.mockRejectedValue(failure);
    await expect(always.adapter.open()).rejects.toMatchObject({ code: 'DNS_FAILED' });
    expect(always.fetch).not.toHaveBeenCalled();
  });

  it('says when a site has moved, and asks once', async () => {
    const moved = open(() => { throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') }); });
    await expect(moved.adapter.open()).rejects.toMatchObject({ code: 'REDIRECTED' });
    expect(moved.fetch).toHaveBeenCalledTimes(1);
  });

  it('does not read the feed when robots.txt disallows it or cannot be read', async () => {
    const refused = open(serve(() => feed([item(1)]), 'User-agent: *\nDisallow: /'));
    await expect(refused.adapter.open()).rejects.toMatchObject({ code: 'ROBOTS_DISALLOWED' });
    const broken = open(() => new Response('', { status: 503 }));
    await expect(broken.adapter.open()).rejects.toMatchObject({ code: 'HTTP_ERROR' });
    const forbidden = open(() => new Response('', { status: 403 }));
    await expect(forbidden.adapter.open()).rejects.toMatchObject({ code: 'ACCESS_RESTRICTED' });
    for (const { urls } of [refused, broken, forbidden]) expect(urls().some((url) => url.includes('jobs.json'))).toBe(false);
    await expect(open((url) => new Response(url.pathname === '/robots.txt' ? '' : feed([]), { status: url.pathname === '/robots.txt' ? 404 : 200 })).adapter.open()).resolves.toMatchObject({ jobs: 0 });
  });

  it('fails as a whole when a page is missing, malformed or repeated', async () => {
    const later = open((url) => url.searchParams.has('page') ? new Response('', { status: 500 }) : serve(() => feed([item(1)], 'more'))(url));
    await expect(later.adapter.fetchPage(source, 0)).rejects.toMatchObject({ code: 'HTTP_ERROR' });
    await expect(open(serve(() => '{"items":[]}')).adapter.open()).rejects.toMatchObject({ code: 'MALFORMED_PAYLOAD' });
    await expect(open(serve(() => '<html>')).adapter.open()).rejects.toMatchObject({ code: 'INVALID_JSON' });
    await expect(open(serve(() => feed([item(1)], 'more'))).adapter.open()).rejects.toMatchObject({ code: 'INCOMPLETE_ENUMERATION' });
    await expect(open(serve(() => feed([]))).adapter.fetchPage({ ...source, site: 'other.example' }, 0)).rejects.toMatchObject({ code: 'SOURCE_MISMATCH' });
  });

  it('maps places, remote jobs and dates, and stores no contact details', async () => {
    const fixture = await readFixture('fixtures/teamtailor/baseline.json');
    const adapter = new FixtureAdapter(fixture);
    const { items, provenance } = await adapter.fetchPage(fixture.source, 0);
    const [first, second, third] = items.map((raw) => adapter.normalize(raw, fixture.source, provenance));
    expect(first!.job).toMatchObject({ employer: 'Harbor Fictional', location: 'Stockholm, Sweden', country: 'SE', workplace: 'UNKNOWN', employmentType: 'FULL_TIME', postedAt: '2026-12-18T09:07:01.000Z' });
    expect(first!.raw).toMatchObject({ application_deadline: '2027-01-31T23:00:00.000Z', employer: { organization_number: '5560000001' } });
    expect(JSON.stringify(first)).not.toMatch(/anna|070-123|Fiktivgatan/);
    expect(second!.job).toMatchObject({ workplace: 'REMOTE', location: 'Sweden', country: null, employmentType: 'CONTRACT' });
    expect(third!.job).toMatchObject({ allLocations: ['Malmö, Sweden', 'Oslo, Norway'], country: null, description: null, postedAt: null });
    expect(companyIdentity(first!)).toMatchObject({ name: 'Harbor Fictional', orgNumber: '5560000001', evidenceUrl: 'https://ads.example.com/1' });
  });

  it('knows a company by its own domain or its Teamtailor name, and drops a personal number', () => {
    const provenance = { requestUrl: 'https://x.example', observedAt: '2026-12-27T06:00:00Z', mappingVersion: 'teamtailor-v1', mode: 'LIVE' as const, page: 0 };
    const of = (at: string, number?: string) => companyIdentity(normalizeTeamtailor({ ...item(1), _employer: { organization_number: number } }, { ...source, site: at }, provenance));
    expect(of('careers.harborfictional.com')).toMatchObject({ domain: 'harborfictional.com', board: null, orgNumber: null });
    expect(of('harbor.teamtailor.com', '8001010000')).toMatchObject({ domain: null, board: 'teamtailor:harbor', orgNumber: null });
  });

  it('matches a site opening to the public ad that links to it', () => {
    const opening = (id: string, url: string) => ({ id, title: 'Backend Engineer', employer: 'Harbor', companyId: null, urls: [url] });
    expect(matchOpenings(opening('a', `https://${host}/jobs/1000001-backend`), opening('b', `https://${host}/jobs/1000001-backend?promotion=2353173-arbetsformedlingen`))).toBe('SAME');
  });
});

describe('software titles', () => {
  it('keeps software jobs in English and Swedish, and leaves other trades out', () => {
    for (const title of ['Systemutvecklare', 'Backendutvecklare', '.NET-utvecklare', 'Senior Engineer', 'Utvecklare', 'Site Reliability Engineer', 'Senior Plattformsingenjör', 'Data Engineer', 'Member of Technical Staff', 'Mjukvaruutvecklare med affärsfokus', 'Salesforce Platform Engineer']) expect(softwareTitle(title), title).toBe(true);
    for (const title of ['CNC Programmerare', 'PLC-programmerare', 'Affärsutvecklare AI', 'Business Developer Cloud', 'Sales Engineer Cloud', 'Byggingenjör', 'Produktutvecklare', 'Account Manager', 'Mechanical Systems Engineer', 'Data Entry Clerk']) expect(softwareTitle(title), title).toBe(false);
  });
});

describe('career site search', () => {
  const ad = (id: number, name: string, url: string | null, number = '5560000001') => ({ id: String(id), webpage_url: `https://ads.example.com/${id}`, employer: { name, organization_number: number }, application_details: { url } });
  const search = (fields: object[], regions: object[], page: (params: URLSearchParams) => Response, total = 5) => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const params = new URL(String(input)).searchParams;
      if (!params.has('stats')) return page(params);
      // The live service answers 400 above 30.
      if (Number(params.get('stats.limit')) > 30) return new Response('', { status: 400 });
      return new Response(JSON.stringify({ total: { value: total }, stats: [{ values: params.get('stats') === 'region' ? regions : fields }] }));
    });
    return { fetch, run: findCareerSites({ fetch, sleep: async () => {} }) };
  };

  it('splits a large field by region, and keeps one record for each site', async () => {
    const { fetch, run } = search([{ concept_id: 'big', count: 2300 }, { concept_id: 'small', count: 150 }], [{ concept_id: 'north', count: 1 }], (params) => new Response(JSON.stringify({ hits:
      params.get('occupation-field') === 'big' ? [ad(1, 'Group Holding AB', 'https://jobs.harborfictional.com/jobs/1000001-x', '5560000009')]
        : params.get('offset') === '0' ? [ad(2, 'Harbor Fictional AB', 'https://jobs.harborfictional.com/jobs/1000002-x'), ad(3, 'Quill AB', 'https://quill.teamtailor.com'), ad(4, 'No Site AB', null)] : [ad(5, 'Fictional Person', 'https://quill.teamtailor.com', '8001010000')] })));
    const result = await run;
    expect(result).toMatchObject({ listed: 5, read: 5, failedPages: 0, complete: true });
    // The number is trusted only from an employer whose name the site carries.
    expect(result.sites.sort((a, b) => a.host < b.host ? -1 : 1)).toEqual([
      { host: 'jobs.harborfictional.com', employer: 'Harbor Fictional AB', organizationNumber: '5560000001', adUrl: 'https://ads.example.com/2' },
      { host: 'quill.teamtailor.com', employer: 'Quill AB', organizationNumber: '5560000001', adUrl: 'https://ads.example.com/3' }]);
    const pages = fetch.mock.calls.filter(([url]) => !String(url).includes('stats'));
    expect(pages.map(([url]) => new URL(String(url)).searchParams.get('region'))).toEqual(['north', null, null]);
    expect(new Headers(pages[0]![1]!.headers).get('x-fields')).not.toMatch(/description|email|contact/);
  });

  it('gives up after repeated failures and says so', async () => {
    const { fetch, run } = search([{ concept_id: 'small', count: 2000 }], [], () => new Response('', { status: 400 }));
    expect(await run).toMatchObject({ read: 0, complete: false, sites: [] });
    expect(fetch.mock.calls.length).toBeLessThan(15);
  });

  it('says so when the statistics hide ads, and reads a repeated field once', async () => {
    const { fetch, run } = search([{ concept_id: 'small', count: 1 }, { concept_id: 'small', count: 1 }], [], () => new Response(JSON.stringify({ hits: [ad(1, 'Quill AB', 'https://quill.teamtailor.com')] })), 2);
    expect(await run).toMatchObject({ listed: 2, read: 1, failedPages: 0, complete: false, sites: [{ host: 'quill.teamtailor.com' }] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
