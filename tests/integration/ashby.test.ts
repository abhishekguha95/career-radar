import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { jobDetailResponseSchema, jobsResponseSchema, sourcesResponseSchema } from '../../packages/contracts/src/index.js';
import { AshbyAdapter, FixtureAdapter, ingest, readFixture } from '../../packages/core/src/index.js';
import type { Fixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

describe('Ashby persistence and read contracts', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let fixture: Fixture;
  let app: Awaited<ReturnType<typeof createApi>>;
  let sourceId: string;
  const replay = (value: Fixture) => ingest({ source: value.source, mode: 'FIXTURE', adapter: new FixtureAdapter(value), store });
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    fixture = await readFixture('fixtures/ashby/baseline.json');
    sourceId = (await replay(fixture)).sourceId;
    app = await createApi(db.pool);
  });
  afterAll(async () => { if (app) await app.close(); if (db) await db.close(); });

  it('repeats observations without duplicates and exposes structured workplace values', async () => {
    expect(await replay(fixture)).toMatchObject({ status: 'SUCCEEDED', complete: true, counters: { created: 0, unchanged: 3 } });
    const jobs = jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}`).expect(200)).body);
    expect(jobs.data).toHaveLength(3);
    expect(jobs.data.every((job) => job.source.provider === 'ASHBY' && job.postedAt === null && job.country === null)).toBe(true);
    expect(jobs.data.map((job) => job.workplace).sort()).toEqual(['HYBRID', 'ON_SITE', 'REMOTE']);
    const remote = jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}&workplace=REMOTE`).expect(200)).body);
    expect(remote.data.map((job) => job.externalId)).toEqual(['6f1c2a7e-0003-4f00-9a00-000000000003']);
  });

  it('preserves sponsorship and right-to-work passages as evidence without an eligibility verdict', async () => {
    const jobs = jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}`).expect(200)).body);
    const summary = jobs.data.find((job) => job.title === 'Senior Backend Engineer, Payments')!;
    const { data } = jobDetailResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs/${summary.id}`).expect(200)).body);
    expect(data.description).toContain('Visa sponsorship is available for this role.');
    expect(data.description).not.toContain('<p>');
    expect(data.eligibility?.result).toBe('UNKNOWN');
    expect(data.sourceUpdatedAt).toBe('2026-11-05T09:00:00.000Z');
    expect(data.provenance.currentSnapshot).toMatchObject({ mappingVersion: 'ashby-v1', raw: { compensation: { compensationTierSummary: 'GBP 80K - 95K' } } });
    const sources = sourcesResponseSchema.parse((await request(app.getHttpServer()).get('/sources').expect(200)).body);
    expect(sources.data.find((source) => source.id === sourceId)).toMatchObject({ provider: 'ASHBY', site: 'fixture.harbor', jobCount: 3, remoteCount: 1 });
    const policy = await db.pool.query('SELECT policy FROM job_sources WHERE id=$1', [sourceId]);
    expect(policy.rows[0].policy.documentationUrl).toBe('https://developers.ashbyhq.com/docs/public-job-posting-api');
  });

  it('enforces the Ashby global-only constraint in PostgreSQL', async () => {
    await expect(db.pool.query("UPDATE job_sources SET region='eu' WHERE id=$1", [sourceId])).rejects.toMatchObject({ code: '23514' });
  });

  it('keeps missing or unlisted jobs published after a later smaller response', async () => {
    const source = { ...fixture.source, site: 'fixture-unlisted-ashby' };
    const job = (id: string, isListed = true) => ({ id, title: `Engineer ${id}`, jobUrl: `https://jobs.example.com/${id}`, isListed });
    let payload: unknown = { jobs: [job('a'), job('b')] };
    const adapter = new AshbyAdapter({ fetch: async () => new Response(JSON.stringify(payload)), sleep: async () => {} });
    expect((await ingest({ source, mode: 'LIVE', adapter, store })).counters).toMatchObject({ created: 2 });
    payload = { jobs: [job('a'), job('b', false)] };
    const result = await ingest({ source, mode: 'LIVE', adapter, store });
    expect(result).toMatchObject({ status: 'SUCCEEDED', counters: { fetched: 1, unchanged: 1 } });
    expect((await db.pool.query("SELECT count(*) FROM job_postings WHERE source_id=$1 AND external_status='PUBLISHED'", [result.sourceId])).rows[0].count).toBe('2');
    payload = { jobs: [job('a'), job('a')] };
    expect(await ingest({ source, mode: 'LIVE', adapter, store })).toMatchObject({ status: 'PARTIAL', complete: false, errors: [{ code: 'INCOMPLETE_ENUMERATION' }] });
  });
});
