import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, createTrial, JobRepository, loadEnvironment, migrate } from '../packages/database/dist/index.js';
import { FixtureAdapter, ingest, readFixture } from '../packages/core/dist/index.js';

loadEnvironment();
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) throw new Error('UI tests require a dedicated TEST_DATABASE_URL ending in _test');
const schema = `ui_${randomUUID().replaceAll('-', '')}`;
const admin = createPool(databaseUrl);
const pool = createPool(databaseUrl, schema);
// The Europe matches page reads a reviewed profile; the fictional example, marked reviewed, stands in for the private one.
const profileDirectory = await mkdtemp(join(tmpdir(), 'career-radar-ui-'));
const profilePath = join(profileDirectory, 'search-profile.json');
const profile = JSON.parse(await readFile('fixtures/profiles/example.json', 'utf8'));
await writeFile(profilePath, JSON.stringify({ ...profile, review: { status: 'REVIEWED', reviewedAt: '2026-12-01T00:00:00.000Z' } }));
try {
  await admin.query(`CREATE SCHEMA "${schema}"`);
  await migrate(pool, schema);
  const store = new JobRepository(pool);
  for (const path of ['baseline', 'changed', 'partial']) {
    const fixture = await readFixture(`fixtures/lever/${path}.json`);
    await ingest({ source: fixture.source, adapter: new FixtureAdapter(fixture), mode: 'FIXTURE', store });
  }
  const greenhouse = await readFixture('fixtures/greenhouse/baseline.json');
  await ingest({ source: greenhouse.source, adapter: new FixtureAdapter(greenhouse), mode: 'FIXTURE', store });
  await store.upsertSource({ provider: 'LEVER', region: 'eu', site: 'fixture-not-run', employer: 'Waiting Fictional Source' }, 'LIVE');
  const selected = (await pool.query('SELECT current_snapshot_id AS id,last_seen_at FROM job_postings ORDER BY id LIMIT 1')).rows[0];
  await createTrial(pool, { profileVersion: 'fictional', matcherVersion: 'fixture-v1', poolSize: 1, lastCollectedAt: selected.last_seen_at,
    items: [{ snapshotId: selected.id, baselineRank: 1, shortlistRank: 1, reasons: ['Fictional reason'], facts: {
      countries: ['GB'], locations: ['London'], workplace: 'HYBRID', postedAt: null, firstSeenAt: '2026-10-20T10:00:00.000Z',
      sponsorship: { result: 'OFFERED', evidence: ['We can sponsor visas.'] }, skills: ['PostgreSQL'], growth: [],
      pay: ['Salary: £1 - £2 (fictional)'], language: [] } }] });
  const url = new URL(databaseUrl);
  url.searchParams.set('options', `-c search_path=${schema},public`);
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)), 'test', ...process.argv.slice(2)], {
      stdio: 'inherit', env: {
        ...process.env, DATABASE_URL: url.toString(), API_PORT: '3101', PORT: '3100',
        CAREER_RADAR_API_ORIGIN: 'http://127.0.0.1:3101', CAREER_RADAR_UI_URL: 'http://127.0.0.1:3100',
        NEXT_TELEMETRY_DISABLED: '1', CAREER_RADAR_PROFILE: profilePath,
      },
    });
    child.on('error', reject);
    child.on('exit', (exitCode) => resolve(exitCode ?? 1));
  });
  process.exitCode = Number(code);
} finally {
  await rm(profileDirectory, { recursive: true, force: true });
  await pool.end();
  if (!/^ui_[a-f0-9]{32}$/.test(schema)) throw new Error('Invalid generated schema');
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
