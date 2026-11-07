import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { jobsResponseSchema, sourcesResponseSchema } from '../../packages/contracts/src/index.js';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { FixtureAdapter, ingest, LeverAdapter, readFixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const employer: SourceConfig = { provider: 'LEVER', region: 'global', site: 'fixture-real-employer', employer: 'Real Fictional Employer' };
const demo: SourceConfig = { provider: 'LEVER', region: 'global', site: 'fixture-provider-demo', employer: 'Provider Demo Fictional' };
const live = (id: string) => new LeverAdapter({ pageSize: 100, sleep: async () => {},
  fetch: async () => new Response(JSON.stringify([{ id, text: `Engineer ${id}`, hostedUrl: `https://jobs.example.com/${id}` }])) });

describe('source purpose separates real employer data from demonstrations', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let app: Awaited<ReturnType<typeof createApi>>;
  let sampleId: string;
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    const fixture = await readFixture('fixtures/lever/baseline.json');
    sampleId = (await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store })).sourceId;
    await ingest({ source: employer, mode: 'LIVE', adapter: live('real-1'), store });
    await ingest({ source: demo, mode: 'LIVE', adapter: live('demo-1'), store, purpose: 'PROVIDER_DEMO' });
    app = await createApi(db.pool);
  });
  afterAll(async () => { if (app) await app.close(); if (db) await db.close(); });

  it('filters jobs by dataset and exposes each source purpose', async () => {
    const get = async (query: string) => jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs${query}`).expect(200)).body);
    const real = await get('?dataset=REAL');
    expect(real.data.map((job) => [job.externalId, job.source.purpose])).toEqual([['real-1', 'EMPLOYER']]);
    const demos = await get('?dataset=DEMO&limit=100');
    expect(demos.pagination.total).toBe(4);
    expect(new Set(demos.data.map((job) => job.source.purpose))).toEqual(new Set(['SAMPLE', 'PROVIDER_DEMO']));
    expect((await get('')).pagination.total).toBe(5);
    expect((await get('?dataset=REAL&mode=FIXTURE')).pagination.total).toBe(0);
    expect((await request(app.getHttpServer()).get('/jobs?dataset=real').expect(400)).body.error.code).toBe('INVALID_QUERY');
  });

  it('scopes source counts to the same dataset as the job list', async () => {
    const get = async (query: string) => sourcesResponseSchema.parse((await request(app.getHttpServer()).get(`/sources${query}`).expect(200)).body);
    const real = await get('?dataset=REAL');
    expect(real.data.map((source) => [source.site, source.purpose, source.jobCount])).toEqual([['fixture-real-employer', 'EMPLOYER', 1]]);
    expect((await get('?dataset=DEMO')).data.reduce((sum, source) => sum + source.jobCount, 0)).toBe(4);
    expect((await get('')).data).toHaveLength(3);
    expect((await request(app.getHttpServer()).get('/sources?dataset=DEMO&extra=1').expect(400)).body.error.code).toBe('INVALID_QUERY');
  });

  it('never silently reclassifies a source, and keeps the stored purpose when omitted', async () => {
    await expect(store.upsertSource(employer, 'LIVE', 'PROVIDER_DEMO')).rejects.toMatchObject({ code: 'SOURCE_PURPOSE_MISMATCH' });
    await expect(ingest({ source: demo, mode: 'LIVE', adapter: live('demo-1'), store, purpose: 'EMPLOYER' })).rejects.toMatchObject({ code: 'SOURCE_PURPOSE_MISMATCH' });
    expect(await ingest({ source: demo, mode: 'LIVE', adapter: live('demo-1'), store })).toMatchObject({ status: 'SUCCEEDED', counters: { unchanged: 1 } });
    const rows = await db.pool.query('SELECT site,purpose FROM job_sources WHERE site=ANY($1) ORDER BY site', [[employer.site, demo.site]]);
    expect(rows.rows).toEqual([{ site: demo.site, purpose: 'PROVIDER_DEMO' }, { site: employer.site, purpose: 'EMPLOYER' }]);
  });

  it('keeps fixtures as sample data in runtime and PostgreSQL constraints', async () => {
    await expect(store.upsertSource({ ...employer, site: 'fixture-other' }, 'FIXTURE', 'EMPLOYER')).rejects.toMatchObject({ code: 'INVALID_SOURCE_PURPOSE' });
    await expect(db.pool.query("UPDATE job_sources SET purpose='EMPLOYER' WHERE id=$1", [sampleId])).rejects.toMatchObject({ code: '23514' });
    await expect(db.pool.query("UPDATE job_sources SET purpose='SAMPLE' WHERE site=$1", [employer.site])).rejects.toMatchObject({ code: '23514' });
    await expect(db.pool.query("UPDATE job_sources SET purpose='OTHER' WHERE site=$1", [demo.site])).rejects.toMatchObject({ code: '23514' });
  });
});
