import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { jobsResponseSchema, sourcesResponseSchema } from '../../packages/contracts/src/index.js';
import { FixtureAdapter, ingest, readFixture } from '../../packages/core/src/index.js';
import type { Fixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

describe('observation state and change recency (D027)', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let app: Awaited<ReturnType<typeof createApi>>;
  let sourceId: string;
  const replay = (fixture: Fixture) => ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store });
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    app = await createApi(db.pool);
  });
  afterAll(async () => { if (app) await app.close(); if (db) await db.close(); });
  const list = async (query = '') => jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}${query}`).expect(200)).body);
  const states = async () => Object.fromEntries((await list()).data.map((job) => [job.externalId, job.observation.state]));

  it('marks every posting seen after a complete successful collection', async () => {
    sourceId = (await replay(await readFixture('fixtures/lever/baseline.json'))).sourceId;
    expect(await states()).toEqual({ 'backend-001': 'SEEN_IN_LATEST_COMPLETE', 'platform-002': 'SEEN_IN_LATEST_COMPLETE', 'systems-003': 'SEEN_IN_LATEST_COMPLETE' });
    const job = (await list()).data[0]!;
    expect(job).toMatchObject({ revision: 1, contentChangedAt: job.firstSeenAt });
    expect(job.observation.latestCompleteCollectionAt).not.toBeNull();
  });

  it('marks postings absent from a later complete collection without closing them', async () => {
    expect(await replay(await readFixture('fixtures/lever/changed.json'))).toMatchObject({ status: 'SUCCEEDED', counters: { updated: 1 } });
    expect(await states()).toEqual({ 'backend-001': 'SEEN_IN_LATEST_COMPLETE', 'platform-002': 'NOT_SEEN_IN_LATEST_COMPLETE', 'systems-003': 'NOT_SEEN_IN_LATEST_COMPLETE' });
    expect((await list()).data.every((job) => job.externalStatus === 'PUBLISHED')).toBe(true);
    const updated = (await list()).data.find((job) => job.externalId === 'backend-001')!;
    expect(updated.revision).toBe(2);
    expect(Date.parse(updated.contentChangedAt)).toBeGreaterThan(Date.parse(updated.firstSeenAt));
  });

  it('lets a later partial run restore what it saw but never mark absence', async () => {
    expect(await replay(await readFixture('fixtures/lever/partial.json'))).toMatchObject({ status: 'PARTIAL' });
    expect(await states()).toEqual({ 'backend-001': 'SEEN_IN_LATEST_COMPLETE', 'platform-002': 'SEEN_IN_LATEST_COMPLETE', 'systems-003': 'NOT_SEEN_IN_LATEST_COMPLETE' });
    // The partial run did not include backend-001, yet it stays seen: only complete successful runs establish absence.
  });

  it('filters by listing state and reports not-seen counts per source', async () => {
    expect((await list('&listing=NOT_SEEN')).data.map((job) => job.externalId)).toEqual(['systems-003']);
    expect((await list('&listing=CURRENT')).pagination.total).toBe(2);
    expect((await list()).pagination.total).toBe(3);
    const sources = sourcesResponseSchema.parse((await request(app.getHttpServer()).get('/sources').expect(200)).body);
    expect(sources.data.find((source) => source.id === sourceId)).toMatchObject({ jobCount: 3, notSeenCount: 1 });
    expect((await request(app.getHttpServer()).get('/jobs?listing=CLOSED').expect(400)).body.error.code).toBe('INVALID_QUERY');
  });

  it('separates newly found and changed postings from reobserved ones', async () => {
    // Fixture observation times: baseline 2026-10-20, changed 2026-10-21, partial 2026-10-22.
    expect((await list('&firstSeenSince=2026-10-21T00:00:00Z')).pagination.total).toBe(0);
    const changed = (await list('&changedSince=2026-10-21T00:00:00Z')).data.map((job) => job.externalId).sort();
    expect(changed).toContain('backend-001');
    expect(changed).not.toContain('systems-003');
  });

  it('cannot judge absence for a source without a complete successful collection', async () => {
    const baseline = await readFixture('fixtures/lever/baseline.json');
    const fixture: Fixture = { ...baseline, source: { ...baseline.source, site: 'fixture-never-complete' }, pages: [baseline.pages[0]!, { error: { code: 'FIXTURE_PAGE_FAILURE', message: 'Offline' } }] };
    const other = (await replay(fixture)).sourceId;
    const jobs = jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${other}`).expect(200)).body);
    expect(jobs.data.map((job) => job.observation)).toEqual([
      { state: 'NO_COMPLETE_COLLECTION', latestCompleteCollectionAt: null }, { state: 'NO_COMPLETE_COLLECTION', latestCompleteCollectionAt: null },
    ]);
    expect((await request(app.getHttpServer()).get(`/jobs?source=${other}&listing=CURRENT`).expect(200)).body.pagination.total).toBe(2);
  });
});
