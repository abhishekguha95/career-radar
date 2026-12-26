import type { SourceConfig } from '@career-radar/contracts';
import { assessAll, companyIdentity, HackerNewsAdapter, ingest, JobtechAdapter, repeatedOpenings } from '@career-radar/core';
import type { PostingAdapter } from '@career-radar/core';
import { JobRepository, linkCompanies, openings } from '@career-radar/database';
import type { createPool } from '@career-radar/database';

const jobtech: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Swedish Public Employment Service' };
const hackerNews: SourceConfig = { provider: 'HACKERNEWS', region: 'global', site: 'who-is-hiring', employer: 'Hacker News hiring threads' };

// D040: collect every discovery source, then link the postings to companies. Separate from the daily employer
// collection. Nothing here reaches Europe matches, trials or coverage.
export async function collectDiscovery(pool: ReturnType<typeof createPool>, signal: AbortSignal) {
  const store = new JobRepository(pool);
  const threads = new HackerNewsAdapter({ signal });
  const collect = async (source: SourceConfig, adapter: PostingAdapter) => {
    try {
      const { status, counters, errors } = await ingest({ source, mode: 'LIVE', purpose: 'DISCOVERY', adapter, store, assess: assessAll, signal });
      return { source: source.provider, status, counters, errors };
    } catch (error) {
      const code = error instanceof Error && 'code' in error && error.code === 'SOURCE_BUSY' ? 'SOURCE_BUSY' : 'COLLECTION_FAILED';
      return { source: source.provider, status: 'FAILED' as const, counters: null, errors: [{ code }] };
    }
  };
  // Different services, so they run side by side, and one that fails or refuses does not stop the other.
  const runs = await Promise.all([collect(jobtech, new JobtechAdapter({ signal })), collect(hackerNews, threads)]);
  // Stored postings are linked even after a partial run; the next run picks up whatever is missing.
  const companies = await linkCompanies(pool, companyIdentity);
  const repeats = repeatedOpenings(await openings(pool));
  const exitCode = signal.aborted ? 130 : runs.every((run) => run.status === 'SUCCEEDED') ? 0 : runs.every((run) => run.status === 'FAILED') ? 1 : 2;
  return { runs, notHiringPosts: threads.skipped, companies, repeats, exitCode };
}
