import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { jobDetailResponseSchema, jobsResponseSchema } from '../../packages/contracts/src/index.js';
import { assessIndiaRemote, FixtureAdapter, ingest, readFixture } from '../../packages/core/src/index.js';
import type { Fixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

describe('Europe sponsorship assessments alongside India-remote signals', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  let fixture: Fixture;
  let app: Awaited<ReturnType<typeof createApi>>;
  let sourceId: string;
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    fixture = await readFixture('fixtures/ashby/baseline.json');
    // First collection predates the sponsorship context: only India-remote signals are stored.
    sourceId = (await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store, assess: assessIndiaRemote })).sourceId;
    app = await createApi(db.pool);
  });
  afterAll(async () => { if (app) await app.close(); if (db) await db.close(); });

  it('adds the new context to existing snapshots on reobservation without new versions', async () => {
    const count = async () => (await db.pool.query("SELECT context,count(*)::int AS n FROM eligibility_assessments GROUP BY context ORDER BY context")).rows;
    expect(await count()).toEqual([{ context: 'INDIA_REMOTE', n: 3 }]);
    expect(await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store })).toMatchObject({ counters: { unchanged: 3, created: 0, updated: 0 } });
    expect(await count()).toEqual([{ context: 'EUROPE_SPONSORSHIP', n: 3 }, { context: 'INDIA_REMOTE', n: 3 }]);
    expect((await db.pool.query('SELECT count(*)::int AS n FROM job_snapshots')).rows[0].n).toBe(3);
    await ingest({ source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store });
    expect(await count()).toEqual([{ context: 'EUROPE_SPONSORSHIP', n: 3 }, { context: 'INDIA_REMOTE', n: 3 }]);
  });

  it('returns each context separately with evidence and filters by sponsorship result', async () => {
    const list = async (query: string) => jobsResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs?source=${sourceId}${query}`).expect(200)).body);
    const offered = await list('&sponsorship=OFFERED');
    expect(offered.data.map((job) => job.title)).toEqual(['Senior Backend Engineer, Payments']);
    expect(offered.data[0]).toMatchObject({ eligibility: { context: 'INDIA_REMOTE', result: 'UNKNOWN' }, sponsorship: { context: 'EUROPE_SPONSORSHIP', result: 'OFFERED', reasonCodes: ['EXPLICIT_SPONSORSHIP_OFFERED'] } });
    expect((await list('&sponsorship=UNKNOWN')).pagination.total).toBe(2);
    expect((await list('&sponsorship=NOT_OFFERED')).pagination.total).toBe(0);
    const { data } = jobDetailResponseSchema.parse((await request(app.getHttpServer()).get(`/jobs/${offered.data[0]!.id}`).expect(200)).body);
    expect(data.sponsorship?.evidence.map((evidence) => evidence.text)).toEqual(['Visa sponsorship is available for this role.']);
    expect(data.description?.slice(data.sponsorship!.evidence[0]!.start, data.sponsorship!.evidence[0]!.end)).toBe('Visa sponsorship is available for this role.');
    expect((await request(app.getHttpServer()).get('/jobs?sponsorship=YES').expect(400)).body.error.code).toBe('INVALID_QUERY');
  });

  it('enforces each context result vocabulary in PostgreSQL', async () => {
    const snapshot = (await db.pool.query('SELECT current_snapshot_id AS id FROM job_postings LIMIT 1')).rows[0].id;
    const insert = (context: string, result: string) => db.pool.query(`INSERT INTO eligibility_assessments
      (snapshot_id,context,result,reason_codes,evidence,classifier_version,disclaimer,checked_at) VALUES ($1,$2,$3,'[]','[]','test-v0','test',now())`, [snapshot, context, result]);
    await expect(insert('EUROPE_SPONSORSHIP', 'ELIGIBLE')).rejects.toMatchObject({ code: '23514' });
    await expect(insert('INDIA_REMOTE', 'OFFERED')).rejects.toMatchObject({ code: '23514' });
    await expect(insert('OTHER', 'UNKNOWN')).rejects.toMatchObject({ code: '23514' });
  });
});
