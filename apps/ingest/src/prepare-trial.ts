import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { calibrationManifestSchema } from '@career-radar/contracts';
import { matcherVersion, readSearchProfile, roleFit, postingFacts, trialLists } from '@career-radar/core';
import { createPool, createTrial, loadEnvironment, trialPool } from '@career-radar/database';
import type { TrialSelection } from '@career-radar/database';

loadEnvironment();
const args = process.argv.slice(2);
if (args.some(arg => arg !== '--replace-unreviewed')) {
  console.error(JSON.stringify({ event: 'trial_error', code: 'UNKNOWN_ARGUMENT', usage: 'trial:prepare [--replace-unreviewed]' }));
  process.exit(2);
}
// Replaces trials with no recorded decision, for example after a fresh collection. Reviewed trials are kept.
const replaceUnreviewed = args.includes('--replace-unreviewed');
const pool = createPool();
try {
  const { profile, profileVersion } = await readSearchProfile('.local/search-profile.json');
  if (profile.review.status !== 'REVIEWED') throw new Error('PROFILE_REVIEW_REQUIRED');
  const manifest = await readFile('.local/labels/labeled-set-v1-manifest.json', 'utf8');
  const ids = new Set(calibrationManifestSchema.parse(JSON.parse(manifest.replace(/^\uFEFF/, ''))).map(row => row.postingId));
  if (ids.size !== 40) throw new Error('INVALID_CALIBRATION_MANIFEST');
  const candidates = await trialPool(pool);
  const coverage = new Map<string, { locatedOrExplicitRemote: number; targetOrStretchTitle: number }>();
  for (const candidate of candidates) {
    const counts = coverage.get(candidate.employer) ?? { locatedOrExplicitRemote: 0, targetOrStretchTitle: 0 };
    if (candidate.countries.includes('IN') || candidate.indiaRemote === 'ELIGIBLE') {
      counts.locatedOrExplicitRemote++;
      if (roleFit(candidate.title, profile)) counts.targetOrStretchTitle++;
    }
    coverage.set(candidate.employer, counts);
  }
  console.log(JSON.stringify({ event: 'india_coverage', employers: Object.fromEntries(coverage) }));
  const { baseline, ranked, poolSize, destinationSize, duplicateCopies } = trialLists(candidates.filter(row => !ids.has(row.id) && !row.seenInTrial), profile);
  const selected = new Map<string, TrialSelection>();
  // Every card gets facts from the same function, whichever list selected it.
  baseline.forEach((row, index) => selected.set(row.snapshotId, {
    snapshotId: row.snapshotId, baselineRank: index+1, shortlistRank: null, reasons: [], facts: postingFacts(row, profile),
  }));
  ranked.forEach(({candidate, reasons}, index) => selected.set(candidate.snapshotId, {
    snapshotId: candidate.snapshotId, baselineRank: selected.get(candidate.snapshotId)?.baselineRank ?? null, shortlistRank: index+1, reasons,
    facts: postingFacts(candidate, profile),
  }));
  const items = [...selected.values()];
  for (let index = items.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    [items[index], items[other]] = [items[other]!, items[index]!];
  }
  const result = await createTrial(pool, { profileVersion, matcherVersion, poolSize, lastCollectedAt: candidates[0]?.lastSeenAt ?? new Date(0), items },
    { replaceUnreviewed });
  console.log(JSON.stringify({ event: 'trial_ready', ...result, matcherVersion, destinationSize, duplicateCopies, poolSize, items: items.length,
    overlap: items.filter(item => item.baselineRank !== null && item.shortlistRank !== null).length, page: '/trial' }));
} catch (error) {
  const code = error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : 'TRIAL_PREPARE_FAILED';
  console.error(JSON.stringify({ event: 'trial_error', code }));
  process.exitCode = 1;
} finally { await pool.end(); }
