import { open, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { activeDetectorVersions } from '@career-radar/contracts';
import type { NormalizedRecord } from '@career-radar/contracts';
import { assessIndiaRemote, assessEuropeSponsorship, assessLocationMarket, confirmedLabels, frozenSeed, scoreDetectorRows } from '@career-radar/core';
import type { DetectorValues } from '@career-radar/core';
import { loadEnvironment, createPool } from '@career-radar/database';

async function json(path: string): Promise<unknown> {
  const handle = await open(path, 'r');
  try {
    const limit = 1024 * 1024;
    if (!(await handle.stat()).isFile()) throw new Error('INVALID_INPUT');
    const buffer = Buffer.alloc(limit+1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await handle.read(buffer, size, buffer.length-size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > limit) throw new Error('INPUT_LIMIT');
    return JSON.parse(buffer.toString('utf8',0,size).replace(/^\uFEFF/, ''));
  } finally { await handle.close(); }
}

loadEnvironment();
const pool = createPool();
try {
  const directory = '.local/labels/seed';
  const files = (await readdir(directory)).filter(file => file.endsWith('.json'));
  if (files.length !== 40 || process.argv.length > 3) throw new Error('EXPECTED_V1_SET');
  const labels = process.argv[2] ? confirmedLabels.parse(await json(process.argv[2])) : [];
  const expected = new Map(labels.map(label => [label.snapshotId, label]));
  const postingIds = new Set<string>();
  const snapshots = new Set<string>();
  const frozen: { predicted: DetectorValues; expected: DetectorValues }[] = [];
  const current: typeof frozen = [];
  const changes = { market: 0, sponsorship: 0, indiaRemote: 0, workplace: 0 };
  const seedVersions = new Set<string>();
  for (const file of files) {
    const seed = frozenSeed.parse(await json(join(directory,file)));
    if (postingIds.has(seed.postingId) || snapshots.has(seed.snapshotId)) throw new Error('DUPLICATE_SEED');
    postingIds.add(seed.postingId);
    snapshots.add(seed.snapshotId);
    const { rows } = await pool.query<NormalizedRecord>(`SELECT normalized AS job,raw,provenance FROM job_snapshots
      WHERE id=$1 AND posting_id=$2 AND revision=$3`, [seed.snapshotId, seed.postingId, seed.revision]);
    const record = rows[0];
    if (!record || record.job.title !== seed.title || (record.job.description ?? '') !== (seed.description ?? '') ||
        record.job.location !== seed.location || JSON.stringify(record.job.allLocations) !== JSON.stringify(seed.allLocations))
      throw new Error('FROZEN_SNAPSHOT_MISMATCH');
    const d = seed.detectors;
    seedVersions.add([d.market.version,d.indiaRemote.version,d.sponsorship.version].join('/'));
    const original = { market: d.market.value, indiaRemote: d.indiaRemote.value, sponsorship: d.sponsorship.value, workplace: d.workplace.value };
    const market = assessLocationMarket(record).markets;
    const predicted: DetectorValues = { market: market.length ? market : ['UNKNOWN'], indiaRemote: assessIndiaRemote(record).result,
      sponsorship: assessEuropeSponsorship(record).result, workplace: record.job.workplace };
    for (const key of ['sponsorship','indiaRemote','workplace'] as const) if (original[key] !== predicted[key]) changes[key]++;
    if ([...original.market].sort().join() !== [...predicted.market].sort().join()) changes.market++;
    if (labels.length) {
      const label = expected.get(seed.snapshotId);
      if (label?.postingId !== seed.postingId) throw new Error('LABEL_ID_MISMATCH');
      frozen.push({ predicted: original, expected: label.expected });
      current.push({ predicted, expected: label.expected });
    }
  }
  console.log(JSON.stringify({ snapshots: snapshots.size, seedVersions: [...seedVersions], activeDetectorVersions, changedPredictions: changes,
    confirmed: current.length, scores: current.length ? { seed: scoreDetectorRows(frozen), active: scoreDetectorRows(current) } : null }));
} catch (error) {
  const code = error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : 'EVALUATION_INPUT_INVALID';
  console.error(JSON.stringify({ event: 'evaluation_failed', code })); process.exitCode = 1;
} finally { await pool.end(); }
