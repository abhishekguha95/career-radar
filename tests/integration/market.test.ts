import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { jobsResponseSchema } from '../../packages/contracts/src/index.js';
import { assessAll, assessIndiaRemote, FixtureAdapter, ingest } from '../../packages/core/src/index.js';
import type { Fixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const posting = (id: string, location: string, allLocations: string[] = [location]) => ({
  id, text: `Engineer ${id}`, categories: { location, allLocations }, hostedUrl: `https://jobs.example.com/market/${id}`,
});
const fixture: Fixture = {
  source: { provider: 'LEVER', region: 'global', site: 'fixture-market', employer: 'Market Fictional Co' },
  observedAt: '2026-11-08T00:00:00.000Z',
  pages: [{ items: [
    posting('india', 'Bengaluru'), posting('europe', 'Berlin, Germany'), posting('both', 'London', ['London', 'Pune']),
    posting('other', 'Toronto'), posting('unknown', 'Worldwide'),
  ] }],
};

describe('location market assessments', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let app: Awaited<ReturnType<typeof createApi>>;
  let sourceId: string;
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    // Collected before the market context existed: only India-remote assessments are stored.
    sourceId = (await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store, assess: assessIndiaRemote })).sourceId;
    app = await createApi(db.pool);
  });
  afterAll(async () => { if (app) await app.close(); if (db) await db.close(); });
  const list = async (query: string) => jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}${query}`).expect(200)).body);
  const titles = async (query: string) => (await list(query)).data.map((job) => job.externalId).sort();

  it('treats postings without a market assessment as unknown', async () => {
    expect(await titles('&market=UNKNOWN')).toEqual(['both', 'europe', 'india', 'other', 'unknown']);
    expect((await list('&market=INDIA')).pagination.total).toBe(0);
  });

  it('reassesses current snapshots offline without new versions and is idempotent', async () => {
    expect(await store.reassessCurrent(assessAll)).toEqual({ snapshots: 5, added: 10 });
    expect(await store.reassessCurrent(assessAll)).toEqual({ snapshots: 5, added: 0 });
    expect((await db.pool.query('SELECT count(*)::int AS n FROM job_snapshots')).rows[0].n).toBe(5);
    expect((await db.pool.query("SELECT count(*)::int AS n FROM eligibility_assessments WHERE context='INDIA_REMOTE'")).rows[0].n).toBe(5);
  });

  it('filters by market, counting a multi-country posting in each market', async () => {
    expect(await titles('&market=INDIA')).toEqual(['both', 'india']);
    expect(await titles('&market=EUROPE')).toEqual(['both', 'europe']);
    expect(await titles('&market=OTHER')).toEqual(['other']);
    expect(await titles('&market=UNKNOWN')).toEqual(['unknown']);
    expect(await titles('&market=INDIA&dataset=DEMO')).toEqual(['both', 'india']);
    const both = (await list('&market=INDIA')).data.find((job) => job.externalId === 'both')!;
    expect(both.market).toMatchObject({ context: 'LOCATION_MARKET', markets: ['INDIA', 'EUROPE'], countries: ['GB', 'IN'], classifierVersion: 'location-market-v2' });
    expect(both.market?.evidence).toContainEqual({ field: 'allLocations', text: 'Pune', country: 'IN', market: 'INDIA' });
    expect((await request(app.getHttpServer()).get('/jobs?market=ABROAD').expect(400)).body.error.code).toBe('INVALID_QUERY');
  });

  it('uses the active version for display and filtering when another version was checked later', async () => {
    await db.pool.query(`INSERT INTO location_market_assessments
      (snapshot_id,markets,countries,reason_codes,evidence,classifier_version,disclaimer,checked_at)
      SELECT current_snapshot_id,ARRAY['OTHER'],ARRAY['US'],'[]','[]','experimental-v99','unused',now() + interval '1 year'
      FROM job_postings WHERE external_id='india'`);
    expect(await titles('&market=INDIA')).toContain('india');
    expect(await titles('&market=OTHER')).not.toContain('india');
    expect((await list('')).data.find(job => job.externalId === 'india')?.market?.classifierVersion).toBe('location-market-v2');
  });

  it('enforces the market vocabulary and country codes in PostgreSQL', async () => {
    const snapshot = (await db.pool.query('SELECT current_snapshot_id AS id FROM job_postings LIMIT 1')).rows[0].id;
    const insert = (markets: string[], countries: string[], version: string) => db.pool.query(`INSERT INTO location_market_assessments
      (snapshot_id,markets,countries,reason_codes,evidence,classifier_version,disclaimer,checked_at) VALUES ($1,$2,$3,'[]','[]',$4,'test',now())`, [snapshot, markets, countries, version]);
    await expect(insert(['ABROAD'], [], 'test-v1')).rejects.toMatchObject({ code: '23514' });
    await expect(insert(['INDIA'], ['india'], 'test-v2')).rejects.toMatchObject({ code: '23514' });
    await expect(insert(['INDIA'], ['IN', 'G'], 'test-v3')).rejects.toMatchObject({ code: '23514' });
    await expect(insert([], [], 'test-v4')).resolves.toBeDefined();
  });
});
