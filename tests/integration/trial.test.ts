import request from 'supertest';
import { expect, it } from 'vitest';
import type { PostingFacts } from '../../packages/contracts/src/index.js';
import { createApi } from '../../apps/api/src/app.js';
import { readFixture, FixtureAdapter, ingest } from '../../packages/core/src/index.js';
import { createTrial, JobRepository, recordTrialDecision, trialPool } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

it('freezes one resumable blind trial and records each judgement on the selected revision', async () => {
  const db = await testDatabase();
  const app = await createApi(db.pool);
  try {
    const store = new JobRepository(db.pool);
    const fixture = await readFixture('fixtures/lever/baseline.json');
    await ingest({source: fixture.source, mode: 'FIXTURE', adapter: new FixtureAdapter(fixture), store});
    expect(await trialPool(db.pool)).toEqual([]);
    const replay = new FixtureAdapter(fixture);
    const run = await ingest({ source: fixture.source, mode: 'LIVE', store, adapter: {
      normalize: replay.normalize,
      async fetchPage(source, page) {
        const batch = await replay.fetchPage(source,page);
        return { ...batch, provenance: { ...batch.provenance, mode: 'LIVE' } };
      },
    } });
    expect(run.status).toBe('SUCCEEDED');
    const current = await trialPool(db.pool);
    const light = await trialPool(db.pool, { light: true });
    expect(light.map(row => row.sourceId)).toEqual([run.sourceId, run.sourceId, run.sourceId]);
    expect(light.filter(row => row.countries.includes('IN') || row.indiaRemote === 'ELIGIBLE')).toHaveLength(1);
    const facts: PostingFacts = { countries: ['GB'], locations: ['London'], workplace: 'HYBRID', postedAt: null, firstSeenAt: '2026-10-20T10:00:00.000Z',
  sponsorship: { result: 'OFFERED', evidence: ['We can sponsor visas.'] }, skills: ['PostgreSQL'], growth: [], pay: ['Salary: £1 - £2 (fictional)'], language: [] };
    const items = current.slice(0,2).map((row,i) => ({ snapshotId: row.snapshotId, baselineRank: i+1, shortlistRank: 2-i, reasons: ['Fictional reason'],
      facts: i === 0 ? facts : null }));
    const input = {profileVersion:'fixture',matcherVersion:'v1',poolSize:current.length,lastCollectedAt:current[0]!.lastSeenAt,items};
    const trial = await createTrial(db.pool,input);
    expect(await createTrial(db.pool,input)).toEqual({id:trial.id,created:false});
    const api = request(app.getHttpServer());
    const read = async () => (await api.get('/trial').expect(200)).body.trial;
    expect((await read()).items[0]).toMatchObject({shortlistRank:null,baselineRank:null,reasons:[],facts:{workplace:'HYBRID',sponsorship:{result:'OFFERED'}}});
    expect((await read()).items[1].facts).toBeNull();
    const decide = (index: number, decision: string, seconds: number) =>
      api.put(`/trial/${trial.id}/${items[index]!.snapshotId}/${decision}/${seconds}`).set('X-Career-Radar-Review','1');
    await decide(0,'SAVE',2).set('Origin','https://example.test').expect(403);
    await decide(0,'SAVE',2).expect(200);
    await decide(0,'SAVE',10).expect(200);
    await decide(0,'DISMISS',2).expect(409);
    expect((await read()).items[0].seconds).toBe(2);
    await decide(1,'VERIFY',4).expect(200);
    expect(await read()).toMatchObject({complete:true,items:[{shortlistRank:2,decision:'SAVE'},{baselineRank:2,decision:'VERIFY'}]});
  } finally { await app.close(); await db.close(); }
});

it('replaces only a trial without decisions and then treats its postings as untrialled', async () => {
  const db = await testDatabase();
  try {
    const store = new JobRepository(db.pool);
    const fixture = await readFixture('fixtures/lever/baseline.json');
    const replay = new FixtureAdapter(fixture);
    await ingest({ source: fixture.source, mode: 'LIVE', store, adapter: {
      normalize: replay.normalize,
      async fetchPage(source, page) {
        const batch = await replay.fetchPage(source,page);
        return { ...batch, provenance: { ...batch.provenance, mode: 'LIVE' } };
      },
    } });
    const current = await trialPool(db.pool);
    expect(current.length).toBeGreaterThanOrEqual(3);
    expect(current[0]).toHaveProperty('postedAt');
    const input = (rows: typeof current) => ({ profileVersion: 'fixture', matcherVersion: 'v2', poolSize: current.length,
      lastCollectedAt: current[0]!.lastSeenAt, items: rows.map((row,i) => ({ snapshotId: row.snapshotId, baselineRank: i+1, shortlistRank: null, reasons: [] })) });
    const first = await createTrial(db.pool, input(current.slice(0,2)));
    expect((await trialPool(db.pool)).some(row => row.seenInTrial)).toBe(false);
    const second = await createTrial(db.pool, input(current.slice(0,3)), { replaceUnreviewed: true });
    expect(second.created).toBe(true);
    expect(second.id).not.toBe(first.id);
    expect((await db.pool.query('SELECT id FROM shortlist_trials')).rows).toEqual([{ id: second.id }]);
    expect(await recordTrialDecision(db.pool, first.id, current[0]!.snapshotId, 'SAVE', 1)).toBe(false);
    expect(await recordTrialDecision(db.pool, second.id, current[0]!.snapshotId, 'SAVE', 1)).toBe(true);
    // One recorded judgement keeps the trial: replacement resumes it instead.
    expect(await createTrial(db.pool, input(current.slice(1,2)), { replaceUnreviewed: true })).toEqual({ id: second.id, created: false });
    expect((await trialPool(db.pool)).filter(row => row.seenInTrial)).toHaveLength(3);
  } finally { await db.close(); }
});
