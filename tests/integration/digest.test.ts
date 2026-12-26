import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { companyIdentity, HackerNewsAdapter, ingest, JobtechAdapter } from '../../packages/core/src/index.js';
import { createDigest, JobRepository, latestDigest, linkCompanies } from '../../packages/database/src/index.js';
import type { DigestRow } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const jobtech: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Fictional job service' };
const threads: SourceConfig = { provider: 'HACKERNEWS', region: 'global', site: 'who-is-hiring', employer: 'Fictional threads' };
const now = new Date('2026-12-26T12:00:00Z');
const versions = { profile: 'profile-test', rules: 'rules-test' };
const all = (rows: DigestRow[]) => { const postingIds = rows.filter((row) => row.current && !row.reported).map((row) => row.id); return { postingIds, content: `digest of ${postingIds.length}` }; };

describe('discovery digest storage', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  beforeAll(async () => { db = await testDatabase(); store = new JobRepository(db.pool); });
  afterAll(async () => { if (db) await db.close(); });
  const count = async (table: 'discovery_digests' | 'discovery_digest_items' | 'companies') => Number((await db.pool.query(`SELECT count(*) FROM ${table}`)).rows[0].count);
  const collectAds = (ids: number[], total = ids.length) => ingest({ source: jobtech, mode: 'LIVE', purpose: 'DISCOVERY', store, adapter: new JobtechAdapter({ sleep: async () => {},
    fetch: async (url) => new Response(JSON.stringify({ total: { value: total }, hits: new URL(String(url)).searchParams.get('offset') === '0' ? ids.map((id) => ({ id: String(id), headline: `Engineer ${id}`,
      webpage_url: `https://ads.example.com/${id}`, employer: { name: 'Harbor Fictional AB', organization_number: '5560000001', url: 'harborfictional.com' } })) : [] })) }) });
  const collectThreads = (posts: string[]) => ingest({ source: threads, mode: 'LIVE', purpose: 'DISCOVERY', store, adapter: new HackerNewsAdapter({ sleep: async () => {}, fetch: async (url) => {
    const tags = new URL(String(url)).searchParams.get('tags')!;
    if (tags.startsWith('story,')) return new Response(JSON.stringify({ hits: [20, 10].map((id) => ({ objectID: String(id), title: 'Ask HN: Who is hiring? (Fictional)' })) }));
    const hits = tags.endsWith('_20') ? posts.map((text, index) => ({ objectID: String(100 + index), parent_id: 20, comment_text: text, created_at: '2026-12-01T16:00:00Z' })) : [];
    return new Response(JSON.stringify({ nbHits: hits.length, hits }));
  } }) });

  it('joins a hiring post to the company known from an ad, and knows a company by its board', async () => {
    expect(await collectAds([1, 2])).toMatchObject({ status: 'SUCCEEDED' });
    const board = 'Quill Fictional | Berlin<p>https://jobs.ashbyhq.com/quill-fictional/1';
    expect(await collectThreads(['Harbor Fictional | Engineer | Stockholm | https://harborfictional.com', board, `${board} https://quillfictional.com`])).toMatchObject({ status: 'SUCCEEDED', counters: { created: 3 } });
    expect(await linkCompanies(db.pool, companyIdentity)).toEqual({ postings: 5, companiesCreated: 2, unidentified: 0, conflicts: 0 });
    expect((await db.pool.query('SELECT kind,value FROM company_identifiers ORDER BY 1,2')).rows).toEqual([
      { kind: 'BOARD', value: 'ashby:quill-fictional' }, { kind: 'DOMAIN', value: 'harborfictional.com' }, { kind: 'DOMAIN', value: 'quillfictional.com' }, { kind: 'ORG_NUMBER_SE', value: '5560000001' }]);
  });

  it('stores nothing when writing fails halfway, then reports everything on the next run', async () => {
    await expect(createDigest(db.pool, versions, now, () => { throw new Error('crash'); })).rejects.toThrow('crash');
    await db.pool.query(`CREATE FUNCTION fail_item() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'crash'; END $$`);
    await db.pool.query('CREATE TRIGGER fail_item BEFORE INSERT ON discovery_digest_items FOR EACH ROW EXECUTE FUNCTION fail_item()');
    await expect(createDigest(db.pool, versions, now, all)).rejects.toThrow('crash');
    expect([await count('discovery_digests'), await count('discovery_digest_items'), await latestDigest(db.pool)]).toEqual([0, 0, null]);
    await db.pool.query('DROP TRIGGER fail_item ON discovery_digest_items');
    const digest = await createDigest(db.pool, versions, now, all);
    expect(digest).toMatchObject({ content: 'digest of 5', createdAt: now });
    // The text survives a crash between storing it and writing the file.
    expect(await latestDigest(db.pool)).toEqual(digest);
  });

  it('reports each opening once, and only new ones afterwards', async () => {
    expect(await createDigest(db.pool, versions, now, all)).toBeNull();
    await collectAds([1, 2, 3]);
    await linkCompanies(db.pool, companyIdentity);
    expect(await createDigest(db.pool, versions, now, all)).toMatchObject({ content: 'digest of 1' });
    expect([await count('discovery_digests'), await count('discovery_digest_items')]).toEqual([2, 6]);
  });

  it('reports an opening once when two runs start together', async () => {
    await collectAds([1, 2, 3, 4]);
    const results = await Promise.all([createDigest(db.pool, versions, now, all), createDigest(db.pool, versions, now, all)]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('treats an ad as gone only after a complete collection, and passes on source status', async () => {
    const read = async () => {
      let seen: { current: number; sources: unknown[] } = { current: 0, sources: [] };
      await createDigest(db.pool, versions, now, (rows, _tracked, sources) => { seen = { current: rows.filter((row) => row.current).length, sources }; return null; });
      return seen;
    };
    expect(await collectAds([1], 4)).toMatchObject({ status: 'PARTIAL' });
    expect(await read()).toMatchObject({ current: 7, sources: [{ name: 'Fictional job service', status: 'PARTIAL' }, { name: 'Fictional threads', status: 'SUCCEEDED' }] });
    expect(await collectAds([1])).toMatchObject({ status: 'SUCCEEDED' });
    expect((await read()).current).toBe(4);
    expect((await db.pool.query("SELECT count(*) FROM job_postings WHERE external_status<>'PUBLISHED'")).rows[0].count).toBe('0');
  });

  it('keeps hiring threads out of the employer data in PostgreSQL', async () => {
    await expect(db.pool.query("UPDATE job_sources SET purpose='EMPLOYER' WHERE provider='HACKERNEWS'")).rejects.toMatchObject({ code: '23514' });
    expect(await store.liveSources('EMPLOYER')).toEqual([]);
  });
});
