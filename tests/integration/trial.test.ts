import request from 'supertest';
import { expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { readFixture, FixtureAdapter, ingest } from '../../packages/core/src/index.js';
import { createTrial, JobRepository, trialPool } from '../../packages/database/src/index.js';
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
    const items = current.slice(0,2).map((row,i) => ({ snapshotId: row.snapshotId, baselineRank: i+1, shortlistRank: 2-i, reasons: ['Fictional reason'] }));
    const input = {profileVersion:'fixture',matcherVersion:'v1',poolSize:current.length,lastCollectedAt:current[0]!.lastSeenAt,items};
    const trial = await createTrial(db.pool,input);
    expect(await createTrial(db.pool,input)).toEqual({id:trial.id,created:false});
    const api = request(app.getHttpServer());
    const read = async () => (await api.get('/trial').expect(200)).body.trial;
    expect((await read()).items[0]).toMatchObject({shortlistRank:null,baselineRank:null,reasons:[]});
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
