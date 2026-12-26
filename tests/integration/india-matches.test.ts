import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createApi } from '../../apps/api/src/app.js';
import { FixtureAdapter, ingest, readFixture } from '../../packages/core/src/index.js';
import { JobRepository } from '../../packages/database/src/index.js';
import { testDatabase } from './helpers.js';

const permission = 'This role is open to remote applicants residing in India.';

it('lists jobs in India and remote jobs that say so, and shares one decision per posting', async () => {
  const db = await testDatabase();
  const app = await createApi(db.pool);
  const directory = await mkdtemp(join(tmpdir(), 'career-radar-india-'));
  const previous = process.env.CAREER_RADAR_PROFILE;
  try {
    const profile = JSON.parse(await readFile('fixtures/profiles/example.json', 'utf8'));
    profile.sharedSearch.targetRoles = ['Backend Engineer', 'Platform Engineer'];
    profile.tracks.europeRelocation.countryPriorityTiers = [['DK'], ['DE'], ['SE']];
    const save = async (review: unknown) => writeFile(join(directory, 'profile.json'), JSON.stringify({ ...profile, review }));
    process.env.CAREER_RADAR_PROFILE = join(directory, 'profile.json');

    const fixture = await readFixture('fixtures/greenhouse/baseline.json');
    const job = (id: number, title: string, place: string, content: string, day: string) => ({
      id, internal_job_id: null, title, absolute_url: `https://jobs.example.com/orbit/${id}`, content: `<p>${content}</p>`,
      location: { name: place }, first_published: `2026-10-${day}T10:00:00Z`,
    });
    fixture.pages = [{ items: [
      job(201, 'Backend Engineer', 'Pune, India', 'Own production systems.', '18'),
      job(202, 'Backend Engineer', 'Bangalore, India', 'Own another system. We cannot sponsor visas.', '20'),
      job(203, 'Platform Engineer', 'Stockholm, Sweden', permission, '19'),
      job(204, 'Platform Engineer', 'Remote', 'Work from anywhere.', '20'),
      job(205, 'Office Manager', 'Pune, India', 'Run the office.', '20'),
    ] }] as typeof fixture.pages;
    const replay = new FixtureAdapter(fixture);
    await ingest({ source: fixture.source, mode: 'LIVE', store: new JobRepository(db.pool), adapter: {
      normalize: replay.normalize,
      async fetchPage(source, page) {
        const batch = await replay.fetchPage(source, page);
        return { ...batch, provenance: { ...batch.provenance, mode: 'LIVE' } };
      },
    } });
    const api = request(app.getHttpServer());
    const list = async (track = 'india') => (await api.get(`/matches/${track}`).expect(200)).body;

    expect(await list()).toEqual({ profile: 'MISSING', collectedAt: null, matches: [] });
    await save({ status: 'DRAFT', reviewedAt: null });
    expect(await list()).toMatchObject({ profile: 'UNREVIEWED', matches: [] });
    await save({ status: 'REVIEWED', reviewedAt: '2026-12-01T00:00:00.000Z' });
    await api.get('/matches/india').set('Host', 'example.test').expect(403);

    const ready = await list();
    expect(ready.profile).toBe('READY');
    expect(ready.collectedAt).not.toBeNull();
    // Newest posting date first; the unclear remote job and the other title are left out.
    expect(ready.matches.map((match: { location: string }) => match.location)).toEqual(['Bangalore, India', 'Stockholm, Sweden', 'Pune, India']);
    const [bangalore, stockholm] = ready.matches;
    expect(bangalore).toMatchObject({ inIndia: true, openToIndia: [], review: null, canonicalUrl: 'https://jobs.example.com/orbit/202' });
    expect(stockholm).toMatchObject({ inIndia: false, openToIndia: [permission], facts: { countries: ['SE'] } });
    expect(bangalore).not.toHaveProperty('visaOutlook');

    const review = (track: string, action: string) =>
      api.put(`/matches/${track}/${stockholm.postingId}/${stockholm.snapshotId}/${action}`).set('X-Career-Radar-Review', '1');
    await review('elsewhere', 'SAVE').expect(400);
    await review('india', 'SAVE').set('Origin', 'https://example.test').expect(403);
    await api.put(`/matches/india/${stockholm.postingId}/${stockholm.snapshotId}/SAVE`).expect(403);
    await api.put(`/matches/india/${stockholm.postingId}/${bangalore.snapshotId}/SAVE`).set('X-Career-Radar-Review', '1').expect(409);
    await review('india', 'SAVE').expect(200);
    expect((await list()).matches[1].review).toMatchObject({ decision: 'SAVE', origin: 'VIEW' });
    // The same posting is also a job abroad, so the decision shows there too, and an undo there clears both.
    const abroad = (await list('europe')).matches;
    expect(abroad).toHaveLength(1);
    expect(abroad[0]).toMatchObject({ postingId: stockholm.postingId, review: { decision: 'SAVE' } });
    await review('europe', 'CLEAR').expect(200);
    expect((await list()).matches[1].review).toBeNull();
  } finally {
    if (previous === undefined) delete process.env.CAREER_RADAR_PROFILE; else process.env.CAREER_RADAR_PROFILE = previous;
    await rm(directory, { recursive: true, force: true });
    await app.close();
    await db.close();
  }
});
