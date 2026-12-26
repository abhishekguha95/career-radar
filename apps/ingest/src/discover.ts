import type { SourceConfig } from '@career-radar/contracts';
import { assessAll, companyIdentity, ingest, JobtechAdapter, repeatedOpenings } from '@career-radar/core';
import { createPool, JobRepository, linkCompanies, loadEnvironment, openings } from '@career-radar/database';

// D040 step 1: collect Swedish software ads as discovery postings, then link them to companies.
// Separate from the daily employer collection. Nothing here reaches Europe matches, trials or coverage.
const source: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Swedish Public Employment Service' };

loadEnvironment();
if (process.argv.length > 2) {
  console.error(JSON.stringify({ event: 'discovery_error', code: 'UNKNOWN_ARGUMENT', usage: 'discover' }));
  process.exit(2);
}
const controller = new AbortController();
const interrupt = () => controller.abort();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
const pool = createPool();
try {
  const run = await ingest({ source, mode: 'LIVE', purpose: 'DISCOVERY', adapter: new JobtechAdapter({ signal: controller.signal }),
    store: new JobRepository(pool), assess: assessAll, signal: controller.signal });
  // Stored postings are linked even after a partial run; the next run picks up whatever is missing.
  const companies = await linkCompanies(pool, companyIdentity);
  const repeats = repeatedOpenings(await openings(pool));
  console.log(JSON.stringify({ event: 'discovery_complete', status: run.status, counters: run.counters, errors: run.errors, companies, repeats }));
  process.exitCode = run.status === 'SUCCEEDED' ? 0 : run.status === 'PARTIAL' ? 2 : run.status === 'ABORTED' ? 130 : 1;
} catch (error) {
  const code = error instanceof Error && 'code' in error && error.code === 'SOURCE_BUSY' ? 'SOURCE_BUSY' : 'DISCOVERY_FAILED';
  console.error(JSON.stringify({ event: 'discovery_error', code }));
  process.exitCode = 1;
} finally {
  await pool.end();
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
