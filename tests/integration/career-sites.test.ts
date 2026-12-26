import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { companyIdentity, ingest, JobtechAdapter, readCareerSites } from '../../packages/core/src/index.js';
import { CareerSiteRepository, createDigest, JobRepository, linkCompanies } from '../../packages/database/src/index.js';
import type { DigestSource } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

type Site = { status?: number; robots?: string; titles?: string[] };
const jobtech: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Fictional job service' };

describe('career sites', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let sites: CareerSiteRepository;
  let web: Record<string, Site> = {};
  let day = 1;
  beforeAll(async () => { db = await testDatabase(); store = new JobRepository(db.pool); sites = new CareerSiteRepository(db.pool); });
  afterAll(async () => { if (db) await db.close(); });

  const found = (host: string, employer: string, organizationNumber: string | null = null) => ({ host, employer, organizationNumber, adUrl: `https://ads.example.com/${host}` });
  const requested: string[] = [];
  const read = (signal?: AbortSignal) => readCareerSites({ sites, store, options: { sleep: async () => {}, now: () => new Date(Date.UTC(2027, 0, day)), ...(signal ? { signal } : {}), fetch: async (input) => {
    const url = new URL(String(input));
    requested.push(url.host);
    const site = web[url.host]!;
    if (site.status) return new Response('', { status: site.status });
    if (url.pathname === '/robots.txt') return new Response(site.robots ?? '');
    return new Response(JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: url.host.split('.')[0], items: (site.titles ?? []).map((title, index) => ({ id: `${index}`, title, url: `https://${url.host}/jobs/${1000000 + index}-x` })) }));
  } } });
  const sourceHosts = async () => (await db.pool.query<{ site: string; health: string }>("SELECT site,health FROM job_sources WHERE provider='TEAMTAILOR' ORDER BY site")).rows;
  const result = async (host: string) => (await db.pool.query('SELECT last_result,jobs,software_jobs FROM career_sites WHERE host=$1', [host])).rows[0];

  it('stores only sites with software jobs as sources, and skips consultancies and public bodies', async () => {
    // An ad whose text shows that the employer places people with clients.
    await ingest({ source: jobtech, mode: 'LIVE', purpose: 'DISCOVERY', store, adapter: new JobtechAdapter({ sleep: async () => {}, fetch: async () => new Response(JSON.stringify({ total: { value: 1 }, hits: [{ id: '1', headline: 'Engineer',
      webpage_url: 'https://ads.example.com/1', employer: { name: 'Lumen Fictional AB', organization_number: '5560000009' }, description: { text: 'Du jobbar som konsult hos våra kunder.' }, application_details: { url: 'https://lumen.teamtailor.com/jobs/1000001-x' } }] })) }) });
    web = { 'harbor.teamtailor.com': { titles: ['Backend Engineer', 'Sales Manager'] }, 'pine.teamtailor.com': { titles: ['Cook'] }, 'quill.teamtailor.com': { robots: 'User-agent: *\nDisallow: /' }, 'gone.teamtailor.com': { status: 404 } };
    expect(await sites.save([found('harbor.teamtailor.com', 'Harbor Fictional AB', '5560000001'), found('pine.teamtailor.com', 'Pine AB'), found('quill.teamtailor.com', 'Quill AB'), found('gone.teamtailor.com', 'Gone AB'),
      found('lumen.teamtailor.com', 'Lumen Fictional AB'), found('nordstaff.teamtailor.com', 'Nord Staffing AB'), found('town.teamtailor.com', 'Fictional Town', '2120000000')], 'JOB_AD', new Date())).toBe(7);
    expect(await read()).toMatchObject({ due: 7, skippedOtherEmployers: 3, read: 2, withSoftwareJobs: 1, created: 1, refused: ['quill.teamtailor.com'], notReached: 0 });
    expect(await sourceHosts()).toEqual([{ site: 'harbor.teamtailor.com', health: 'HEALTHY' }]);
    expect(new Set(requested)).toEqual(new Set(Object.keys(web)));
    expect([await result('harbor.teamtailor.com'), await result('quill.teamtailor.com'), await result('lumen.teamtailor.com')]).toEqual([
      { last_result: 'READ', jobs: 2, software_jobs: 1 }, { last_result: 'ROBOTS_DISALLOWED', jobs: null, software_jobs: null }, { last_result: null, jobs: null, software_jobs: null }]);
  });

  it('links the opening to the company known from the public ad', async () => {
    await linkCompanies(db.pool, companyIdentity);
    expect((await db.pool.query("SELECT kind,value,evidence_url FROM company_identifiers WHERE company_id=(SELECT company_id FROM company_identifiers WHERE value='5560000001') ORDER BY kind")).rows).toEqual([
      { kind: 'BOARD', value: 'teamtailor:harbor', evidence_url: 'https://ads.example.com/harbor.teamtailor.com' }, { kind: 'ORG_NUMBER_SE', value: '5560000001', evidence_url: 'https://ads.example.com/harbor.teamtailor.com' }]);
  });

  it('does not ask a site again on the same day', async () => {
    requested.length = 0;
    expect(await read()).toMatchObject({ due: 3, read: 0 });
    expect(requested).toEqual([]);
  });

  it('keeps postings when a followed site fails, and marks them only after a full read', async () => {
    const state = async () => { let current = -1; let line: DigestSource | undefined;
      await createDigest(db.pool, { profile: 'p', rules: 'r' }, new Date(), (rows, _tracked, sources) => { current = rows.filter((row) => row.current && row.record.provenance.mappingVersion === 'teamtailor-v1').length; line = sources.find((item) => item.detail); return null; });
      return { current, line: line?.detail }; };
    day = 3;
    web['harbor.teamtailor.com'] = { status: 404 };
    expect(await read()).toMatchObject({ failed: { SOURCE_NOT_FOUND: 2 } });
    expect(await sourceHosts()).toEqual([{ site: 'harbor.teamtailor.com', health: 'UNAVAILABLE' }]);
    expect(await state()).toEqual({ current: 1, line: '1 of 4 read, 1 refused, 2 could not be read' });
    day = 5;
    web['harbor.teamtailor.com'] = { titles: ['Sales Manager'] };
    expect(await read()).toMatchObject({ read: 2, withSoftwareJobs: 0 });
    expect((await state()).current).toBe(0);
    expect((await db.pool.query("SELECT count(*) FROM job_postings WHERE external_status<>'PUBLISHED'")).rows[0].count).toBe('0');
  });

  it('continues after a crash, and stops when the run is interrupted or the provider asks for fewer requests', async () => {
    day = 7;
    web['harbor.teamtailor.com'] = { titles: ['Backend Engineer', 'Platform Engineer'] };
    const crash = Object.create(sites) as CareerSiteRepository;
    crash.record = async () => { throw new Error('crash'); };
    await expect(readCareerSites({ sites: crash, store, options: { sleep: async () => {}, now: () => new Date(Date.UTC(2027, 0, day)), fetch: async () => new Response('', { status: 404 }) } })).rejects.toThrow('crash');
    expect(await read(AbortSignal.abort())).toMatchObject({ read: 0, notReached: 4 });
    expect(await read()).toMatchObject({ due: 7, created: 1, unchanged: 1 });
    // A passing problem is tried again on the same day.
    web['harbor.teamtailor.com'] = { status: 500 };
    day = 9;
    expect(await read()).toMatchObject({ failed: { HTTP_ERROR: 1, SOURCE_NOT_FOUND: 1 } });
    web['harbor.teamtailor.com'] = { titles: ['Backend Engineer', 'Platform Engineer'] };
    expect(await read()).toMatchObject({ read: 1, unchanged: 2, failed: {} });
    day = 11;
    await sites.save(Array.from({ length: 20 }, (_, index) => found(`busy${index}.teamtailor.com`, `Busy ${index} AB`)), 'JOB_AD', new Date());
    for (let index = 0; index < 20; index++) web[`busy${index}.teamtailor.com`] = { status: 429 };
    const run = await read();
    expect(run.refused.length).toBeGreaterThanOrEqual(3);
    expect(run.notReached).toBeGreaterThan(5);
  });

  it('keeps a site added by the owner, whatever its name, and accepts no personal number', async () => {
    expect(await sites.save([{ host: 'nordstaff.teamtailor.com', employer: 'Nord Staffing', organizationNumber: null, adUrl: null }], 'OWNER', new Date())).toBe(0);
    expect((await sites.due(new Date(Date.UTC(2028, 0, 1)))).find((site) => site.host === 'nordstaff.teamtailor.com')).toMatchObject({ foundBy: 'OWNER' });
    await expect(sites.save([found('person.teamtailor.com', 'Fictional Person', '8001010000')], 'JOB_AD', new Date())).rejects.toMatchObject({ code: '23514' });
    await expect(db.pool.query("UPDATE job_sources SET purpose='EMPLOYER' WHERE provider='TEAMTAILOR'")).rejects.toMatchObject({ code: '23514' });
  });
});
