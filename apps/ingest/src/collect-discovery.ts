import type { SourceConfig } from '@career-radar/contracts';
import { assessAll, companyIdentity, findCareerSites, HackerNewsAdapter, ingest, JobtechAdapter, readCareerSites, repeatedOpenings, SourceError } from '@career-radar/core';
import type { PostingAdapter } from '@career-radar/core';
import { CareerSiteRepository, JobRepository, linkCompanies, openings } from '@career-radar/database';
import type { createPool } from '@career-radar/database';

const jobtech: SourceConfig = { provider: 'JOBTECH', region: 'global', site: 'software-sweden', employer: 'Swedish Public Employment Service' };
const hackerNews: SourceConfig = { provider: 'HACKERNEWS', region: 'global', site: 'who-is-hiring', employer: 'Hacker News hiring threads' };

// More failures than this among the career sites means the run itself had a problem.
const MAX_FAILED_SHARE = 0.1;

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
  const sites = new CareerSiteRepository(pool);
  const findSites = async () => {
    try {
      const { sites: found, ...search } = await findCareerSites({ signal });
      return { ...search, sites: found.length, newSites: await sites.save(found, 'JOB_AD', new Date()), error: null };
    } catch (error) { return { error: error instanceof SourceError ? error.code : 'SEARCH_FAILED' }; }
  };
  // These do not depend on each other, so they run side by side, and one that fails or refuses does not stop the others.
  const [software, posts, search] = await Promise.all([collect(jobtech, new JobtechAdapter({ signal })), collect(hackerNews, threads), findSites()]);
  const runs = [software, posts];
  // After the ads above, which show which sites belong to consultancies. Known sites are read even if the search failed.
  const careerSites = await readCareerSites({ sites, store, options: { signal } });
  const failedSites = Object.values(careerSites.failed).reduce((sum, count) => sum + count, 0);
  const sitesComplete = search.error === null && search.complete && !careerSites.notReached && failedSites <= (careerSites.read + failedSites) * MAX_FAILED_SHARE;
  // Stored postings are linked even after a partial run; the next run picks up whatever is missing.
  const companies = await linkCompanies(pool, companyIdentity);
  const repeats = repeatedOpenings(await openings(pool));
  const exitCode = signal.aborted ? 130 : sitesComplete && runs.every((run) => run.status === 'SUCCEEDED') ? 0 : runs.every((run) => run.status === 'FAILED') && !careerSites.read ? 1 : 2;
  return { runs, notHiringPosts: threads.skipped, careerSites: { search, ...careerSites }, companies, repeats, exitCode };
}
