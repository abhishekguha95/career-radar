import { describe, expect, it } from 'vitest';
import { applicationPage, companyDomain, companyIdentity, domainMatchesName, FixtureAdapter, matchOpenings, readFixture, repeatedOpenings, swedishOrgNumber } from '../../packages/core/src/index.js';
import type { Opening } from '../../packages/core/src/index.js';

const opening = (changes: Partial<Opening> = {}): Opening => ({ id: 'a', title: 'Backend Engineer', employer: 'Harbor Fictional AB', companyId: null, urls: [], ...changes });
const page = 'https://jobs.example.com/harbor/1001-backend-engineer';

describe('company identity', () => {
  it('reduces an address to its registrable domain and ignores shared hosts', () => {
    expect(companyDomain('https://careers.harbor.co.uk/jobs')).toBe('harbor.co.uk');
    expect(companyDomain('https://harbor.github.io')).toBe('harbor.github.io');
    for (const url of ['https://harbor.teamtailor.com', 'https://jobs.lever.co/harbor', 'https://www.linkedin.com/company/harbor', 'http://127.0.0.1', null]) expect(companyDomain(url)).toBeNull();
  });

  it('keeps legal entities and drops personal identity numbers', () => {
    expect(swedishOrgNumber('556000-0001')).toBe('5560000001');
    for (const value of ['8001010000', '800101-0000', '19800101-0000', '55600', '', null]) expect(swedishOrgNumber(value)).toBeNull();
  });

  it('accepts a domain as the employer\'s own only when the name supports it', () => {
    expect(domainMatchesName('harborbank.se', 'Harbor Bank AB')).toBe(true);
    expect(domainMatchesName('goteborgfiktiv.se', 'Göteborg Fiktiv AB')).toBe(true);
    expect(domainMatchesName('nft.se', 'Northwind Fictional Tools AB')).toBe(true);
    expect(domainMatchesName('clientcompany.se', 'Harbor Recruitment AB')).toBe(false);
    expect(domainMatchesName('swedenconsulting.se', 'Harbor Consulting Sweden AB')).toBe(false);
  });

  it('identifies fixture employers, and none for an ad with neither number nor domain', async () => {
    const fixture = await readFixture('fixtures/jobtech/baseline.json');
    const adapter = new FixtureAdapter(fixture);
    const { items, provenance } = await adapter.fetchPage(fixture.source, 0);
    expect(items.map((item) => companyIdentity(adapter.normalize(item, fixture.source, provenance))).map((item) => item && [item.orgNumber, item.domain, item.unconfirmedDomain]))
      .toEqual([['5560000001', 'harborfictional.se', null], ['5560000001', null, null], ['5560000002', null, null], null]);
  });
});

describe('repeated openings', () => {
  it('compares application pages without tracking parameters, and ignores general pages', () => {
    expect(applicationPage(`${page}/apply?utm_source=board&gh_src=x`)).toBe('jobs.example.com/harbor/1001-backend-engineer');
    expect(applicationPage('https://www.jobs.example.com/?adid=abcdefghijklmnop')).toBe('jobs.example.com?adid=abcdefghijklmnop');
    for (const url of ['https://harbor.example.com', 'https://harbor.example.com/careers#open-roles', 'https://harbor.example.com/se/lediga-tjanster/', 'nonsense', null]) expect(applicationPage(url)).toBeNull();
  });

  it('calls two postings the same only with the same page and title', () => {
    expect(matchOpenings(opening({ urls: [page] }), opening({ urls: [`${page}?utm_source=x`], title: 'BACKEND engineer' }))).toBe('SAME');
    expect(matchOpenings(opening({ urls: [page] }), opening({ urls: [page], title: 'iOS Developer' }))).toBe('POSSIBLE');
  });

  it('only flags the same title at the same or a similarly named employer', () => {
    expect(matchOpenings(opening({ employer: 'Harbor' }), opening({ employer: 'Harbor Bank AB' }))).toBe('POSSIBLE');
    expect(matchOpenings(opening({ employer: 'Harbor' }), opening({ employer: 'Harbormaster AB' }))).toBeNull();
    expect(matchOpenings(opening({ companyId: '1' }), opening({ companyId: '2' }))).toBeNull();
    expect(matchOpenings(opening(), opening({ title: 'Platform Engineer' }))).toBeNull();
  });

  it('counts each discovery opening once, preferring the employer feed\'s copy', () => {
    const row = (id: string, discovery: boolean, changes: Partial<Opening> = {}) => ({ ...opening({ id, urls: [`https://ads.example.com/${id}`], ...changes }), discovery });
    expect(repeatedOpenings([
      row('1', true, { urls: ['https://ads.example.com/1', page] }), row('2', false, { urls: [page] }), row('3', true, { urls: ['https://ads.example.com/3', page] }),
      row('4', true), row('5', true, { title: 'Data Engineer' }), row('6', true, { title: 'Data Engineer' }), row('7', true, { title: 'Unique Role' }),
    ])).toEqual({ trackedSame: 2, trackedPossible: 1, adSame: 0, adPossible: 1 });
  });
});
