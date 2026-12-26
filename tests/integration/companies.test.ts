import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { companyIdentity, FixtureAdapter, ingest, JobtechAdapter, readFixture } from '../../packages/core/src/index.js';
import { JobRepository, JobsReader, linkCompanies, openings } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const source: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Swedish Public Employment Service' };
const ad = (id: number, name: string, organization_number: string | null, url: string | null, headline = `Engineer ${id}`) => ({
  id: String(id), headline, webpage_url: `https://ads.example.com/${id}`, employer: { name, organization_number, url }, publication_date: '2026-12-20T10:20:10' });
type Ad = ReturnType<typeof ad>;

describe('company discovery', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  beforeAll(async () => { db = await testDatabase(); store = new JobRepository(db.pool); });
  afterAll(async () => { if (db) await db.close(); });
  const collect = (ads: Ad[], total = ads.length) => ingest({ source, mode: 'LIVE', purpose: 'DISCOVERY', store,
    adapter: new JobtechAdapter({ sleep: async () => {}, fetch: async (url) => new Response(JSON.stringify({ total: { value: total }, hits: new URL(String(url)).searchParams.get('offset') === '0' ? ads : [] })) }) });
  const companyOf = async (id: number) => (await db.pool.query<{ company_id: string; name: string; conflict: string | null }>(`SELECT l.company_id,c.name,l.conflict FROM company_postings l
    JOIN companies c ON c.id=l.company_id JOIN job_postings p ON p.id=l.posting_id WHERE p.external_id=$1`, [String(id)])).rows[0];
  const count = async (table: 'companies' | 'company_identifiers' | 'company_postings') => Number((await db.pool.query(`SELECT count(*) FROM ${table}`)).rows[0].count);

  const base = [
    ad(1, 'Harbor Fictional AB', '5560000001', null), ad(2, 'Harbor Fictional AB', '5560000001', 'www.harborfictional.se'),
    // A second legal entity on the same domain joins the first company.
    ad(3, 'Harbor Fictional Malmö AB', '5560000003', 'https://jobs.harborfictional.se/x'),
    // The same name without a shared identifier stays separate.
    ad(4, 'Twin Fictional AB', '5560000004', null), ad(5, 'Twin Fictional AB', '5560000005', null),
    // A recruiter listing its client's site.
    ad(6, 'Quill Recruitment AB', '5560000006', 'https://harborfictional.se'),
    // A sole trader: the number is personal, and there is no domain.
    ad(7, 'Fictional Person', '8001010000', null),
  ];

  it('links ads by organisation number or domain, never by name', async () => {
    expect(await collect(base)).toMatchObject({ status: 'SUCCEEDED', counters: { created: 7 } });
    expect(await linkCompanies(db.pool, companyIdentity)).toEqual({ postings: 6, companiesCreated: 4, unidentified: 1, conflicts: 1 });
    const [first, second, third, fourth, fifth, sixth] = await Promise.all([1, 2, 3, 4, 5, 6].map(companyOf));
    expect(new Set([first!.company_id, second!.company_id, third!.company_id]).size).toBe(1);
    expect(fourth!.company_id).not.toBe(fifth!.company_id);
    expect(sixth).toMatchObject({ name: 'Quill Recruitment AB', conflict: 'DOMAIN_UNCONFIRMED' });
    expect(await companyOf(7)).toBeUndefined();
    const stored = await db.pool.query("SELECT count(*) FROM job_snapshots WHERE raw::text LIKE '%8001010000%'");
    expect(stored.rows[0].count).toBe('0');
    expect((await db.pool.query("SELECT evidence_url FROM company_identifiers WHERE value='harborfictional.se'")).rows).toEqual([{ evidence_url: 'https://ads.example.com/2' }]);
  });

  it('changes nothing when repeated', async () => {
    const before = [await count('companies'), await count('company_identifiers'), await count('company_postings')];
    expect(await collect(base)).toMatchObject({ counters: { created: 0, unchanged: 7 } });
    expect(await linkCompanies(db.pool, companyIdentity)).toMatchObject({ postings: 0, companiesCreated: 0 });
    expect([await count('companies'), await count('company_identifiers'), await count('company_postings')]).toEqual(before);
  });

  it('leaves nothing behind after a crash, and completes on the next run', async () => {
    await collect([...base, ad(8, 'Lumen Fictional AB', '5560000008', 'lumenworks.se'), ad(9, 'Pine Fictional AB', '5560000009', null)]);
    const before = await count('companies');
    let calls = 0;
    await expect(linkCompanies(db.pool, (record) => { if (++calls === 2) throw new Error('crash'); return companyIdentity(record); })).rejects.toThrow('crash');
    await db.pool.query(`CREATE FUNCTION fail_link() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF (SELECT count(*) FROM companies)>${before + 1} THEN RAISE EXCEPTION 'crash'; END IF; RETURN NEW; END $$`);
    await db.pool.query('CREATE TRIGGER fail_link BEFORE INSERT ON company_postings FOR EACH ROW EXECUTE FUNCTION fail_link()');
    await expect(linkCompanies(db.pool, companyIdentity)).rejects.toThrow('crash');
    expect(await count('companies')).toBe(before);
    await db.pool.query('DROP TRIGGER fail_link ON company_postings');
    expect(await linkCompanies(db.pool, companyIdentity)).toMatchObject({ postings: 2, companiesCreated: 2 });
  });

  it('flags a domain held by another known company instead of merging the two', async () => {
    const before = await count('companies');
    await collect([...base, ad(10, 'Pine Fictional AB', '5560000009', 'https://lumenworks.se/pine')]);
    await linkCompanies(db.pool, companyIdentity);
    expect(await companyOf(10)).toMatchObject({ name: 'Pine Fictional AB', conflict: 'DOMAIN_UNCONFIRMED' });
    await collect([...base, ad(11, 'Pine Lumenworks AB', '5560000009', 'https://lumenworks.se/pine')]);
    await linkCompanies(db.pool, companyIdentity);
    expect(await companyOf(11)).toMatchObject({ name: 'Pine Fictional AB', conflict: 'DOMAIN_OF_ANOTHER_COMPANY' });
    expect(await count('companies')).toBe(before);
  });

  it('serializes concurrent linking', async () => {
    await collect([...base, ad(12, 'Aspen Fictional AB', '5560000012', 'aspenfictional.se')]);
    const results = await Promise.all([linkCompanies(db.pool, companyIdentity), linkCompanies(db.pool, companyIdentity)]);
    expect(results.map((result) => result.companiesCreated).sort()).toEqual([0, 1]);
  });

  it('keeps ads when a run is incomplete, and never closes missing ones', async () => {
    expect(await collect([ad(13, 'Cedar Fictional AB', '5560000013', null)], 5)).toMatchObject({ status: 'PARTIAL', complete: false });
    expect(await linkCompanies(db.pool, companyIdentity)).toMatchObject({ postings: 1, companiesCreated: 1 });
    expect((await db.pool.query("SELECT count(*) FROM job_postings WHERE external_status='PUBLISHED'")).rows[0].count).toBe('13');
  });

  it('stays out of the employer and demo datasets', async () => {
    const reader = new JobsReader(db.pool);
    expect((await reader.sources({ dataset: 'REAL' })).data).toEqual([]);
    expect((await reader.sources({ dataset: 'DEMO' })).data).toEqual([]);
    expect((await reader.sources()).data).toMatchObject([{ provider: 'JOBTECH', purpose: 'DISCOVERY', jobCount: 13 }]);
    expect(await store.liveSources('EMPLOYER')).toEqual([]);
    expect((await openings(db.pool)).every((row) => row.discovery)).toBe(true);
  });

  it('enforces source purpose and personal-number rules in PostgreSQL', async () => {
    await expect(db.pool.query("UPDATE job_sources SET purpose='EMPLOYER' WHERE provider='JOBTECH'")).rejects.toMatchObject({ code: '23514' });
    await expect(db.pool.query(`INSERT INTO company_identifiers (kind,value,company_id,evidence_url,first_seen_at)
      SELECT 'ORG_NUMBER_SE','8001010000',id,'https://ads.example.com/7',now() FROM companies LIMIT 1`)).rejects.toMatchObject({ code: '23514' });
    const fixture = await readFixture('fixtures/jobtech/baseline.json');
    expect(await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store })).toMatchObject({ status: 'SUCCEEDED', counters: { created: 4 } });
    expect(await linkCompanies(db.pool, companyIdentity)).toMatchObject({ postings: 0 });
  });
});
