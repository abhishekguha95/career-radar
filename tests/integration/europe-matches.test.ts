import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { FixtureAdapter, ingest, readFixture } from '../../packages/core/src/index.js';
import { createTrial, JobRepository, recordTrialDecision, storeRegisterSnapshot } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

// A fictional reviewed profile whose Europe destination and target role match the Greenhouse fixture's Stockholm posting.
async function writeProfile(directory: string, review: 'REVIEWED' | 'DRAFT') {
  const profile = JSON.parse(await readFile('fixtures/profiles/example.json', 'utf8'));
  profile.review = review === 'REVIEWED' ? { status: 'REVIEWED', reviewedAt: '2026-12-01T00:00:00.000Z' } : profile.review;
  profile.sharedSearch.targetRoles = ['Backend Engineer', 'Platform Engineer'];
  profile.tracks.europeRelocation.countryPriorityTiers = [['DK'], ['DE'], ['SE']];
  const path = join(directory, `${review}.json`);
  await writeFile(path, JSON.stringify(profile));
  return path;
}

it('lists eligible Europe roles with facts and keeps an append-only review per posting', async () => {
  const db = await testDatabase();
  const app = await createApi(db.pool);
  const directory = await mkdtemp(join(tmpdir(), 'career-radar-profile-'));
  const previous = process.env.CAREER_RADAR_PROFILE;
  const previousMapping = process.env.CAREER_RADAR_SPONSOR_MAPPING;
  try {
    const store = new JobRepository(db.pool);
    const fixture = await readFixture('fixtures/greenhouse/baseline.json');
    const replay = new FixtureAdapter(fixture);
    await ingest({ source: fixture.source, mode: 'LIVE', store, adapter: {
      normalize: replay.normalize,
      async fetchPage(source, page) {
        const batch = await replay.fetchPage(source, page);
        return { ...batch, provenance: { ...batch.provenance, mode: 'LIVE' } };
      },
    } });
    const api = request(app.getHttpServer());
    const list = async () => (await api.get('/matches/europe').expect(200)).body;

    process.env.CAREER_RADAR_PROFILE = join(directory, 'absent.json');
    expect(await list()).toMatchObject({ profile: 'MISSING', matches: [] });
    process.env.CAREER_RADAR_PROFILE = await writeProfile(directory, 'DRAFT');
    expect(await list()).toMatchObject({ profile: 'UNREVIEWED', matches: [] });
    process.env.CAREER_RADAR_PROFILE = await writeProfile(directory, 'REVIEWED');
    await api.get('/matches/europe').set('Host', 'example.test').expect(403);

    const ready = await list();
    expect(ready).toMatchObject({ profile: 'READY', destinationSize: 1, duplicateCopies: 0 });
    expect(ready.matches).toHaveLength(1);
    const [match] = ready.matches;
    expect(match).toMatchObject({ title: 'Senior Platform Engineer', review: null, canonicalUrl: 'https://jobs.example.com/orbit/102',
      facts: { countries: ['FI', 'SE'], sponsorship: { result: 'UNKNOWN' } } });
    expect(match.description).toContain('Relocation assistance may be available.');
    // D038: no UK location, so no employer licence line.
    expect(match.employerLicence).toBeNull();
    // D039: a silent posting with no register stays unknown.
    expect(match.visaOutlook).toEqual({ kind: 'UNKNOWN', proposedMapping: false });

    // A UK location with a fictional mapping and register: the licence shows beside, not instead of, the posting statement.
    const mappingPath = join(directory, 'mapping.json');
    await writeFile(mappingPath, JSON.stringify({ schemaVersion: 1, employers: [
      { employer: match.employer, registerNames: ['Orbit Fictional Systems Ltd'], status: 'PROPOSED' }] }));
    process.env.CAREER_RADAR_SPONSOR_MAPPING = mappingPath;
    await db.pool.query("UPDATE location_market_assessments SET countries=countries||'{GB}' WHERE snapshot_id=$1", [match.snapshotId]);
    expect((await list()).matches[0].employerLicence).toMatchObject({ status: 'NO_REGISTER', mapping: 'PROPOSED' });
    await storeRegisterSnapshot(db.pool, { publishedOn: '2026-12-04', sourceUrl: 'https://assets.publishing.service.gov.uk/media/x/r.csv',
      sha256: 'a'.repeat(64), rowCount: 10, keys: ['orbit fictional systems ltd'], rows: [{ key: 'orbit fictional systems ltd',
        name: 'Orbit Fictional Systems Ltd', town: 'London', county: null, typeRating: 'Worker (A rating)', route: 'Skilled Worker' }] });
    expect((await list()).matches[0]).toMatchObject({ facts: { sponsorship: { result: 'UNKNOWN' } }, employerLicence: {
      status: 'LISTED', registerDate: '2026-12-04', organisations: [{ name: 'Orbit Fictional Systems Ltd', routes: ['Skilled Worker'] }] },
      visaOutlook: { kind: 'LICENSED', proposedMapping: true } });
    await writeFile(mappingPath, JSON.stringify({ schemaVersion: 1, employers: [
      { employer: match.employer, registerNames: ['Orbit Fictional Systems Ltd'], status: 'CONFIRMED' }] }));
    expect((await list()).matches[0]).toMatchObject({ employerLicence: { status: 'LISTED', mapping: 'CONFIRMED' },
      visaOutlook: { kind: 'LICENSED', proposedMapping: false } });
    await writeFile(mappingPath, JSON.stringify({ schemaVersion: 1, employers: [
      { employer: match.employer, registerNames: [], status: 'PROPOSED' }] }));
    expect((await list()).matches[0]).toMatchObject({ employerLicence: { status: 'NOT_MAPPED', mapping: null },
      visaOutlook: { kind: 'UNKNOWN', proposedMapping: false } });
    await writeFile(mappingPath, '{"schemaVersion":1,"employers":"broken"}');
    expect((await list()).matches[0].employerLicence).toMatchObject({ status: 'NOT_MAPPED' });

    // A trial judgement shows until the owner decides in the view.
    const trial = await createTrial(db.pool, { profileVersion: 'fixture', matcherVersion: 'v1', poolSize: 1, lastCollectedAt: new Date(),
      items: [{ snapshotId: match.snapshotId, baselineRank: 1, shortlistRank: 1, reasons: ['Fictional reason'] }] });
    expect(await recordTrialDecision(db.pool, trial.id, match.snapshotId, 'VERIFY', 3)).toBe(true);
    expect((await list()).matches[0].review).toMatchObject({ decision: 'VERIFY', origin: 'TRIAL' });

    const review = (action: string, snapshot = match.snapshotId) =>
      api.put(`/matches/europe/${match.postingId}/${snapshot}/${action}`).set('X-Career-Radar-Review', '1');
    await review('SAVE').set('Origin', 'https://example.test').expect(403);
    await api.put(`/matches/europe/${match.postingId}/${match.snapshotId}/SAVE`).expect(403);
    await review('MAYBE').expect(400);
    const other = (await db.pool.query('SELECT id FROM job_snapshots WHERE posting_id<>$1 LIMIT 1', [match.postingId])).rows[0].id;
    await review('SAVE', other).expect(409);

    await review('SAVE').expect(200);
    expect((await list()).matches[0].review).toMatchObject({ decision: 'SAVE', origin: 'VIEW' });
    await review('DISMISS').expect(200);
    expect((await list()).matches[0].review).toMatchObject({ decision: 'DISMISS', origin: 'VIEW' });
    // Undo clears the decision; the older trial judgement does not come back.
    await review('CLEAR').expect(200);
    expect((await list()).matches[0].review).toBeNull();
    const history = await db.pool.query('SELECT decision FROM posting_reviews WHERE posting_id=$1 ORDER BY id', [match.postingId]);
    expect(history.rows.map(row => row.decision)).toEqual(['SAVE', 'DISMISS', null]);
  } finally {
    if (previous === undefined) delete process.env.CAREER_RADAR_PROFILE; else process.env.CAREER_RADAR_PROFILE = previous;
    if (previousMapping === undefined) delete process.env.CAREER_RADAR_SPONSOR_MAPPING; else process.env.CAREER_RADAR_SPONSOR_MAPPING = previousMapping;
    await rm(directory, { recursive: true, force: true });
    await app.close();
    await db.close();
  }
});
