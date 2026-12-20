import { activeDetectorVersions, sourcesResponseSchema } from '@career-radar/contracts';
import { indiaCoverageBy, matcherVersion, readSearchProfile, SearchProfileError } from '@career-radar/core';
import { createPool, JobsReader, loadEnvironment, trialPool } from '@career-radar/database';

// Offline report only. No trial creation, label manifest, employer fetch or description processing.
loadEnvironment();
if (process.argv.length !== 2) {
  console.error(JSON.stringify({ event: 'india_coverage_error', code: 'UNKNOWN_ARGUMENT', usage: 'coverage:india' }));
  process.exit(2);
}

const pool = createPool();
try {
  const { profile } = await readSearchProfile(process.env.CAREER_RADAR_PROFILE ?? '.local/search-profile.json');
  if (profile.review.status !== 'REVIEWED') throw new Error('PROFILE_REVIEW_REQUIRED');
  const sources = sourcesResponseSchema.parse(await new JobsReader(pool).sources({ dataset: 'REAL' })).data;
  const candidates = await trialPool(pool, { light: true });
  const { totals, groups, empty } = indiaCoverageBy(candidates, profile, row => row.sourceId);
  const feeds = sources.map(source => {
    const latest = source.latestRun;
    const counts = groups.get(source.id) ?? (source.lastSuccessfulRunAt ? empty() : null);
    const warning = !latest || latest.status !== 'SUCCEEDED' || !latest.complete ? 'INCOMPLETE'
      : !counts?.current ? 'EMPTY_POOL' : null;
    return { employer: source.employer, provider: source.provider, region: source.region, site: source.site,
      latestStatus: latest?.status ?? null, lastSuccessfulRunAt: source.lastSuccessfulRunAt, warning, counts };
  });
  console.log(JSON.stringify({ event: 'india_coverage', matcherVersion, detectors: activeDetectorVersions,
    totals, feedsWithWarnings: feeds.filter(feed => feed.warning).length, feeds }));
} catch (error) {
  const code = error instanceof SearchProfileError ? error.code
    : error instanceof Error && ['PROFILE_REVIEW_REQUIRED', 'TRIAL_POOL_LIMIT'].includes(error.message)
      ? error.message : 'COVERAGE_FAILED';
  console.error(JSON.stringify({ event: 'india_coverage_error', code }));
  process.exitCode = 1;
} finally { await pool.end(); }
