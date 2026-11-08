import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectAll } from '../../apps/ingest/src/collect-all.js';
import type { SourceConfig } from '../../packages/contracts/src/index.js';
import { FixtureAdapter } from '../../packages/core/src/index.js';
import type { Fixture, PostingAdapter } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const items = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `job-${index}`, text: `Engineer ${index}`, hostedUrl: `https://jobs.example.com/all/${index}`, categories: { location: 'London' } }));
// Replays fictional pages as if they were live responses, so no network is used.
function liveFake(source: SourceConfig, pages: Fixture['pages']): PostingAdapter {
  const fixture = new FixtureAdapter({ source, observedAt: new Date().toISOString(), pages });
  return { normalize: fixture.normalize, fetchPage: async (config, page) => { const result = await fixture.fetchPage(config, page); return { ...result, provenance: { ...result.provenance, mode: 'LIVE' } }; } };
}

describe('scheduled collection of every live employer source', () => {
  let db: Awaited<ReturnType<typeof testDatabase>>;
  let store: JobRepository;
  const healthy: SourceConfig = { provider: 'LEVER', region: 'global', site: 'fixture-all-healthy', employer: 'Alpha Fictional' };
  const broken: SourceConfig = { provider: 'LEVER', region: 'global', site: 'fixture-all-broken', employer: 'Beta Fictional' };
  const demo: SourceConfig = { provider: 'LEVER', region: 'global', site: 'fixture-all-demo', employer: 'Demo Fictional' };
  beforeAll(async () => {
    db = await testDatabase(); store = new JobRepository(db.pool);
    await store.upsertSource(healthy, 'LIVE');
    await store.upsertSource(broken, 'LIVE');
    await store.upsertSource(demo, 'LIVE', 'PROVIDER_DEMO');
  });
  afterAll(async () => { if (db) await db.close(); });

  it('collects employer sources only and continues past a failing source', async () => {
    const seen: string[] = [];
    const outcomes = await collectAll(store, (source) => {
      seen.push(source.site);
      return source.site === broken.site ? liveFake(source, [{ error: { code: 'SIMULATED_NETWORK_FAILURE', message: 'Offline' } }]) : liveFake(source, [{ items: items(12) }]);
    });
    expect(seen.sort()).toEqual([broken.site, healthy.site]);
    expect(outcomes.map((outcome) => [outcome.employer, outcome.status, outcome.warnings])).toEqual([
      ['Alpha Fictional', 'SUCCEEDED', []], ['Beta Fictional', 'FAILED', ['COLLECTION_FAILED']],
    ]);
  });

  it('flags a successful feed that shrank sharply, without changing postings', async () => {
    const outcomes = await collectAll(store, (source) => liveFake(source, [{ items: items(source.site === healthy.site ? 4 : 0) }]));
    expect(outcomes.find((outcome) => outcome.employer === 'Alpha Fictional')).toMatchObject({ status: 'SUCCEEDED', warnings: ['FEED_SHRANK:12->4'] });
    expect((await db.pool.query("SELECT count(*)::int AS n FROM job_postings WHERE external_status='PUBLISHED'")).rows[0].n).toBe(12);
  });
});
